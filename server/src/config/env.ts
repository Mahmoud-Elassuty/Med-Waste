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
  HF_TOKEN: z.string().trim().default(''),
  HF_MODEL: z.string().trim().default('openai/gpt-oss-120b'),
  HF_VISION_MODEL: z.string().trim().default('zai-org/GLM-4.5V'),
  HF_IMAGE_MODEL: z.string().trim().default('black-forest-labs/FLUX.1-dev'),
  XAI_API_KEY: z.string().trim().default(''),
  XAI_CHAT_MODEL: z.string().trim().default('grok-4.7'),
  XAI_IMAGE_MODEL: z.string().trim().default('grok-imagine-image-2.0'),
  GROQ_API_KEY: z.string().trim().default(''),
  GROQ_MODEL: z.string().trim().default('openai/gpt-oss-20b'),
  STRIPE_SECRET_KEY: z.string().trim().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().trim().default(''),
  BREVO_API_KEY: z.string().trim().default(''),
  NOTIFICATION_FROM_EMAIL: z.union([z.string().email(), z.literal('')]).default(''),
  NOTIFICATION_FROM_NAME: z.string().trim().default('MedWaste'),
});

export const env = envSchema.parse(process.env);
