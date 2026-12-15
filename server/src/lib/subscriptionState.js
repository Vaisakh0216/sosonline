// Pure subscription lifecycle rules, driven by Razorpay subscription webhooks.

const DAY_MS = 24 * 60 * 60 * 1000;

const fromUnix = (s) => (s ? new Date(s * 1000) : undefined);

/**
 * Return the field updates to apply to a Subscription document for a
 * Razorpay event. `entity` is payload.subscription.entity from the webhook.
 * Returns null for events that don't change access.
 */
export function nextSubscriptionState({ current, event, entity, now = new Date(), graceDays }) {
  const periodEnd = fromUnix(entity?.current_end);
  const periodStart = fromUnix(entity?.current_start);

  switch (event) {
    case 'subscription.activated':
    case 'subscription.charged':
    case 'subscription.resumed': {
      // Never move expiry backwards if events arrive out of order.
      const expiresAt =
        current?.expiresAt && periodEnd && current.expiresAt > periodEnd ? current.expiresAt : periodEnd;
      return {
        status: 'active',
        startDate: current?.startDate || periodStart || now,
        expiresAt,
        graceUntil: null,
      };
    }
    case 'subscription.pending': {
      // A renewal charge failed; Razorpay will retry. Keep access for a grace period.
      const base = current?.expiresAt && current.expiresAt > now ? current.expiresAt : now;
      return { status: 'past_due', graceUntil: new Date(base.getTime() + graceDays * DAY_MS) };
    }
    case 'subscription.halted':
    case 'subscription.paused':
      return { status: 'expired', graceUntil: null };
    case 'subscription.cancelled':
    case 'subscription.completed':
      // Access continues until the end of the period already paid for.
      return { status: 'cancelled', graceUntil: null };
    default:
      return null;
  }
}

/** Whether a subscription currently grants access. */
export function subscriptionGrantsAccess(sub, now = new Date()) {
  if (!sub) return false;
  const t = now.getTime();
  const before = (d) => Boolean(d) && t < new Date(d).getTime();
  switch (sub.status) {
    case 'active':
    case 'cancelled':
      return before(sub.expiresAt);
    case 'past_due':
      return before(sub.graceUntil) || before(sub.expiresAt);
    default:
      return false;
  }
}

/** Whether a video is covered by a plan. Free previews are open to any signed-in user. */
export function planCoversVideo(video, planId) {
  if (video.isFreePreview) return true;
  if (!planId) return false;
  const allowed = video.allowedPlans || [];
  if (allowed.length === 0) return true; // no restriction means every paid plan
  return allowed.some((p) => String(p) === String(planId));
}
