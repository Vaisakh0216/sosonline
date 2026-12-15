import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyWebhookSignature, verifySubscriptionPaymentSignature } from '../src/lib/razorpaySignature.js';
import { parseYouTubeId } from '../src/lib/youtube.js';

test('webhook signature', () => {
  const body = Buffer.from('{"event":"subscription.charged"}');
  const sig = crypto.createHmac('sha256', 'whsec').update(body).digest('hex');
  assert.equal(verifyWebhookSignature(body, sig, 'whsec'), true);
  assert.equal(verifyWebhookSignature(body, sig, 'other'), false);
  assert.equal(verifyWebhookSignature(body, undefined, 'whsec'), false);
  assert.equal(verifyWebhookSignature(body, sig, ''), false);
});

test('checkout signature', () => {
  const sig = crypto.createHmac('sha256', 'key').update('pay_1|sub_1').digest('hex');
  assert.equal(verifySubscriptionPaymentSignature({ paymentId: 'pay_1', subscriptionId: 'sub_1', signature: sig }, 'key'), true);
  assert.equal(verifySubscriptionPaymentSignature({ paymentId: 'pay_2', subscriptionId: 'sub_1', signature: sig }, 'key'), false);
});

test('YouTube id parsing', () => {
  assert.equal(parseYouTubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ?si=x'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(parseYouTubeId('https://evil.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(parseYouTubeId('nope'), null);
});
