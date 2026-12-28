import { Router } from 'express';
import crypto from 'node:crypto';
import { PlaybackToken } from '../models/PlaybackToken.js';
import { User } from '../models/User.js';
import { Video } from '../models/Video.js';
import { findAccessSubscription } from '../services/subscriptions.js';
import { planCoversVideo } from '../lib/subscriptionState.js';
import { isCurrentSession } from '../lib/sessionRules.js';
import { renderPlayerPage, renderMessagePage } from '../services/playerPage.js';
import { env } from '../config/env.js';

const router = Router();

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const PLAYER_SESSION_HOURS = 6;

async function stillAllowed(tokenDoc, video) {
  const user = await User.findById(tokenDoc.userId);
  if (!isCurrentSession(user, tokenDoc.sessionId)) {
    return { ok: false, reason: 'This account is now being used on another device.' };
  }
  if (!video.isFreePreview) {
    const sub = await findAccessSubscription(tokenDoc.userId);
    if (!planCoversVideo(video, sub?.planId)) {
      return { ok: false, reason: 'Your subscription is no longer active.' };
    }
  }
  return { ok: true };
}

function setPlayerHeaders(res, nonce) {
  res.set({
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': [
      "default-src 'none'",
      `script-src 'nonce-${nonce}' https://www.youtube.com https://s.ytimg.com`,
      "style-src 'unsafe-inline'",
      'frame-src https://www.youtube-nocookie.com https://www.youtube.com',
      "connect-src 'self'",
      "img-src 'self' data: https://i.ytimg.com",
      // Only our web app may embed the player.
      `frame-ancestors 'self'${env.webOrigin ? ` ${env.webOrigin}` : ''}`,
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; '),
  });
}

/**
 * One-time player page, loaded in an iframe by the web app. The token is
 * consumed on first load, so a copied player URL is useless.
 */
router.get('/:token', async (req, res, next) => {
  const nonce = crypto.randomBytes(16).toString('base64');
  setPlayerHeaders(res, nonce);
  try {
    // Must be opened inside our app's iframe, not as a top-level page.
    const dest = req.get('sec-fetch-dest');
    if (dest && dest !== 'iframe') {
      return res.status(403).send(renderMessagePage('Open this video from the app.'));
    }

    const now = new Date();
    const heartbeatKey = crypto.randomBytes(32).toString('base64url');
    const tokenDoc = await PlaybackToken.findOneAndUpdate(
      { tokenHash: sha256(req.params.token), usedAt: null, expiresAt: { $gt: now } },
      {
        $set: {
          usedAt: now,
          heartbeatKeyHash: sha256(heartbeatKey),
          expiresAt: new Date(now.getTime() + PLAYER_SESSION_HOURS * 3600 * 1000),
        },
      },
      { new: true },
    );
    if (!tokenDoc) {
      return res.status(410).send(renderMessagePage('This link has expired. Go back and press play again.'));
    }

    const video = await Video.findById(tokenDoc.videoId).select('+youtubeVideoId').lean();
    if (!video || !video.isPublished) {
      return res.status(404).send(renderMessagePage('Video not found.'));
    }
    const check = await stillAllowed(tokenDoc, video);
    if (!check.ok) return res.status(403).send(renderMessagePage(check.reason));

    res.type('html').send(
      renderPlayerPage({ nonce, youtubeVideoId: video.youtubeVideoId, heartbeatKey, title: video.title }),
    );
  } catch (err) {
    next(err);
  }
});

/** Called by the player every 30 seconds; playback stops as soon as it fails. */
router.post('/heartbeat', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const key = req.body?.key;
    if (typeof key !== 'string') return res.status(400).json({ ok: false });
    const tokenDoc = await PlaybackToken.findOne({
      heartbeatKeyHash: sha256(key),
      usedAt: { $ne: null },
      expiresAt: { $gt: new Date() },
    });
    if (!tokenDoc) return res.json({ ok: false, reason: 'Playback session ended. Press play again.' });
    const video = await Video.findById(tokenDoc.videoId).lean();
    if (!video) return res.json({ ok: false, reason: 'Video not found.' });
    res.json(await stillAllowed(tokenDoc, video));
  } catch (err) {
    next(err);
  }
});

export default router;
