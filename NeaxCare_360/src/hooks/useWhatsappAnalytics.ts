import { useQuery } from '@tanstack/react-query';
import { getWhatsappAnalytics } from '@/services/analyticsService';

export const WHATSAPP_ANALYTICS_QUERY_KEY = ['whatsapp-analytics'] as const;

export const useWhatsappAnalytics = () =>
  useQuery({
    queryKey: WHATSAPP_ANALYTICS_QUERY_KEY,
    queryFn: getWhatsappAnalytics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
