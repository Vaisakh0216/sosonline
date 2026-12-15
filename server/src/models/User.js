import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true },
    label: String, // user agent summary, shown on the account page
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    // Identity comes only from a verified Firebase ID token.
    firebaseUid: { type: String, required: true, unique: true, index: true },
    name: String,
    email: { type: String, lowercase: true, trim: true },
    phone: String,
    role: { type: String, enum: ['user', 'admin'], default: 'user' },

    // Exactly one active session per account. A new sign-in replaces it,
    // and every request from the old device is then rejected.
    activeSession: {
      sessionId: String,
      deviceId: String,
      startedAt: Date,
      lastSeenAt: Date,
    },
    devices: { type: [deviceSchema], default: [] },
  },
  { timestamps: true },
);

// A phone number can back only one account, so a subscription can't be
// spread across accounts that share a phone.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

export const User = mongoose.model('User', userSchema);
