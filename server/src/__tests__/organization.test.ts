import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL = 'mysql://root:@localhost:3306/clientflow_test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars';
process.env.JWT_ISSUER = 'clientflow-api';
process.env.JWT_AUDIENCE = 'clientflow-client';
process.env.FRONTEND_URL = 'http://localhost:5173';

interface MockOrg {
  id: number;
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockMembership {
  id: number;
  userId: number;
  organizationId: number;
  role: 'ADMIN' | 'MANAGER' | 'MEMBER';
  createdAt: Date;
  updatedAt: Date;
}

const mockOrgs: MockOrg[] = [];
const mockMemberships: MockMembership[] = [];
let nextOrgId = 1;
let nextMembershipId = 1;
let failNextMembershipCreate = false;

function buildPrismaClient(orgs: MockOrg[], memberships: MockMembership[]) {
  return {
    organization: {
      findUnique: vi.fn(async ({ where }: { where: { slug?: string; id?: number } }) => {
        return orgs.find((o) => (where.slug ? o.slug === where.slug : o.id === where.id)) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: { name: string; slug: string } }) => {
        const now = new Date();
        const org: MockOrg = {
          id: nextOrgId++,
          name: data.name,
          slug: data.slug,
          createdAt: now,
          updatedAt: now,
        };
        orgs.push(org);
        return org;
      }),
    },
    organizationMembership: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { userId: number; organizationId: number; role: 'ADMIN' | 'MANAGER' | 'MEMBER' };
        }) => {
          if (failNextMembershipCreate) {
            failNextMembershipCreate = false;
            throw new Error('Simulated membership failure');
          }
          const now = new Date();
          const membership: MockMembership = {
            id: nextMembershipId++,
            userId: data.userId,
            organizationId: data.organizationId,
            role: data.role,
            createdAt: now,
            updatedAt: now,
          };
          memberships.push(membership);
          return membership;
        }
      ),
      findMany: vi.fn(async ({ where }: { where: { userId: number } }) => {
        return memberships
          .filter((m) => m.userId === where.userId)
          .map((m) => ({
            ...m,
            organization: orgs.find((o) => o.id === m.organizationId)!,
          }));
      }),
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { organizationId_userId: { organizationId: number; userId: number } };
        }) => {
          const m = memberships.find(
            (item) =>
              item.organizationId === where.organizationId_userId.organizationId &&
              item.userId === where.organizationId_userId.userId
          );
          if (!m) return null;
          return {
            ...m,
            organization: orgs.find((o) => o.id === m.organizationId)!,
          };
        }
      ),
    },
  };
}

vi.mock('../lib/prisma.js', () => {
  const baseClient = buildPrismaClient(mockOrgs, mockMemberships);
  return {
    prisma: {
      ...baseClient,
      $transaction: vi.fn(async (fn: (tx: ReturnType<typeof buildPrismaClient>) => Promise<unknown>) => {
        const txOrgs = [...mockOrgs];
        const txMemberships = [...mockMemberships];
        const txClient = buildPrismaClient(txOrgs, txMemberships);
        const result = await fn(txClient);
        // Commit only if fn did not throw
        mockOrgs.length = 0;
        mockOrgs.push(...txOrgs);
        mockMemberships.length = 0;
        mockMemberships.push(...txMemberships);
        return result;
      }),
    },
  };
});

let app: ReturnType<typeof import('../app.js').createApp>;
let signAuthToken: typeof import('../utils/jwt.js').signAuthToken;
let AUTH_COOKIE_NAME: string;

function authCookieFor(userId: number) {
  const token = signAuthToken(userId);
  return [`${AUTH_COOKIE_NAME}=${token}`];
}

beforeAll(async () => {
  const jwtMod = await import('../utils/jwt.js');
  signAuthToken = jwtMod.signAuthToken;
  AUTH_COOKIE_NAME = jwtMod.AUTH_COOKIE_NAME;
  const mod = await import('../app.js');
  app = mod.createApp();
});

beforeEach(() => {
  mockOrgs.length = 0;
  mockMemberships.length = 0;
  nextOrgId = 1;
  nextMembershipId = 1;
  failNextMembershipCreate = false;
});

describe('Organization Endpoints', () => {
  it('creates an organization, generates unique slug, and assigns creator ADMIN role', async () => {
    const res1 = await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Acme Corp' });

    expect(res1.status).toBe(201);
    expect(res1.body.data.organization).toMatchObject({
      id: 1,
      name: 'Acme Corp',
      slug: 'acme-corp',
    });
    expect(res1.body.data.role).toBe('ADMIN');

    // Slug collision handling
    const res2 = await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Acme Corp' });

    expect(res2.status).toBe(201);
    expect(res2.body.data.organization.slug).toBe('acme-corp-2');
  });

  it('rolls back organization creation when membership creation fails in transaction', async () => {
    failNextMembershipCreate = true;

    const res = await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Rollback Org' });

    expect(res.status).toBe(500);
    expect(mockOrgs).toHaveLength(0);
    expect(mockMemberships).toHaveLength(0);
  });

  it('lists only organizations the authenticated user belongs to', async () => {
    await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'User 1 Org' });

    await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(2))
      .send({ name: 'User 2 Org' });

    const res = await request(app)
      .get('/api/organizations')
      .set('Cookie', authCookieFor(1));

    expect(res.status).toBe(200);
    expect(res.body.data.organizations).toHaveLength(1);
    expect(res.body.data.organizations[0]).toMatchObject({
      name: 'User 1 Org',
      role: 'ADMIN',
    });
  });

  it('retrieves organization details for a member and returns 404 for non-members', async () => {
    const createRes = await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Private Org' });

    const orgId = createRes.body.data.organization.id;

    const memberRes = await request(app)
      .get(`/api/organizations/${orgId}`)
      .set('Cookie', authCookieFor(1));

    expect(memberRes.status).toBe(200);
    expect(memberRes.body.data.organization).toMatchObject({
      id: orgId,
      name: 'Private Org',
      role: 'ADMIN',
    });

    const nonMemberRes = await request(app)
      .get(`/api/organizations/${orgId}`)
      .set('Cookie', authCookieFor(2));

    expect(nonMemberRes.status).toBe(404);
    expect(nonMemberRes.body.error.code).toBe('ORGANIZATION_NOT_FOUND');
  });

  it('rejects invalid request data and invalid organization IDs', async () => {
    const badBody = await request(app)
      .post('/api/organizations')
      .set('Cookie', authCookieFor(1))
      .send({ name: '   ' });

    expect(badBody.status).toBe(400);
    expect(badBody.body.error.code).toBe('VALIDATION_ERROR');

    const badId = await request(app)
      .get('/api/organizations/abc')
      .set('Cookie', authCookieFor(1));

    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('INVALID_ORGANIZATION_ID');
  });
});
