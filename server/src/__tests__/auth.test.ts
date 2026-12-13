import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Set test environment variables before importing app/env
process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL = 'mysql://root:@localhost:3306/clientflow_test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars';
process.env.JWT_ISSUER = 'clientflow-api';
process.env.JWT_AUDIENCE = 'clientflow-client';
process.env.FRONTEND_URL = 'http://localhost:5173';

interface MockUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const mockUsers: MockUser[] = [];
let nextId = 1;

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where, select }: { where: { email?: string; id?: number }; select?: Record<string, boolean> }) => {
        const user = mockUsers.find((u) =>
          where.email ? u.email === where.email : u.id === where.id
        );
        if (!user) return null;
        if (!select) return user;
        const result: Record<string, unknown> = {};
        for (const [key, include] of Object.entries(select)) {
          if (include) result[key] = user[key as keyof MockUser];
        }
        return result;
      }),
      create: vi.fn(async ({ data, select }: { data: { name: string; email: string; passwordHash: string }; select?: Record<string, boolean> }) => {
        const now = new Date();
        const user: MockUser = {
          id: nextId++,
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          createdAt: now,
          updatedAt: now,
        };
        mockUsers.push(user);
        if (!select) return user;
        const result: Record<string, unknown> = {};
        for (const [key, include] of Object.entries(select)) {
          if (include) result[key] = user[key as keyof MockUser];
        }
        return result;
      }),
    },
  },
}));

let app: ReturnType<typeof import('../app.js').createApp>;

beforeAll(async () => {
  const mod = await import('../app.js');
  app = mod.createApp();
});

beforeEach(() => {
  mockUsers.length = 0;
  nextId = 1;
});

describe('Health & Security Middleware', () => {
  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('clientflow-server');
  });

  it('sets credentialed CORS headers for configured FRONTEND_URL', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('rejects state-changing requests from disallowed Origin (CSRF protection)', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example.com');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ORIGIN');
  });
});

describe('Authentication Endpoints', () => {
  it('registers a new user, hashes password, sets HttpOnly cookie, and omits passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice',
        email: '  Alice@Example.com ',
        password: 'StrongPassword123!',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      id: 1,
      name: 'Alice',
      email: 'alice@example.com',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Verify password stored as bcrypt hash
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].passwordHash).not.toBe('StrongPassword123!');
    const matches = await bcrypt.compare('StrongPassword123!', mockUsers[0].passwordHash);
    expect(matches).toBe(true);

    // Verify HttpOnly cookie attributes
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('clientflow_token=');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Lax');
    expect(cookies[0]).toContain('Path=/');
  });

  it('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice 2',
      email: 'ALICE@example.com',
      password: 'AnotherPassword123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('logs in with valid credentials and sets cookie', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'SecretPassword123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'SecretPassword123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('bob@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('rejects invalid login credentials with generic 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'SecretPassword123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns authenticated user on GET /api/auth/me', async () => {
    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Carol',
      email: 'carol@example.com',
      password: 'CarolPassword123!',
    });

    const cookie = registerRes.headers['set-cookie'];
    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user).toMatchObject({
      id: 1,
      name: 'Carol',
      email: 'carol@example.com',
    });
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects GET /api/auth/me when cookie is missing', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects GET /api/auth/me when JWT is invalid or expired', async () => {
    const expiredToken = jwt.sign({}, process.env.JWT_SECRET!, {
      subject: '1',
      expiresIn: -10,
      issuer: process.env.JWT_ISSUER,
      audience: process.env.JWT_AUDIENCE,
    });

    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`clientflow_token=${expiredToken}`]);
    expect(expiredRes.status).toBe(401);

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', ['clientflow_token=not-a-valid-jwt']);
    expect(invalidRes.status).toBe(401);
  });

  it('clears authentication cookie on POST /api/auth/logout', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toContain('clientflow_token=;');
  });
});
