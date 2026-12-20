import { Request, Response } from 'express';
import {
  createTask,
  deleteTask,
  getTaskById,
  listProjectTasks,
  updateTask,
} from '../services/task.service.js';
import { AppError } from '../utils/errors.js';

function parsePositiveInt(
  value: string | string[] | undefined,
  code: string,
  message: string
): number {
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
  const projectId = parsePositiveInt(
    req.params.projectId,
    'INVALID_PROJECT_ID',
    'Invalid project ID'
  );
  const task = await createTask(req.user!.id, organizationId, projectId, req.body);
  res.status(201).json({ data: { task } });
}

export async function listByProject(req: Request, res: Response): Promise<void> {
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
  const tasks = await listProjectTasks(req.user!.id, organizationId, projectId);
  res.status(200).json({ data: { tasks } });
}

export async function getById(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const taskId = parsePositiveInt(req.params.taskId, 'INVALID_TASK_ID', 'Invalid task ID');
  const task = await getTaskById(req.user!.id, organizationId, taskId);
  res.status(200).json({ data: { task } });
}

export async function update(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const taskId = parsePositiveInt(req.params.taskId, 'INVALID_TASK_ID', 'Invalid task ID');
  const task = await updateTask(req.user!.id, organizationId, taskId, req.body);
  res.status(200).json({ data: { task } });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const organizationId = parsePositiveInt(
    req.params.organizationId,
    'INVALID_ORGANIZATION_ID',
    'Invalid organization ID'
  );
  const taskId = parsePositiveInt(req.params.taskId, 'INVALID_TASK_ID', 'Invalid task ID');
  await deleteTask(req.user!.id, organizationId, taskId);
  res.status(200).json({ data: { message: 'Task deleted successfully' } });
}
