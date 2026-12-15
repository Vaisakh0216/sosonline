import { Router } from 'express';
import { Plan } from '../models/Plan.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const plans = await Plan.find({ status: 'active' }).sort({ price: 1 }).lean();
    res.json({
      plans: plans.map((p) => ({
        id: p._id,
        planName: p.planName,
        description: p.description,
        price: p.price,
        currency: p.currency,
        durationDays: p.durationDays,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
