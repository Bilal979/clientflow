import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const allowedOrigin = new URL(env.FRONTEND_URL).origin;

/**
 * Validates the Origin header on state-changing requests.
 * Requests without an Origin header (e.g., curl, server-to-server, or same-origin
 * non-CORS requests) are permitted; browser cross-site requests always include Origin
 * and are further protected by SameSite=Lax cookies.
 */
export function validateOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) {
    return next();
  }

  if (origin !== allowedOrigin) {
    return next(new AppError(403, 'FORBIDDEN_ORIGIN', 'Invalid request origin'));
  }

  next();
}
