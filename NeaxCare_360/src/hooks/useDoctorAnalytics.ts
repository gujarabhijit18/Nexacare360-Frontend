import { useQuery } from '@tanstack/react-query';
import { getDoctorAnalytics } from '@/services/analyticsService';

export const DOCTOR_ANALYTICS_QUERY_KEY = ['doctor-analytics'] as const;

export const useDoctorAnalytics = () =>
  useQuery({
    queryKey: DOCTOR_ANALYTICS_QUERY_KEY,
    queryFn: getDoctorAnalytics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
