import mongoose from 'mongoose';

const videoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: String,
    thumbnailUrl: String,
    // Never sent to the browser in API responses. Only the one-time player page uses it.
    youtubeVideoId: { type: String, required: true, select: false },
    allowedPlans: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Plan' }],
    isFreePreview: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Video = mongoose.model('Video', videoSchema);
