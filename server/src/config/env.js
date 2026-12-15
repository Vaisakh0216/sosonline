import 'dotenv/config';

function num(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error(`${name} must be a number`);
  return n;
}

export const env = {
  port: num('PORT', 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/sosonline',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  apiPublicUrl: process.env.API_PUBLIC_URL || 'http://localhost:4000',
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:3000',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  maxNewDevicesPer30Days: num('MAX_NEW_DEVICES_PER_30_DAYS', 2),
  requirePhone: (process.env.REQUIRE_PHONE ?? 'true') !== 'false',
  gracePeriodDays: num('GRACE_PERIOD_DAYS', 3),
  playbackTokenTtlSeconds: num('PLAYBACK_TOKEN_TTL_SECONDS', 60),
};
