import express from 'express';
const router = express.Router();
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

import { login, register } from "../controllers/auth.controller.js";
import { checkPermission } from '../middlewares/authorization/index.js'; // The updated checkPermission middleware
import { authenticate,verifyToken,verifyAccessToken,refreshTokenMiddleware, authorizeRole} from '../middlewares/auth.middlewares.js';
import { refreshToken,logout ,getToken} from '../controllers/auth.controller.js';
router.post("/api/auth/signup", register);
router.post("/api/auth/login", login);

router.post('/api/auth/refresh_token', authenticate, refreshToken);

router.get('/api/auth/token', authenticate, getToken);

router.post('/api/auth/logout',verifyAccessToken, authenticate, logout, (req, res) => {
  console.log("User has logout! : ", req.userId);
  res.json({ message: "User has logged out!" });
});

router.post('/api/auth/verify_token', authenticate,verifyToken);

// Set web url cookie
router.get('/api/set_cookie', (req, res) => {
  const PORT = process.env.PORT || 10000
  const isProd = process.env.NODE_ENV === 'production'
  const temp_web_server = isProd
  ? 'https://nokortechlmsapp.vercel.app'
  : `http://localhost:${PORT}`
  
  res.setHeader('Cache-Control', 'no-store') // 🛑 Disable 304 caching
  res.cookie('temp_web_server', temp_web_server, {
    // httpOnly: true,
    httpOnly: false, // Allow client-side access
    maxAge: 3600 * 1000, // 1 hour
    path: '/',
    secure: isProd,
    sameSite: 'Lax',
    ...(isProd && { domain: 'nokortechlmsapp.vercel.app' }) // ✅ only add domain in production
  })

  res.json({ message: 'Cookie sent to frontend' })
})
export default router;
