import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  try {
    const { userId } = verifyAuthToken(token);
    req.user = { id: userId };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token'));
  }
}
