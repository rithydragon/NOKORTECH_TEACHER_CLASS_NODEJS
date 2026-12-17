import express from 'express';

import {
  oauth,
  register,
  login,
  refreshToken,
  logout,
  getToken,
} from '../controllers/auth.controller.js';
import { authenticate, verifyToken, verifyAccessToken } from '../middlewares/auth.middlewares.js';

// Mounted in app.js with: app.use('/api', authRoute)
const router = express.Router();

// =============================================================================
// RTS SSO (same contract as FastAPI rtsauth.py)
//   POST /api/rtsauth/oauth      login OR refresh (auto-detected from RefreshToken)
//   POST /api/rtsauth/register   create account + sign in
// Public on purpose: the controller rate-limits and validates itself.
// =============================================================================
const rtsauth = express.Router();
rtsauth.post('/oauth', oauth);
rtsauth.post('/register', register);

// =============================================================================
// Legacy /api/auth/* endpoints
// =============================================================================
const auth = express.Router();

auth.post('/signup', register);
auth.post('/login', login);

// Refresh must NOT require a valid access token: it is called when that token has expired.
auth.post('/refresh_token', refreshToken);

auth.get('/token', authenticate, getToken);
auth.post('/logout', verifyAccessToken, authenticate, logout);
auth.post('/verify_token', authenticate, verifyToken);

// =============================================================================
// Web URL cookie  ->  GET /api/set_cookie
// =============================================================================
const isProd = process.env.NODE_ENV === 'production';

function setWebServerCookie(req, res) {
  const webServer = isProd
    ? process.env.FRONTEND_URL || 'https://nokortechlmsapp.vercel.app'
    : `http://localhost:${process.env.PORT || 10000}`;

  res.set('Cache-Control', 'no-store'); // avoid 304 caching
  res.cookie('temp_web_server', webServer, {
    httpOnly: false, // the frontend reads it
    secure: isProd,
    sameSite: 'lax',
    maxAge: 60 * 60 * 1000, // 1 hour
    path: '/',
    // No `domain`: *.vercel.app is a public suffix, so browsers reject a Domain attribute there.
    ...(isProd && process.env.COOKIE_DOMAIN && { domain: process.env.COOKIE_DOMAIN }),
  });

  return res.json({ message: 'Cookie sent to frontend' });
}

router.use('/rtsauth', rtsauth);
router.use('/auth', auth);
router.get('/set_cookie', setWebServerCookie); // '/api' prefix comes from the mount

export default router;