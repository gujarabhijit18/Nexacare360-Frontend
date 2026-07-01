import { useQuery } from '@tanstack/react-query';
import {
  getLatestBedVitals,
  listDevicesByBed,
  listMonitoredBeds,
} from '@/services/icuVitalsService';

export const LIVE_VITALS_QUERY_KEY = ['live-vitals'] as const;
export const MONITORED_BEDS_QUERY_KEY = ['monitored-beds'] as const;
export const ICU_DEVICES_QUERY_KEY = ['icu-devices'] as const;

const LIVE_VITALS_POLL_MS = 2_000;

export function useMonitoredBeds() {
  return useQuery({
    queryKey: MONITORED_BEDS_QUERY_KEY,
    queryFn: listMonitoredBeds,
    staleTime: 60_000,
    retry: 2,
  });
}

export function useLiveVitals(bedId: number | null) {
  return useQuery({
    queryKey: [...LIVE_VITALS_QUERY_KEY, bedId],
    queryFn: () => getLatestBedVitals(bedId as number),
    enabled: !!bedId,
    refetchInterval: LIVE_VITALS_POLL_MS,
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 30_000,
    structuralSharing: false,
    retry: 1,
  });
}

export function useIcuDevicesByBed(bedId: number | null) {
  return useQuery({
    queryKey: [...ICU_DEVICES_QUERY_KEY, 'bed', bedId],
    queryFn: () => listDevicesByBed(bedId as number),
    enabled: !!bedId,
    staleTime: 30_000,
  });
}
