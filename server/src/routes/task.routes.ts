import { Router } from 'express';
import {
  create,
  getById,
  listByProject,
  remove,
  update,
} from '../controllers/task.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createTaskSchema, updateTaskSchema } from '../validation/task.validation.js';

export const projectTaskRoutes = Router({ mergeParams: true });
projectTaskRoutes.use(requireAuth);
projectTaskRoutes.post('/', validateBody(createTaskSchema), create);
projectTaskRoutes.get('/', listByProject);

export const taskRoutes = Router({ mergeParams: true });
taskRoutes.use(requireAuth);
taskRoutes.get('/:taskId', getById);
taskRoutes.patch('/:taskId', validateBody(updateTaskSchema), update);
taskRoutes.delete('/:taskId', remove);
