import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, WifiOff } from 'lucide-react';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import type { NetworkStatus } from '@/utils/networkConnectivity';
import { getStoredAuthSource, isOfflineVerifiedMode } from '@/offline/offlineAuth';
import { subscribePendingSyncCount } from '@/offline/offlineSync';

const ONLINE_BANNER_MS = 3200;

const STATUS_COPY: Record<
  NetworkStatus,
  { title: string; detail: string }
> = {
  online: {
    title: 'Online',
    detail: 'Connection restored. You are back on the network.',
  },
  offline: {
    title: 'Offline',
    detail: 'No internet connection. Your session is kept; some actions need the network.',
  },
  reconnecting: {
    title: 'Reconnecting',
    detail: 'Network detected. Checking the connection…',
  },
};

export function NetworkStatusBanner() {
  const { status } = useNetworkStatus();
  const previousStatus = useRef<NetworkStatus>(status);
  const [showOnline, setShowOnline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => subscribePendingSyncCount(setPendingCount), []);

  useEffect(() => {
    const prev = previousStatus.current;
    previousStatus.current = status;

    if (status === 'online' && (prev === 'offline' || prev === 'reconnecting')) {
      setShowOnline(true);
      const timer = window.setTimeout(() => setShowOnline(false), ONLINE_BANNER_MS);
      return () => window.clearTimeout(timer);
    }

    if (status !== 'online') {
      setShowOnline(false);
    }
    return undefined;
  }, [status]);

  const visible = status === 'offline' || status === 'reconnecting' || showOnline || pendingCount > 0;
  if (!visible) return null;

  const usingVerifiedSession =
    isOfflineVerifiedMode() || getStoredAuthSource() === 'backend';
  const pendingDetail =
    pendingCount > 0
      ? pendingCount === 1
        ? '1 change waiting to sync.'
        : `${pendingCount} changes waiting to sync.`
      : 'All changes synced.';
  const copy =
    status === 'offline' && usingVerifiedSession
      ? {
          title: 'Offline Mode',
          detail: `Using your last verified session.${pendingCount > 0 ? ` ${pendingDetail}` : ''}`,
        }
      : status === 'online' && pendingCount > 0
        ? { title: 'Syncing', detail: pendingDetail }
        : STATUS_COPY[status];
  const isOffline = status === 'offline';
  const isReconnecting = status === 'reconnecting';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`z-[80] w-full shrink-0 border-b px-3 py-2 sm:px-4 ${
        isOffline
          ? 'border-amber-500/40 bg-amber-50 text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/80 dark:text-amber-50'
          : isReconnecting
            ? 'border-sky-500/40 bg-sky-50 text-sky-950 dark:border-sky-400/30 dark:bg-sky-950/80 dark:text-sky-50'
            : 'border-emerald-500/40 bg-emerald-50 text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-950/70 dark:text-emerald-50'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2.5">
        {isOffline ? (
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
        ) : isReconnecting ? (
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
        )}
        <p className="min-w-0 text-xs sm:text-sm">
          <span className="font-semibold tracking-wide">{copy.title}</span>
          <span className="mx-1.5 text-current/50">·</span>
          <span className="font-medium text-current/90">{copy.detail}</span>
        </p>
      </div>
    </div>
  );
}
