// Load env before reading it below.
import 'dotenv/config';

const isProd = process.env.NODE_ENV === 'production';

// Origins never end with a slash.
const toOrigin = (url) => url?.trim().replace(/\/+$/, '');

const prodOrigins = [
  'https://nokortechclass.app.riththydragon.site',
  'https://nokortechcms.api.riththydragon.site',
  'https://nokortechlmsapp.vercel.app'
];

// CLIENT_URL may be a comma-separated list.
const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(toOrigin)
  .filter(Boolean);

const allowedOrigins = new Set([...prodOrigins, ...envOrigins]);

// Any localhost port, outside production only.
const isLocal = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

const corsOptions = {
  origin(origin, callback) {
    const allowed =
      !origin ||
      allowedOrigins.has(origin) ||
      // Explicit 'development' only: an unset env stays strict.
      (process.env.NODE_ENV === 'development' && isLocal(origin));

    if (allowed) return callback(null, true);

    const error = new Error(`Blocked CORS origin: ${origin}`);
    error.code = 'CORS';
    return callback(error);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Accept',
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'rty_lang',
    'rty_device_id'
  ],
  maxAge: isProd ? 86400 : 0,
  optionsSuccessStatus: 204
};

export default corsOptions;