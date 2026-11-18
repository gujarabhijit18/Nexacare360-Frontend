import { WifiOff } from 'lucide-react';

interface OfflineCachedDataNoticeProps {
  lastSyncedAt?: number | null;
  entityLabel: string;
}

function formatSyncedAt(ts?: number | null): string | null {
  if (!ts) return null;
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return null;
  }
}

export function OfflineCachedDataNotice({ lastSyncedAt, entityLabel }: OfflineCachedDataNoticeProps) {
  const synced = formatSyncedAt(lastSyncedAt);
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-50 px-3 py-2.5 text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/50 dark:text-amber-50"
    >
      <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p className="min-w-0 text-xs sm:text-sm">
        <span className="font-semibold">Showing cached {entityLabel}</span>
        <span className="mx-1.5 text-current/50">·</span>
        <span className="font-medium text-current/90">
          You are offline. This is previously saved data for your account
          {synced ? `, last updated ${synced}` : ''}. It is not live hospital data.
        </span>
      </p>
    </div>
  );
}
