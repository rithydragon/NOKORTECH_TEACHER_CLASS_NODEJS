// Must stay first: ES imports run before any other code.
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import corsOptions from './web.config.js';

import authRoute from './routes/auth.routes.js';
import routes from './routes/index.js';
import notificationRoutes from './routes/notification.routes.js';
import teaching from './routes/teaching.routes.js';
import teacherRoutes from './routes/teacher.routes.js';
import classAssignmentRoutes from './routes/classAssigned.routes.js';
import user from './routes/user.routes.js';
import classes from './routes/class.routes.js';
import courses from './routes/course.routes.js';
import student from './routes/student.routes.js';
import enrollment from './routes/enrollment.routes.js';
import department from './routes/department.routes.js';
import score from './routes/score.routes.js';
import subject from './routes/subject.routes.js';
import menuRoutes from './routes/menu.routes.js';
import uImage from './routes/uimag.routes.js';
import files from './routes/files.routes.js';
import studentScore from './routes/studentScore.routes.js';
import telegramStore from './routes/telegram_store.routes.js';

// const __dirname = path.dirname(fileURLToPath(import.meta.url));
// const publicDir = path.join(__dirname, 'public');
// const uploadsDir = path.join(__dirname, 'uploads');

const ENV = process.env.NODE_ENV || 'development';
const isProd = ENV === 'production';
const isDevDetail = process.env.NODE_ENV === 'development';
const PORT = process.env.PORT || 10000;

const app = express();

// Number of reverse proxies in front of the app.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

// ---------- Security ----------
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: [
          "'self'",
          'https://nokortechclass.app.riththydragon.site',
          'https://nokortechcms.api.riththydragon.site',
          'https://nokortechlmsapp.vercel.app',
          'http://localhost:3000',
        // process.env.CLIENT_URL || 'http://localhost:3000'
      ]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// ---------- Parsing & logging ----------
app.use(morgan(isProd ? 'combined' : 'dev'));
// CORS before parsers, so 400/413 keep CORS headers.
app.use(cors(corsOptions));
// Explicit preflight handling
app.options(/.*/, cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ---------- Static ----------
// app.use('/uploads', express.static(uploadsDir, {
//   // Let the frontends on other domains embed files.
//   setHeaders: (res) => {
//     res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
//   }
// }));
// app.use(express.static(publicDir));

// ---------- Routes (auth first) ----------
app.use('/api', authRoute);
app.use('/', [
  routes,
  notificationRoutes,
  teaching,
  teacherRoutes,
  classAssignmentRoutes,
  user,
  classes,
  courses,
  student,
  enrollment,
  department,
  score,
  subject,
  menuRoutes,
  uImage,
  files,
  studentScore,
  telegramStore
]);

// ---------- 404 & SPA fallback ----------
app.use(['/api', '/uploads'], (req, res) => {
  res.status(404).json({ success: false, message: 'Not Found' });
});

app.get('*', (req, res, next) => {
  res.sendFile(path.join(publicDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

// ---------- Errors (must be last) ----------
const getStatus = (err) => {
  if (err?.name === 'UnauthorizedError') return 401;
  if (err?.name === 'MulterError') {
    return err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
  }
  const status = err?.status || err?.statusCode;
  return status >= 400 && status < 600 ? status : 500;
};

const getMessage = (err, status) => {
  if (status === 401) return 'Invalid or expired token';
  if (status === 404) return 'Not Found';
  if (status >= 500) return 'Internal Server Error';
  return err.message;
};

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err?.code === 'CORS') {
    console.warn(err.message);
    return res.status(403).json({ error: 'CORS blocked the request.' });
  }

  const status = getStatus(err);

  // Never log headers, cookies or bodies: they hold secrets.
  console.error(`${req.method} ${req.path} -> ${status}`);
  if (status >= 500) console.error(err?.stack || err);

  res.status(status).json({
    success: false,
    message: getMessage(err, status),
    error: isDevDetail && status >= 500
      ? { message: err?.message, stack: err?.stack }
      : undefined
  });
});

// ---------- Start ----------
const server = app.listen(PORT, async () => {
  const url = `http://localhost:${PORT}`;
  console.log(`🚀 Server running on ${url} in ${ENV} mode`);

  // if (isProd) return;
  // try {
  //   const { default: open } = await import('open');
  //   await open(url);
  // } catch (err) {
  //   console.error('Could not open browser:', err.message);
  // }
});

server.on('error', (err) => {
  console.error('Server failed to start:', err.message);
  process.exit(1);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);