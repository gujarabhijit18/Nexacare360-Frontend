import { useQuery } from '@tanstack/react-query';
import { getKpiList } from '@/services/analyticsService';

export const KPI_LIST_QUERY_KEY = 'kpi-list';

export const useKpiList = (category?: string) =>
  useQuery({
    queryKey: [KPI_LIST_QUERY_KEY, category ?? 'all'],
    queryFn: () => getKpiList(category),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
