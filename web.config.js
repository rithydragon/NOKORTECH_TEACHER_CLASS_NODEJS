const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:65532',
  'http://localhost:4000',
  'https://nokortechclass.app.riththydragon.site',
  'https://nokortechcms.api.riththydragon.site',
  'https://nokortechlmsapp.vercel.app'
].filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Allow requests without Origin (server-to-server).
    if (!origin) {
      return callback(null, true);
    }

    // Allow all origins in development.
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.error('Blocked CORS origin:', origin);

    return callback(null, false);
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

  optionsSuccessStatus: 204
};

export default corsOptions;