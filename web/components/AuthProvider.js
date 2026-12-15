'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut as fbSignOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { api, setSessionLostHandler } from '@/lib/api';
import { getDeviceId, getDeviceLabel, sessionStore } from '@/lib/device';

const AuthContext = createContext(null);

const LOST_MESSAGES = {
  SESSION_REPLACED: 'You were signed out because this account was signed in on another device.',
  NO_SESSION: 'Please sign in again.',
};

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, notice: null });
  const starting = useRef(false);

  const signOut = useCallback(async (notice = null) => {
    try {
      if (sessionStore.get() && auth.currentUser) await api('/auth/session', { method: 'DELETE' });
    } catch {
      /* already gone */
    }
    sessionStore.clear();
    await fbSignOut(auth);
    setState({ status: 'signedOut', user: null, notice });
  }, []);

  const startSession = useCallback(async () => {
    if (starting.current) return;
    starting.current = true;
    try {
      const data = await api('/auth/session', {
        method: 'POST',
        withSession: false,
        forceRefresh: true,
        body: { deviceId: getDeviceId(), deviceLabel: getDeviceLabel() },
      });
      sessionStore.set(data.sessionId);
      setState({
        status: 'ready',
        user: data.user,
        notice: data.replacedOtherDevice ? 'Your other device has been signed out.' : null,
      });
    } catch (err) {
      sessionStore.clear();
      await fbSignOut(auth);
      setState({ status: 'signedOut', user: null, notice: err.message });
    } finally {
      starting.current = false;
    }
  }, []);

  const refresh = useCallback(async () => {
    const data = await api('/auth/me', { forceRefresh: true });
    setState((s) => ({ ...s, user: data.user }));
  }, []);

  useEffect(() => {
    setSessionLostHandler((code) => {
      sessionStore.clear();
      fbSignOut(auth);
      setState({ status: 'signedOut', user: null, notice: LOST_MESSAGES[code] || LOST_MESSAGES.NO_SESSION });
    });
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setState((s) => (s.status === 'signedOut' ? s : { status: 'signedOut', user: null, notice: s.notice }));
        return;
      }
      if (!sessionStore.get()) return startSession();
      try {
        const data = await api('/auth/me');
        setState({ status: 'ready', user: data.user, notice: null });
      } catch {
        /* session-lost handler already updated state */
      }
    });
  }, [startSession]);

  return (
    <AuthContext.Provider value={{ ...state, signOut, refresh, dismissNotice: () => setState((s) => ({ ...s, notice: null })) }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
