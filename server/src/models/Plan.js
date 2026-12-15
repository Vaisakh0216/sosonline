import mongoose from 'mongoose';

const planSchema = new mongoose.Schema(
  {
    planName: { type: String, required: true },
    description: String,
    price: { type: Number, required: true }, // in paise
    currency: { type: String, default: 'INR' },
    durationDays: { type: Number, required: true },
    razorpayPlanId: { type: String, required: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true },
);

export const Plan = mongoose.model('Plan', planSchema);
