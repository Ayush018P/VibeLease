import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { LivingAgreementFields } from '@vibelease/shared';

export type AgreementStatus = 'draft' | 'proposed' | 'counter_proposed' | 'accepted';

export interface AgreementApproval {
  userId: Types.ObjectId;
  version: number;
  acceptedAt: Date;
}

export interface AgreementDocument extends Document {
  _id: Types.ObjectId;
  matchId: Types.ObjectId;
  version: number;
  status: AgreementStatus;
  proposedBy?: Types.ObjectId;
  fields: LivingAgreementFields;
  approvals: AgreementApproval[];
  createdAt: Date;
  updatedAt: Date;
}

const approvalSchema = new Schema<AgreementApproval>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    version: { type: Number, required: true },
    acceptedAt: { type: Date, required: true },
  },
  { _id: false }
);

const agreementSchema = new Schema<AgreementDocument>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true, unique: true },
    version: { type: Number, required: true, default: 1 },
    status: {
      type: String,
      enum: ['draft', 'proposed', 'counter_proposed', 'accepted'],
      default: 'draft',
    },
    proposedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    fields: {
      rentPaymentDate: { type: String, required: true },
      utilityBillSplit: { type: String, required: true },
      cleaningSchedule: { type: String, required: true },
      guestExpectations: { type: String, required: true },
      quietHours: { type: String, required: true },
      sharedGroceries: { type: String, required: true },
      noticePeriod: { type: String, required: true },
      securityDepositTerms: { type: String, required: true },
      additionalNotes: { type: String, default: '' },
    },
    approvals: { type: [approvalSchema], default: [] },
  },
  { timestamps: true }
);

export const AgreementModel = mongoose.model<AgreementDocument>('Agreement', agreementSchema);

