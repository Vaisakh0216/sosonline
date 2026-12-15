// Pure rules for the one-account, one-active-device policy. Kept free of
// database code so they are easy to test.

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Decide whether an account may start a session on `deviceId`.
 * Devices already known to the account are always allowed. A new device is
 * allowed only while the account has added fewer than `maxNewDevices` devices
 * in the last 30 days, which stops one subscription from rotating between
 * many people's phones.
 */
export function evaluateDevice({ devices = [], deviceId, now = new Date(), maxNewDevices }) {
  const known = devices.find((d) => d.deviceId === deviceId);
  if (known) return { allowed: true, isNew: false };

  const windowStart = now.getTime() - 30 * DAY_MS;
  const recentNew = devices.filter((d) => new Date(d.firstSeenAt).getTime() >= windowStart);
  if (recentNew.length >= maxNewDevices) {
    const oldest = recentNew
      .map((d) => new Date(d.firstSeenAt).getTime())
      .sort((a, b) => a - b)[0];
    return { allowed: false, isNew: true, retryAt: new Date(oldest + 30 * DAY_MS) };
  }
  return { allowed: true, isNew: true };
}

/** True when `sessionId` is the account's one active session. */
export function isCurrentSession(user, sessionId) {
  return Boolean(sessionId && user?.activeSession?.sessionId && user.activeSession.sessionId === sessionId);
}
