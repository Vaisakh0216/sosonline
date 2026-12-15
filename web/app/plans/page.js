'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { loadRazorpay } from '@/lib/razorpay';

const money = (paise, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(paise / 100);

export default function PlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState(null);
  const [sub, setSub] = useState(undefined);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/plans').then((d) => setPlans(d.plans)).catch((e) => setError(e));
    api('/subscriptions/me').then((d) => setSub(d.subscription)).catch(() => setSub(null));
  }, []);

  async function subscribe(plan) {
    setError(null);
    setBusy(plan.id);
    try {
      await loadRazorpay();
      const order = await api('/subscriptions/create', { method: 'POST', body: { planId: plan.id } });
      const rz = new window.Razorpay({
        key: order.razorpayKeyId,
        subscription_id: order.razorpaySubscriptionId,
        name: 'SOS Online',
        description: order.plan.planName,
        prefill: order.prefill,
        theme: { color: '#e50914' },
        handler: async (resp) => {
          try {
            await api('/subscriptions/verify', { method: 'POST', body: resp });
            router.push('/account?subscribed=1');
          } catch (e) {
            setError(e);
          }
        },
        modal: { ondismiss: () => setBusy(null) },
      });
      rz.on('payment.failed', (r) => setError(new Error(r.error?.description || 'Payment failed')));
      rz.open();
    } catch (e) {
      setError(e);
      setBusy(null);
    }
  }

  if (!plans) return <p className="muted">Loading plans…</p>;
  const hasAccess = sub?.hasAccess;

  return (
    <>
      <h1>Plans</h1>
      {hasAccess && (
        <p className="muted">
          You're subscribed to {sub.plan.planName}. <Link href="/account" style={{ color: 'var(--accent)' }}>Manage</Link>
        </p>
      )}
      {error && (
        <div className="card" style={{ marginBottom: 16 }}>
          <p className="error" style={{ margin: 0 }}>{error.message}</p>
          {error.code === 'PHONE_REQUIRED' && (
            <p><Link href="/account" className="btn">Verify phone number</Link></p>
          )}
        </div>
      )}
      <div className="grid">
        {plans.map((p) => (
          <div key={p.id} className="card">
            <h2 style={{ marginTop: 0 }}>{p.planName}</h2>
            <p style={{ fontSize: 28, margin: '8px 0' }}>{money(p.price, p.currency)}</p>
            <p className="muted">every {p.durationDays} days</p>
            {p.description && <p>{p.description}</p>}
            <button className="btn" disabled={hasAccess || busy !== null} onClick={() => subscribe(p)}>
              {busy === p.id ? 'Opening…' : hasAccess ? 'Subscribed' : 'Subscribe'}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
