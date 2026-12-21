import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface MessageDocument extends Document {
  _id: Types.ObjectId;
  matchId: Types.ObjectId;
  senderId: Types.ObjectId;
  body: string;
  createdAt: Date;
}

const messageSchema = new Schema<MessageDocument>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

messageSchema.index({ matchId: 1, createdAt: -1 });

export const MessageModel = mongoose.model<MessageDocument>('Message', messageSchema);

