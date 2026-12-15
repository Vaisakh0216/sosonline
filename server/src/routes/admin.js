import { Router } from 'express';
import mongoose from 'mongoose';
import { requireSession, requireAdmin } from '../middleware/auth.js';
import { Video } from '../models/Video.js';
import { Plan } from '../models/Plan.js';
import { parseYouTubeId } from '../lib/youtube.js';
import { HttpError } from '../lib/httpError.js';
import { razorpay } from '../config/razorpay.js';

const router = Router();
router.use(requireSession, requireAdmin);

function pickVideo(body) {
  const out = {};
  for (const k of ['title', 'description', 'thumbnailUrl']) if (body[k] !== undefined) out[k] = String(body[k]);
  for (const k of ['isPublished', 'isFreePreview']) if (body[k] !== undefined) out[k] = Boolean(body[k]);
  if (body.allowedPlans !== undefined) {
    if (!Array.isArray(body.allowedPlans) || !body.allowedPlans.every((p) => mongoose.isValidObjectId(p))) {
      throw new HttpError(400, 'BAD_PLANS', 'allowedPlans must be a list of plan ids');
    }
    out.allowedPlans = body.allowedPlans;
  }
  if (body.youtube !== undefined) {
    const id = parseYouTubeId(body.youtube);
    if (!id) throw new HttpError(400, 'BAD_YOUTUBE', 'Enter a YouTube link or video id');
    out.youtubeVideoId = id;
    if (!out.thumbnailUrl && !body.thumbnailUrl) out.thumbnailUrl = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  }
  return out;
}

router.get('/videos', async (_req, res, next) => {
  try {
    res.json({ videos: await Video.find().sort({ createdAt: -1 }).lean() });
  } catch (err) {
    next(err);
  }
});

router.post('/videos', async (req, res, next) => {
  try {
    const data = pickVideo(req.body || {});
    if (!data.title || !data.youtubeVideoId) throw new HttpError(400, 'BAD_VIDEO', 'Title and YouTube link are required');
    const video = await Video.create(data);
    res.status(201).json({ video: { ...video.toObject(), youtubeVideoId: undefined } });
  } catch (err) {
    next(err);
  }
});

router.patch('/videos/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'NOT_FOUND', 'Video not found');
    const video = await Video.findByIdAndUpdate(req.params.id, pickVideo(req.body || {}), { new: true }).lean();
    if (!video) throw new HttpError(404, 'NOT_FOUND', 'Video not found');
    res.json({ video });
  } catch (err) {
    next(err);
  }
});

router.delete('/videos/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'NOT_FOUND', 'Video not found');
    await Video.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const PERIOD_DAYS = { monthly: 30, yearly: 365, weekly: 7 };

/**
 * Create a plan. Pass `razorpayPlanId` to use a plan made in the Razorpay
 * dashboard, or `period` + `price` to create one through the API.
 */
router.post('/plans', async (req, res, next) => {
  try {
    const { planName, description, price, period = 'monthly', interval = 1, razorpayPlanId } = req.body || {};
    if (!planName || !Number.isInteger(price) || price <= 0) {
      throw new HttpError(400, 'BAD_PLAN', 'planName and price (in paise, whole number) are required');
    }
    if (!PERIOD_DAYS[period] || !Number.isInteger(interval) || interval < 1) {
      throw new HttpError(400, 'BAD_PLAN', 'period must be weekly, monthly or yearly');
    }
    let rzPlanId = razorpayPlanId;
    if (!rzPlanId) {
      const rzPlan = await razorpay().plans.create({
        period,
        interval,
        item: { name: planName, amount: price, currency: 'INR', description: description || planName },
      });
      rzPlanId = rzPlan.id;
    }
    const plan = await Plan.create({
      planName,
      description,
      price,
      durationDays: PERIOD_DAYS[period] * interval,
      razorpayPlanId: rzPlanId,
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

router.patch('/plans/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'NOT_FOUND', 'Plan not found');
    const update = {};
    if (req.body?.status) update.status = req.body.status === 'inactive' ? 'inactive' : 'active';
    if (req.body?.description !== undefined) update.description = String(req.body.description);
    const plan = await Plan.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!plan) throw new HttpError(404, 'NOT_FOUND', 'Plan not found');
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

export default router;
