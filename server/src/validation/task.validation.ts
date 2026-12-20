import { z } from 'zod';
import { TaskStatus } from '../generated/prisma/client.js';

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required')
    .max(200, 'Task title must be at most 200 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be at most 2000 characters')
    .nullable()
    .optional(),
  dueDate: z.coerce.date().nullable().optional(),
  assigneeMembershipId: z.number().int().positive().nullable().optional(),
});

export const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Task title cannot be empty')
      .max(200, 'Task title must be at most 200 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description must be at most 2000 characters')
      .nullable()
      .optional(),
    dueDate: z.coerce.date().nullable().optional(),
    assigneeMembershipId: z.number().int().positive().nullable().optional(),
    status: z.nativeEnum(TaskStatus).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.dueDate !== undefined ||
      data.assigneeMembershipId !== undefined ||
      data.status !== undefined,
    { message: 'At least one field must be provided' }
  );

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
