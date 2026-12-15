import mongoose from 'mongoose';

export const SUBSCRIPTION_STATUSES = [
  'created', // Razorpay subscription created, waiting for first payment
  'active',
  'past_due', // renewal failed, inside grace period
  'cancelled', // cancelled, still usable until expiresAt
  'expired',
];

const subscriptionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
    paymentSubscriptionId: { type: String, required: true, unique: true },
    status: { type: String, enum: SUBSCRIPTION_STATUSES, default: 'created' },
    startDate: Date,
    expiresAt: Date,
    graceUntil: Date,
    cancelAtPeriodEnd: { type: Boolean, default: false },
    lastEventAt: Date,
  },
  { timestamps: true },
);

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
