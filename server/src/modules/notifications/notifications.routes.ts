import { Router } from 'express';
import { Types } from 'mongoose';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import { NotificationModel } from './notification.model.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!._id;
    const [items, unreadCount] = await Promise.all([
      NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(40),
      NotificationModel.countDocuments({ userId, read: false }),
    ]);

    res.json({
      unreadCount,
      notifications: items.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        actorId: n.actorId?.toString() ?? null,
        matchId: n.matchId?.toString() ?? null,
        title: n.title,
        body: n.body,
        read: n.read,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    await NotificationModel.updateMany(
      { userId: req.user!._id, read: false },
      { $set: { read: true } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'Invalid notification ID', 'INVALID_ID');
    }
    await NotificationModel.updateOne(
      { _id: id, userId: req.user!._id },
      { $set: { read: true } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

