import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import type { CreateOrganizationInput } from '../validation/organization.validation.js';

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return base || 'organization';
}

export async function createOrganization(userId: number, input: CreateOrganizationInput) {
  return prisma.$transaction(async (tx) => {
    const baseSlug = slugify(input.name);
    let slug = baseSlug;
    let suffix = 2;

    while (await tx.organization.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const organization = await tx.organization.create({
      data: {
        name: input.name,
        slug,
      },
    });

    const membership = await tx.organizationMembership.create({
      data: {
        userId,
        organizationId: organization.id,
        role: 'ADMIN',
      },
    });

    return {
      organization,
      role: membership.role,
    };
  });
}

export async function listUserOrganizations(userId: number) {
  const memberships = await prisma.organizationMembership.findMany({
    where: { userId },
    include: { organization: true },
    orderBy: { createdAt: 'asc' },
  });

  return memberships.map((membership) => ({
    ...membership.organization,
    role: membership.role,
  }));
}

export async function getOrganizationById(userId: number, organizationId: number) {
  const membership = await prisma.organizationMembership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId,
      },
    },
    include: { organization: true },
  });

  if (!membership) {
    throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
  }

  return {
    ...membership.organization,
    role: membership.role,
  };
}
