import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  changePasswordSchema,
  loginInputSchema,
  registerInputSchema,
  userSchema,
} from '@medwaste/shared';
import type { Session } from '@supabase/supabase-js';
import { getDatabase } from '../db/client.js';
import { env } from '../config/env.js';
import { identify, requireRole } from '../auth/identity.js';
import { adminAuth, publicAuth } from '../auth/supabase.js';
import { ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';

const COOKIE = 'medwaste_refresh';
const GOOGLE_VERIFIER_COOKIE = 'medwaste_google_verifier';
const GOOGLE_PENDING_COOKIE = 'medwaste_google_pending';
const GOOGLE_NEXT_COOKIE = 'medwaste_google_next';
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};
const googleCookieOptions = {
  ...cookieOptions,
  path: '/api/auth/google',
  maxAge: 10 * 60 * 1000,
};
const googleProfileSchema = z.object({
  facilityName: z.string().trim().min(1).max(200),
  contactName: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(5).max(32),
}).strict();

function safeGoogleNext(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/app';
  try {
    const url = new URL(value, env.CLIENT_ORIGIN);
    return url.origin === env.CLIENT_ORIGIN && !url.pathname.startsWith('/auth/google') ? `${url.pathname}${url.search}${url.hash}` : '/app';
  } catch { return '/app'; }
}

function googleAuth(req: Request, res: Response) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY)
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Authentication is not configured.');
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
      storageKey: 'medwaste-google-oauth',
      storage: {
        getItem: (key) => key.endsWith('-code-verifier') ? req.cookies?.[GOOGLE_VERIFIER_COOKIE] ?? null : null,
        setItem: (key, value) => { if (key.endsWith('-code-verifier')) res.cookie(GOOGLE_VERIFIER_COOKIE, value, googleCookieOptions); },
        removeItem: (key) => { if (key.endsWith('-code-verifier')) res.clearCookie(GOOGLE_VERIFIER_COOKIE, googleCookieOptions); },
      },
    },
  });
}

function googleRedirect(res: Response, destination: 'login' | 'finish', params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(303, `${env.CLIENT_ORIGIN}/${destination === 'login' ? 'login' : 'auth/google/finish'}${query ? `?${query}` : ''}`);
}
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
});
const googleLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => googleRedirect(res, 'login', { google_error: 'rate_limited' }),
});
const refreshLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
});

function requireTrustedOrigin(
  req: import('express').Request,
  _res: Response,
  next: import('express').NextFunction,
) {
  const origin = req.get('Origin');
  if (origin && origin !== env.CLIENT_ORIGIN)
    return next(new ApiError(403, 'FORBIDDEN', 'Request origin is not allowed.'));
  next();
}

function database() {
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  return db;
}

function dto(
  user: Awaited<ReturnType<ReturnType<typeof database>['user']['findUnique']>>,
  customerId: string | null,
) {
  if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in again.');
  return userSchema.parse({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    customerId,
    lastSignInAt: user.lastSignInAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  });
}

async function sessionResponse(session: Session, res: Response, status = 200) {
  const identity = await identify(session.access_token);
  const customer =
    identity.role === 'customer'
      ? await database().customer.findUnique({
          where: { userId: identity.id },
          select: { id: true },
        })
      : null;
  if (identity.role === 'customer' && !customer)
    throw new ApiError(401, 'UNAUTHORIZED', 'Customer profile is unavailable.');
  res.cookie(COOKIE, session.refresh_token, cookieOptions);
  res.setHeader('Cache-Control', 'no-store');
  res
    .status(status)
    .json({
      data: { token: session.access_token, user: dto(identity.user, customer?.id ?? null) },
    });
}

export function createAuthRouter() {
  const router = Router();
  router.use(requireTrustedOrigin);
  router.get('/google/start', googleLimit, async (req, res) => {
    const next = safeGoogleNext(req.query.next);
    res.clearCookie(GOOGLE_PENDING_COOKIE, googleCookieOptions);
    const result = await googleAuth(req, res).auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${env.CLIENT_ORIGIN}/api/auth/google/callback`, skipBrowserRedirect: true },
    });
    if (result.error || !result.data.url) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Google sign-in is unavailable.');
    res.cookie(GOOGLE_NEXT_COOKIE, next, googleCookieOptions);
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, result.data.url);
  });
  router.get('/google/callback', googleLimit, async (req, res) => {
    const next = safeGoogleNext(req.cookies?.[GOOGLE_NEXT_COOKIE]);
    res.clearCookie(GOOGLE_NEXT_COOKIE, googleCookieOptions);
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    if (!code || req.query.error) {
      res.clearCookie(GOOGLE_VERIFIER_COOKIE, googleCookieOptions);
      return googleRedirect(res, 'login', { google_error: 'cancelled' });
    }
    const result = await googleAuth(req, res).auth.exchangeCodeForSession(code);
    if (result.error || !result.data.session) return googleRedirect(res, 'login', { google_error: 'failed' });
    const authUser = result.data.user;
    if (!authUser.email || !authUser.email_confirmed_at) return googleRedirect(res, 'login', { google_error: 'unverified' });
    const existing = await database().user.findUnique({ where: { id: authUser.id }, include: { customer: true } });
    if (existing) {
      if (existing.email.toLowerCase() !== authUser.email.toLowerCase() || existing.role !== 'customer' || !existing.customer)
        return googleRedirect(res, 'login', { google_error: 'account' });
      await database().user.update({ where: { id: existing.id }, data: { lastSignInAt: new Date() } });
      res.clearCookie(GOOGLE_PENDING_COOKIE, googleCookieOptions);
      res.cookie(COOKIE, result.data.session.refresh_token, cookieOptions);
      res.setHeader('Cache-Control', 'no-store');
      return res.redirect(303, `${env.CLIENT_ORIGIN}${next}`);
    }
    const sameEmail = await database().user.findFirst({ where: { email: { equals: authUser.email, mode: 'insensitive' } } });
    if (sameEmail) return googleRedirect(res, 'login', { google_error: 'account' });
    res.cookie(GOOGLE_PENDING_COOKIE, result.data.session.refresh_token, googleCookieOptions);
    googleRedirect(res, 'finish', { next });
  });
  router.get('/google/pending', authLimit, async (req, res) => {
    const token = req.cookies?.[GOOGLE_PENDING_COOKIE];
    if (typeof token !== 'string') throw new ApiError(401, 'UNAUTHORIZED', 'Google sign-in has expired.');
    const refreshed = await publicAuth().auth.refreshSession({ refresh_token: token });
    if (refreshed.error || !refreshed.data.session || !refreshed.data.user?.email)
      throw new ApiError(401, 'UNAUTHORIZED', 'Google sign-in has expired.');
    res.cookie(GOOGLE_PENDING_COOKIE, refreshed.data.session.refresh_token, googleCookieOptions);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ data: {
      email: refreshed.data.user.email,
      contactName: typeof refreshed.data.user.user_metadata?.full_name === 'string'
        ? refreshed.data.user.user_metadata.full_name.slice(0, 120) : '',
    } });
  });
  router.post('/google/complete', authLimit, validateBody(googleProfileSchema), async (req, res) => {
    const token = req.cookies?.[GOOGLE_PENDING_COOKIE];
    if (typeof token !== 'string') throw new ApiError(401, 'UNAUTHORIZED', 'Google sign-in has expired.');
    const refreshed = await publicAuth().auth.refreshSession({ refresh_token: token });
    if (refreshed.error || !refreshed.data.session || !refreshed.data.user?.email || !refreshed.data.user.email_confirmed_at)
      throw new ApiError(401, 'UNAUTHORIZED', 'Google sign-in has expired.');
    res.cookie(GOOGLE_PENDING_COOKIE, refreshed.data.session.refresh_token, googleCookieOptions);
    const authUser = refreshed.data.user;
    const profile = googleProfileSchema.parse(req.body);
    const sameEmail = await database().user.findFirst({ where: { email: { equals: authUser.email!, mode: 'insensitive' } } });
    if (sameEmail && sameEmail.id !== authUser.id)
      throw new ApiError(409, 'VALIDATION_ERROR', 'An account with this email already exists.');
    if (sameEmail && sameEmail.role !== 'customer')
      throw new ApiError(403, 'FORBIDDEN', 'Google sign-in is available for customer accounts only.');
    if (!sameEmail) await database().user.create({ data: {
      id: authUser.id, name: profile.contactName, email: authUser.email!, phone: profile.phone, role: 'customer',
      lastSignInAt: new Date(),
      customer: { create: { facilityName: profile.facilityName, contactName: profile.contactName, email: authUser.email!, phone: profile.phone } },
    } });
    res.clearCookie(GOOGLE_PENDING_COOKIE, googleCookieOptions);
    await sessionResponse(refreshed.data.session, res);
  });
  router.post('/register', authLimit, validateBody(registerInputSchema), async (req, res) => {
    const input = registerInputSchema.parse(req.body);
    if (await database().user.findUnique({ where: { email: input.email } }))
      throw new ApiError(409, 'VALIDATION_ERROR', 'An account with this email already exists.', {
        field: 'email',
      });
    const { data, error } = await adminAuth().auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
    });
    if (error || !data.user)
      throw new ApiError(
        error?.status === 422 ? 409 : 400,
        'VALIDATION_ERROR',
        error?.status === 422
          ? 'An account with this email already exists.'
          : 'Could not create account.',
      );
    try {
      await database().user.create({
        data: {
          id: data.user.id,
          name: input.contactName,
          email: input.email,
          phone: input.phone,
          role: 'customer',
          customer: {
            create: {
              facilityName: input.facilityName,
              contactName: input.contactName,
              email: input.email,
              phone: input.phone,
            },
          },
        },
      });
    } catch (cause) {
      await adminAuth().auth.admin.deleteUser(data.user.id);
      throw cause;
    }
    const signedIn = await publicAuth().auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (signedIn.error || !signedIn.data.session)
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Account created. Please sign in.');
    await sessionResponse(signedIn.data.session, res, 201);
  });
  router.post('/login', authLimit, validateBody(loginInputSchema), async (req, res) => {
    const input = loginInputSchema.parse(req.body);
    const result = await publicAuth().auth.signInWithPassword(input);
    if (result.error || !result.data.session)
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');
    const identity = await identify(result.data.session.access_token);
    await database().user.update({
      where: { id: identity.id },
      data: { lastSignInAt: new Date() },
    });
    await sessionResponse(result.data.session, res);
  });
  router.post('/refresh', refreshLimit, async (req, res) => {
    const token = req.cookies?.[COOKIE];
    if (typeof token !== 'string') throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in.');
    const result = await publicAuth().auth.refreshSession({ refresh_token: token });
    if (result.error || !result.data.session) {
      res.clearCookie(COOKIE, cookieOptions);
      throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in again.');
    }
    await sessionResponse(result.data.session, res);
  });
  router.get('/me', requireRole('customer', 'admin'), async (_req, res) => {
    const identity = res.locals.identity as Awaited<ReturnType<typeof identify>>;
    const customer =
      identity.role === 'customer'
        ? await database().customer.findUnique({
            where: { userId: identity.id },
            select: { id: true },
          })
        : null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ data: dto(identity.user, customer?.id ?? null) });
  });
  router.post(
    '/change-password',
    authLimit,
    requireRole('customer', 'admin'),
    validateBody(changePasswordSchema),
    async (req, res) => {
      const input = changePasswordSchema.parse(req.body);
      const identity = res.locals.identity as Awaited<ReturnType<typeof identify>>;
      const verified = await publicAuth().auth.signInWithPassword({
        email: identity.user.email,
        password: input.currentPassword,
      });
      if (verified.error)
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'The current password is incorrect.');
      const changed = await adminAuth().auth.admin.updateUserById(identity.id, {
        password: input.newPassword,
      });
      if (changed.error) throw new ApiError(400, 'VALIDATION_ERROR', 'Could not change password.');
      res.json({ data: { changed: true } });
    },
  );
  router.post('/logout', async (req, res) => {
    const token = req.cookies?.[COOKIE];
    if (typeof token === 'string') {
      const refreshed = await publicAuth().auth.refreshSession({ refresh_token: token });
      if (refreshed.data.session)
        await adminAuth().auth.admin.signOut(refreshed.data.session.access_token, 'local');
    }
    res.clearCookie(COOKIE, cookieOptions);
    res.json({ data: { ok: true } });
  });
  return router;
}
