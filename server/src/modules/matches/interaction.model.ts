import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type InteractionType = 'connect' | 'pass' | 'block';

export interface InteractionDocument extends Document {
  _id: Types.ObjectId;
  fromUserId: Types.ObjectId;
  toUserId: Types.ObjectId;
  pairId: string;
  type: InteractionType;
  createdAt: Date;
  updatedAt: Date;
}

const interactionSchema = new Schema<InteractionDocument>(
  {
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    toUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    pairId: { type: String, required: true, index: true },
    type: { type: String, enum: ['connect', 'pass', 'block'], required: true },
  },
  { timestamps: true }
);

interactionSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });
interactionSchema.index({ toUserId: 1, type: 1 });

export const InteractionModel = mongoose.model<InteractionDocument>('Interaction', interactionSchema);

