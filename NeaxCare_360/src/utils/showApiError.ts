import { getApiErrorMessage } from '@/api/api';
import { toast } from '@/hooks/useToast';

export const showApiError = (error: unknown, fallback = 'Something went wrong.') => {
  if (error && typeof error === 'object') {
    const record = error as Record<string, unknown>;
    if (record.sessionExpired === true) return;
    if (typeof record.message === 'string' && record.message.trim()) {
      toast.error(record.message);
      return;
    }
  }
  toast.error(getApiErrorMessage(error) || fallback);
};
