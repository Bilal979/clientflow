import { Role } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';

export async function requireMembership(
  userId: number,
  organizationId: number,
  allowedRoles?: Role[]
) {
  const membership = await prisma.organizationMembership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action');
  }

  return membership;
}
