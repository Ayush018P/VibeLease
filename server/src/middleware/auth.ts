import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type UserDocument } from '../modules/users/user.model.js';
import { AppError } from '../utils/errors.js';

export interface AuthTokenPayload {
  sub: string;
  isDemo: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserDocument;
  }
}

export const AUTH_COOKIE_NAME = 'vl_token';
export const CSRF_COOKIE_NAME = 'vl_csrf';

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const decoded = verifyAuthToken(token);
    const user = await UserModel.findById(decoded.sub);
    if (!user || !user.isActive) {
      throw new AppError(401, 'Session is no longer valid', 'UNAUTHORIZED');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'Invalid or expired session', 'UNAUTHORIZED'));
  }
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  // Unauthenticated entry points do not yet have a session CSRF cookie
  const exemptPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/google',
    '/api/auth/demo-session',
  ];
  if (exemptPaths.includes(req.path)) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get('x-csrf-token');

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    next(new AppError(403, 'Invalid or missing CSRF token', 'CSRF_ERROR'));
    return;
  }

  next();
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later', code: 'RATE_LIMITED' },
});

