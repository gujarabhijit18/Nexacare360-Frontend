import * as XLSX from 'xlsx';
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

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PDF_MIME = 'application/pdf';
const EXPORT_TIMEOUT_MS = 60_000;

const isXlsxZip = (bytes: Uint8Array) => bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
const isOleXls = (bytes: Uint8Array) =>
  bytes.length >= 8 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
const isPdf = (bytes: Uint8Array) =>
  bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;

const bytesToText = (bytes: Uint8Array) => new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');

const decodeBase64ToBytes = (value: string): Uint8Array => {
  const cleaned = value.replace(/^data:[^;]+;base64,/i, '').replace(/\s/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const looksLikeBase64File = (value: string) => {
  const cleaned = value.replace(/^data:[^;]+;base64,/i, '').replace(/\s/g, '');
  return cleaned.length >= 80 && cleaned.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned);
};

const triggerBrowserDownload = (blob: Blob, filename: string) => {
  const fileURL = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = fileURL;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(fileURL);
};

const bytesToBlob = (bytes: Uint8Array, type: string) =>
  new Blob([bytes.slice().buffer as ArrayBuffer], { type });

const workbookToXlsxBlob = (workbook: XLSX.WorkBook) => {
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  return bytesToBlob(new Uint8Array(out as ArrayLike<number>), XLSX_MIME);
};

const rowsToXlsxBlob = (rows: unknown[]) => {
  const sheet = XLSX.utils.json_to_sheet(rows as Record<string, unknown>[]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Report');
  return workbookToXlsxBlob(workbook);
};

const extractTabularRows = (payload: unknown): Record<string, unknown>[] | null => {
  if (Array.isArray(payload)) {
    if (payload.length === 0) return [];
    if (payload.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
      return payload as Record<string, unknown>[];
    }
    return payload.map((value, index) => ({ index: index + 1, value }));
  }
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  for (const key of ['items', 'rows', 'records', 'results', 'reports', 'data']) {
    const nested = obj[key];
    if (Array.isArray(nested)) return extractTabularRows(nested);
  }
  for (const value of Object.values(obj)) {
    if (!value || typeof value !== 'object') continue;
    const nested = extractTabularRows(value);
    if (nested && nested.length > 0) return nested;
  }
  const skip = new Set(['success', 'message', 'status', 'filename', 'file_url', 'url', 'content_type']);
  const row: Record<string, unknown> = {};
  Object.entries(obj).forEach(([key, value]) => {
    if (skip.has(key) || value == null || typeof value === 'object') return;
    row[key] = value;
  });
  return Object.keys(row).length ? [row] : null;
};

const jsonErrorMessage = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  if (obj.success === false) {
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
    if (typeof obj.detail === 'string' && obj.detail.trim()) return obj.detail;
    return 'Export failed';
  }
  if (typeof obj.detail === 'string' && obj.detail.trim() && obj.data == null && obj.file == null) {
    return obj.detail;
  }
  return null;
};

const findEmbeddedFile = (payload: unknown): { bytes?: Uint8Array; url?: string; filename?: string } | null => {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const filename = typeof obj.filename === 'string' ? obj.filename : undefined;
  const nestedData = obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : null;

  const candidates: unknown[] = [
    obj.file,
    obj.content,
    obj.base64,
    obj.file_base64,
    obj.file_content,
    nestedData?.file,
    nestedData?.content,
    nestedData?.base64,
    nestedData?.file_base64,
    nestedData?.file_content,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && looksLikeBase64File(candidate)) {
      return { bytes: decodeBase64ToBytes(candidate), filename };
    }
  }

  const urlCandidates: unknown[] = [
    obj.file_url,
    obj.download_url,
    nestedData?.file_url,
    nestedData?.download_url,
  ];
  for (const candidate of urlCandidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return { url: candidate.trim(), filename: filename || (typeof nestedData?.filename === 'string' ? nestedData.filename : undefined) };
    }
  }
  return null;
};

const parseJsonPayload = (bytes: Uint8Array): unknown | null => {
  const text = bytesToText(bytes).trim();
  if (!text.startsWith('{') && !text.startsWith('[')) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const textToXlsxBlob = (text: string) => {
  const workbook = XLSX.read(text, { type: 'string' });
  return workbookToXlsxBlob(workbook);
};

const bytesToXlsxBlob = (bytes: Uint8Array) => {
  if (isXlsxZip(bytes)) return bytesToBlob(bytes, XLSX_MIME);
  if (isOleXls(bytes)) {
    const workbook = XLSX.read(bytes, { type: 'array' });
    return workbookToXlsxBlob(workbook);
  }
  const text = bytesToText(bytes).trim();
  if (!text) throw new Error('The export file was empty');
  if (text.startsWith('<')) {
    const workbook = XLSX.read(text, { type: 'string' });
    return workbookToXlsxBlob(workbook);
  }
  return textToXlsxBlob(text);
};

const bytesToPdfBlob = (bytes: Uint8Array) => {
  if (isPdf(bytes)) return bytesToBlob(bytes, PDF_MIME);
  throw new Error('The downloaded file is not a valid PDF');
};

const stripDefaultJsonContentType = (data: unknown, headers: { delete?: (name: string) => void } | undefined) => {
  headers?.delete?.('Content-Type');
  headers?.delete?.('content-type');
  return data;
};

const requestExportBuffer = async (url: string, params?: Record<string, string>) => {
  const response = await api.get(url, {
    params,
    responseType: 'arraybuffer',
    timeout: EXPORT_TIMEOUT_MS,
    transformRequest: [stripDefaultJsonContentType],
    headers: {
      Accept:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, application/pdf, application/octet-stream, application/json, */*',
    },
  });
  return {
    bytes: new Uint8Array(response.data as ArrayBuffer),
    headers: response.headers as Record<string, string | undefined>,
  };
};

const fetchFileUrlBuffer = async (fileUrl: string) => {
  const response = await api.get(fileUrl, {
    responseType: 'arraybuffer',
    timeout: EXPORT_TIMEOUT_MS,
    transformRequest: [stripDefaultJsonContentType],
    headers: { Accept: '*/*' },
  });
  return new Uint8Array(response.data as ArrayBuffer);
};

const resolveExportBytes = async (bytes: Uint8Array): Promise<{ bytes: Uint8Array; filename?: string }> => {
  const payload = parseJsonPayload(bytes);
  if (payload == null) return { bytes };

  const errorMessage = jsonErrorMessage(payload);
  if (errorMessage) throw new Error(errorMessage);

  const embedded = findEmbeddedFile(payload);
  if (embedded?.bytes) return { bytes: embedded.bytes, filename: embedded.filename };
  if (embedded?.url) {
    const remote = await fetchFileUrlBuffer(embedded.url);
    return { bytes: remote, filename: embedded.filename };
  }
  return { bytes };
};

const toExcelDownload = async (rawBytes: Uint8Array, fallbackName: string, headerFilename?: string) => {
  const resolved = await resolveExportBytes(rawBytes);
  const payload = parseJsonPayload(resolved.bytes);
  if (payload != null && !isXlsxZip(resolved.bytes) && !isOleXls(resolved.bytes)) {
    const errorMessage = jsonErrorMessage(payload);
    if (errorMessage) throw new Error(errorMessage);
    const rows = extractTabularRows(payload);
    if (rows == null) throw new Error('Excel export did not return a valid spreadsheet');
    const blob = rowsToXlsxBlob(rows);
    triggerBrowserDownload(blob, ensureExtension(headerFilename || resolved.filename || fallbackName, 'xlsx'));
    return;
  }
  const blob = bytesToXlsxBlob(resolved.bytes);
  triggerBrowserDownload(blob, ensureExtension(headerFilename || resolved.filename || fallbackName, 'xlsx'));
};

const toPdfDownload = async (rawBytes: Uint8Array, fallbackName: string, headerFilename?: string) => {
  const resolved = await resolveExportBytes(rawBytes);
  const blob = bytesToPdfBlob(resolved.bytes);
  triggerBrowserDownload(blob, ensureExtension(headerFilename || resolved.filename || fallbackName, 'pdf'));
};

const ensureExtension = (filename: string, ext: 'xlsx' | 'pdf') => {
  const cleaned = filename.replace(/['"]/g, '').trim() || `export.${ext}`;
  return cleaned.toLowerCase().endsWith(`.${ext}`) ? cleaned : `${cleaned.replace(/\.[^.]+$/, '')}.${ext}`;
};

const filenameFromDisposition = (headers: Record<string, string | undefined>) => {
  const disposition = headers['content-disposition'] || headers['Content-Disposition'];
  if (!disposition) return undefined;
  const utfMatch = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition);
  if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1].replace(/['"]/g, '').trim());
  const match = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i.exec(disposition);
  if (match?.[1]) return match[1].replace(/['"]/g, '').trim();
  return undefined;
};

const buildExportQuery = (params: ExportReportParams) => {
  const query: Record<string, string> = {
    report_type: params.report_type.trim(),
  };
  if (params.start_date) query.start_date = params.start_date;
  if (params.end_date) query.end_date = params.end_date;
  return query;
};

const readExportError = async (error: unknown) => {
  const axiosError = error as { response?: { data?: unknown } };
  const data = axiosError.response?.data;
  if (data instanceof ArrayBuffer) {
    const payload = parseJsonPayload(new Uint8Array(data));
    const fromJson = jsonErrorMessage(payload);
    if (fromJson) return fromJson;
    if (payload && typeof payload === 'object') {
      const obj = payload as Record<string, unknown>;
      if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
      if (typeof obj.detail === 'string' && obj.detail.trim()) return obj.detail;
    }
  }
  if (error instanceof Error && error.message && !error.message.startsWith('Request failed')) {
    return error.message;
  }
  return getApiErrorMessage(error);
};

export const exportAnalyticsPdf = async (params: ExportReportParams): Promise<void> => {
  try {
    const { bytes, headers } = await requestExportBuffer('/analytics/export/pdf', buildExportQuery(params));
    await toPdfDownload(
      bytes,
      `Analytics_Report_${params.report_type}_${Date.now()}.pdf`,
      filenameFromDisposition(headers),
    );
  } catch (error) {
    throw new Error(await readExportError(error), { cause: error });
  }
};

export const exportAnalyticsExcel = async (params: ExportReportParams): Promise<void> => {
  try {
    const { bytes, headers } = await requestExportBuffer('/analytics/export/excel', buildExportQuery(params));
    await toExcelDownload(
      bytes,
      `Analytics_Report_${params.report_type}_${Date.now()}.xlsx`,
      filenameFromDisposition(headers),
    );
  } catch (error) {
    throw new Error(await readExportError(error), { cause: error });
  }
};

export const downloadAnalyticsExport = async (exportId: string | number): Promise<void> => {
  try {
    const { bytes, headers } = await requestExportBuffer(`/analytics/exports/${exportId}/download`);
    const headerName = filenameFromDisposition(headers);
    const fallback = `Export_${exportId}_${Date.now()}`;
    const resolved = await resolveExportBytes(bytes);
    const name = headerName || resolved.filename;
    if (isPdf(resolved.bytes) || name?.toLowerCase().endsWith('.pdf')) {
      await toPdfDownload(resolved.bytes, `${fallback}.pdf`, name);
      return;
    }
    await toExcelDownload(resolved.bytes, `${fallback}.xlsx`, name);
  } catch (error) {
    throw new Error(await readExportError(error), { cause: error });
  }
};
