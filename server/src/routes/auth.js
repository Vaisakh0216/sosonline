import { Router } from 'express';
import crypto from 'node:crypto';
import { requireFirebase, requireSession } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { HttpError } from '../lib/httpError.js';
import { evaluateDevice } from '../lib/sessionRules.js';
import { env } from '../config/env.js';

const router = Router();

const DEVICE_ID_RE = /^[A-Za-z0-9_-]{16,128}$/;

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    devices: user.devices.map((d) => ({ label: d.label, firstSeenAt: d.firstSeenAt, lastSeenAt: d.lastSeenAt })),
  };
}

/**
 * Start a session after Firebase sign-in. This becomes the account's only
 * active session; any other device signed in to this account is logged out
 * on its next request.
 */
router.post('/session', requireFirebase, async (req, res, next) => {
  try {
    const { deviceId, deviceLabel } = req.body || {};
    if (!DEVICE_ID_RE.test(deviceId || '')) throw new HttpError(400, 'BAD_DEVICE', 'Invalid device id');

    const fb = req.firebase;
    const phone = fb.phone_number || undefined;

    if (phone) {
      const other = await User.findOne({ phone, firebaseUid: { $ne: fb.uid } }).select('_id');
      if (other) {
        throw new HttpError(409, 'PHONE_IN_USE', 'This phone number is already linked to another account.');
      }
    }

    let user = await User.findOne({ firebaseUid: fb.uid });
    if (!user) {
      user = new User({ firebaseUid: fb.uid });
    }
    user.name = fb.name || user.name;
    user.email = fb.email || user.email;
    if (phone) user.phone = phone;
    if (fb.admin === true) user.role = 'admin';

    const now = new Date();
    const verdict = evaluateDevice({
      devices: user.devices,
      deviceId,
      now,
      maxNewDevices: env.maxNewDevicesPer30Days,
    });
    if (!verdict.allowed) {
      throw new HttpError(
        403,
        'DEVICE_LIMIT',
        'This account has been used on too many new devices recently. Use a device you have signed in on before.',
        { retryAt: verdict.retryAt },
      );
    }

    const label = String(deviceLabel || 'Unknown device').slice(0, 120);
    if (verdict.isNew) {
      user.devices.push({ deviceId, label, firstSeenAt: now, lastSeenAt: now });
    } else {
      const d = user.devices.find((x) => x.deviceId === deviceId);
      d.lastSeenAt = now;
      d.label = label;
    }

    const replacedOtherDevice = Boolean(
      user.activeSession?.sessionId && user.activeSession.deviceId !== deviceId,
    );
    const sessionId = crypto.randomUUID();
    user.activeSession = { sessionId, deviceId, startedAt: now, lastSeenAt: now };
    await user.save();

    res.json({ sessionId, replacedOtherDevice, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireSession, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.delete('/session', requireSession, async (req, res, next) => {
  try {
    await User.updateOne(
      { _id: req.user._id, 'activeSession.sessionId': req.get('x-session-id') },
      { $unset: { activeSession: 1 } },
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
