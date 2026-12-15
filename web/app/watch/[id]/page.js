'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api, API_URL } from '@/lib/api';

export default function WatchPage({ params }) {
  const { id } = use(params);
  const [playerUrl, setPlayerUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api(`/videos/${id}/access`)
      .then((d) => !cancelled && setPlayerUrl(d.playerUrl))
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // The player tells us when the server stops playback (signed in elsewhere, subscription ended).
  useEffect(() => {
    const apiOrigin = new URL(API_URL).origin;
    function onMessage(e) {
      if (e.origin === apiOrigin && e.data?.type === 'sos-player-stopped') {
        api('/auth/me').catch(() => {}); // triggers sign-out if the session was replaced
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (error) {
    return (
      <div className="card">
        <p className="error">{error.message}</p>
        {(error.code === 'SUBSCRIPTION_REQUIRED' || error.code === 'PLAN_NOT_ELIGIBLE') && (
          <Link href="/plans" className="btn">See plans</Link>
        )}
      </div>
    );
  }

  return (
    <div className="player" onContextMenu={(e) => e.preventDefault()}>
      {playerUrl ? (
        <iframe
          src={playerUrl}
          title="Video player"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation"
        />
      ) : (
        <p className="muted" style={{ padding: 20 }}>Loading player…</p>
      )}
    </div>
  );
}
