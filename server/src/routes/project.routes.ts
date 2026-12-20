import { Router } from 'express';
import { create, getById, list, remove, update } from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createProjectSchema, updateProjectSchema } from '../validation/project.validation.js';

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.post('/', validateBody(createProjectSchema), create);
router.get('/', list);
router.get('/:projectId', getById);
router.patch('/:projectId', validateBody(updateProjectSchema), update);
router.delete('/:projectId', remove);

export default router;
