import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface RuleResponse {
  userId: Types.ObjectId;
  topic: string;
  stance: 'agree' | 'discuss' | 'prefer_alternative';
  note: string;
  updatedAt: Date;
}

export interface MatchDocument extends Document {
  _id: Types.ObjectId;
  pairId: string;
  users: [Types.ObjectId, Types.ObjectId];
  status: 'active' | 'unmatched' | 'blocked';
  initiatedBy: Types.ObjectId;
  ruleResponses: RuleResponse[];
  unreadBy: Map<string, number>;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ruleResponseSchema = new Schema<RuleResponse>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: String, required: true, trim: true, maxlength: 120 },
    stance: { type: String, enum: ['agree', 'discuss', 'prefer_alternative'], required: true },
    note: { type: String, default: '', trim: true, maxlength: 300 },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const matchSchema = new Schema<MatchDocument>(
  {
    pairId: { type: String, required: true, unique: true },
    users: [{ type: Schema.Types.ObjectId, ref: 'User', required: true }],
    status: { type: String, enum: ['active', 'unmatched', 'blocked'], default: 'active', index: true },
    initiatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ruleResponses: { type: [ruleResponseSchema], default: [] },
    unreadBy: { type: Map, of: Number, default: {} },
    lastMessageAt: { type: Date },
  },
  { timestamps: true }
);

matchSchema.index({ users: 1, status: 1 });

export const MatchModel = mongoose.model<MatchDocument>('Match', matchSchema);

