import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDevice, isCurrentSession } from '../src/lib/sessionRules.js';

const now = new Date('2026-12-15T00:00:00Z');
const daysAgo = (n) => new Date(now.getTime() - n * 86400000);

test('known device is always allowed', () => {
  const r = evaluateDevice({ devices: [{ deviceId: 'a', firstSeenAt: daysAgo(1) }], deviceId: 'a', now, maxNewDevices: 0 });
  assert.deepEqual(r, { allowed: true, isNew: false });
});

test('new device allowed under the 30-day limit', () => {
  const r = evaluateDevice({ devices: [{ deviceId: 'a', firstSeenAt: daysAgo(2) }], deviceId: 'b', now, maxNewDevices: 2 });
  assert.equal(r.allowed, true);
  assert.equal(r.isNew, true);
});

test('new device refused once the 30-day limit is reached', () => {
  const devices = [
    { deviceId: 'a', firstSeenAt: daysAgo(10) },
    { deviceId: 'b', firstSeenAt: daysAgo(3) },
  ];
  const r = evaluateDevice({ devices, deviceId: 'c', now, maxNewDevices: 2 });
  assert.equal(r.allowed, false);
  assert.equal(r.retryAt.toISOString(), new Date(daysAgo(10).getTime() + 30 * 86400000).toISOString());
});

test('devices older than 30 days do not count', () => {
  const devices = [
    { deviceId: 'a', firstSeenAt: daysAgo(40) },
    { deviceId: 'b', firstSeenAt: daysAgo(35) },
  ];
  assert.equal(evaluateDevice({ devices, deviceId: 'c', now, maxNewDevices: 1 }).allowed, true);
});

test('only the latest session is current', () => {
  const user = { activeSession: { sessionId: 's2' } };
  assert.equal(isCurrentSession(user, 's2'), true);
  assert.equal(isCurrentSession(user, 's1'), false);
  assert.equal(isCurrentSession(user, undefined), false);
  assert.equal(isCurrentSession({}, 's1'), false);
});
