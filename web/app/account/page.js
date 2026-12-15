'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { PhoneOtp } from '@/components/PhoneOtp';

const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');

const STATUS_TEXT = {
  active: 'Active',
  past_due: 'Payment failed, retrying',
  cancelled: 'Cancelled',
  expired: 'Expired',
  created: 'Waiting for payment',
};

export default function AccountPage() {
  const { user, refresh } = useAuth();
  const [sub, setSub] = useState(undefined);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = () => api('/subscriptions/me').then((d) => setSub(d.subscription)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function cancel() {
    if (!window.confirm('Cancel your subscription? You keep access until the end of the current period.')) return;
    setCancelling(true);
    try {
      const d = await api('/subscriptions/cancel', { method: 'POST' });
      setSub(d.subscription);
    } catch (e) {
      setError(e.message);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <>
      <h1>Account</h1>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' }}>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Profile</h2>
          <p>{user?.name || '—'}</p>
          <p className="muted">{user?.email || 'No email'}</p>
          {user?.phone ? (
            <p>Phone: {user.phone}</p>
          ) : (
            <>
              <p className="muted">Verify a phone number to subscribe. One phone number can hold one subscription.</p>
              <PhoneOtp mode="link" onDone={refresh} />
            </>
          )}
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0 }}>Subscription</h2>
          {sub === undefined ? (
            <p className="muted">Loading…</p>
          ) : !sub ? (
            <p className="muted">No subscription yet.</p>
          ) : (
            <>
              <p><strong>{sub.plan.planName}</strong> · {STATUS_TEXT[sub.status] || sub.status}</p>
              <p className="muted">
                {sub.cancelAtPeriodEnd || sub.status === 'cancelled' ? 'Access ends' : 'Renews'} on {date(sub.expiresAt)}
              </p>
              {sub.status === 'past_due' && <p className="muted">Access continues until {date(sub.graceUntil)} while we retry.</p>}
              {sub.hasAccess && !sub.cancelAtPeriodEnd && (
                <button className="btn secondary" onClick={cancel} disabled={cancelling}>
                  {cancelling ? 'Cancelling…' : 'Cancel subscription'}
                </button>
              )}
            </>
          )}
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0 }}>Devices</h2>
          <p className="muted">Only one device can be signed in at a time. New devices are limited each month.</p>
          <ul>
            {(user?.devices || []).map((d, i) => (
              <li key={i}>{d.label} <span className="muted">· last used {date(d.lastSeenAt)}</span></li>
            ))}
          </ul>
        </section>
      </div>
      {error && <p className="error">{error}</p>}
    </>
  );
}
