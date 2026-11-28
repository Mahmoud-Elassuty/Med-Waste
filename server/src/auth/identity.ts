import type { RequestHandler } from 'express';
import type { Role, User as DatabaseUser } from '@prisma/client';
import { getDatabase } from '../db/client.js';
import { ApiError } from '../middleware/errors.js';
import { publicAuth } from './supabase.js';

export interface Identity {
  id: string;
  role: Role;
  user: DatabaseUser;
}

export async function identify(token: string): Promise<Identity> {
  const { data, error } = await publicAuth().auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in again.');
  const db = getDatabase();
  if (!db) throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
  const user = await db.user.findUnique({ where: { id: data.user.id } });
  if (!user || user.email.toLowerCase() !== data.user.email?.toLowerCase())
    throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in again.');
  return { id: user.id, role: user.role, user };
}

export const requireRole = (...roles: Role[]): RequestHandler => {
  return async (req, res, next) => {
    try {
      const match = /^Bearer\s+(.+)$/i.exec(req.get('Authorization') ?? '');
      if (!match) throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in.');
      const identity = await identify(match[1]!);
      if (!roles.includes(identity.role))
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this resource.');
      res.locals.identity = identity;
      next();
    } catch (error) {
      next(error);
    }
  };
};
