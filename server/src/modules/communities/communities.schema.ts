import { z } from 'zod';

export const createCommunitySchema = z.object({
  name: z.string().trim().min(2, 'Community name must be at least 2 characters').max(100, 'Community name cannot exceed 100 characters'),
  description: z.string().trim().max(1000, 'Description cannot exceed 1000 characters').optional().nullable(),
  type: z.enum(['permanent', 'temporary']).optional().default('permanent'),
  durationDays: z.coerce.number().min(1, 'Duration must be at least 1 day').max(365, 'Duration cannot exceed 365 days').optional().nullable(),
  maxMembers: z.coerce
    .number()
    .optional()
    .default(1000)
    .refine((val) => val === 1000, {
      message: 'Setting a custom member limit is not allowed for communities. The default limit is 1,000 members',
    }),
});

export const communityIdParamSchema = z.object({
  id: z.string().uuid('Invalid community ID format'),
});

export const createDeletionProposalSchema = z.object({
  reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional().nullable(),
});

export const voteDeletionProposalSchema = z.object({
  vote: z.enum(['delete', 'reject']),
});

export const proposalIdParamSchema = z.object({
  id: z.string().uuid('Invalid community ID format'),
  proposalId: z.string().uuid('Invalid proposal ID format'),
});
