import { Router } from 'express';
import { z } from 'zod';
import { livingAgreementFieldsSchema } from '@vibelease/shared';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import { getAuthorizedMatch } from '../matches/matches.service.js';
import { createNotification } from '../notifications/notification.model.js';
import { AgreementModel, type AgreementDocument } from './agreement.model.js';

const upsertAgreementSchema = z.object({
  expectedVersion: z.number().int().min(0).optional(),
  submitProposal: z.boolean().default(false),
  fields: livingAgreementFieldsSchema,
});

const acceptAgreementSchema = z.object({
  expectedVersion: z.number().int().min(1),
});

export const agreementsRouter = Router();

agreementsRouter.get('/:matchId', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const agreement = await AgreementModel.findOne({ matchId: match._id });
    res.json({ agreement: agreement ? serializeAgreement(agreement) : null });
  } catch (err) {
    next(err);
  }
});

agreementsRouter.put('/:matchId', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const { expectedVersion, submitProposal, fields } = upsertAgreementSchema.parse(req.body);
    const userId = req.user!._id;

    const existing = await AgreementModel.findOne({ matchId: match._id });
    if (!existing) {
      const status = submitProposal ? 'proposed' : 'draft';
      const created = await AgreementModel.create({
        matchId: match._id,
        version: 1,
        status,
        proposedBy: userId,
        fields,
        approvals: submitProposal ? [{ userId, version: 1, acceptedAt: new Date() }] : [],
      });
      res.status(201).json({ agreement: serializeAgreement(created) });
      return;
    }

    if (expectedVersion === undefined || expectedVersion !== existing.version) {
      throw new AppError(
        409,
        'Agreement was updated by your match. Reload the latest version before editing.',
        'VERSION_CONFLICT'
      );
    }

    const nextVersion = existing.version + 1;
    const nextStatus = submitProposal
      ? existing.status === 'draft'
        ? 'proposed'
        : 'counter_proposed'
      : 'draft';

    // Atomic optimistic concurrency update; editing invalidates all earlier approvals
    const updated = await AgreementModel.findOneAndUpdate(
      { _id: existing._id, version: expectedVersion },
      {
        $set: {
          version: nextVersion,
          status: nextStatus,
          proposedBy: userId,
          fields,
          approvals: submitProposal ? [{ userId, version: nextVersion, acceptedAt: new Date() }] : [],
        },
      },
      { new: true }
    );

    if (!updated) {
      throw new AppError(409, 'Concurrent agreement update detected', 'VERSION_CONFLICT');
    }

    const io = req.app.get('io');
    const otherId = match.users[0].equals(userId) ? match.users[1] : match.users[0];
    if (submitProposal) {
      await createNotification({
        userId: otherId,
        type: nextStatus === 'proposed' ? 'agreement_proposed' : 'agreement_counter_proposed',
        actorId: userId,
        matchId: match._id,
        title:
          nextStatus === 'proposed'
            ? 'New living agreement proposal'
            : 'Agreement counter-proposal',
        body: `${req.user!.basic?.firstName ?? 'Your match'} ${
          nextStatus === 'proposed' ? 'proposed' : 'updated'
        } v${nextVersion} of your household agreement.`,
      });
      io?.to(`match:${match._id.toString()}`).emit('new_notification');
    }

    res.json({ agreement: serializeAgreement(updated) });
  } catch (err) {
    next(err);
  }
});

agreementsRouter.post('/:matchId/accept', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const { expectedVersion } = acceptAgreementSchema.parse(req.body);
    const userId = req.user!._id;

    const otherId = match.users[0].equals(userId) ? match.users[1] : match.users[0];
    const approvedIds = {
      $map: {
        input: {
          $filter: {
            input: '$approvals',
            as: 'approval',
            cond: { $eq: ['$$approval.version', expectedVersion] },
          },
        },
        as: 'approval',
        in: '$$approval.userId',
      },
    };
    const alreadyApproved = { $in: [userId, approvedIds] };
    const otherApproved = { $in: [otherId, approvedIds] };

    // Skip unchanged retries, but repair pending versions with both approvals.
    const agreement = await AgreementModel.findOneAndUpdate(
      {
        matchId: match._id,
        version: expectedVersion,
        status: { $in: ['proposed', 'counter_proposed'] },
        $expr: { $or: [{ $not: [alreadyApproved] }, otherApproved] },
      },
      [
        {
          $set: {
            approvals: {
              $cond: [
                alreadyApproved,
                '$approvals',
                {
                  $concatArrays: [
                    '$approvals',
                    [{ userId, version: expectedVersion, acceptedAt: '$$NOW' }],
                  ],
                },
              ],
            },
            // This write guarantees the caller's approval for this version.
            status: { $cond: [otherApproved, 'accepted', '$status'] },
          },
        },
      ],
      { new: true }
    );

    if (!agreement) {
      const current = await AgreementModel.findOne({ matchId: match._id });
      if (!current) {
        throw new AppError(404, 'No agreement exists for this match yet', 'NOT_FOUND');
      }
      if (current.version !== expectedVersion) {
        throw new AppError(
          409,
          'A newer version of this agreement exists. Please review it before accepting.',
          'VERSION_CONFLICT'
        );
      }
      if (current.status === 'draft') {
        throw new AppError(400, 'Draft agreements must be proposed before acceptance', 'INVALID_STATE');
      }
      res.json({ agreement: serializeAgreement(current) });
      return;
    }

    // Only the request that transitioned a pending version can notify.
    if (agreement.status === 'accepted') {
      await createNotification({
        userId: otherId,
        type: 'agreement_accepted',
        actorId: userId,
        matchId: match._id,
        title: 'Living agreement accepted',
        body: `Both of you accepted v${expectedVersion} of your shared living agreement.`,
      });
    }

    res.json({ agreement: serializeAgreement(agreement) });
  } catch (err) {
    next(err);
  }
});

function serializeAgreement(doc: AgreementDocument) {
  return {
    id: doc._id.toString(),
    matchId: doc.matchId.toString(),
    version: doc.version,
    status: doc.status,
    proposedBy: doc.proposedBy?.toString() ?? null,
    fields: doc.fields,
    approvals: doc.approvals.map((a) => ({
      userId: a.userId.toString(),
      version: a.version,
      acceptedAt: a.acceptedAt,
    })),
    updatedAt: doc.updatedAt,
  };
}
