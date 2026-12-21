import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../.env' });
dotenv.config();

const developmentSecret = 'vibelease-dev-secret-change-in-production-32chars';

export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/vibelease'),
  JWT_SECRET: z.string().min(16).default(developmentSecret),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
}).refine(
  ({ NODE_ENV, JWT_SECRET }) =>
    NODE_ENV !== 'production' ||
    (JWT_SECRET.trim().length >= 16 && JWT_SECRET.trim() !== developmentSecret),
  { path: ['JWT_SECRET'], message: 'Set a dedicated JWT secret for production' }
);

export const env = envSchema.parse(process.env);

