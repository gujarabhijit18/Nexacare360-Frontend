import { useQuery } from '@tanstack/react-query';
import { getAiChatbotAnalytics } from '@/services/analyticsService';

export const AI_CHATBOT_ANALYTICS_QUERY_KEY = ['ai-chatbot-analytics'] as const;

export const useAiChatbotAnalytics = () =>
  useQuery({
    queryKey: AI_CHATBOT_ANALYTICS_QUERY_KEY,
    queryFn: getAiChatbotAnalytics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
