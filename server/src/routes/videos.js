import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { requireSession } from '../middleware/auth.js';
import { Video } from '../models/Video.js';
import { PlaybackToken } from '../models/PlaybackToken.js';
import { findAccessSubscription } from '../services/subscriptions.js';
import { planCoversVideo } from '../lib/subscriptionState.js';
import { HttpError } from '../lib/httpError.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', requireSession, async (req, res, next) => {
  try {
    const [videos, sub] = await Promise.all([
      Video.find({ isPublished: true }).sort({ createdAt: -1 }).lean(),
      findAccessSubscription(req.user._id),
    ]);
    res.json({
      videos: videos.map((v) => ({
        id: v._id,
        title: v.title,
        description: v.description,
        thumbnailUrl: v.thumbnailUrl,
        isFreePreview: v.isFreePreview,
        locked: !planCoversVideo(v, sub?.planId),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Check access and hand out a one-time player URL. The YouTube id is never
 * returned here; the browser only ever sees an opaque, single-use token that
 * expires in PLAYBACK_TOKEN_TTL_SECONDS.
 */
router.get('/:id/access', requireSession, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'NOT_FOUND', 'Video not found');
    const video = await Video.findOne({ _id: req.params.id, isPublished: true }).lean();
    if (!video) throw new HttpError(404, 'NOT_FOUND', 'Video not found');

    const sub = await findAccessSubscription(req.user._id);
    if (!planCoversVideo(video, sub?.planId)) {
      throw new HttpError(
        403,
        sub ? 'PLAN_NOT_ELIGIBLE' : 'SUBSCRIPTION_REQUIRED',
        sub ? 'Your plan does not include this video.' : 'Subscribe to watch this video.',
      );
    }

    const token = crypto.randomBytes(32).toString('base64url');
    await PlaybackToken.create({
      tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
      userId: req.user._id,
      sessionId: req.user.activeSession.sessionId,
      videoId: video._id,
      expiresAt: new Date(Date.now() + env.playbackTokenTtlSeconds * 1000),
    });

    res.set('Cache-Control', 'no-store');
    // Path on this API; the web app prefixes its API base URL.
    res.json({ playerPath: `/player/${token}` });
  } catch (err) {
    next(err);
  }
});

export default router;
