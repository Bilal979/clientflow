import { api } from '../lib/api-client.ts';

export interface User {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

interface AuthUserResponse {
  user: User;
}

interface LogoutResponse {
  message: string;
}

export async function register(input: RegisterInput): Promise<User> {
  const data = await api.post<AuthUserResponse, RegisterInput>('/api/auth/register', input);
  return data.user;
}

export async function login(input: LoginInput): Promise<User> {
  const data = await api.post<AuthUserResponse, LoginInput>('/api/auth/login', input);
  return data.user;
}

export async function logout(): Promise<string> {
  const data = await api.post<LogoutResponse>('/api/auth/logout');
  return data.message;
}

export async function getCurrentUser(): Promise<User> {
  const data = await api.get<AuthUserResponse>('/api/auth/me');
  return data.user;
}
