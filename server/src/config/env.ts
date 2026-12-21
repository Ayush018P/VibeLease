import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: '../.env' });
dotenv.config();

const DEV_FALLBACK_JWT_SECRET = 'vibelease-dev-secret-change-in-production-32chars';

export const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/vibelease'),
    JWT_SECRET: z.string().trim().min(16).default(DEV_FALLBACK_JWT_SECRET),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) =>
        v !== undefined
          ? v === 'true'
          : process.env.VERCEL === '1' || process.env.NODE_ENV === 'production'
      ),
    GOOGLE_CLIENT_ID: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (
      data.NODE_ENV === 'production' &&
      (!data.JWT_SECRET || data.JWT_SECRET === DEV_FALLBACK_JWT_SECRET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'A dedicated JWT_SECRET is required when NODE_ENV=production',
      });
    }
  });

export const env = envSchema.parse(process.env);
