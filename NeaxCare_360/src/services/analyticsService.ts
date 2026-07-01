import api, { getApiErrorMessage } from '@/api/api';
import type {
  AiChatbotAnalytics,
  AnalyticsDashboard,
  AppointmentAnalytics,
  DoctorAnalytics,
  KpiItem,
  PatientAnalytics,
  RevenueAnalytics,
  RevenueDateRange,
  VoiceReminderAnalytics,
  WhatsappAnalytics,
} from '@/types/analytics';

interface AnalyticsDashboardResponse {
  success?: boolean;
  message?: string;
  data?: AnalyticsDashboard;
}

export const getAnalyticsDashboard = async (): Promise<AnalyticsDashboard> => {
  try {
    const response = await api.get<AnalyticsDashboardResponse>('/analytics/dashboard');
    const payload = response.data?.data;

    if (!payload) {
      throw new Error('Invalid analytics dashboard response');
    }

    return payload;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface RevenueAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: RevenueAnalytics;
}

export const getRevenueAnalytics = async (
  params: RevenueDateRange = {}
): Promise<RevenueAnalytics> => {
  try {
    const response = await api.get<RevenueAnalyticsResponse>('/analytics/revenue', {
      params: {
        ...(params.start_date ? { start_date: params.start_date } : {}),
        ...(params.end_date ? { end_date: params.end_date } : {}),
      },
    });
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid revenue analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface AppointmentAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: AppointmentAnalytics;
}

export const getAppointmentAnalytics = async (
  params: RevenueDateRange = {}
): Promise<AppointmentAnalytics> => {
  try {
    const response = await api.get<AppointmentAnalyticsResponse>('/analytics/appointments', {
      params: {
        ...(params.start_date ? { start_date: params.start_date } : {}),
        ...(params.end_date ? { end_date: params.end_date } : {}),
      },
    });
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid appointment analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface DoctorAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: DoctorAnalytics;
}

export const getDoctorAnalytics = async (): Promise<DoctorAnalytics> => {
  try {
    const response = await api.get<DoctorAnalyticsResponse>('/analytics/doctors');
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid doctor analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface PatientAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: PatientAnalytics;
}

export const getPatientAnalytics = async (): Promise<PatientAnalytics> => {
  try {
    const response = await api.get<PatientAnalyticsResponse>('/analytics/patients');
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid patient analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface AiChatbotAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: AiChatbotAnalytics;
}

export const getAiChatbotAnalytics = async (): Promise<AiChatbotAnalytics> => {
  try {
    const response = await api.get<AiChatbotAnalyticsResponse>('/analytics/ai-chatbot');
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid AI chatbot analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface VoiceReminderAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: VoiceReminderAnalytics;
}

export const getVoiceReminderAnalytics = async (): Promise<VoiceReminderAnalytics> => {
  try {
    const response = await api.get<VoiceReminderAnalyticsResponse>('/analytics/voice-reminder');
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid voice reminder analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface WhatsappAnalyticsResponse {
  success?: boolean;
  message?: string;
  data?: WhatsappAnalytics;
}

export const getWhatsappAnalytics = async (): Promise<WhatsappAnalytics> => {
  try {
    const response = await api.get<WhatsappAnalyticsResponse>('/analytics/whatsapp');
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid WhatsApp analytics response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface KpiListResponse {
  success?: boolean;
  message?: string;
  data?: KpiItem[];
}

export const getKpiList = async (category?: string): Promise<KpiItem[]> => {
  try {
    const response = await api.get<KpiListResponse>('/analytics/kpi', {
      params: category ? { category } : undefined,
    });
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid KPI list response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};
