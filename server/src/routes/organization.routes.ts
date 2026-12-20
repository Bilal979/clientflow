import { Router } from 'express';
import { create, getById, list } from '../controllers/organization.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createOrganizationSchema } from '../validation/organization.validation.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateBody(createOrganizationSchema), create);
router.get('/', list);
router.get('/:organizationId', getById);

export default router;
