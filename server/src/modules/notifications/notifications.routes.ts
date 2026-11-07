import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import * as controller from './notifications.controller.js';

const router = Router();

router.get('/', requireAuth, controller.listNotificationsHandler);
router.post('/:id/agree', requireAuth, controller.agreeNotificationHandler);
router.post('/:id/dismiss', requireAuth, controller.dismissNotificationHandler);

export default router;
