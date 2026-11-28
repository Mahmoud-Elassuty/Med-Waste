import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errors.js';

const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

export function publicAuth() {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY)
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Authentication is not configured.');
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, options);
}

export function adminAuth() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY)
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Authentication is not configured.');
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, options);
}
