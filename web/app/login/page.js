'use client';
import { useEffect, useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { sessionStore } from '@/lib/device';
import { PhoneOtp } from '@/components/PhoneOtp';

export default function LoginPage() {
  const [error, setError] = useState('');

  // Anyone on this page is signed out; drop any stale session id so the next
  // sign-in always starts a fresh session.
  useEffect(() => sessionStore.clear(), []);

  async function google() {
    setError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') setError(err.message);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 460, margin: '40px auto' }}>
      <h1 style={{ marginTop: 0 }}>Sign in</h1>
      <p className="muted">
        Each subscription works on one device at a time. Signing in here signs out any other device using this account.
      </p>
      <PhoneOtp mode="signin" />
      <div style={{ margin: '20px 0', textAlign: 'center' }} className="muted">or</div>
      <button className="btn secondary" onClick={google} style={{ width: '100%' }}>Continue with Google</button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
