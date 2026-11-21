import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
  JWT_ACCESS_SECRET: z.string().default('development-access-secret-change-me'),
  JWT_REFRESH_SECRET: z.string().default('development-refresh-secret-change-me'),
  CRON_SECRET: z.string().default('development-cron-secret-change-me'),
});

export const env = envSchema.parse(process.env);
