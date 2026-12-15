import mongoose from 'mongoose';

const playbackTokenSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sessionId: { type: String, required: true },
  videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  usedAt: Date,
  heartbeatKeyHash: { type: String, index: true, sparse: true },
  expiresAt: { type: Date, required: true },
});

// Mongo removes expired tokens on its own.
playbackTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PlaybackToken = mongoose.model('PlaybackToken', playbackTokenSchema);
