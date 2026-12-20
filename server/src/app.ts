import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './config/env.js';
import { validateOrigin } from './middleware/csrf.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import organizationRoutes from './routes/organization.routes.js';
import projectRoutes from './routes/project.routes.js';
import { projectTaskRoutes, taskRoutes } from './routes/task.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(validateOrigin);

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'clientflow-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/organizations', organizationRoutes);
  app.use('/api/organizations/:organizationId/projects', projectRoutes);
  app.use('/api/organizations/:organizationId/projects/:projectId/tasks', projectTaskRoutes);
  app.use('/api/organizations/:organizationId/tasks', taskRoutes);

  app.use(errorHandler);

  return app;
}
