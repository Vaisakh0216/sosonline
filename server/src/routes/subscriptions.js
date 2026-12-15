import { Router } from 'express';
import mongoose from 'mongoose';
import { requireSession } from '../middleware/auth.js';
import { Plan } from '../models/Plan.js';
import { Subscription } from '../models/Subscription.js';
import { findAccessSubscription } from '../services/subscriptions.js';
import { nextSubscriptionState, subscriptionGrantsAccess } from '../lib/subscriptionState.js';
import { verifySubscriptionPaymentSignature } from '../lib/razorpaySignature.js';
import { HttpError } from '../lib/httpError.js';
import { razorpay } from '../config/razorpay.js';
import { env } from '../config/env.js';

const router = Router();

function publicSub(sub, plan) {
  if (!sub) return null;
  return {
    id: sub._id,
    status: sub.status,
    plan: plan ? { id: plan._id, planName: plan.planName } : { id: sub.planId },
    startDate: sub.startDate,
    expiresAt: sub.expiresAt,
    graceUntil: sub.graceUntil,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    hasAccess: subscriptionGrantsAccess(sub),
  };
}

router.post('/create', requireSession, async (req, res, next) => {
  try {
    if (env.requirePhone && !req.firebase.phone_number) {
      throw new HttpError(
        403,
        'PHONE_REQUIRED',
        'Verify your phone number before subscribing. One phone number can hold one subscription.',
      );
    }
    const { planId } = req.body || {};
    if (!mongoose.isValidObjectId(planId)) throw new HttpError(400, 'BAD_PLAN', 'Choose a plan');
    const plan = await Plan.findOne({ _id: planId, status: 'active' });
    if (!plan) throw new HttpError(404, 'BAD_PLAN', 'Plan not found');

    if (await findAccessSubscription(req.user._id)) {
      throw new HttpError(409, 'ALREADY_SUBSCRIBED', 'You already have an active subscription.');
    }

    const rzSub = await razorpay().subscriptions.create({
      plan_id: plan.razorpayPlanId,
      total_count: Math.max(1, Math.round(3650 / plan.durationDays)), // up to ~10 years of renewals
      customer_notify: 1,
      // Binds the payment to this account; the webhook checks it.
      notes: { userId: String(req.user._id), firebaseUid: req.user.firebaseUid },
    });

    await Subscription.create({
      userId: req.user._id,
      planId: plan._id,
      paymentSubscriptionId: rzSub.id,
      status: 'created',
    });

    res.json({
      razorpayKeyId: env.razorpay.keyId,
      razorpaySubscriptionId: rzSub.id,
      plan: { planName: plan.planName, price: plan.price, currency: plan.currency },
      prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Called by the web app right after Razorpay Checkout succeeds. Verifies the
 * checkout signature, then reads the subscription from Razorpay so access
 * starts without waiting for the webhook. The webhook stays the source of truth.
 */
router.post('/verify', requireSession, async (req, res, next) => {
  try {
    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = req.body || {};
    const ok = verifySubscriptionPaymentSignature(
      { paymentId: razorpay_payment_id, subscriptionId: razorpay_subscription_id, signature: razorpay_signature },
      env.razorpay.keySecret,
    );
    if (!ok) throw new HttpError(400, 'BAD_SIGNATURE', 'Payment could not be verified');

    const sub = await Subscription.findOne({ paymentSubscriptionId: razorpay_subscription_id, userId: req.user._id });
    if (!sub) throw new HttpError(404, 'NOT_FOUND', 'Subscription not found');

    const entity = await razorpay().subscriptions.fetch(razorpay_subscription_id);
    if (entity.status === 'active' || entity.status === 'authenticated') {
      const update = nextSubscriptionState({
        current: sub,
        event: 'subscription.activated',
        entity,
        graceDays: env.gracePeriodDays,
      });
      // `authenticated` has no current_end yet; the activated/charged webhook fills it in.
      if (update.expiresAt) {
        Object.assign(sub, update, { lastEventAt: new Date() });
        await sub.save();
      }
    }
    const plan = await Plan.findById(sub.planId);
    res.json({ subscription: publicSub(sub, plan) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireSession, async (req, res, next) => {
  try {
    const sub =
      (await findAccessSubscription(req.user._id)) ||
      (await Subscription.findOne({ userId: req.user._id, status: { $ne: 'created' } }).sort({ createdAt: -1 }));
    const plan = sub ? await Plan.findById(sub.planId) : null;
    res.json({ subscription: publicSub(sub, plan) });
  } catch (err) {
    next(err);
  }
});

router.post('/cancel', requireSession, async (req, res, next) => {
  try {
    const sub = await findAccessSubscription(req.user._id);
    if (!sub) throw new HttpError(404, 'NOT_FOUND', 'No active subscription');
    // Cancel at the end of the paid period, so access continues until expiresAt.
    await razorpay().subscriptions.cancel(sub.paymentSubscriptionId, true);
    sub.cancelAtPeriodEnd = true;
    await sub.save();
    const plan = await Plan.findById(sub.planId);
    res.json({ subscription: publicSub(sub, plan) });
  } catch (err) {
    next(err);
  }
});

export default router;
