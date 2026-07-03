import { useQuery } from '@tanstack/react-query';
import { getAnalyticsDashboard } from '@/services/analyticsService';

export const useAnalyticsDashboard = () =>
  useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: getAnalyticsDashboard,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
