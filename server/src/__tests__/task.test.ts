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
}

interface MockTask {
  id: number;
  organizationId: number;
  projectId: number;
  assigneeMembershipId: number | null;
  title: string;
  description: string | null;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockMemberships: MockMembership[] = [];
const mockProjects: MockProject[] = [];
const mockTasks: MockTask[] = [];
let nextTaskId = 1;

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
      findFirst: vi.fn(
        async ({ where }: { where: { id: number; organizationId: number } }) => {
          return (
            mockMemberships.find(
              (m) => m.id === where.id && m.organizationId === where.organizationId
            ) ?? null
          );
        }
      ),
    },
    project: {
      findFirst: vi.fn(
        async ({ where }: { where: { id: number; organizationId: number } }) => {
          return (
            mockProjects.find(
              (p) => p.id === where.id && p.organizationId === where.organizationId
            ) ?? null
          );
        }
      ),
    },
    task: {
      create: vi.fn(async ({ data }: { data: Omit<MockTask, 'id' | 'createdAt' | 'updatedAt'> }) => {
        const now = new Date();
        const task: MockTask = {
          id: nextTaskId++,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        mockTasks.push(task);
        return task;
      }),
      findMany: vi.fn(
        async ({ where }: { where: { organizationId: number; projectId: number } }) => {
          return mockTasks.filter(
            (t) => t.organizationId === where.organizationId && t.projectId === where.projectId
          );
        }
      ),
      findFirst: vi.fn(
        async ({ where }: { where: { id: number; organizationId: number } }) => {
          return (
            mockTasks.find(
              (t) => t.id === where.id && t.organizationId === where.organizationId
            ) ?? null
          );
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: number };
          data: Partial<Omit<MockTask, 'id' | 'organizationId' | 'projectId'>>;
        }) => {
          const task = mockTasks.find((t) => t.id === where.id)!;
          if (data.title !== undefined) task.title = data.title;
          if (data.description !== undefined) task.description = data.description;
          if (data.dueDate !== undefined) task.dueDate = data.dueDate;
          if (data.assigneeMembershipId !== undefined)
            task.assigneeMembershipId = data.assigneeMembershipId;
          if (data.status !== undefined) task.status = data.status;
          task.updatedAt = new Date();
          return task;
        }
      ),
      delete: vi.fn(async ({ where }: { where: { id: number } }) => {
        const idx = mockTasks.findIndex((t) => t.id === where.id);
        const [removed] = mockTasks.splice(idx, 1);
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
  mockTasks.length = 0;
  nextTaskId = 1;

  // Org 1: User 1 = ADMIN (mId 1), User 2 = MANAGER (mId 2), User 3 = MEMBER (mId 3)
  // Org 2: User 4 = ADMIN (mId 4)
  mockMemberships.push(
    { id: 1, userId: 1, organizationId: 1, role: 'ADMIN' },
    { id: 2, userId: 2, organizationId: 1, role: 'MANAGER' },
    { id: 3, userId: 3, organizationId: 1, role: 'MEMBER' },
    { id: 4, userId: 4, organizationId: 2, role: 'ADMIN' }
  );

  // Project 1 in Org 1, Project 2 in Org 2
  mockProjects.push(
    { id: 1, organizationId: 1, name: 'Org 1 Project' },
    { id: 2, organizationId: 2, name: 'Org 2 Project' }
  );
});

describe('Task Endpoints', () => {
  it('creates tasks with and without an assignee and defaults status to TODO', async () => {
    const res1 = await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(3))
      .send({ title: 'Member Task' });

    expect(res1.status).toBe(201);
    expect(res1.body.data.task).toMatchObject({
      organizationId: 1,
      projectId: 1,
      title: 'Member Task',
      status: 'TODO',
      assigneeMembershipId: null,
    });

    const res2 = await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(1))
      .send({ title: 'Assigned Task', assigneeMembershipId: 3 });

    expect(res2.status).toBe(201);
    expect(res2.body.data.task.assigneeMembershipId).toBe(3);
  });

  it('rejects assigning a member from another organization', async () => {
    const res = await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(1))
      .send({ title: 'Cross-Tenant Assign', assigneeMembershipId: 4 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ASSIGNEE');
  });

  it('lists tasks within the correct project and organization and blocks cross-tenant reads', async () => {
    await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(1))
      .send({ title: 'Org 1 Task' });

    const listRes = await request(app)
      .get('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(3));
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.tasks).toHaveLength(1);

    // User 4 (Org 2) cannot list Org 1 tasks
    const crossOrgList = await request(app)
      .get('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(4));
    expect(crossOrgList.status).toBe(404);

    // User 4 cannot get Org 1 task via Org 2
    const crossOrgGet = await request(app)
      .get('/api/organizations/2/tasks/1')
      .set('Cookie', authCookieFor(4));
    expect(crossOrgGet.status).toBe(404);
  });

  it('allows ADMIN/MANAGER to update all fields and assign/unassign, but restricts MEMBER to status only', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(1))
      .send({ title: 'Initial Title' });
    const taskId = createRes.body.data.task.id;

    // MANAGER updates title and assigns
    const managerPatch = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(2))
      .send({ title: 'Updated Title', assigneeMembershipId: 3 });
    expect(managerPatch.status).toBe(200);
    expect(managerPatch.body.data.task.title).toBe('Updated Title');
    expect(managerPatch.body.data.task.assigneeMembershipId).toBe(3);

    // ADMIN unassigns
    const adminUnassign = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(1))
      .send({ assigneeMembershipId: null });
    expect(adminUnassign.status).toBe(200);
    expect(adminUnassign.body.data.task.assigneeMembershipId).toBeNull();

    // MEMBER updates status -> allowed
    const memberStatus = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(3))
      .send({ status: 'IN_PROGRESS' });
    expect(memberStatus.status).toBe(200);
    expect(memberStatus.body.data.task.status).toBe('IN_PROGRESS');

    // MEMBER tries to update title -> 403
    const memberTitle = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(3))
      .send({ title: 'Hacked' });
    expect(memberTitle.status).toBe(403);
  });

  it('enforces delete permissions and rejects invalid IDs and statuses', async () => {
    const createRes = await request(app)
      .post('/api/organizations/1/projects/1/tasks')
      .set('Cookie', authCookieFor(1))
      .send({ title: 'Delete Me' });
    const taskId = createRes.body.data.task.id;

    // MEMBER cannot delete
    const memberDelete = await request(app)
      .delete(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(3));
    expect(memberDelete.status).toBe(403);

    // MANAGER can delete
    const managerDelete = await request(app)
      .delete(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(2));
    expect(managerDelete.status).toBe(200);

    // Invalid status
    const badStatus = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(1))
      .send({ status: 'INVALID_STATUS' });
    expect(badStatus.status).toBe(400);

    // Empty update body
    const emptyPatch = await request(app)
      .patch(`/api/organizations/1/tasks/${taskId}`)
      .set('Cookie', authCookieFor(1))
      .send({});
    expect(emptyPatch.status).toBe(400);

    // Invalid task ID
    const badId = await request(app)
      .get('/api/organizations/1/tasks/abc')
      .set('Cookie', authCookieFor(1));
    expect(badId.status).toBe(400);
  });
});
