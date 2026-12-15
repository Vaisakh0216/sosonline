import { Subscription } from '../models/Subscription.js';
import { subscriptionGrantsAccess } from '../lib/subscriptionState.js';

/** The user's subscription that currently grants access, if any. */
export async function findAccessSubscription(userId, now = new Date()) {
  const subs = await Subscription.find({
    userId,
    status: { $in: ['active', 'past_due', 'cancelled'] },
  }).sort({ expiresAt: -1 });
  return subs.find((s) => subscriptionGrantsAccess(s, now)) || null;
}
