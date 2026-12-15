import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSubscriptionState, subscriptionGrantsAccess, planCoversVideo } from '../src/lib/subscriptionState.js';

const now = new Date('2026-12-15T00:00:00Z');
const unix = (d) => Math.floor(d.getTime() / 1000);
const plusDays = (n) => new Date(now.getTime() + n * 86400000);

test('activation sets expiry from the Razorpay period end', () => {
  const u = nextSubscriptionState({
    current: {},
    event: 'subscription.activated',
    entity: { current_start: unix(now), current_end: unix(plusDays(30)) },
    now,
    graceDays: 3,
  });
  assert.equal(u.status, 'active');
  assert.equal(u.expiresAt.getTime(), plusDays(30).getTime());
});

test('renewal extends expiry and never moves it backwards', () => {
  const current = { expiresAt: plusDays(60), startDate: now };
  const u = nextSubscriptionState({ current, event: 'subscription.charged', entity: { current_end: unix(plusDays(30)) }, now, graceDays: 3 });
  assert.equal(u.expiresAt.getTime(), plusDays(60).getTime());
});

test('failed renewal gives a grace period', () => {
  const u = nextSubscriptionState({ current: { expiresAt: plusDays(-1) }, event: 'subscription.pending', entity: {}, now, graceDays: 3 });
  assert.equal(u.status, 'past_due');
  assert.equal(u.graceUntil.getTime(), plusDays(3).getTime());
});

test('access rules per status', () => {
  assert.equal(subscriptionGrantsAccess({ status: 'active', expiresAt: plusDays(1) }, now), true);
  assert.equal(subscriptionGrantsAccess({ status: 'active', expiresAt: plusDays(-1) }, now), false);
  assert.equal(subscriptionGrantsAccess({ status: 'cancelled', expiresAt: plusDays(5) }, now), true);
  assert.equal(subscriptionGrantsAccess({ status: 'past_due', expiresAt: plusDays(-1), graceUntil: plusDays(2) }, now), true);
  assert.equal(subscriptionGrantsAccess({ status: 'expired', expiresAt: plusDays(5) }, now), false);
  assert.equal(subscriptionGrantsAccess({ status: 'created' }, now), false);
});

test('plan eligibility', () => {
  assert.equal(planCoversVideo({ isFreePreview: true }, null), true);
  assert.equal(planCoversVideo({ allowedPlans: [] }, null), false);
  assert.equal(planCoversVideo({ allowedPlans: [] }, 'p1'), true);
  assert.equal(planCoversVideo({ allowedPlans: ['p1'] }, 'p2'), false);
  assert.equal(planCoversVideo({ allowedPlans: ['p1'] }, 'p1'), true);
});
