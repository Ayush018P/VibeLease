import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { csrfProtection } from './middleware/auth.js';
import { agreementsRouter } from './modules/agreements/agreements.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { discoveryRouter } from './modules/discovery/discovery.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { messagesRouter } from './modules/messages/messages.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { uploadsRouter, usersRouter } from './modules/users/users.routes.js';
import { errorHandler } from './utils/errors.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    env.CLIENT_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  );
  if (process.env.VERCEL_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/uploads', uploadsRouter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'vibelease-api' });
  });

  // Ensure MongoDB is connected before handling API routes in serverless environments
  app.use('/api', async (_req, _res, next) => {
    try {
      await connectDb(env.MONGODB_URI);
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use(csrfProtection);
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/discovery', discoveryRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/agreements', agreementsRouter);
  app.use('/api/messages', messagesRouter);
  app.use('/api/notifications', notificationsRouter);

  app.use(errorHandler);
  return app;
}

