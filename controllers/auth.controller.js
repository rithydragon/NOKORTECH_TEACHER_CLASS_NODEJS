/**
 * controllers/auth.controller.js
 *
 * Express port of FastAPI `rtsauth.py` (flow only). Existing models/utilities
 * are reused: User, AuthsModel, generateTokens, db, RtyApiResponse, errorResponse.
 *
 *   POST /rtsauth/oauth      login OR refresh (mode auto-detected)  -> oauth
 *   POST /rtsauth/register   create account + sign in               -> register
 *
 * /oauth mode detection
 *   RefreshToken present (non-placeholder) -> REFRESH (other fields ignored)
 *   otherwise                              -> LOGIN
 *
 * Success body (flat snake_case, login/refresh/register share the same keys):
 *   { type, token_type, access_token, refresh_token, expires_in, expires, refresh_lifetime }
 *
 * Error envelope (PascalCase):
 *   { Code, Message, Details, Errors, RequestId }
 */
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import db from '../config/db.js';
import User from '../models/user.models.js';
import AuthsModel from '../models/auth.models.js';
import { generateTokens } from '../utils/jwt.utils.js';
import { errorResponse, RtyApiResponse } from '../utils/response.utils.js';
import { sendEmail } from '../utils/sendEmail.utils.js';

dotenv.config();

// =============================================================================
// Config (mirrors app.config.cache / settings)
// =============================================================================

const num = (value, fallback) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) ? n : fallback;
};

const CFG = {
  isProd: process.env.NODE_ENV === 'production',
  refreshDays: num(process.env.REFRESH_TOKEN_EXPIRE_DAYS, 7),
  rememberDays: num(process.env.REFRESH_REMEMBER_DAYS, 30),
  loginMaxAttempts: num(process.env.LOGIN_MAX_ATTEMPTS, 5),
  lockoutMinutes: num(process.env.LOGIN_LOCKOUT_MINUTES, 15),
  passwordMin: num(process.env.PASSWORD_MIN_LENGTH, 8),
  passwordMax: num(process.env.PASSWORD_MAX_LENGTH, 128),
  nameMax: 100,
  // true: tell the client WHICH part failed. false: one generic INVALID_CREDENTIALS.
  specificErrors: process.env.LOGIN_SPECIFIC_ERRORS !== 'false',
  // true: also emit snake_case `error` / `error_description` for an older client.
  legacyErrorKeys: process.env.LEGACY_OAUTH_ERROR_KEYS === 'true',
  allowedGenders: ['male', 'female', 'other'],
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  refreshCookiePath: process.env.REFRESH_COOKIE_PATH || '/',
  limits: {
    login: [num(process.env.AUTH_LOGIN_IP_LIMIT, 30), num(process.env.AUTH_LOGIN_IP_WINDOW, 60)],
    loginId: [num(process.env.AUTH_LOGIN_ID_LIMIT, 10), num(process.env.AUTH_LOGIN_ID_WINDOW, 300)],
    refresh: [num(process.env.AUTH_REFRESH_IP_LIMIT, 60), num(process.env.AUTH_REFRESH_IP_WINDOW, 60)],
    register: [num(process.env.AUTH_REGISTER_IP_LIMIT, 10), num(process.env.AUTH_REGISTER_IP_WINDOW, 3600)],
  },
};

const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' }; // RFC 6749 §5.1

// =============================================================================
// Errors
// =============================================================================

// Message keys -> text. Replace with your i18n lookup if the API is localised.
const MESSAGES = {
  INVALID_REQUEST: 'Invalid request',
  USERNAME_NOT_FOUND: 'Username not found',
  EMAIL_NOT_FOUND: 'Email not found',
  PHONE_NOT_FOUND: 'Phone number not found',
  PASSWORD_INCORRECT: 'Password incorrect',
  PASSWORD_REQUIRED: 'Password is required',
  INVALID_CREDENTIALS: 'Invalid credentials',
  ACCOUNT_LOCKED: 'Account is temporarily locked',
  ACCOUNT_INACTIVE: 'Account is inactive',
  INVALID_REFRESH_TOKEN: 'Invalid refresh token',
  SESSION_ENDED: 'Session ended, please login again',
  RATE_LIMITED: 'Too many requests, please try again later',
  IDENTIFIER_REQUIRED: 'Username, email or phone is required',
  VALIDATION_FAILED: 'Validation failed',
  USERNAME_TAKEN: 'Username is already taken',
  EMAIL_TAKEN: 'Email is already registered',
  PHONE_TAKEN: 'Phone number is already registered',
  INVALID_USERNAME: 'Invalid username',
  INVALID_EMAIL: 'Invalid email',
  INVALID_PHONE: 'Invalid phone number',
  WEAK_PASSWORD: `Password must be ${CFG.passwordMin}-${CFG.passwordMax} characters and contain a letter and a digit`,
  PASSWORD_MISMATCH: 'Passwords do not match',
  NAME_TOO_LONG: `Must be at most ${CFG.nameMax} characters`,
  INVALID_GENDER: 'Invalid gender',
  INVALID_BIRTHDATE: 'Invalid birth date',
  INVALID_REFERENCE: 'Invalid reference',
  SERVER_ERROR: 'Internal server error',
};
const msg = (key) => MESSAGES[key] || key;

class AuthError extends Error {
  /**
   * @param {number} status HTTP status
   * @param {string} oauthCode OAuth2-style code (`invalid_grant`, ...), kept for logs / legacy keys
   * @param {string} key message key (also used as `Code`)
   * @param {{details?: object, errors?: object, headers?: object}} [opts]
   */
  constructor(status, oauthCode, key, { details = null, errors = null, headers = {} } = {}) {
    super(msg(key));
    this.status = status;
    this.oauthCode = oauthCode;
    this.key = key;
    this.details = details;
    this.errors = errors;
    this.headers = { ...NO_STORE, ...headers };
  }

  toBody() {
    const body = {
      Code: this.key,
      Message: this.message,
      Details: this.details,
      Errors: this.errors,
      RequestId: null,
    };
    if (CFG.legacyErrorKeys) {
      body.error = this.oauthCode;
      body.error_description = this.message;
    }
    return body;
  }
}

/** Single place that turns any thrown error into a response (replaces per-endpoint try/catch). */
function sendError(res, err, label = 'AUTH') {
  if (err instanceof AuthError) {
    return res.set(err.headers).status(err.status).json(err.toBody());
  }
  console.error(`[${label} ERROR]`, err);
  return res
    .set(NO_STORE)
    .status(500)
    .json(new AuthError(500, 'server_error', 'SERVER_ERROR').toBody());
}

// =============================================================================
// Shared helpers
// =============================================================================

// In-memory sliding window limiter. Per-process only: swap for Redis when running >1 instance.
const hits = new Map();

function throttle(scope, identity, [limit, windowSec]) {
  const key = `${scope}:${identity}`;
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    const retryAfter = Math.max(Math.ceil((recent[0] + windowMs - now) / 1000), 1);
    hits.set(key, recent);
    console.warn('auth_rate_limited', { scope, retryAfter });
    throw new AuthError(429, 'rate_limited', 'RATE_LIMITED', {
      headers: { 'Retry-After': String(retryAfter) },
    });
  }
  recent.push(now);
  hits.set(key, recent);
}

const resetThrottle = (scope, identity) => hits.delete(`${scope}:${identity}`);

setInterval(() => {
  const cutoff = Date.now() - 3600 * 1000;
  for (const [key, list] of hits) {
    if (!list.length || list[list.length - 1] < cutoff) hits.delete(key);
  }
}, 10 * 60 * 1000).unref();

const PLACEHOLDERS = new Set(['', 'undefined', 'null']);

/** Trim a client string; placeholders (undefined / null / "undefined" / "null" / "") become null. */
function clean(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return PLACEHOLDERS.has(text.toLowerCase()) ? null : text;
}

// Relies on `app.set('trust proxy', <hops>)`: req.ip then resolves the real client from
// X-Forwarded-For. Reading the header directly would let a client spoof its IP and
// bypass the per-IP rate limits.
function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// ---- identifiers ------------------------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,17}$/;
const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;

/** Canonical phone (+855...) plus the stored variants to match against. */
function parsePhone(raw) {
  if (!PHONE_RE.test(raw)) throw new AuthError(400, 'invalid_request', 'INVALID_PHONE');
  const digits = raw.replace(/[^\d]/g, '');
  const local = digits.startsWith('855') ? digits.slice(3) : digits.replace(/^0/, '');
  if (local.length < 8 || local.length > 9) {
    throw new AuthError(400, 'invalid_request', 'INVALID_PHONE');
  }
  return { value: `+855${local}`, variants: [`+855${local}`, `855${local}`, `0${local}`] };
}

/**
 * First provided identifier wins, auto-detected by content: an email typed into
 * Username is an email, a phone number is a phone.
 * Returns { kind, value, variants, field } where `field` is the input the error attaches to.
 */
function resolveIdentifier({ Username, Email, Phone }) {
  const inputs = { Username: clean(Username), Email: clean(Email), Phone: clean(Phone) };
  const field = ['Username', 'Email', 'Phone'].find((f) => inputs[f]) || 'Username';
  const raw = inputs[field];
  if (!raw) throw new AuthError(400, 'invalid_request', 'IDENTIFIER_REQUIRED', { errors: { [field]: msg('IDENTIFIER_REQUIRED') } });

  if (EMAIL_RE.test(raw)) {
    const value = raw.toLowerCase();
    return { kind: 'email', value, variants: [value], field };
  }
  if (field === 'Phone' || (PHONE_RE.test(raw) && /^[+\d]/.test(raw) && !USERNAME_RE.test(raw.replace(/\s/g, '')))) {
    const phone = parsePhone(raw);
    return { kind: 'phone', ...phone, field };
  }
  if (field === 'Email') throw new AuthError(400, 'invalid_request', 'INVALID_EMAIL', { errors: { Email: msg('INVALID_EMAIL') } });
  return { kind: 'username', value: raw, variants: [raw], field };
}

const NOT_FOUND_KEY = { username: 'USERNAME_NOT_FOUND', email: 'EMAIL_NOT_FOUND', phone: 'PHONE_NOT_FOUND' };

/** Wraps the existing User finders. `User.findByPhone` must exist (see notes). */
async function findUser(ident) {
  let found;
  if (ident.kind === 'username') found = await User.findByUsername(ident.value);
  else if (ident.kind === 'email') found = await User.findByEmail(ident.value);
  else {
    for (const variant of ident.variants) {
      found = await User.findByPhone(variant);
      if (found && !(Array.isArray(found) && !found.length)) break;
    }
  }
  const user = Array.isArray(found) ? found[0] : found;
  return user || null;
}

// ---- dummy hash: equal timing when the account does not exist ---------------

let dummyHash = null;
async function burnPasswordCheck(password) {
  dummyHash ||= await bcrypt.hash(`${Date.now()}${Math.random()}`, 10);
  await bcrypt.compare(password, dummyHash);
}

// ---- lockout (atomic; one statement, no read-modify-write race) -------------

async function getLockState(userId) {
  const [rows] = await db.execute(
    'SELECT LOCKED_UNTIL, FAILED_LOGIN_ATTEMPTS FROM USERS WHERE ID = ? LIMIT 1',
    [userId]
  );
  return rows?.[0] || {};
}

async function registerFailedAttempt(userId) {
  // MySQL evaluates SET left to right: LOCKED_UNTIL must be assigned BEFORE the counter is reset.
  await db.execute(
    `UPDATE USERS
        SET LOCKED_UNTIL = IF(COALESCE(FAILED_LOGIN_ATTEMPTS, 0) + 1 >= ?,
                              NOW() + INTERVAL ? MINUTE, LOCKED_UNTIL),
            FAILED_LOGIN_ATTEMPTS = IF(COALESCE(FAILED_LOGIN_ATTEMPTS, 0) + 1 >= ?,
                                       0, COALESCE(FAILED_LOGIN_ATTEMPTS, 0) + 1),
            UPDATED_AT = NOW()
      WHERE ID = ?`,
    [CFG.loginMaxAttempts, CFG.lockoutMinutes, CFG.loginMaxAttempts, userId]
  );
}

async function clearFailedAttempts(userId) {
  await db.execute(
    'UPDATE USERS SET FAILED_LOGIN_ATTEMPTS = 0, LOCKED_UNTIL = NULL, UPDATED_AT = NOW() WHERE ID = ?',
    [userId]
  );
}

// ---- audit (best-effort: never blocks a login) ------------------------------

async function saveLoginHistory(userId, deviceId, req) {
  try {
    await db.query(
      'INSERT INTO USER_LOG (USER_ID, DEVICE_ID, IP_ADDRESS, USER_AGENT) VALUES (?, ?, ?, ?)',
      [userId, deviceId, getClientIp(req), req.headers['user-agent'] || null]
    );
  } catch (error) {
    console.error('Error saving login history:', error.message);
  }
}

// =============================================================================
// Session (tokens + refresh persistence + cookies)
// =============================================================================

const mysqlDate = (date) => date.toISOString().slice(0, 19).replace('T', ' ');

async function persistRefreshToken({ userId, deviceId, refreshToken, expiresAt, oldRefreshToken }) {
  const expires = mysqlDate(expiresAt);

  if (oldRefreshToken) {
    // Rotation. Matching on the OLD token makes it atomic: a replayed/stolen token updates 0 rows.
    const [result] = await db.execute(
      `UPDATE AUTHS SET REFRESH_TOKEN = ?, REFRESH_TOKEN_EXPIRES = ?
        WHERE USER_ID = ? AND REFRESH_TOKEN = ?`,
      [refreshToken, expires, userId, oldRefreshToken]
    );
    if (!result.affectedRows) throw new AuthError(401, 'invalid_grant', 'INVALID_REFRESH_TOKEN');
    return;
  }

  await db.query(
    `INSERT INTO AUTHS (USER_ID, DEVICE_ID, REFRESH_TOKEN, REFRESH_TOKEN_EXPIRES)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       REFRESH_TOKEN = VALUES(REFRESH_TOKEN),
       REFRESH_TOKEN_EXPIRES = VALUES(REFRESH_TOKEN_EXPIRES)`,
    [userId, deviceId, refreshToken, expires]
  );

  const saved = await AuthsModel.createOrUpdateRefreshToken(userId, refreshToken);
  if (!saved) throw new AuthError(500, 'server_error', 'SERVER_ERROR');
}

function cookieOptions({ httpOnly, path, maxAgeMs }) {
  return {
    httpOnly,
    secure: CFG.isProd,
    sameSite: CFG.isProd ? 'none' : 'lax',
    path,
    ...(CFG.cookieDomain && { domain: CFG.cookieDomain }),
    ...(maxAgeMs && { maxAge: maxAgeMs }), // omitted => session cookie
  };
}

function setAuthCookies(res, { accessToken, refreshToken, remember, expiresIn, refreshLifetime }) {
  // Access cookie stays readable by the SPA (existing behaviour); refresh stays httpOnly.
  res.cookie('rty_access_token', accessToken,
    cookieOptions({ httpOnly: false, path: '/', maxAgeMs: remember ? expiresIn * 1000 : undefined }));
  res.cookie('rty_refresh_token', refreshToken,
    cookieOptions({ httpOnly: true, path: CFG.refreshCookiePath, maxAgeMs: remember ? refreshLifetime * 1000 : undefined }));
}

function clearAuthCookies(res) {
  res.clearCookie('rty_access_token', cookieOptions({ httpOnly: false, path: '/' }));
  res.clearCookie('rty_refresh_token', cookieOptions({ httpOnly: true, path: CFG.refreshCookiePath }));
}

/**
 * Issue tokens, persist the refresh token (register or rotate), set cookies, send the body.
 * `user` is the model record (needs UserId) as expected by generateTokens().
 */
async function sendSession(res, { kind, user, remember, deviceId, oldRefreshToken, status = 200 }) {
  // `remember` is passed so generateTokens can embed it as a claim and pick the lifetime.
  const { accessToken, refreshToken } = generateTokens(user, { remember });

  const accessClaims = jwt.decode(accessToken) || {};
  const refreshClaims = jwt.decode(refreshToken) || {};
  const refreshDays = remember ? CFG.rememberDays : CFG.refreshDays;
  const refreshLifetime = Math.round(refreshDays * 86400);

  await persistRefreshToken({
    userId: user.UserId,
    deviceId,
    refreshToken,
    expiresAt: refreshClaims.exp ? new Date(refreshClaims.exp * 1000) : new Date(Date.now() + refreshLifetime * 1000),
    oldRefreshToken,
  });

  const exp = Number(accessClaims.exp) || Math.floor(Date.now() / 1000) + 3600;
  const expiresIn = Math.max(exp - Math.floor(Date.now() / 1000), 0);

  setAuthCookies(res, { accessToken, refreshToken, remember, expiresIn, refreshLifetime });

  return res.set(NO_STORE).status(status).json({
    type: kind,
    token_type: 'Bearer',
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: expiresIn,
    expires: new Date(exp * 1000).toISOString(),
    refresh_lifetime: refreshLifetime,
  });
}

// =============================================================================
// LOGIN
// =============================================================================

/** Validate identifier + password. Returns the user record or throws AuthError. */
async function authenticate(body, req) {
  const ident = resolveIdentifier(body);

  const password = clean(body.Password);
  if (!password) throw new AuthError(400, 'invalid_request', 'PASSWORD_REQUIRED', { errors: { Password: msg('PASSWORD_REQUIRED') } });
  if (password.length > CFG.passwordMax) {
    // No real password is this long; do not spend hashing time on it.
    throw new AuthError(401, 'invalid_credentials', 'INVALID_CREDENTIALS');
  }

  // Per-account limit across all IPs (distributed credential stuffing).
  const idKey = `${ident.kind}:${ident.value.toLowerCase()}`;
  throttle('rtsauth-login-id', idKey, CFG.limits.loginId);

  const user = await findUser(ident);
  if (!user) {
    if (CFG.specificErrors) {
      const key = NOT_FOUND_KEY[ident.kind];
      throw new AuthError(401, 'invalid_credentials', key, { errors: { [ident.field]: msg(key) } });
    }
    await burnPasswordCheck(password); // equal timing: do not reveal existence
    throw new AuthError(401, 'invalid_credentials', 'INVALID_CREDENTIALS');
  }
  if (!user.UserId) throw new AuthError(400, 'invalid_request', 'INVALID_REQUEST');

  const lock = await getLockState(user.UserId);
  if (lock.LOCKED_UNTIL && new Date(lock.LOCKED_UNTIL) > new Date()) {
    throw new AuthError(403, 'account_locked', 'ACCOUNT_LOCKED');
  }

  const passwordOk = await bcrypt.compare(password, user.Password || '');
  if (!passwordOk) {
    await registerFailedAttempt(user.UserId);
    if (!CFG.specificErrors) throw new AuthError(401, 'invalid_credentials', 'INVALID_CREDENTIALS');

    const used = Number(lock.FAILED_LOGIN_ATTEMPTS || 0) + 1;
    throw new AuthError(401, 'invalid_credentials', 'PASSWORD_INCORRECT', {
      errors: { Password: msg('PASSWORD_INCORRECT') },
      details: {
        RemainingAttempts: Math.max(CFG.loginMaxAttempts - used, 0), // 0 = this attempt locked the account
        MaxAttempts: CFG.loginMaxAttempts,
        AttemptsUsed: used,
      },
    });
  }

  if (!user.IsActive) throw new AuthError(403, 'account_inactive', 'ACCOUNT_INACTIVE');

  await clearFailedAttempts(user.UserId);
  if (!(await AuthsModel.updateLastLogin(user.UserId))) {
    console.warn('Failed to update last login for user', user.UserId);
  }
  resetThrottle('rtsauth-login-id', idKey);
  return user;
}

// =============================================================================
// REFRESH
// =============================================================================

/** Validate a refresh token. Returns { user, remember, token }. */
async function validateRefresh(token) {
  const invalid = () => new AuthError(401, 'invalid_grant', 'INVALID_REFRESH_TOKEN');

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    throw invalid();
  }

  const userId = decoded.UserId;
  if (!userId) throw invalid();

  // Token must still be the one stored for the user (logout / rotation invalidates it).
  const [records] = await db.execute(
    `SELECT ID FROM AUTHS
      WHERE USER_ID = ? AND REFRESH_TOKEN = ? AND REFRESH_TOKEN_EXPIRES > NOW()`,
    [userId, token]
  );
  if (!records.length) throw new AuthError(401, 'invalid_grant', 'SESSION_ENDED');

  const user = await User.findByPk(userId);
  if (!user || !user.IsActive) throw invalid();

  return { user, remember: decoded.remember, token };
}

// =============================================================================
// POST /oauth
// =============================================================================

const isRefresh = (body) => Boolean(clean(body?.RefreshToken));

async function handleOAuth(req, res, bodyOverride) {
  const body = bodyOverride || req.body || {};
  const ip = getClientIp(req);

  if (isRefresh(body)) {
    // RefreshToken present -> REFRESH, regardless of Username / Password / RememberMe.
    throttle('rtsauth-refresh', ip, CFG.limits.refresh);
    const { user, remember: claim, token } = await validateRefresh(clean(body.RefreshToken));
    // A remembered session is never silently downgraded by a client that forgets RememberMe.
    const remember = claim !== undefined && claim !== null ? Boolean(claim) : Boolean(body.RememberMe);

    return sendSession(res, {
      kind: 'refresh', user, remember,
      deviceId: null, oldRefreshToken: token,
    });
  }

  // No / empty RefreshToken -> LOGIN.
  throttle('rtsauth-login', ip, CFG.limits.login);
  const user = await authenticate(body, req);
  const deviceId = clean(body.DeviceId) || 'web';
  const remember = Boolean(body.RememberMe);

  await saveLoginHistory(user.UserId, deviceId, req);
  return sendSession(res, { kind: 'login', user, remember, deviceId });
}

export const oauth = async (req, res) => {
  try {
    return await handleOAuth(req, res);
  } catch (error) {
    return sendError(res, error, 'OAUTH');
  }
};

// Backward-compatible exports for existing routes.
export const login = async (req, res) => {
  try {
    // Force LOGIN even if a stray RefreshToken is in the body.
    return await handleOAuth(req, res, { ...(req.body || {}), RefreshToken: undefined });
  } catch (error) {
    return sendError(res, error, 'LOGIN');
  }
};

/** Cookie-based refresh endpoint; the body token wins, the httpOnly cookie is the fallback. */
export const refreshToken = async (req, res) => {
  try {
    const token = clean(req.body?.RefreshToken) || clean(req.cookies?.rty_refresh_token);
    if (!token) throw new AuthError(400, 'invalid_request', 'INVALID_REFRESH_TOKEN');
    return await handleOAuth(req, res, { ...(req.body || {}), RefreshToken: token });
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) clearAuthCookies(res);
    return sendError(res, error, 'REFRESH');
  }
};
export const buildRefreshToken = refreshToken; // old name used by existing routes

// =============================================================================
// REGISTER
// =============================================================================

function passwordOk(password) {
  return (
    password.length >= CFG.passwordMin &&
    password.length <= CFG.passwordMax &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

function validateRegistration(body) {
  const rawUsername = clean(body.Username);
  const rawEmail = clean(body.Email);
  const rawPhone = clean(body.Phone);
  const password = clean(body.Password);
  const confirm = clean(body.ConfirmPassword);
  const firstName = clean(body.FirstName);
  const lastName = clean(body.LastName);
  const rawGender = clean(body.Gender);
  const rawBirthDate = clean(body.BirthDate);

  if (!(rawUsername || rawEmail || rawPhone)) {
    throw new AuthError(422, 'validation_failed', 'IDENTIFIER_REQUIRED');
  }

  const errors = {};
  let username = null;
  let email = null;
  let phone = null;
  let phoneVariants = [];

  if (rawUsername) {
    if (USERNAME_RE.test(rawUsername)) username = rawUsername;
    else errors.Username = msg('INVALID_USERNAME');
  }
  if (rawEmail) {
    if (EMAIL_RE.test(rawEmail)) email = rawEmail.toLowerCase();
    else errors.Email = msg('INVALID_EMAIL');
  }
  if (rawPhone) {
    try {
      ({ value: phone, variants: phoneVariants } = parsePhone(rawPhone));
    } catch {
      errors.Phone = msg('INVALID_PHONE');
    }
  }

  if (!password) errors.Password = msg('PASSWORD_REQUIRED');
  else if (!passwordOk(password)) errors.Password = msg('WEAK_PASSWORD');
  else if (confirm !== null && confirm !== password) errors.ConfirmPassword = msg('PASSWORD_MISMATCH');

  for (const [field, value] of [['FirstName', firstName], ['LastName', lastName]]) {
    if (value && value.length > CFG.nameMax) errors[field] = msg('NAME_TOO_LONG');
  }

  const gender = rawGender ? rawGender.toLowerCase() : null;
  if (gender && !CFG.allowedGenders.includes(gender)) errors.Gender = msg('INVALID_GENDER');

  let birthDate = null;
  if (rawBirthDate) {
    const parsed = new Date(`${rawBirthDate.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed > new Date() || parsed.getUTCFullYear() < 1900) {
      errors.BirthDate = msg('INVALID_BIRTHDATE');
    } else {
      birthDate = rawBirthDate.slice(0, 10);
    }
  }

  const ids = {};
  for (const field of ['CountryId', 'LanguageId']) {
    const value = body[field];
    if (value === undefined || value === null || value === '') { ids[field] = null; continue; }
    const text = String(value).trim();
    if (!/^\d+$/.test(text) || Number(text) <= 0) errors[field] = msg('INVALID_REFERENCE');
    else ids[field] = Number(text);
  }

  if (Object.keys(errors).length) {
    throw new AuthError(422, 'validation_failed', 'VALIDATION_FAILED', { details: errors });
  }

  return {
    username, email, phone, phoneVariants, password,
    firstName, lastName, gender, birthDate,
    countryId: ids.CountryId, languageId: ids.LanguageId,
  };
}

/** Friendly duplicate check; DB UNIQUE constraints remain the real guard (mapIntegrityError). */
async function assertAvailable(reg) {
  const taken = {};
  if (reg.username && (await User.findByUsername(reg.username))) taken.Username = msg('USERNAME_TAKEN');
  if (reg.email && (await User.findByEmail(reg.email))) taken.Email = msg('EMAIL_TAKEN');
  if (reg.phoneVariants.length) {
    const ident = { kind: 'phone', value: reg.phone, variants: reg.phoneVariants };
    if (await findUser(ident)) taken.Phone = msg('PHONE_TAKEN');
  }
  if (Object.keys(taken).length) throw new AuthError(409, 'conflict', 'VALIDATION_FAILED', { details: taken });
}

/** A concurrent register that slipped past the pre-check hits the UNIQUE index. */
function mapIntegrityError(error) {
  const errno = error?.errno;
  const text = String(error?.sqlMessage || error?.message || '').toUpperCase();

  if (errno === 1062) {
    for (const [column, field, key] of [
      ['USERNAME', 'Username', 'USERNAME_TAKEN'],
      ['EMAIL', 'Email', 'EMAIL_TAKEN'],
      ['PHONE', 'Phone', 'PHONE_TAKEN'],
    ]) {
      if (text.includes(column)) {
        return new AuthError(409, 'conflict', 'VALIDATION_FAILED', { details: { [field]: msg(key) } });
      }
    }
    return new AuthError(409, 'conflict', 'VALIDATION_FAILED');
  }
  if (errno === 1452) { // FK: unknown country / language
    const field = text.includes('COUNTRY_ID') ? 'CountryId' : 'LanguageId';
    return new AuthError(422, 'validation_failed', 'VALIDATION_FAILED', { details: { [field]: msg('INVALID_REFERENCE') } });
  }
  return null;
}

export const register = async (req, res) => {
  try {
    const body = req.body || {};
    throttle('rtsauth-register', getClientIp(req), CFG.limits.register);

    const reg = validateRegistration(body);
    await assertAvailable(reg);

    const hashedPassword = await bcrypt.hash(reg.password, 10);
    const fullName = [reg.firstName, reg.lastName].filter(Boolean).join(' ') || reg.username || reg.email || reg.phone;

    let newUser;
    try {
      // Active immediately and signed in right away, as in rtsauth.py (no admin approval step).
      newUser = await User.createUser({
        Name: fullName,
        NameEnglish: fullName,
        FirstName: reg.firstName,
        LastName: reg.lastName,
        Username: reg.username,
        Email: reg.email,
        PhoneNumber: reg.phone,
        Password: hashedPassword,
        Gender: reg.gender,
        DateOfBirth: reg.birthDate,
        CountryId: reg.countryId,
        LanguageId: reg.languageId,
        IsActive: true,
        Status: 'active',
        Role: 'user',
        UserType: 'standard',
      });
    } catch (error) {
      throw mapIntegrityError(error) || error;
    }

    const user = { ...newUser, UserId: newUser.UserId ?? newUser.insertId ?? newUser.id };
    if (!user.UserId) throw new AuthError(500, 'server_error', 'SERVER_ERROR');

    const deviceId = clean(body.DeviceId) || 'web';
    return await sendSession(res, {
      kind: 'register', user, remember: Boolean(body.RememberMe), deviceId, status: 201,
    });
  } catch (error) {
    return sendError(res, error, 'REGISTER');
  }
};

// =============================================================================
// LOGOUT
// =============================================================================

export const logout = async (req, res) => {
  const userId = req.user?.UserId;
  if (!userId) {
    return res.status(400).json({ success: false, message: 'User not authenticated' });
  }

  try {
    await AuthsModel.invalidateRefreshToken(userId); // 1. invalidate refresh token in DB
    await AuthsModel.loginStatus(userId);            // 2. update login status
    clearAuthCookies(res);                           // 3. clear cookies (same attrs as when set)
    res.setHeader('Clear-Site-Data', '"cookies", "storage"');

    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({ success: false, message: 'Failed to logout' });
  }
};

// =============================================================================
// Password reset
// =============================================================================

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOneByUserId({ email });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const resetToken = jwt.sign({ userId: user._id }, process.env.RESET_TOKEN_SECRET, { expiresIn: '1h' });

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request',
      html: `Click <a href="${resetUrl}">here</a> to reset your password.`,
    });

    res.json({ message: 'Password reset email sent' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    const decoded = jwt.verify(token, process.env.RESET_TOKEN_SECRET); // was jwt.verifyToken (does not exist)
    const user = await User.findOneByUserId({
      _id: decoded.userId,
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

    user.password = await bcrypt.hash(newPassword, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// =============================================================================
// Permissions / roles (unchanged behaviour; `UserModel` -> `User`, userId destructuring fixed)
// =============================================================================

export async function checkUserPermission(req, res) {
  try {
    const userId = req.user?.UserId; // from token
    const users = await User.userPermission(userId);

    if (users.length === 0) {
      return res.status(404).json({ message: 'No users found with this permission' });
    }
    return res.json({ users });
  } catch (error) {
    console.error('Error fetching users by permission:', error);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function getUsersByPermission(req, res) {
  try {
    const { permissionName } = req.params;
    const users = await User.getUsersByPermission(permissionName);

    if (users.length === 0) {
      return res.status(404).json({ message: 'No users found with this permission' });
    }
    return res.json({ users });
  } catch (error) {
    console.error('Error fetching users by permission:', error);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function getUsersByRole(req, res) {
  try {
    const { roleName } = req.params;
    const users = await User.getUsersByRole(roleName);

    if (users.length === 0) {
      return res.status(404).json({ message: 'No users found for this role' });
    }
    return res.json({ users });
  } catch (error) {
    console.error('Error fetching users by role:', error);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function checUserRole(req, res, userRole) {
  try {
    const userId = req.user?.UserId; // from token
    const users = await User.userRole(userId);

    if (!userRole) return res.status(404).json({ message: 'No users found for this role ----' });
    if (users.length === 0) return res.status(404).json({ message: 'No users found for this role' });

    return res.json({ users });
  } catch (error) {
    console.error('Error fetching users by role:', error);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function constuserWithRolePermission(req, res) {
  try {
    const { userId } = req.params;
    const { allowedRoles } = req.body;

    const userRoles = await User.getUserRoles(userId);
    const hasPermission = allowedRoles.some((role) => userRoles.includes(role));

    return res.json({ hasPermission });
  } catch (error) {
    console.error('Role Check Error:', error);
    return res.status(500).json({ message: 'Failed to check user roles' });
  }
}

// =============================================================================
// Session info (unchanged)
// =============================================================================

export const getToken = async (req, res) => {
  const userId = req.user?.UserId;

  if (!userId) {
    console.error('No user ID found in request');
    return RtyApiResponse(res, 401, 'Authentication required');
  }

  try {
    const [authRecords] = await db.query(
      'SELECT USER_ID, ACCESS_TOKEN, refreshToken, EXPIRES_AT FROM AUTHS WHERE USER_ID = ?',
      [userId]
    );

    if (!authRecords || authRecords.length === 0) {
      console.warn('No auth record found for user:', userId);
      return RtyApiResponse(res, 404, 'User session not found');
    }

    const userAuth = authRecords[0];

    // Security: never return or log the actual tokens.
    return RtyApiResponse(res, 200, 'Token retrieved successfully', {
      userId: userAuth.USER_ID,
      expiresAt: userAuth.EXPIRES_AT,
      tokenStatus: {
        accessToken: userAuth.ACCESS_TOKEN ? 'present' : 'missing',
        refreshToken: userAuth.refreshToken ? 'present' : 'missing',
      },
    });
  } catch (error) {
    console.error('Token fetch failed:', { error: error.message, userId, timestamp: new Date().toISOString() });

    return RtyApiResponse(res, 500, 'Failed to retrieve token', {
      referenceId: `ERR-${Date.now()}`,
      systemMessage: !CFG.isProd ? error.message : undefined,
    });
  }
};

export { errorResponse }; // re-exported so existing imports keep working