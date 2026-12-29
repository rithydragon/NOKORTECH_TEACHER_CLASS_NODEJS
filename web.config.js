import 'dotenv/config';

const prodOrigins = [
  'https://nokortechclass.app.riththydragon.site',
  'https://nokortechlmsapp.vercel.app',
  'https://nokortechclass.app.riththydragon.site'
];

const toOrigin = (url) => url?.trim().replace(/\/+$/, '');

const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(toOrigin)
  .filter(Boolean);

const allowedOrigins = new Set([
  ...prodOrigins,
  ...envOrigins
]);

const isLocal = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

const corsOptions = {
  origin(origin, callback) {
    const allowed =
      !origin ||
      allowedOrigins.has(toOrigin(origin)) ||
      (process.env.NODE_ENV === 'development' && isLocal(origin));

    if (allowed) {
      return callback(null, true);
    }

    console.warn('Blocked CORS origin:', origin);

    return callback(new Error('CORS origin not allowed'));
  },

  credentials: true,

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ],

  allowedHeaders: [
    'Accept',
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'rty_lang',
    'rty_device_id'
  ],

  maxAge: 86400,
  optionsSuccessStatus: 204
};

export default corsOptions;