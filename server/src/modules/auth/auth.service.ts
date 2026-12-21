import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, signAuthToken } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import { UserModel, type UserDocument } from '../users/user.model.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 10;
const googleClient = new OAuth2Client();

export function setAuthCookies(res: Response, user: UserDocument): string {
  const token = signAuthToken({ sub: user._id.toString(), isDemo: user.isDemo });
  const csrfToken = crypto.randomBytes(24).toString('hex');

  const cookieBase = {
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };

  res.cookie(AUTH_COOKIE_NAME, token, { ...cookieBase, httpOnly: true });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, { ...cookieBase, httpOnly: false });
  return csrfToken;
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
}

export async function registerUser(email: string, password: string): Promise<UserDocument> {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  return UserModel.create({
    email: normalizedEmail,
    passwordHash,
    isDemo: false,
    isActive: true,
    onboardingCompleted: false,
  });
}

export async function authenticateUser(email: string, password: string): Promise<UserDocument> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail, isActive: true }).select(
    '+passwordHash'
  );
  if (!user || !user.passwordHash) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  return user;
}

export async function authenticateWithGoogle(credential: string): Promise<UserDocument> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(503, 'Google authentication is not configured', 'GOOGLE_NOT_CONFIGURED');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(401, 'Invalid or expired Google credential', 'INVALID_GOOGLE_TOKEN');
  }

  if (!payload?.email || !payload.email_verified || !payload.sub) {
    throw new AppError(401, 'Google account email must be verified', 'UNVERIFIED_GOOGLE_EMAIL');
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const givenName = (payload.given_name || payload.name?.split(' ')[0] || '').trim();
  const pictureUrl = payload.picture || '';

  const accounts = await UserModel.find({
    $or: [{ googleSub: payload.sub }, { email: normalizedEmail }],
  }).limit(2);
  let user = accounts[0];
  const conflict = () => new AppError(409, 'Google account conflict', 'GOOGLE_ACCOUNT_CONFLICT');
  if (accounts.length > 1 || (user?.googleSub && user.googleSub !== payload.sub)) {
    throw conflict();
  }

  if (user) {
    if (!user.isActive || user.isDemo) {
      throw new AppError(403, 'This account cannot sign in with Google', 'FORBIDDEN');
    }
    let changed = false;
    if (!user.googleSub) {
      const linked = await UserModel.findOneAndUpdate(
        { _id: user._id, email: normalizedEmail, googleSub: null, isActive: true, isDemo: false },
        { $set: { googleSub: payload.sub, authProvider: user.authProvider === 'local' ? 'both' : 'google' } },
        { new: true }
      );
      if (!linked) throw conflict();
      user = linked;
    }
    if (!user.basic?.firstName && givenName) {
      user.basic = {
        firstName: givenName,
        age: user.basic?.age ?? 18,
        occupation: user.basic?.occupation ?? '',
        bio: user.basic?.bio ?? '',
        photoUrl: user.basic?.photoUrl || pictureUrl,
      };
      changed = true;
    } else if (!user.basic?.photoUrl && pictureUrl && user.basic) {
      user.basic.photoUrl = pictureUrl;
      changed = true;
    }
    if (changed) {
      await user.save();
    }
    return user;
  }

  user = await UserModel.create({
    email: normalizedEmail,
    authProvider: 'google',
    googleSub: payload.sub,
    isDemo: false,
    isActive: true,
    onboardingCompleted: false,
    basic: {
      firstName: givenName,
      photoUrl: pictureUrl,
    },
  });

  return user;
}

