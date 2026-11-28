import { Router, type Response } from 'express';
import rateLimit from 'express-rate-limit';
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
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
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
