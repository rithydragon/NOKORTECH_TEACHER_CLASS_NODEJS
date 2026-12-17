import express from 'express';

import { oauth, register } from '../controllers/auth.controller.js';

// Mounted in app.js with: app.use('/api', authRoute)
const router = express.Router();

//   POST /api/rtsauth/oauth      login: {Username, Password} | refresh: {RefreshToken}
//   POST /api/rtsauth/register   create account + sign in
const rtsauth = express.Router();
rtsauth.post('/oauth', oauth);
rtsauth.post('/register', register);

router.use('/rtsauth', rtsauth);

export default router;