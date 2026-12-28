'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, API_URL } from '@/lib/api';

function Player() {
  const id = useSearchParams().get('id');
  const [playerUrl, setPlayerUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setPlayerUrl(null);
    setError(null);
    api(`/videos/${encodeURIComponent(id)}/access`)
      .then((d) => !cancelled && setPlayerUrl(`${API_URL}${d.playerPath}`))
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // The player tells us when the server stops playback (signed in elsewhere, subscription ended).
  useEffect(() => {
    const apiOrigin = new URL(API_URL, window.location.href).origin;
    function onMessage(e) {
      if (e.origin === apiOrigin && e.data?.type === 'sos-player-stopped') {
        api('/auth/me').catch(() => {}); // triggers sign-out if the session was replaced
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!id) return <p className="error">No video selected.</p>;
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
        />
      ) : (
        <p className="muted" style={{ padding: 20 }}>Loading player…</p>
      )}
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <Player />
    </Suspense>
  );
}
