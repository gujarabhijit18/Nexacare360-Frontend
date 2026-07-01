import { useQuery } from '@tanstack/react-query';
import { getRevenueAnalytics } from '@/services/analyticsService';
import type { RevenueDateRange } from '@/types/analytics';

export const REVENUE_ANALYTICS_QUERY_KEY = 'revenue-analytics';

export const useRevenueAnalytics = (dateRange: RevenueDateRange) =>
  useQuery({
    queryKey: [REVENUE_ANALYTICS_QUERY_KEY, dateRange.start_date, dateRange.end_date],
    queryFn: () => getRevenueAnalytics(dateRange),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
