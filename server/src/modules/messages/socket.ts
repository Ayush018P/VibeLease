import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../../middleware/auth.js';
import { getAuthorizedMatch } from '../matches/matches.service.js';
import { UserModel } from '../users/user.model.js';
import { MessageModel } from './message.model.js';

function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

const socketMessageSchema = z.object({
  matchId: z.string().min(1),
  body: z.string().trim().min(1).max(2000),
});

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies[AUTH_COOKIE_NAME];
      if (!token) {
        next(new Error('Unauthorized'));
        return;
      }

      const decoded = verifyAuthToken(token);
      const user = await UserModel.findById(decoded.sub);
      if (!user || !user.isActive) {
        next(new Error('Unauthorized'));
        return;
      }

      socket.data.userId = user._id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join_match', async (matchId: string, ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        await getAuthorizedMatch(matchId, socket.data.userId);
        await socket.join(`match:${matchId}`);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Forbidden' });
      }
    });

    socket.on('send_message', async (payload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
      try {
        const { matchId, body } = socketMessageSchema.parse(payload);
        const match = await getAuthorizedMatch(matchId, socket.data.userId);
        const userId = socket.data.userId;

        const message = await MessageModel.create({
          matchId: match._id,
          senderId: userId,
          body,
        });

        const otherId = match.users[0].equals(userId)
          ? match.users[1].toString()
          : match.users[0].toString();
        match.lastMessageAt = message.createdAt;
        match.unreadBy.set(otherId, (match.unreadBy.get(otherId) ?? 0) + 1);
        await match.save();

        io.to(`match:${matchId}`).emit('new_message', {
          id: message._id.toString(),
          matchId: message.matchId.toString(),
          senderId: message.senderId.toString(),
          body: message.body,
          createdAt: message.createdAt,
        });
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : 'Failed to send' });
      }
    });
  });

  return io;
}

