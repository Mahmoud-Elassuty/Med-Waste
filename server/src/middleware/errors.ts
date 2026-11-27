import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiErrorCode } from '@medwaste/shared';

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: ApiErrorCode, message: string, public readonly details?: unknown) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: 'The requested resource was not found.' });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  void _next;
  if (res.headersSent) { _next(error); return; }
  if (error instanceof ApiError) {
    res.status(error.status).json({ code: error.code, message: error.message, ...(error.details === undefined ? {} : { details: error.details }) });
    return;
  }
  const candidate = typeof error === 'object' && error !== null && 'status' in error ? error.status : null;
  const status = typeof candidate === 'number' && candidate >= 400 && candidate < 500 ? candidate : 500;
  // Never send database errors, SQL, connection strings, or request bodies to clients.
  res.status(status).json({ code: status < 500 ? 'VALIDATION_ERROR' : 'INTERNAL_SERVER_ERROR', message: status < 500 ? 'The request could not be processed.' : 'An unexpected error occurred. Please try again later.' });
};
