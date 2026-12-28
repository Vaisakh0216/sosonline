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
  // Extra origin allowed to embed the player, only needed when the web app is
  // served from a different origin than this API (e.g. `next dev` on :3000).
  webOrigin: process.env.WEB_ORIGIN || '',
  // Folder with the static web build (Next.js `output: 'export'`), served by this server.
  webDist: process.env.WEB_DIST || new URL('../../../web/out', import.meta.url).pathname,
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
