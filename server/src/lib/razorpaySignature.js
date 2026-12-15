import crypto from 'node:crypto';

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** Webhook: HMAC-SHA256 of the raw request body with the webhook secret. */
export function verifyWebhookSignature(rawBody, signature, secret) {
  if (!secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Checkout success: HMAC-SHA256 of "payment_id|subscription_id" with the key secret. */
export function verifySubscriptionPaymentSignature({ paymentId, subscriptionId, signature }, keySecret) {
  if (!keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest('hex');
  return safeEqualHex(expected, signature);
}
