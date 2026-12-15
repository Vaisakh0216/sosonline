import mongoose from 'mongoose';

// Razorpay can deliver the same event more than once; this keeps handling idempotent.
const webhookEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    event: String,
  },
  { timestamps: true },
);

export const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema);
