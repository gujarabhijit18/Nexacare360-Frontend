import api, { getApiErrorMessage } from '@/api/api';

export interface ScheduleCallPayload {
  patient_id: number;
  appointment_id: number;
  phone_number: string;
  call_type?: string;
  language?: string;
  scheduled_time: string;
}

export interface CallIdPayload {
  call_id: number;
}

export interface ConfirmAppointmentPayload {
  call_id: number;
  response_value: string;
}

export interface CancelAppointmentPayload {
  call_id: number;
  response_value: string;
}

export interface RescheduleAppointmentPayload {
  call_id: number;
  new_scheduled_time: string;
}

export interface CallHistoryParams {
  page?: number;
  size?: number;
  patient_id?: number;
  call_status?: string;
}

export interface VoiceCallItem {
  id?: number;
  call_id?: number;
  patient_id: number;
  appointment_id: number;
  hospital_id?: number;
  phone_number: string;
  call_type: string;
  language: string;
  scheduled_time: string;
  call_status: string;
  retry_count: number;
  provider: string;
  intent?: string;
  faq_hit?: boolean;
  ai_fallback?: boolean;
  transferred_to_reception?: boolean;
  booking_success?: boolean;
  created_at?: string;
}

export interface CallAnalyticsResponse {
  total_calls?: number;
  completed_calls?: number;
  failed_calls?: number;
  pending_calls?: number;
  busy_calls?: number;
  no_answer_calls?: number;
  confirmation_rate?: number;
  status_breakdown?: Record<string, number> | Array<{ status: string; count: number }>;
  language_breakdown?: Record<string, number> | Array<{ language: string; count: number }>;
}

export interface CallHistoryResponse {
  data?: {
    items?: VoiceCallItem[];
    total?: number;
    page?: number;
    size?: number;
    pages?: number;
  };
  items?: VoiceCallItem[];
  total?: number;
  page?: number;
  size?: number;
  pages?: number;
}

export const voiceReminderService = {
  getAnalytics: async (): Promise<CallAnalyticsResponse> => {
    try {
      const response = await api.get('/voice-reminder/call-analytics');
      return response.data?.data || response.data || {};
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  getPendingCalls: async (): Promise<VoiceCallItem[]> => {
    try {
      const response = await api.get('/voice-reminder/pending-calls');
      const data = response.data?.data || response.data || [];
      return Array.isArray(data) ? data : (data.items || []);
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  getCallHistory: async (params: CallHistoryParams = {}): Promise<{
    items: VoiceCallItem[];
    total: number;
    page: number;
    size: number;
    pages: number;
  }> => {
    try {
      const queryParams: Record<string, any> = {
        page: params.page || 1,
        size: params.size || 20,
      };
      if (params.patient_id !== undefined && params.patient_id !== null && !isNaN(params.patient_id)) {
        queryParams.patient_id = params.patient_id;
      }
      if (params.call_status && params.call_status !== 'all') {
        queryParams.call_status = params.call_status;
      }

      const response = await api.get('/voice-reminder/call-history', { params: queryParams });
      const raw = response.data?.data || response.data || {};
      
      const items = Array.isArray(raw) ? raw : (raw.items || []);
      const total = raw.total ?? items.length;
      const page = raw.page ?? params.page ?? 1;
      const size = raw.size ?? params.size ?? 20;
      const pages = (raw.pages ?? Math.ceil(total / size)) || 1;

      return { items, total, page, size, pages };
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  scheduleCall: async (payload: ScheduleCallPayload) => {
    try {
      const response = await api.post('/voice-reminder/schedule', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  startCall: async (payload: CallIdPayload) => {
    try {
      const response = await api.post('/voice-reminder/start-call', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  retryCall: async (payload: CallIdPayload) => {
    try {
      const response = await api.post('/voice-reminder/retry-call', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  confirmAppointment: async (payload: ConfirmAppointmentPayload) => {
    try {
      const response = await api.post('/voice-reminder/confirm-appointment', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  cancelAppointment: async (payload: CancelAppointmentPayload) => {
    try {
      const response = await api.post('/voice-reminder/cancel-appointment', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },

  rescheduleAppointment: async (payload: RescheduleAppointmentPayload) => {
    try {
      const response = await api.post('/voice-reminder/reschedule-appointment', payload);
      return response.data;
    } catch (error: any) {
      throw new Error(getApiErrorMessage(error));
    }
  },
};
