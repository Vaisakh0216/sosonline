import express, { Router } from 'express';
import { Subscription } from '../models/Subscription.js';
import { WebhookEvent } from '../models/WebhookEvent.js';
import { verifyWebhookSignature } from '../lib/razorpaySignature.js';
import { nextSubscriptionState } from '../lib/subscriptionState.js';
import { env } from '../config/env.js';

const router = Router();

// The signature is over the exact bytes Razorpay sent, so read the raw body.
router.post('/payment', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res, next) => {
  let recordedEventId = null;
  try {
    const raw = req.body;
    const signature = req.get('x-razorpay-signature');
    if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, signature, env.razorpay.webhookSecret)) {
      return res.status(400).json({ ok: false });
    }

    const payload = JSON.parse(raw.toString('utf8'));
    const event = payload.event;
    const eventId = req.get('x-razorpay-event-id') || `${event}:${payload.created_at}:${payload.payload?.subscription?.entity?.id}`;

    try {
      await WebhookEvent.create({ eventId, event });
      recordedEventId = eventId;
    } catch (e) {
      if (e?.code === 11000) return res.json({ ok: true, duplicate: true });
      throw e;
    }

    const entity = payload.payload?.subscription?.entity;
    if (!entity?.id) return res.json({ ok: true, ignored: true });

    const sub = await Subscription.findOne({ paymentSubscriptionId: entity.id });
    if (!sub) return res.json({ ok: true, ignored: true });
    if (entity.notes?.userId && entity.notes.userId !== String(sub.userId)) {
      console.warn('Webhook user mismatch for', entity.id);
      return res.json({ ok: true, ignored: true });
    }

    const update = nextSubscriptionState({
      current: sub,
      event,
      entity,
      graceDays: env.gracePeriodDays,
    });
    if (update) {
      if (event === 'subscription.cancelled' || event === 'subscription.completed') update.cancelAtPeriodEnd = true;
      Object.assign(sub, update, { lastEventAt: new Date() });
      await sub.save();
    }
    res.json({ ok: true });
  } catch (err) {
    // Remove the dedupe record so Razorpay's retry gets processed.
    if (recordedEventId) await WebhookEvent.deleteOne({ eventId: recordedEventId }).catch(() => {});
    next(err);
  }
});

export default router;
