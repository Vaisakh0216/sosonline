import Razorpay from 'razorpay';
import { env } from './env.js';

let client = null;

export function razorpay() {
  if (!client) {
    if (!env.razorpay.keyId || !env.razorpay.keySecret) {
      throw new Error('Razorpay keys are not configured');
    }
    client = new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });
  }
  return client;
}
