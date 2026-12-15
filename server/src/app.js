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

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Webhooks need the raw body, so they're mounted before express.json().
  app.use('/webhooks', webhookRoutes);

  // The player sets its own CSP (frame-ancestors) so it can be embedded by the web app.
  app.use('/player', express.json({ limit: '4kb' }), rateLimit({ windowMs: 60_000, limit: 120 }), playerRoutes);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Session-Id'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300 }));

  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/auth', rateLimit({ windowMs: 60_000, limit: 20 }), authRoutes);
  app.use('/plans', planRoutes);
  app.use('/videos', videoRoutes);
  app.use('/subscriptions', subscriptionRoutes);
  app.use('/admin', adminRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
