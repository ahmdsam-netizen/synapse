import { Response } from 'express';
import { AuthRequest } from '../../types/index.js';
import { prisma } from '../../config/prisma.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js';
import * as dropsService from '../drops/drops.service.js';

export const listNotificationsHandler = async (req: AuthRequest, res: Response) => {
  const sparks = await dropsService.getReceivedSparks(req.user!.id);
  res.json({ status: 'success', data: sparks });
};

export const agreeNotificationHandler = async (req: AuthRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const { roomName } = (req.body || {}) as { roomName?: string };
  const notification = await prisma.notification.findUnique({
    where: { id },
  });

  if (!notification) throw new NotFoundError('Notification not found');
  if (notification.userId !== req.user!.id) {
    throw new ForbiddenError('Unauthorized to act on this notification');
  }
  if (!notification.dropId) {
    throw new BadRequestError('Notification does not have an associated drop');
  }

  const result = await dropsService.agreeDropSpark(req.user!.id, notification.dropId, notification.actorId, roomName);
  res.json({ status: 'success', data: result });
};

export const dismissNotificationHandler = async (req: AuthRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const notification = await prisma.notification.findUnique({
    where: { id },
  });

  if (!notification) throw new NotFoundError('Notification not found');
  if (notification.userId !== req.user!.id) {
    throw new ForbiddenError('Unauthorized to act on this notification');
  }
  if (!notification.dropId) {
    throw new BadRequestError('Notification does not have an associated drop');
  }

  const result = await dropsService.dismissDropSpark(req.user!.id, notification.dropId, notification.actorId);
  res.json({ status: 'success', data: result });
};
