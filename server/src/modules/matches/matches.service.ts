import { Types } from 'mongoose';
import { calculateCompatibility } from '@vibelease/shared';
import { AppError } from '../../utils/errors.js';
import { canonicalPairId } from '../../utils/pair.js';
import { UserModel, type UserDocument } from '../users/user.model.js';
import { serializePublicCandidate, toCompatibilityProfile } from '../users/user.serializer.js';
import { createNotification } from '../notifications/notification.model.js';
import { InteractionModel } from './interaction.model.js';
import { MatchModel, type MatchDocument } from './match.model.js';
import { ReportModel } from './report.model.js';

export async function assertTargetUserValid(
  currentUser: UserDocument,
  targetUserId: string
): Promise<UserDocument> {
  if (!Types.ObjectId.isValid(targetUserId)) {
    throw new AppError(400, 'Invalid target user ID', 'INVALID_ID');
  }
  if (currentUser._id.equals(targetUserId)) {
    throw new AppError(400, 'Cannot interact with your own profile', 'SELF_INTERACTION');
  }

  const target = await UserModel.findById(targetUserId);
  if (!target || !target.isActive || target.isDemo !== currentUser.isDemo) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  return target;
}

export async function recordInteraction(
  currentUser: UserDocument,
  targetUserId: string,
  action: 'connect' | 'pass'
): Promise<{ matched: boolean; match?: MatchDocument }> {
  const target = await assertTargetUserValid(currentUser, targetUserId);
  const pairId = canonicalPairId(currentUser._id.toString(), target._id.toString());

  const blockExists = await InteractionModel.findOne({ pairId, type: 'block' });
  if (blockExists) {
    throw new AppError(403, 'Interaction is not permitted for this user', 'BLOCKED');
  }

  await InteractionModel.findOneAndUpdate(
    { fromUserId: currentUser._id, toUserId: target._id },
    { $set: { pairId, type: action } },
    { upsert: true, new: true }
  );

  if (action === 'pass') {
    return { matched: false };
  }

  const reciprocal = await InteractionModel.findOne({
    fromUserId: target._id,
    toUserId: currentUser._id,
    type: 'connect',
  });

  if (!reciprocal) {
    await createNotification({
      userId: target._id,
      type: 'connection_request',
      actorId: currentUser._id,
      title: 'New connection request',
      body: `${currentUser.basic?.firstName ?? 'Someone'} wants to connect with you.`,
    });
    return { matched: false };
  }

  // Upsert by canonical pairId prevents duplicate matches on simultaneous requests
  const sortedUsers: [Types.ObjectId, Types.ObjectId] =
    currentUser._id.toString() < target._id.toString()
      ? [currentUser._id, target._id]
      : [target._id, currentUser._id];

  const match = await MatchModel.findOneAndUpdate(
    { pairId },
    {
      $setOnInsert: {
        pairId,
        users: sortedUsers,
        status: 'active',
        initiatedBy: currentUser._id,
      },
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    createNotification({
      userId: target._id,
      type: 'mutual_match',
      actorId: currentUser._id,
      matchId: match._id,
      title: 'New mutual match',
      body: `You matched with ${currentUser.basic?.firstName ?? 'a flatmate'}.`,
    }),
    createNotification({
      userId: currentUser._id,
      type: 'mutual_match',
      actorId: target._id,
      matchId: match._id,
      title: 'New mutual match',
      body: `You matched with ${target.basic?.firstName ?? 'a flatmate'}.`,
    }),
  ]);

  return { matched: true, match };
}

export async function getUserMatchOverview(currentUser: UserDocument) {
  const userId = currentUser._id;

  const [matches, outgoingConnects, incomingConnects, blocks] = await Promise.all([
    MatchModel.find({ users: userId, status: 'active' }).sort({ lastMessageAt: -1, updatedAt: -1 }),
    InteractionModel.find({ fromUserId: userId, type: 'connect' }),
    InteractionModel.find({ toUserId: userId, type: 'connect' }),
    InteractionModel.find({
      $or: [
        { fromUserId: userId, type: 'block' },
        { toUserId: userId, type: 'block' },
      ],
    }),
  ]);

  const blockedPairIds = new Set(blocks.map((b) => b.pairId));
  const matchedPairIds = new Set(matches.map((m) => m.pairId));

  const pendingSentIds = outgoingConnects
    .filter((i) => !matchedPairIds.has(i.pairId) && !blockedPairIds.has(i.pairId))
    .map((i) => i.toUserId);

  const incomingIds = incomingConnects
    .filter((i) => !matchedPairIds.has(i.pairId) && !blockedPairIds.has(i.pairId))
    .map((i) => i.fromUserId);

  const otherMatchUserIds = matches.map((m) =>
    m.users[0].equals(userId) ? m.users[1] : m.users[0]
  );

  const allNeededIds = [...otherMatchUserIds, ...pendingSentIds, ...incomingIds];
  const users = await UserModel.find({ _id: { $in: allNeededIds }, isActive: true });
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));
  const selfProfile = toCompatibilityProfile(currentUser);

  const serializedMatches = matches
    .filter((m) => !blockedPairIds.has(m.pairId))
    .map((m) => {
      const otherId = m.users[0].equals(userId) ? m.users[1].toString() : m.users[0].toString();
      const other = userMap.get(otherId);
      if (!other) return null;
      return {
        id: m._id.toString(),
        status: m.status,
        unreadCount: m.unreadBy?.get(userId.toString()) ?? 0,
        lastMessageAt: m.lastMessageAt ?? m.createdAt,
        otherUser: serializePublicCandidate(other),
        compatibility: calculateCompatibility(selfProfile, toCompatibilityProfile(other)),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const serializedIncoming = incomingIds
    .map((id) => userMap.get(id.toString()))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .map((u) => ({
      profile: serializePublicCandidate(u),
      compatibility: calculateCompatibility(selfProfile, toCompatibilityProfile(u)),
    }));

  const serializedPending = pendingSentIds
    .map((id) => userMap.get(id.toString()))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .map((u) => ({
      profile: serializePublicCandidate(u),
      compatibility: calculateCompatibility(selfProfile, toCompatibilityProfile(u)),
    }));

  return {
    matches: serializedMatches,
    incomingInterests: serializedIncoming,
    pendingRequests: serializedPending,
  };
}

export async function getAuthorizedMatch(
  matchId: string,
  userId: Types.ObjectId
): Promise<MatchDocument> {
  if (!Types.ObjectId.isValid(matchId)) {
    throw new AppError(400, 'Invalid match ID', 'INVALID_ID');
  }
  const match = await MatchModel.findById(matchId);
  if (!match) {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }
  const isMember = match.users.some((u) => u.equals(userId));
  if (!isMember) {
    throw new AppError(403, 'You do not have access to this match', 'FORBIDDEN');
  }
  if (match.status !== 'active' || await InteractionModel.exists({ pairId: match.pairId, type: 'block' })) {
    throw new AppError(403, 'This match is no longer active', 'MATCH_INACTIVE');
  }
  return match;
}

export async function blockUser(
  currentUser: UserDocument,
  targetUserId: string
): Promise<void> {
  const target = await assertTargetUserValid(currentUser, targetUserId);
  const pairId = canonicalPairId(currentUser._id.toString(), target._id.toString());

  await Promise.all([
    InteractionModel.findOneAndUpdate(
      { fromUserId: currentUser._id, toUserId: target._id },
      { $set: { pairId, type: 'block' } },
      { upsert: true }
    ),
    MatchModel.updateOne({ pairId }, { $set: { status: 'blocked' } }),
  ]);
}

export async function reportUser(
  currentUser: UserDocument,
  targetUserId: string,
  reason: string,
  details: string
): Promise<void> {
  const target = await assertTargetUserValid(currentUser, targetUserId);
  await ReportModel.create({
    reporterId: currentUser._id,
    reportedUserId: target._id,
    reason,
    details,
  });
}
