'use client';
import { auth } from './firebase';
import { sessionStore } from './device';

// Same-origin by default: the server serves this site and the API under /api.
export const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, code, message, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

// Set by the auth provider so any request can trigger a sign-out on SESSION_REPLACED.
let onSessionLost = () => {};
export function setSessionLostHandler(fn) {
  onSessionLost = fn;
}

export async function api(path, { method = 'GET', body, forceRefresh = false, withSession = true } = {}) {
  const user = auth.currentUser;
  const headers = { 'Content-Type': 'application/json' };
  if (user) headers.Authorization = `Bearer ${await user.getIdToken(forceRefresh)}`;
  const sid = sessionStore.get();
  if (withSession && sid) headers['X-Session-Id'] = sid;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data.error || {};
    if (err.code === 'SESSION_REPLACED' || err.code === 'NO_SESSION') onSessionLost(err.code);
    throw new ApiError(res.status, err.code, err.message || 'Request failed', err);
  }
  return data;
}
