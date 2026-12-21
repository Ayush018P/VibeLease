import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ReportDocument extends Document {
  _id: Types.ObjectId;
  reporterId: Types.ObjectId;
  reportedUserId: Types.ObjectId;
  reason: string;
  details: string;
  createdAt: Date;
}

const reportSchema = new Schema<ReportDocument>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true, maxlength: 100 },
    details: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

reportSchema.index({ reporterId: 1, reportedUserId: 1 });

export const ReportModel = mongoose.model<ReportDocument>('Report', reportSchema);

