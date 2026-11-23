import api, { getApiErrorMessage } from '@/api/api';
import type {
  AiChatbotAnalytics,
  AnalyticsDashboard,
  AppointmentAnalytics,
  DashboardChart,
  DoctorAnalytics,
  KpiItem,
  PatientAnalytics,
  RevenueAnalytics,
  RevenueDateRange,
  VoiceReminderAnalytics,
  WhatsappAnalytics,
  AnalyticsReportResponse,
  ExportHistoryResponse,
} from '@/types/analytics';

const asArray = <T>(value: T[] | undefined | null): T[] => (Array.isArray(value) ? value : []);
const asNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' && value.trim() ? value : fallback;

const unwrapAnalyticsPayload = <T>(responseData: unknown): T | undefined => {
  if (!responseData || typeof responseData !== 'object') return undefined;
  const root = responseData as { data?: T; success?: boolean };
  if (root.data && typeof root.data === 'object') return root.data;
  if ('module' in root || 'metrics' in root || 'charts' in root || 'revenue' in root) {
    return responseData as T;
  }
  return undefined;
};

const normalizeCharts = (charts: DashboardChart[] | undefined | null): DashboardChart[] =>
  asArray(charts).map((chart) => ({
    name: asString(chart?.name, 'Chart'),
    data: asArray(chart?.data).map((item) => ({
      label: asString(item?.label, ''),
      value: asNumber(item?.value),
      metadata: item?.metadata,
    })),
  }));

const emptyAiChatbotAnalytics = (): AiChatbotAnalytics => ({
  module: 'ai_chatbot',
  period_start: '',
  period_end: '',
  metrics: {
    total_sessions: 0,
    active_sessions: 0,
    escalated_sessions: 0,
    total_messages: 0,
    top_intents: [],
    avg_messages_per_session: 0,
    booking_conversions: 0,
    booking_conversion_rate: 0,
  },
  charts: [],
});

const emptyVoiceReminderAnalytics = (): VoiceReminderAnalytics => ({
  module: 'voice_reminder',
  period_start: '',
  period_end: '',
  metrics: {
    total_calls: 0,
    completed_calls: 0,
    failed_calls: 0,
    pending_calls: 0,
    status_breakdown: [],
    language_breakdown: [],
  },
  charts: [],
});

const emptyWhatsappAnalytics = (): WhatsappAnalytics => ({
  module: 'whatsapp',
  period_start: '',
  period_end: '',
  metrics: {
    total_sent: 0,
    total_delivered: 0,
    total_read: 0,
    total_failed: 0,
    delivery_rate: 0,
    read_rate: 0,
    message_type_breakdown: [],
  },
  charts: [],
});

const normalizeAiChatbotAnalytics = (data?: Partial<AiChatbotAnalytics> | null): AiChatbotAnalytics => {
  const fallback = emptyAiChatbotAnalytics();
  const metrics = data?.metrics ?? fallback.metrics;
  return {
    module: asString(data?.module, fallback.module),
    period_start: asString(data?.period_start, fallback.period_start),
    period_end: asString(data?.period_end, fallback.period_end),
    metrics: {
      total_sessions: asNumber(metrics.total_sessions),
      active_sessions: asNumber(metrics.active_sessions),
      escalated_sessions: asNumber(metrics.escalated_sessions),
      total_messages: asNumber(metrics.total_messages),
      top_intents: asArray(metrics.top_intents),
      avg_messages_per_session: asNumber(metrics.avg_messages_per_session),
      booking_conversions: asNumber(metrics.booking_conversions),
      booking_conversion_rate: asNumber(metrics.booking_conversion_rate),
    },
    charts: normalizeCharts(data?.charts),
  };
};

const normalizeVoiceReminderAnalytics = (
  data?: Partial<VoiceReminderAnalytics> | null
): VoiceReminderAnalytics => {
  const fallback = emptyVoiceReminderAnalytics();
  const metrics = data?.metrics ?? fallback.metrics;
  return {
    module: asString(data?.module, fallback.module),
    period_start: asString(data?.period_start, fallback.period_start),
    period_end: asString(data?.period_end, fallback.period_end),
    metrics: {
      total_calls: asNumber(metrics.total_calls),
      completed_calls: asNumber(metrics.completed_calls),
      failed_calls: asNumber(metrics.failed_calls),
      pending_calls: asNumber(metrics.pending_calls),
      status_breakdown: asArray(metrics.status_breakdown),
      language_breakdown: asArray(metrics.language_breakdown),
    },
    charts: normalizeCharts(data?.charts),
  };
};

const normalizeWhatsappAnalytics = (data?: Partial<WhatsappAnalytics> | null): WhatsappAnalytics => {
  const fallback = emptyWhatsappAnalytics();
  const metrics = data?.metrics ?? fallback.metrics;
  return {
    module: asString(data?.module, fallback.module),
    period_start: asString(data?.period_start, fallback.period_start),
    period_end: asString(data?.period_end, fallback.period_end),
    metrics: {
      total_sent: asNumber(metrics.total_sent),
      total_delivered: asNumber(metrics.total_delivered),
      total_read: asNumber(metrics.total_read),
      total_failed: asNumber(metrics.total_failed),
      delivery_rate: asNumber(metrics.delivery_rate),
      read_rate: asNumber(metrics.read_rate),
      message_type_breakdown: asArray(metrics.message_type_breakdown),
    },
    charts: normalizeCharts(data?.charts),
  };
};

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
    const data = unwrapAnalyticsPayload<AiChatbotAnalytics>(response.data);
    return normalizeAiChatbotAnalytics(data);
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
    const data = unwrapAnalyticsPayload<VoiceReminderAnalytics>(response.data);
    return normalizeVoiceReminderAnalytics(data);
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
    const data = unwrapAnalyticsPayload<WhatsappAnalytics>(response.data);
    return normalizeWhatsappAnalytics(data);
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

interface GetAnalyticsReportsParams {
  page?: number;
  size?: number;
  report_type?: string;
  status?: string;
}

interface AnalyticsReportsApiResponse {
  success?: boolean;
  message?: string;
  data?: AnalyticsReportResponse;
}

export const getAnalyticsReports = async (
  params: GetAnalyticsReportsParams
): Promise<AnalyticsReportResponse> => {
  try {
    const response = await api.get<AnalyticsReportsApiResponse>('/analytics/reports', {
      params,
    });
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid reports response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

interface GetExportHistoryParams {
  page?: number;
  size?: number;
  report_type?: string | null;
  export_id?: number | null;
}

interface ExportHistoryApiResponse {
  success?: boolean;
  message?: string;
  data?: ExportHistoryResponse;
}

export const getExportHistory = async (
  params: GetExportHistoryParams
): Promise<ExportHistoryResponse> => {
  try {
    const response = await api.get<ExportHistoryApiResponse>('/analytics/exports', {
      params,
    });
    const data = response.data?.data;

    if (!data) {
      throw new Error('Invalid export history response');
    }

    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

export interface ExportReportParams {
  report_type: string;
  start_date?: string | null;
  end_date?: string | null;
}

export const exportAnalyticsPdf = async (params: ExportReportParams): Promise<void> => {
  try {
    const response = await api.get('/analytics/export/pdf', {
      params,
      responseType: 'blob', // Important for file downloads
    });
    
    // Use Blob directly from the response
    const file = response.data as Blob;
    const fileURL = URL.createObjectURL(file);
    
    const a = document.createElement('a');
    a.href = fileURL;
    a.download = `Analytics_Report_${params.report_type}_${new Date().getTime()}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(fileURL);
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

export const exportAnalyticsExcel = async (params: ExportReportParams): Promise<void> => {
  try {
    const response = await api.get('/analytics/export/excel', {
      params,
      responseType: 'blob', // Important for file downloads
    });
    
    // Use Blob directly from the response
    const file = response.data as Blob;
    const fileURL = URL.createObjectURL(file);
    
    const a = document.createElement('a');
    a.href = fileURL;
    a.download = `Analytics_Report_${params.report_type}_${new Date().getTime()}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(fileURL);
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};

export const downloadAnalyticsExport = async (exportId: string | number): Promise<void> => {
  try {
    const response = await api.get(`/analytics/exports/${exportId}/download`, {
      responseType: 'blob', // Important for file downloads
    });
    
    const headers = response.headers as Record<string, string | undefined>;
    
    const file = response.data as Blob;
    const fileURL = URL.createObjectURL(file);
    
    // Try to extract filename from content-disposition header if present
    const disposition = headers['content-disposition'];
    let filename = `Export_${exportId}_${new Date().getTime()}`;
    if (disposition && disposition.indexOf('attachment') !== -1) {
      const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
      const matches = filenameRegex.exec(disposition);
      if (matches != null && matches[1]) { 
        filename = matches[1].replace(/['"]/g, '');
      }
    }
    
    const a = document.createElement('a');
    a.href = fileURL;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(fileURL);
  } catch (error) {
    throw new Error(getApiErrorMessage(error), { cause: error });
  }
};
