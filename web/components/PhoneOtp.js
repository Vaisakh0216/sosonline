'use client';
import { useEffect, useRef, useState } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber, linkWithPhoneNumber } from 'firebase/auth';
import { auth } from '@/lib/firebase';

const FRIENDLY = {
  'auth/invalid-phone-number': 'Enter a valid phone number with country code.',
  'auth/invalid-verification-code': 'That code is not right. Try again.',
  'auth/code-expired': 'The code expired. Send a new one.',
  'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
  'auth/credential-already-in-use': 'This phone number is already linked to another account.',
  'auth/provider-already-linked': 'A phone number is already linked to this account.',
};

/** Phone OTP via Firebase. mode="signin" signs in; mode="link" adds the phone to the signed-in account. */
export function PhoneOtp({ mode = 'signin', onDone }) {
  const [phone, setPhone] = useState('+91');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const verifier = useRef(null);
  const holder = useRef(null);

  useEffect(() => () => verifier.current?.clear(), []);

  async function send(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!verifier.current) {
        verifier.current = new RecaptchaVerifier(auth, holder.current, { size: 'invisible' });
      }
      const fn = mode === 'link' ? linkWithPhoneNumber : signInWithPhoneNumber;
      const target = mode === 'link' ? auth.currentUser : auth;
      setConfirmation(await fn(target, phone.replace(/\s+/g, ''), verifier.current));
    } catch (err) {
      setError(FRIENDLY[err.code] || err.message);
      verifier.current?.clear();
      verifier.current = null;
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await confirmation.confirm(code.trim());
      await onDone?.();
    } catch (err) {
      setError(FRIENDLY[err.code] || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!confirmation ? (
        <form className="stack" onSubmit={send}>
          <label>
            Phone number
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
          </label>
          <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={verify}>
          <label>
            Enter the 6-digit code sent to {phone}
            <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required />
          </label>
          <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
          <button type="button" className="link" onClick={() => { setConfirmation(null); setCode(''); }}>
            Use a different number
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      <div ref={holder} />
    </div>
  );
}
