import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from './errors.js';

/** Shared schemas validate and normalize input before any database operation. */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new ApiError(422, 'VALIDATION_ERROR', 'Please check the highlighted fields.', result.error.flatten().fieldErrors));
      return;
    }
    req.body = result.data;
    next();
  };
}
