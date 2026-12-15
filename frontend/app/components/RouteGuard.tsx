'use client';

import { useAuth } from '../context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, sessionError, retrySession, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [slow, setSlow] = useState(false);
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPublicPage = pathname === '/';

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    if (!loading && !sessionError) {
      const isAuthPage = pathname === '/login' || pathname === '/register';
      const isPublicPage = pathname === '/';
      if (!user && !isAuthPage && !isPublicPage) {
        router.push('/login');
      } else if (user && isAuthPage) {
        router.push('/chat');
      }
    }
  }, [user, loading, sessionError, pathname, router]);

  // While checking authentication, show a modern sleek loading animation
  if (loading && !isAuthPage && !isPublicPage) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950">
        <div className="relative flex flex-col items-center gap-6">
          {/* Animated Glowing Ring */}
          <div className="relative flex h-16 w-16 items-center justify-center">
            <div className="absolute h-full w-full animate-ping rounded-full bg-emerald-500/20 opacity-75"></div>
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"></div>
          </div>
          <div className="text-center">
            <h2 className="text-lg font-semibold tracking-wide text-slate-200">ChatKori</h2>
            <p className="text-sm text-slate-400 mt-1" role="status">{slow ? 'The server may be waking up. This can take about a minute.' : 'Connecting to your chat...'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (sessionError && !isAuthPage && !isPublicPage) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
        <div>
          <h1 className="text-xl font-semibold">Unable to check your session</h1>
          <p className="mt-2 text-sm text-slate-400">The server may be waking up or temporarily unavailable. Check your connection and try again.</p>
          <button onClick={() => { setSlow(false); retrySession(); }} className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-white">Try again</button>
          <button onClick={logout} className="ml-3 mt-4 rounded-lg border border-slate-500 px-4 py-2 text-white">Log out</button>
        </div>
      </div>
    );
  }

  // Protect against layout shifting/flashing of unauthorized components
  if (!user && !isAuthPage && !isPublicPage) {
    return (
      <div className="min-h-screen w-full bg-slate-950" />
    );
  }
  if (user && isAuthPage) {
    return (
      <div className="min-h-screen w-full bg-slate-950" />
    );
  }

  return <>{children}</>;
}
