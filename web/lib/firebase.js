'use client';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseConfig } from './firebaseConfig';

// Only initialise in the browser; the static export prerenders pages on the server.
const app = typeof window === 'undefined' ? null : getApps()[0] || initializeApp(firebaseConfig);
export const auth = app ? getAuth(app) : null;
