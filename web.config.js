
import cors from 'cors';
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://localhost:65532',
  'https://nokortechclass.app.riththydragon.site',
  'https://nokortechlmsapp.vercel.app'
].filter(Boolean);

const corsOptions = {
    origin(origin, callback) {
      // Allow server-to-server requests and tools without an Origin.
      if (!origin) {
        return callback(null, true);
      }

      // Development only.
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error('Blocked CORS origin:', origin);

      return callback(new Error('Not allowed by CORS'));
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
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'rty_lang',
      'rty_device_id'
    ],
}

export default corsOptions;