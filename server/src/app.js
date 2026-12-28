import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import planRoutes from './routes/plans.js';
import videoRoutes from './routes/videos.js';
import subscriptionRoutes from './routes/subscriptions.js';
import webhookRoutes from './routes/webhooks.js';
import adminRoutes from './routes/admin.js';
import playerRoutes from './routes/player.js';
import { notFound, errorHandler } from './middleware/error.js';

function apiRouter() {
  const api = express.Router();

  // Webhooks need the raw body, so they're mounted before express.json().
  api.use('/webhooks', webhookRoutes);

  // The player sets its own CSP (frame-ancestors) so only our site can embed it.
  api.use('/player', express.json({ limit: '4kb' }), rateLimit({ windowMs: 60_000, limit: 120 }), playerRoutes);

  api.use(
    cors({
      origin: env.corsOrigins,
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Session-Id'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    }),
  );
  api.use(express.json({ limit: '100kb' }));
  api.use(rateLimit({ windowMs: 60_000, limit: 300 }));

  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use('/auth', rateLimit({ windowMs: 60_000, limit: 20 }), authRoutes);
  api.use('/plans', planRoutes);
  api.use('/videos', videoRoutes);
  api.use('/subscriptions', subscriptionRoutes);
  api.use('/admin', adminRoutes);
  api.use(notFound);
  return api;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      // The web app loads Firebase, reCAPTCHA and Razorpay scripts; the player page sets its own CSP.
      contentSecurityPolicy: false,
      // Google sign-in uses a popup that must be able to report back.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      // Lets the API serve the player page that our own site frames.
      frameguard: { action: 'sameorigin' },
    }),
  );

  app.use('/api', (req, res, next) => {
    // The player page sets its own headers; don't let helmet's frameguard block the iframe.
    if (req.path.startsWith('/player/')) res.removeHeader('X-Frame-Options');
    next();
  }, apiRouter());

  // Static web app (Next.js export). Every page is a folder with index.html.
  if (fs.existsSync(env.webDist)) {
    app.use(express.static(env.webDist, { extensions: ['html'], maxAge: '1h', index: 'index.html' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.status(404).sendFile(path.join(env.webDist, '404.html'), (err) => err && next());
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
