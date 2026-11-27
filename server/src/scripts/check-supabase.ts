import { env } from '../config/env.js';

// Read-only checks. Never log headers, response bodies, keys, or connection strings.
async function check(label: string, path: string, key: string): Promise<boolean> {
  if (!env.SUPABASE_URL || !key) {
    console.error(`${label}: missing server environment settings.`);
    return false;
  }
  try {
    const response = await fetch(new URL(path, env.SUPABASE_URL), {
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) },
      signal: AbortSignal.timeout(15_000),
    });
    await response.body?.cancel();
    console.log(`${label}: ${response.ok ? 'OK' : `HTTP ${response.status}`}`);
    return response.ok;
  } catch {
    console.error(`${label}: connection failed or timed out. Check network access and the project status.`);
    return false;
  }
}

const checks = await Promise.all([
  check('Supabase Auth / publishable key', '/auth/v1/settings', env.SUPABASE_PUBLISHABLE_KEY),
  check('Supabase Auth / server secret', '/auth/v1/admin/users?page=1&per_page=1', env.SUPABASE_SECRET_KEY),
]);
if (checks.some((passed) => !passed)) process.exitCode = 1;
