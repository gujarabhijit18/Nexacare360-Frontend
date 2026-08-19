import api, { getApiErrorMessage } from '@/api/api';
import type {
  CreateFaqPayload,
  UpdateFaqPayload,
  VoiceFaqApiResponse,
} from '../types';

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
