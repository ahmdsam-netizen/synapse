import { z } from 'zod';

export const createDropSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Drop content cannot be empty')
    .max(500, 'Drop cannot exceed 500 characters'),
});

export const voteDropSchema = z.object({
  voteType: z.enum(['up', 'down', 'spark', 'pass']),
});

export const dropIdParamSchema = z.object({
  id: z.string().uuid('Invalid drop ID format'),
});

export const agreeSparkSchema = z.object({
  actorId: z.string().uuid('Invalid user ID format'),
  roomName: z
    .string()
    .trim()
    .min(2, 'Room name must be at least 2 characters')
    .max(100, 'Room name cannot exceed 100 characters')
    .optional(),
});

export const dismissSparkSchema = z.object({
  actorId: z.string().uuid('Invalid user ID format'),
});

export const getDropsQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(50).optional().default(20),
  userId: z.string().uuid().optional(),
});
