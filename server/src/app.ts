import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { csrfProtection } from './middleware/auth.js';
import { agreementsRouter } from './modules/agreements/agreements.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { discoveryRouter } from './modules/discovery/discovery.routes.js';
import { matchesRouter } from './modules/matches/matches.routes.js';
import { messagesRouter } from './modules/messages/messages.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { errorHandler } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'vibelease-api' });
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

