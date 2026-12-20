import { Role, TaskStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import { requireMembership } from './membership.service.js';
import type { CreateTaskInput, UpdateTaskInput } from '../validation/task.validation.js';

async function verifyAssigneeMembership(organizationId: number, assigneeMembershipId: number) {
  const assignee = await prisma.organizationMembership.findFirst({
    where: { id: assigneeMembershipId, organizationId },
    select: { id: true },
  });

  if (!assignee) {
    throw new AppError(400, 'INVALID_ASSIGNEE', 'Assignee must belong to this organization');
  }
}

export async function createTask(
  userId: number,
  organizationId: number,
  projectId: number,
  input: CreateTaskInput
) {
  const membership = await requireMembership(userId, organizationId);

  if (input.assigneeMembershipId !== undefined && input.assigneeMembershipId !== null) {
    if (membership.role === Role.MEMBER) {
      throw new AppError(403, 'FORBIDDEN', 'Members cannot assign tasks');
    }
    await verifyAssigneeMembership(organizationId, input.assigneeMembershipId);
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: { id: true },
  });

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  return prisma.task.create({
    data: {
      organizationId,
      projectId,
      title: input.title,
      description: input.description ?? null,
      dueDate: input.dueDate ?? null,
      assigneeMembershipId: input.assigneeMembershipId ?? null,
      status: TaskStatus.TODO,
    },
  });
}

export async function listProjectTasks(
  userId: number,
  organizationId: number,
  projectId: number
) {
  await requireMembership(userId, organizationId);

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: { id: true },
  });

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  return prisma.task.findMany({
    where: { organizationId, projectId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function getTaskById(userId: number, organizationId: number, taskId: number) {
  await requireMembership(userId, organizationId);

  const task = await prisma.task.findFirst({
    where: { id: taskId, organizationId },
  });

  if (!task) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  return task;
}

export async function updateTask(
  userId: number,
  organizationId: number,
  taskId: number,
  input: UpdateTaskInput
) {
  const membership = await requireMembership(userId, organizationId);

  if (membership.role === Role.MEMBER) {
    const hasRestrictedFields =
      input.title !== undefined ||
      input.description !== undefined ||
      input.dueDate !== undefined ||
      input.assigneeMembershipId !== undefined;

    if (hasRestrictedFields) {
      throw new AppError(403, 'FORBIDDEN', 'Members can only update task status');
    }
  }

  const existing = await prisma.task.findFirst({
    where: { id: taskId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  if (input.assigneeMembershipId !== undefined && input.assigneeMembershipId !== null) {
    await verifyAssigneeMembership(organizationId, input.assigneeMembershipId);
  }

  return prisma.task.update({
    where: { id: taskId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.assigneeMembershipId !== undefined
        ? { assigneeMembershipId: input.assigneeMembershipId }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteTask(userId: number, organizationId: number, taskId: number) {
  await requireMembership(userId, organizationId, [Role.ADMIN, Role.MANAGER]);

  const existing = await prisma.task.findFirst({
    where: { id: taskId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'TASK_NOT_FOUND', 'Task not found');
  }

  await prisma.task.delete({
    where: { id: taskId },
  });
}
