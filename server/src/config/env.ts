import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  SUPABASE_URL: z.union([z.string().url(), z.literal('')]).default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().trim().default(''),
  SUPABASE_SECRET_KEY: z.string().trim().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
});

export const env = envSchema.parse(process.env);
