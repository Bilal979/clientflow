import { Request, Response } from 'express';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../services/project.service.js';
import { AppError } from '../utils/errors.js';

function parsePositiveInt(value: string | string[] | undefined, code: string, message: string): number {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, code, message);
  }
  return num;
}

export async function create(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const project = await createProject(req.user!.id, organizationId, req.body);
  res.status(201).json({ data: { project } });
}

export async function list(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const projects = await listProjects(req.user!.id, organizationId);
  res.status(200).json({ data: { projects } });
}

export async function getById(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const projectId = parsePositiveInt(
    req.params.projectId,
    'INVALID_PROJECT_ID',
    'Invalid project ID'
  );
  const project = await getProjectById(req.user!.id, organizationId, projectId);
  res.status(200).json({ data: { project } });
}

export async function update(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const projectId = parsePositiveInt(
    req.params.projectId,
    'INVALID_PROJECT_ID',
    'Invalid project ID'
  );
  const project = await updateProject(req.user!.id, organizationId, projectId, req.body);
  res.status(200).json({ data: { project } });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const projectId = parsePositiveInt(
    req.params.projectId,
    'INVALID_PROJECT_ID',
    'Invalid project ID'
  );
  await deleteProject(req.user!.id, organizationId, projectId);
  res.status(200).json({ data: { message: 'Project deleted successfully' } });
}
