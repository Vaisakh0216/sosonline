'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function VideosPage() {
  const [videos, setVideos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/videos').then((d) => setVideos(d.videos)).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!videos) return <p className="muted">Loading videos…</p>;
  if (videos.length === 0) return <p className="muted">No videos yet.</p>;

  const anyLocked = videos.some((v) => v.locked);
  return (
    <>
      <h1>Videos</h1>
      {anyLocked && (
        <p className="muted">
          Some videos need a subscription. <Link href="/plans" style={{ color: 'var(--accent)' }}>See plans</Link>
        </p>
      )}
      <div className="grid">
        {videos.map((v) => (
          <Link key={v.id} href={v.locked ? '/plans' : `/watch?id=${v.id}`} className="video-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.thumbnailUrl || ''} alt="" />
            <div className="body">
              <strong>{v.title}</strong>
              <div>
                {v.isFreePreview ? <span className="badge free">Free</span> : v.locked ? <span className="badge">🔒 Subscribers</span> : null}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
