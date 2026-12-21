import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type NotificationType =
  | 'connection_request'
  | 'mutual_match'
  | 'new_message'
  | 'agreement_proposed'
  | 'agreement_counter_proposed'
  | 'agreement_accepted';

export interface NotificationDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  type: NotificationType;
  actorId?: Types.ObjectId;
  matchId?: Types.ObjectId;
  title: string;
  body: string;
  read: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<NotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'connection_request',
        'mutual_match',
        'new_message',
        'agreement_proposed',
        'agreement_counter_proposed',
        'agreement_accepted',
      ],
      required: true,
    },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    matchId: { type: Schema.Types.ObjectId, ref: 'Match' },
    title: { type: String, required: true, maxlength: 140 },
    body: { type: String, required: true, maxlength: 300 },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<NotificationDocument>(
  'Notification',
  notificationSchema
);

export async function createNotification(params: {
  userId: Types.ObjectId;
  type: NotificationType;
  actorId?: Types.ObjectId;
  matchId?: Types.ObjectId;
  title: string;
  body: string;
}): Promise<NotificationDocument> {
  return NotificationModel.create(params);
}

