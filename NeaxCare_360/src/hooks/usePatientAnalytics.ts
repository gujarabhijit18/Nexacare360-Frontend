import { useQuery } from '@tanstack/react-query';
import { getPatientAnalytics } from '@/services/analyticsService';

export const PATIENT_ANALYTICS_QUERY_KEY = ['patient-analytics'] as const;

export const usePatientAnalytics = () =>
  useQuery({
    queryKey: PATIENT_ANALYTICS_QUERY_KEY,
    queryFn: getPatientAnalytics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
