import { getApiErrorMessage } from '@/api/api';
import { toast } from '@/hooks/useToast';

export const showApiError = (error: unknown, fallback = 'Something went wrong.') => {
  toast.error(getApiErrorMessage(error) || fallback);
};
