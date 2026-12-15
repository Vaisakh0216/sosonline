'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const emptyVideo = { title: '', description: '', youtube: '', isFreePreview: false, isPublished: true, allowedPlans: [] };
const emptyPlan = { planName: '', description: '', priceRupees: '', period: 'monthly', interval: 1, razorpayPlanId: '' };

export default function AdminPage() {
  const { user } = useAuth();
  const [videos, setVideos] = useState([]);
  const [plans, setPlans] = useState([]);
  const [video, setVideo] = useState(emptyVideo);
  const [plan, setPlan] = useState(emptyPlan);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [v, p] = await Promise.all([api('/admin/videos'), api('/plans')]);
    setVideos(v.videos);
    setPlans(p.plans);
  };

  useEffect(() => {
    if (user?.role === 'admin') load().catch((e) => setError(e.message));
  }, [user]);

  if (user?.role !== 'admin') return <p className="muted">Admins only.</p>;

  async function run(fn, ok) {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  const addVideo = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/admin/videos', { method: 'POST', body: video });
      setVideo(emptyVideo);
    }, 'Video added.');
  };

  const addPlan = (e) => {
    e.preventDefault();
    run(async () => {
      const body = {
        planName: plan.planName,
        description: plan.description,
        price: Math.round(Number(plan.priceRupees) * 100),
        period: plan.period,
        interval: Number(plan.interval),
      };
      if (plan.razorpayPlanId.trim()) body.razorpayPlanId = plan.razorpayPlanId.trim();
      await api('/admin/plans', { method: 'POST', body });
      setPlan(emptyPlan);
    }, 'Plan added.');
  };

  const togglePlan = (id) =>
    setVideo((v) => ({
      ...v,
      allowedPlans: v.allowedPlans.includes(id) ? v.allowedPlans.filter((x) => x !== id) : [...v.allowedPlans, id],
    }));

  return (
    <>
      <h1>Admin</h1>
      {msg && <p style={{ color: '#7ee2a0' }}>{msg}</p>}
      {error && <p className="error">{error}</p>}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))' }}>
        <form className="card stack" onSubmit={addVideo} style={{ maxWidth: 'none' }}>
          <h2 style={{ margin: 0 }}>Add video</h2>
          <label>Title<input value={video.title} onChange={(e) => setVideo({ ...video, title: e.target.value })} required /></label>
          <label>Description<textarea rows={3} value={video.description} onChange={(e) => setVideo({ ...video, description: e.target.value })} /></label>
          <label>
            YouTube link or id (upload as Unlisted)
            <input value={video.youtube} onChange={(e) => setVideo({ ...video, youtube: e.target.value })} required />
          </label>
          <fieldset style={{ border: 0, padding: 0 }}>
            <legend className="muted" style={{ fontSize: 14 }}>Plans that include it (none ticked = every plan)</legend>
            {plans.map((p) => (
              <label key={p.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <input type="checkbox" checked={video.allowedPlans.includes(p.id)} onChange={() => togglePlan(p.id)} /> {p.planName}
              </label>
            ))}
          </fieldset>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}>
            <input type="checkbox" checked={video.isFreePreview} onChange={(e) => setVideo({ ...video, isFreePreview: e.target.checked })} />
            Free preview (any signed-in user)
          </label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}>
            <input type="checkbox" checked={video.isPublished} onChange={(e) => setVideo({ ...video, isPublished: e.target.checked })} />
            Published
          </label>
          <button className="btn">Add video</button>
        </form>

        <form className="card stack" onSubmit={addPlan} style={{ maxWidth: 'none' }}>
          <h2 style={{ margin: 0 }}>Add plan</h2>
          <label>Name<input value={plan.planName} onChange={(e) => setPlan({ ...plan, planName: e.target.value })} required /></label>
          <label>Description<input value={plan.description} onChange={(e) => setPlan({ ...plan, description: e.target.value })} /></label>
          <label>Price (₹)<input type="number" min="1" step="1" value={plan.priceRupees} onChange={(e) => setPlan({ ...plan, priceRupees: e.target.value })} required /></label>
          <label>
            Billing period
            <select value={plan.period} onChange={(e) => setPlan({ ...plan, period: e.target.value })}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label>Every N periods<input type="number" min="1" value={plan.interval} onChange={(e) => setPlan({ ...plan, interval: e.target.value })} /></label>
          <label>
            Existing Razorpay plan id (optional, otherwise one is created)
            <input value={plan.razorpayPlanId} onChange={(e) => setPlan({ ...plan, razorpayPlanId: e.target.value })} placeholder="plan_..." />
          </label>
          <button className="btn">Add plan</button>
        </form>
      </div>

      <h2 style={{ marginTop: 32 }}>Videos</h2>
      <table>
        <thead><tr><th>Title</th><th>Free</th><th>Published</th><th></th></tr></thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v._id}>
              <td>{v.title}</td>
              <td>{v.isFreePreview ? 'Yes' : 'No'}</td>
              <td>{v.isPublished ? 'Yes' : 'No'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="link" onClick={() => run(() => api(`/admin/videos/${v._id}`, { method: 'PATCH', body: { isPublished: !v.isPublished } }), 'Saved.')}>
                  {v.isPublished ? 'Unpublish' : 'Publish'}
                </button>{' '}
                ·{' '}
                <button className="link" onClick={() => window.confirm(`Delete "${v.title}"?`) && run(() => api(`/admin/videos/${v._id}`, { method: 'DELETE' }), 'Deleted.')}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
