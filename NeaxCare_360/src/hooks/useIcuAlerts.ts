import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { acknowledgeAlert, isAlertActive, listAlerts } from '@/services/icuAlertService';
import type { IcuAlert } from '@/types/icuAlert';

export const ICU_ALERTS_QUERY_KEY = ['icu-alerts'] as const;
export const CRITICAL_ALERTS_QUERY_KEY = ['critical-alerts'] as const;
export const ICU_DASHBOARD_QUERY_KEY = ['icu-dashboard'] as const;

const ALERT_QUERY_KEYS = [
  ICU_ALERTS_QUERY_KEY,
  CRITICAL_ALERTS_QUERY_KEY,
  ICU_DASHBOARD_QUERY_KEY,
] as const;

function invalidateAlertQueries(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all(
    ALERT_QUERY_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  );
}

export function useIcuAlerts() {
  return useQuery({
    queryKey: ICU_ALERTS_QUERY_KEY,
    queryFn: listAlerts,
    refetchInterval: 30_000,
  });
}

export function useIcuAlertStats(alerts: IcuAlert[] = []) {
  return useMemo(() => {
    const activeAlerts = alerts.filter(isAlertActive);
    const acknowledgedAlerts = alerts.filter((alert) => !isAlertActive(alert));
    const criticalCount = activeAlerts.filter((alert) => alert.severity === 'critical').length;
    const warningCount = activeAlerts.filter((alert) => alert.severity === 'warning').length;

    return {
      activeAlerts,
      acknowledgedAlerts,
      activeCount: activeAlerts.length,
      acknowledgedCount: acknowledgedAlerts.length,
      criticalCount,
      warningCount,
    };
  }, [alerts]);
}

interface UseAcknowledgeAlertOptions {
  onSuccess?: (alert: IcuAlert) => void;
  onError?: (message: string) => void;
}

export function useAcknowledgeAlert(options?: UseAcknowledgeAlertOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (alertId: number) => acknowledgeAlert(alertId),
    onSuccess: async (alert) => {
      await invalidateAlertQueries(queryClient);
      options?.onSuccess?.(alert);
    },
    onError: (error: Error) => {
      options?.onError?.(error.message || 'Failed to acknowledge alert');
    },
  });
}

