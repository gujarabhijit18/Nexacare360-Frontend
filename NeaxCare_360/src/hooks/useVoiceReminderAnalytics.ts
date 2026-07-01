import { useQuery } from '@tanstack/react-query';
import { getVoiceReminderAnalytics } from '@/services/analyticsService';

export const VOICE_REMINDER_ANALYTICS_QUERY_KEY = ['voice-reminder-analytics'] as const;

export const useVoiceReminderAnalytics = () =>
  useQuery({
    queryKey: VOICE_REMINDER_ANALYTICS_QUERY_KEY,
    queryFn: getVoiceReminderAnalytics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
