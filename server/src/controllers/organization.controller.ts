import { Request, Response } from 'express';
import {
  createOrganization,
  getOrganizationById,
  listUserOrganizations,
} from '../services/organization.service.js';
import { AppError } from '../utils/errors.js';

export async function create(req: Request, res: Response): Promise<void> {
  const result = await createOrganization(req.user!.id, req.body);
  res.status(201).json({ data: result });
}

export async function list(req: Request, res: Response): Promise<void> {
  const organizations = await listUserOrganizations(req.user!.id);
  res.status(200).json({ data: { organizations } });
}

export async function getById(req: Request, res: Response): Promise<void> {
  const organizationId = Number(req.params.organizationId);
  if (!Number.isInteger(organizationId) || organizationId <= 0) {
    throw new AppError(400, 'INVALID_ORGANIZATION_ID', 'Invalid organization ID');
  }

  const organization = await getOrganizationById(req.user!.id, organizationId);
  res.status(200).json({ data: { organization } });
}
