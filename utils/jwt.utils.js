import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const toNumber = (value, fallback) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) ? n : fallback;
};

// jsonwebtoken treats a numeric STRING ("3600") as milliseconds, but a number as seconds.
// Env vars are always strings, so normalise: "3600" -> 3600 (seconds), "1h" stays "1h".
const ttl = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return /^\d+$/.test(String(value)) ? Number(value) : value;
};

const REFRESH_DAYS = toNumber(process.env.REFRESH_TOKEN_EXPIRE_DAYS, 7);
const REMEMBER_DAYS = toNumber(process.env.REFRESH_REMEMBER_DAYS, 30);

/**
 * @param {object} user  model record (UserId, Username, ...)
 * @param {{remember?: boolean}} [options]
 *   remember=true  -> refresh token lives REFRESH_REMEMBER_DAYS, else REFRESH_TOKEN_EXPIRE_DAYS.
 *   The flag is embedded as a `remember` claim so /oauth refresh keeps the same choice.
 */
export const generateTokens = (user, { remember = false } = {}) => {
  const payload = {
    UserId: user.UserId,
    Username: user.Username,
    Email: user.Email,
    Name: user.Name,
    NameEnglish: user.EnglishName,
    Gender: user.Gender,
    PhoneNumber: user.PhoneNumber,
    IsActive: user.IsActive,
    RoleName: user.RoleName,
    Permission: user.PermissionName,
  };

  // Legacy token (kept for existing consumers).
  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: ttl(process.env.TOKEN_EXPIRES_IN, '1h'),
    jwtid: randomUUID(),
  });

  const accessToken = jwt.sign(payload, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: ttl(process.env.ACCESS_TOKEN_EXPIRES_IN, '1h'),
    jwtid: randomUUID(),
  });

  // Refresh token carries only what refresh needs (no profile data), and a unique `jti`
  // so two rotations within the same second never produce an identical token.
  const refreshToken = jwt.sign(
    { UserId: user.UserId, remember: Boolean(remember) },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: `${remember ? REMEMBER_DAYS : REFRESH_DAYS}d`, jwtid: randomUUID() }
  );

  return { token, accessToken, refreshToken };
};