import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL = 'mysql://root:@localhost:3306/clientflow_test';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars';
process.env.JWT_ISSUER = 'clientflow-api';
process.env.JWT_AUDIENCE = 'clientflow-client';
process.env.FRONTEND_URL = 'http://localhost:5173';

interface MockMembership {
  id: number;
  userId: number;
  organizationId: number;
  role: 'ADMIN' | 'MANAGER' | 'MEMBER';
}

interface MockProject {
  id: number;
  organizationId: number;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockMemberships: MockMembership[] = [];
const mockProjects: MockProject[] = [];
let nextProjectId = 1;

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    organizationMembership: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { organizationId_userId: { organizationId: number; userId: number } };
        }) => {
          return (
            mockMemberships.find(
              (m) =>
                m.organizationId === where.organizationId_userId.organizationId &&
                m.userId === where.organizationId_userId.userId
            ) ?? null
          );
        }
      ),
    },
    project: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { organizationId: number; name: string; description: string | null };
        }) => {
          const now = new Date();
          const project: MockProject = {
            id: nextProjectId++,
            organizationId: data.organizationId,
            name: data.name,
            description: data.description,
            createdAt: now,
            updatedAt: now,
          };
          mockProjects.push(project);
          return project;
        }
      ),
      findMany: vi.fn(async ({ where }: { where: { organizationId: number } }) => {
        return mockProjects.filter((p) => p.organizationId === where.organizationId);
      }),
      findFirst: vi.fn(async ({ where }: { where: { id: number; organizationId: number } }) => {
        return (
          mockProjects.find(
            (p) => p.id === where.id && p.organizationId === where.organizationId
          ) ?? null
        );
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: number };
          data: { name?: string; description?: string | null };
        }) => {
          const project = mockProjects.find((p) => p.id === where.id)!;
          if (data.name !== undefined) project.name = data.name;
          if (data.description !== undefined) project.description = data.description;
          project.updatedAt = new Date();
          return project;
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: number } }) => {
        const idx = mockProjects.findIndex((p) => p.id === where.id);
        const [removed] = mockProjects.splice(idx, 1);
        return removed;
      }),
    },
  },
}));

let app: ReturnType<typeof import('../app.js').createApp>;
let signAuthToken: typeof import('../utils/jwt.js').signAuthToken;
let AUTH_COOKIE_NAME: string;

function authCookieFor(userId: number) {
  return [`${AUTH_COOKIE_NAME}=${signAuthToken(userId)}`];
}

beforeAll(async () => {
  const jwtMod = await import('../utils/jwt.js');
  signAuthToken = jwtMod.signAuthToken;
  AUTH_COOKIE_NAME = jwtMod.AUTH_COOKIE_NAME;
  const mod = await import('../app.js');
  app = mod.createApp();
});

beforeEach(() => {
  mockMemberships.length = 0;
  mockProjects.length = 0;
  nextProjectId = 1;

  // Org 1: User 1 = ADMIN, User 2 = MANAGER, User 3 = MEMBER
  // Org 2: User 4 = ADMIN
  mockMemberships.push(
    { id: 1, userId: 1, organizationId: 1, role: 'ADMIN' },
    { id: 2, userId: 2, organizationId: 1, role: 'MANAGER' },
    { id: 3, userId: 3, organizationId: 1, role: 'MEMBER' },
    { id: 4, userId: 4, organizationId: 2, role: 'ADMIN' }
  );
});

describe('Project Endpoints', () => {
  it('allows ADMIN and MANAGER to create projects', async () => {
    const adminRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Alpha', description: 'First project' });

    expect(adminRes.status).toBe(201);
    expect(adminRes.body.data.project).toMatchObject({
      organizationId: 1,
      name: 'Alpha',
      description: 'First project',
    });

    const managerRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(2))
      .send({ name: 'Beta' });

    expect(managerRes.status).toBe(201);
    expect(managerRes.body.data.project).toMatchObject({
      organizationId: 1,
      name: 'Beta',
      description: null,
    });
  });

  it('denies MEMBER from creating, updating, or deleting projects', async () => {
    const createByAdmin = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Alpha' });
    const projectId = createByAdmin.body.data.project.id;

    const createRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(3))
      .send({ name: 'Member Project' });
    expect(createRes.status).toBe(403);

    const updateRes = await request(app)
      .patch(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(3))
      .send({ name: 'Updated' });
    expect(updateRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(3));
    expect(deleteRes.status).toBe(403);
  });

  it('allows only ADMIN to delete projects (MANAGER is denied)', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'To Delete' });
    const projectId = createRes.body.data.project.id;

    const managerDelete = await request(app)
      .delete(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(2));
    expect(managerDelete.status).toBe(403);

    const adminDelete = await request(app)
      .delete(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(1));
    expect(adminDelete.status).toBe(200);
    expect(mockProjects).toHaveLength(0);
  });

  it('allows any organization member to list and retrieve projects', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Shared Project' });
    const projectId = createRes.body.data.project.id;

    const listRes = await request(app)
      .get('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(3));
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.projects).toHaveLength(1);

    const getRes = await request(app)
      .get(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(3));
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.project.name).toBe('Shared Project');
  });

  it('prevents non-members and cross-organization access with 404', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Org 1 Project' });
    const projectId = createRes.body.data.project.id;

    // User 4 is ADMIN of Org 2, not a member of Org 1
    const nonMemberList = await request(app)
      .get('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(4));
    expect(nonMemberList.status).toBe(404);

    // User 4 tries to access Org 1's project via Org 2's URL
    const crossOrgGet = await request(app)
      .get(`/api/organizations/2/projects/${projectId}`)
      .set('Cookie', authCookieFor(4));
    expect(crossOrgGet.status).toBe(404);
  });

  it('supports partial project updates and rejects invalid inputs', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects')
      .set('Cookie', authCookieFor(1))
      .send({ name: 'Original', description: 'Initial desc' });
    const projectId = createRes.body.data.project.id;

    const patchRes = await request(app)
      .patch(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(2))
      .send({ name: 'Renamed' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.project.name).toBe('Renamed');
    expect(patchRes.body.data.project.description).toBe('Initial desc');

    const emptyPatch = await request(app)
      .patch(`/api/organizations/1/projects/${projectId}`)
      .set('Cookie', authCookieFor(1))
      .send({});
    expect(emptyPatch.status).toBe(400);

    const invalidId = await request(app)
      .get('/api/organizations/1/projects/not-a-number')
      .set('Cookie', authCookieFor(1));
    expect(invalidId.status).toBe(400);
  });
});
