import { useQuery } from '@tanstack/react-query';
import { getAnalyticsReports } from '@/services/analyticsService';

export const REPORTS_LIST_QUERY_KEY = 'reports-list';

interface UseAnalyticsReportsParams {
  page?: number;
  size?: number;
  report_type?: string;
  status?: string;
}

export const useAnalyticsReports = (params: UseAnalyticsReportsParams) =>
  useQuery({
    queryKey: [REPORTS_LIST_QUERY_KEY, params.page, params.size, params.report_type, params.status],
    queryFn: () => getAnalyticsReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
