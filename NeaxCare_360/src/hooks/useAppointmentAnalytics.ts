import { useQuery } from '@tanstack/react-query';
import { getAppointmentAnalytics } from '@/services/analyticsService';
import type { AnalyticsDateRange } from '@/types/analytics';

export const APPOINTMENT_ANALYTICS_QUERY_KEY = 'appointment-analytics';

export const useAppointmentAnalytics = (dateRange: AnalyticsDateRange) =>
  useQuery({
    queryKey: [APPOINTMENT_ANALYTICS_QUERY_KEY, dateRange.start_date, dateRange.end_date],
    queryFn: () => getAppointmentAnalytics(dateRange),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
