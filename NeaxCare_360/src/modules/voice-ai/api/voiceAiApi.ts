import api, { getApiErrorMessage } from '@/api/api';
import type {
  CreateDocumentPayload,
  CreateFaqPayload,
  CreatePolicyPayload,
  UpdateDocumentPayload,
  UpdateFaqPayload,
  UpdatePolicyPayload,
  VoiceAnalyticsSummaryApiResponse,
  CallbackTicketApiResponse,
  VoiceDocumentApiResponse,
  VoiceFaqApiResponse,
  VoicePolicyApiResponse,
  VoiceConfig,
  CreateVoiceConfigPayload,
  UpdateVoiceConfigPayload,
} from '../types';
import { LANGUAGE_DISPLAY_TO_CODE } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


// ─── FAQ API Service ────────────────────────────────────────────────────────

export async function listFaqsApi(
  hospitalId: number,
  language?: string | null
): Promise<VoiceFaqApiResponse[]> {
  const params: Record<string, string> = {};
  if (language) params.language = language;
  const res = await api.get(`/voice/hospitals/${hospitalId}/faqs`, { params });
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : [];
}

export async function createFaqApi(
  hospitalId: number,
  payload: CreateFaqPayload
): Promise<VoiceFaqApiResponse> {
  const res = await api.post(`/voice/hospitals/${hospitalId}/faqs`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function updateFaqApi(
  faqId: number,
  payload: UpdateFaqPayload
): Promise<VoiceFaqApiResponse> {
  const res = await api.put(`/voice/faqs/${faqId}`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function seedFaqsApi(
  hospitalId: number
): Promise<unknown> {
  const res = await api.post(`/voice/hospitals/${hospitalId}/faqs/seed`);
  return res?.data?.data ?? res?.data;
}

// ─── Policy API Service ──────────────────────────────────────────────────────

export async function listPoliciesApi(
  hospitalId: number,
  language?: string | null
): Promise<VoicePolicyApiResponse[]> {
  const params: Record<string, string> = {};
  if (language) {
    const code = LANGUAGE_DISPLAY_TO_CODE[language] || language;
    params.language = code;
  }
  const res = await api.get(`/voice/hospitals/${hospitalId}/policies`, { params });
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : [];
}

export async function createPolicyApi(
  hospitalId: number,
  payload: CreatePolicyPayload
): Promise<VoicePolicyApiResponse> {
  const res = await api.post(`/voice/hospitals/${hospitalId}/policies`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function updatePolicyApi(
  policyId: number,
  payload: UpdatePolicyPayload
): Promise<VoicePolicyApiResponse> {
  const res = await api.put(`/voice/policies/${policyId}`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

// ─── Document API Service ───────────────────────────────────────────────────

export async function listDocumentsApi(
  hospitalId: number,
  language?: string | null
): Promise<VoiceDocumentApiResponse[]> {
  const params: Record<string, string> = {};
  if (language) {
    const code = LANGUAGE_DISPLAY_TO_CODE[language] || language;
    params.language = code;
  }
  const res = await api.get(`/voice/hospitals/${hospitalId}/documents`, { params });
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : [];
}

export async function createDocumentApi(
  hospitalId: number,
  payload: CreateDocumentPayload
): Promise<VoiceDocumentApiResponse> {
  const res = await api.post(`/voice/hospitals/${hospitalId}/documents`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function updateDocumentApi(
  docId: number,
  payload: UpdateDocumentPayload
): Promise<VoiceDocumentApiResponse> {
  const res = await api.put(`/voice/documents/${docId}`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

// ─── Analytics API Service ──────────────────────────────────────────────────

export async function getAnalyticsSummaryApi(
  hospitalId?: number | null,
  start?: string | null,
  end?: string | null
): Promise<VoiceAnalyticsSummaryApiResponse> {
  const params: Record<string, any> = {};
  if (hospitalId !== undefined && hospitalId !== null) params.hospital_id = hospitalId;
  if (start) params.start = start;
  if (end) params.end = end;
  const res = await api.get('/voice/analytics/summary', { params });
  const data = res?.data?.data ?? res?.data;
  return data;
}

// ─── Callback Tickets API Service ───────────────────────────────────────────

export async function listCallbackTicketsApi(
  hospitalId?: number | null,
  limit: number = 50
): Promise<CallbackTicketApiResponse[]> {
  const params: Record<string, any> = { limit };
  if (hospitalId !== undefined && hospitalId !== null) params.hospital_id = hospitalId;
  const res = await api.get('/voice/callback-tickets', { params });
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : [];
}

// ─── Voice Configuration API Service ───────────────────────────────────────

export async function getVoiceConfigApi(hospitalId: number): Promise<VoiceConfig> {
  const res = await api.get(`/voice/hospitals/${hospitalId}/voice-config`);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function createVoiceConfigApi(
  hospitalId: number,
  payload: CreateVoiceConfigPayload
): Promise<VoiceConfig> {
  const res = await api.post(`/voice/hospitals/${hospitalId}/voice-config`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}

export async function updateVoiceConfigApi(
  hospitalId: number,
  payload: UpdateVoiceConfigPayload
): Promise<VoiceConfig> {
  const res = await api.put(`/voice/hospitals/${hospitalId}/voice-config`, payload);
  const data = res?.data?.data ?? res?.data;
  return data;
}




