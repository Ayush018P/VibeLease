import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { getAuthorizedMatch } from '../matches/matches.service.js';
import { createNotification } from '../notifications/notification.model.js';
import { MessageModel } from './message.model.js';

const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});

export const messagesRouter = Router();

messagesRouter.get('/:matchId', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 30)));
    const before = typeof req.query.before === 'string' ? req.query.before : undefined;

    const filter: Record<string, unknown> = { matchId: match._id };
    if (before && !Number.isNaN(Date.parse(before))) {
      filter.createdAt = { $lt: new Date(before) };
    }

    const messages = await MessageModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1);

    const hasMore = messages.length > limit;
    const pageItems = hasMore ? messages.slice(0, limit) : messages;

    // Reset unread counter for current user when fetching conversation history
    if ((match.unreadBy?.get(req.user!._id.toString()) ?? 0) > 0) {
      match.unreadBy.set(req.user!._id.toString(), 0);
      await match.save();
    }

    res.json({
      messages: pageItems.reverse().map((m) => ({
        id: m._id.toString(),
        matchId: m.matchId.toString(),
        senderId: m.senderId.toString(),
        body: m.body,
        createdAt: m.createdAt,
      })),
      hasMore,
    });
  } catch (err) {
    next(err);
  }
});

messagesRouter.post('/:matchId', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const { body } = sendMessageSchema.parse(req.body);
    const userId = req.user!._id;

    const message = await MessageModel.create({
      matchId: match._id,
      senderId: userId,
      body,
    });

    const otherId = match.users[0].equals(userId) ? match.users[1].toString() : match.users[0].toString();
    match.lastMessageAt = message.createdAt;
    match.unreadBy.set(otherId, (match.unreadBy.get(otherId) ?? 0) + 1);
    await match.save();

    const serialized = {
      id: message._id.toString(),
      matchId: message.matchId.toString(),
      senderId: message.senderId.toString(),
      body: message.body,
      createdAt: message.createdAt,
    };

    const otherIdObj = match.users[0].equals(userId) ? match.users[1] : match.users[0];
    await createNotification({
      userId: otherIdObj,
      type: 'new_message',
      actorId: userId,
      matchId: match._id,
      title: 'New message',
      body: `${req.user!.basic?.firstName ?? 'Your match'}: ${body.slice(0, 80)}`,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`match:${match._id.toString()}`).emit('new_message', serialized);
    }

    res.status(201).json({ message: serialized });
  } catch (err) {
    next(err);
  }
});

