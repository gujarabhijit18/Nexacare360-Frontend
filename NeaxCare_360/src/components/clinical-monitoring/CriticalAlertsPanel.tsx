import { useMemo } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { CriticalAlertCard } from '@/components/clinical-monitoring/CriticalAlertCard';
import { useAcknowledgeAlert, useIcuAlerts } from '@/hooks/useIcuAlerts';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { isAlertActive } from '@/services/icuAlertService';

interface CriticalAlertsPanelProps {
  title?: string;
  showHistory?: boolean;
  compact?: boolean;
  limit?: number;
  currentUserName?: string;
  currentUserId?: string | number | null;
}

export function CriticalAlertsPanel({
  title = 'Active Alerts',
  showHistory = true,
  compact = false,
  limit,
  currentUserName,
  currentUserId,
}: CriticalAlertsPanelProps) {
  const { toast } = useToast();
  const { data: alerts = [], isLoading, isError, error, refetch, isFetching, dataUpdatedAt } =
    useIcuAlerts();

  const acknowledgeMutation = useAcknowledgeAlert({
    onSuccess: () => toast.success('Alert Acknowledged Successfully'),
    onError: (message) => showApiError(new Error(message), 'Failed to acknowledge alert'),
  });

  const activeAlerts = useMemo(() => {
    const items = alerts.filter(isAlertActive);
    return limit ? items.slice(0, limit) : items;
  }, [alerts, limit]);

  const historyAlerts = useMemo(() => {
    const items = alerts.filter((alert) => !isAlertActive(alert));
    return limit ? items.slice(0, limit) : items;
  }, [alerts, limit]);

  const handleAcknowledge = (alertId: number) => {
    acknowledgeMutation.mutate(alertId);
  };

  return (
    <>
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">
              {title}
            </h3>
            {dataUpdatedAt > 0 && (
              <p className="text-[10px] text-neutral-400 font-semibold mt-1">
                Last updated: {new Date(dataUpdatedAt).toLocaleString()}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-bold text-neutral-600 hover:bg-neutral-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-neutral-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#5B2D6E]" />
            Loading alerts...
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center">
            <p className="text-sm font-bold text-rose-700">
              {error instanceof Error ? error.message : 'Failed to load ICU alerts'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 text-xs font-bold text-rose-600 hover:text-rose-800"
            >
              Try again
            </button>
          </div>
        ) : activeAlerts.length === 0 ? (
          <p className="text-sm text-neutral-500">No unacknowledged alerts.</p>
        ) : (
          <div className="space-y-3">
            {activeAlerts.map((alert) => (
              <CriticalAlertCard
                key={alert.id}
                alert={alert}
                compact={compact}
                currentUserName={currentUserName}
                currentUserId={currentUserId}
                onAcknowledge={handleAcknowledge}
                isAcknowledging={
                  acknowledgeMutation.isPending && acknowledgeMutation.variables === alert.id
                }
              />
            ))}
          </div>
        )}
      </div>

      {showHistory && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">
            Alert History
          </h3>
          {historyAlerts.length === 0 ? (
            <p className="text-sm text-neutral-500">No acknowledged alerts in current response.</p>
          ) : (
            <div className="space-y-3">
              {historyAlerts.map((alert) => (
                <CriticalAlertCard
                  key={alert.id}
                  alert={alert}
                  compact={compact}
                  currentUserName={currentUserName}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
