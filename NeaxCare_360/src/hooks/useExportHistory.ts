import { useQuery } from '@tanstack/react-query';
import { getExportHistory } from '@/services/analyticsService';

export const EXPORT_HISTORY_QUERY_KEY = 'export-history';

interface UseExportHistoryParams {
  page?: number;
  size?: number;
  report_type?: string | null;
  export_id?: number | null;
}

export const useExportHistory = (params: UseExportHistoryParams) =>
  useQuery({
    queryKey: [
      EXPORT_HISTORY_QUERY_KEY,
      params.page,
      params.size,
      params.report_type,
      params.export_id,
    ],
    queryFn: () => getExportHistory(params),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
