import { Request, Response } from 'express';
import { getUserById, loginUser, registerUser } from '../services/auth.service.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions, signAuthToken } from '../utils/jwt.js';

export async function register(req: Request, res: Response): Promise<void> {
  const user = await registerUser(req.body);
  const token = signAuthToken(user.id);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(201).json({ data: { user } });
}

export async function login(req: Request, res: Response): Promise<void> {
  const user = await loginUser(req.body);
  const token = signAuthToken(user.id);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json({ data: { user } });
}

export async function logout(_req: Request, res: Response): Promise<void> {
  const { maxAge: _maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
  res.status(200).json({ data: { message: 'Logged out successfully' } });
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await getUserById(req.user!.id);
  res.status(200).json({ data: { user } });
}
