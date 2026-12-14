import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    actorName: {
      type: String,
      required: true,
      trim: true,
    },
    actorEmail: {
      type: String,
      default: 'system@adminhub.io',
      trim: true,
    },
    action: {
      type: String,
      enum: ['create', 'update', 'delete', 'bulk_update', 'export', 'login'],
      required: true,
    },
    resource: {
      type: String,
      enum: ['user', 'product', 'order', 'report', 'auth'],
      required: true,
    },
    targetId: {
      type: String,
      default: '',
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
