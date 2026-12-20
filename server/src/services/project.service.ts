import { Role } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import { requireMembership } from './membership.service.js';
import type { CreateProjectInput, UpdateProjectInput } from '../validation/project.validation.js';

export async function createProject(
  userId: number,
  organizationId: number,
  input: CreateProjectInput
) {
  await requireMembership(userId, organizationId, [Role.ADMIN, Role.MANAGER]);

  return prisma.project.create({
    data: {
      organizationId,
      name: input.name,
      description: input.description ?? null,
    },
  });
}

export async function listProjects(userId: number, organizationId: number) {
  await requireMembership(userId, organizationId);

  return prisma.project.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function getProjectById(userId: number, organizationId: number, projectId: number) {
  await requireMembership(userId, organizationId);

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
  });

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  return project;
}

export async function updateProject(
  userId: number,
  organizationId: number,
  projectId: number,
  input: UpdateProjectInput
) {
  await requireMembership(userId, organizationId, [Role.ADMIN, Role.MANAGER]);

  const existing = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  return prisma.project.update({
    where: { id: projectId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
  });
}

export async function deleteProject(userId: number, organizationId: number, projectId: number) {
  await requireMembership(userId, organizationId, [Role.ADMIN]);

  const existing = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
  }

  await prisma.project.delete({
    where: { id: projectId },
  });
}
