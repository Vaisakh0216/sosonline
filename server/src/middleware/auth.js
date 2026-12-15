import { firebaseAuth } from '../config/firebase.js';
import { User } from '../models/User.js';
import { HttpError } from '../lib/httpError.js';
import { isCurrentSession } from '../lib/sessionRules.js';

/**
 * Verifies the Firebase ID token in `Authorization: Bearer <token>`.
 * `checkRevoked` makes a disabled or signed-out-everywhere account fail at once.
 */
export async function requireFirebase(req, _res, next) {
  try {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'AUTH_REQUIRED', 'Sign in required');
    try {
      req.firebase = await firebaseAuth.verifyIdToken(token, true);
    } catch {
      throw new HttpError(401, 'AUTH_INVALID', 'Your sign-in has expired. Please sign in again.');
    }
    next();
  } catch (err) {
    next(err);
  }
}

const LAST_SEEN_WRITE_INTERVAL_MS = 60 * 1000;

/**
 * Requires the request to come from the account's one active session.
 * The browser sends the id it got from POST /auth/session as `X-Session-Id`.
 * When the same account signs in somewhere else, this id stops matching and
 * the old device gets SESSION_REPLACED.
 */
export async function requireSession(req, res, next) {
  await requireFirebase(req, res, async (err) => {
    if (err) return next(err);
    try {
      const user = await User.findOne({ firebaseUid: req.firebase.uid });
      if (!user) throw new HttpError(401, 'NO_SESSION', 'Please sign in again.');
      const sessionId = req.get('x-session-id');
      if (!isCurrentSession(user, sessionId)) {
        throw new HttpError(
          401,
          'SESSION_REPLACED',
          'This account is now being used on another device. Sign in again here to continue.',
        );
      }
      const last = user.activeSession.lastSeenAt?.getTime() || 0;
      if (Date.now() - last > LAST_SEEN_WRITE_INTERVAL_MS) {
        await User.updateOne(
          { _id: user._id, 'activeSession.sessionId': sessionId },
          { $set: { 'activeSession.lastSeenAt': new Date() } },
        );
      }
      req.user = user;
      next();
    } catch (e) {
      next(e);
    }
  });
}

export function requireAdmin(req, _res, next) {
  if (req.firebase?.admin === true || req.user?.role === 'admin') return next();
  next(new HttpError(403, 'FORBIDDEN', 'Admins only'));
}
