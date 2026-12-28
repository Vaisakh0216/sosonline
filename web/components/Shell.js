'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from './AuthProvider';

const PUBLIC_PATHS = ['/login'];

export function Shell({ children }) {
  const { status, user, notice, dismissNotice, signOut } = useAuth();
  // With trailingSlash: true the pathname can end in '/', e.g. '/login/'.
  const pathname = (usePathname() || '/').replace(/(.)\/$/, '$1');
  const router = useRouter();

  useEffect(() => {
    if (status === 'signedOut' && !PUBLIC_PATHS.includes(pathname)) router.replace('/login');
    if (status === 'ready' && pathname === '/login') router.replace('/');
  }, [status, pathname, router]);

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">SOS Online</Link>
        {status === 'ready' && (
          <nav>
            <Link href="/">Videos</Link>
            <Link href="/plans">Plans</Link>
            <Link href="/account">Account</Link>
            {user?.role === 'admin' && <Link href="/admin">Admin</Link>}
            <button className="link" onClick={() => signOut()}>Sign out</button>
          </nav>
        )}
      </header>
      {notice && (
        <div className="notice" role="status">
          {notice} <button className="link" onClick={dismissNotice}>Dismiss</button>
        </div>
      )}
      <main>
        {status === 'loading' || (status === 'signedOut' && !PUBLIC_PATHS.includes(pathname)) ? (
          <p className="muted">Loading…</p>
        ) : (
          children
        )}
      </main>
    </>
  );
}
