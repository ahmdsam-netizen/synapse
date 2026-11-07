import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createCommunitySchema,
  communityIdParamSchema,
  createDeletionProposalSchema,
  voteDeletionProposalSchema,
  proposalIdParamSchema,
} from './communities.schema.js';
import * as controller from './communities.controller.js';

const router = Router();

router.post('/', requireAuth, validate(createCommunitySchema), controller.createHandler);
router.get('/me', requireAuth, controller.getMyCommunitiesHandler);

router.get('/:id', requireAuth, validate(communityIdParamSchema, 'params'), controller.getDetailHandler);
router.post('/:id/join', requireAuth, validate(communityIdParamSchema, 'params'), controller.joinHandler);
router.post('/:id/leave', requireAuth, validate(communityIdParamSchema, 'params'), controller.leaveHandler);
router.delete('/:id', requireAuth, validate(communityIdParamSchema, 'params'), controller.deleteHandler);

// Multi-admin deletion proposal and voting routes
router.post(
  '/:id/deletion-proposals',
  requireAuth,
  validate(communityIdParamSchema, 'params'),
  validate(createDeletionProposalSchema),
  controller.createDeletionProposalHandler
);

router.get(
  '/:id/deletion-proposals/active',
  requireAuth,
  validate(communityIdParamSchema, 'params'),
  controller.getActiveDeletionProposalHandler
);

router.post(
  '/:id/deletion-proposals/:proposalId/vote',
  requireAuth,
  validate(proposalIdParamSchema, 'params'),
  validate(voteDeletionProposalSchema),
  controller.voteDeletionProposalHandler
);

router.delete(
  '/:id/deletion-proposals/:proposalId',
  requireAuth,
  validate(proposalIdParamSchema, 'params'),
  controller.cancelDeletionProposalHandler
);

export default router;
