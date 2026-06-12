import {
  listTokensApi,
  generateTokenApi,
  callNextPatientApi,
  updateTokenStatusApi,
} from '@/api/api';
import type { QueueToken, TokenStatus } from '../types';
import { getMockTokens, setMockTokens } from '../data/mockTokens';

function mapApiTokenToFrontend(item: Record<string, unknown>): QueueToken {
  return {
    tokenId: String(item.token_id ?? item.tokenId ?? item.id ?? ''),
    appointmentId: String(item.appointment_id ?? item.appointmentId ?? ''),
    tokenNumber: String(item.token_number ?? item.tokenNumber ?? ''),
    patientName: String(item.patient_name ?? item.patientName ?? 'Unknown Patient'),
    status: (item.status as TokenStatus) ?? 'Waiting',
    createdAt: String(item.created_at ?? item.createdAt ?? new Date().toISOString()),
  };
}

function unwrapTokenList(data: unknown): QueueToken[] {
  if (!data) return [];
  if (Array.isArray(data)) return data.map((item) => mapApiTokenToFrontend(item as Record<string, unknown>));
  const record = data as Record<string, unknown>;
  const items = record.items ?? record.tokens ?? record.data;
  if (Array.isArray(items)) {
    return items.map((item) => mapApiTokenToFrontend(item as Record<string, unknown>));
  }
  return [];
}

async function withMockFallback<T>(apiFn: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await apiFn();
  } catch {
    return fallback();
  }
}

export async function fetchTokens(params?: Record<string, string>): Promise<QueueToken[]> {
  return withMockFallback(
    async () => {
      const res = await listTokensApi(params);
      if (res?.success && res?.data) return unwrapTokenList(res.data);
      return getMockTokens();
    },
    () => getMockTokens()
  );
}

export async function generateToken(appointmentId: string, patientName: string): Promise<QueueToken> {
  return withMockFallback(
    async () => {
      const res = await generateTokenApi({ appointment_id: appointmentId });
      if (res?.success && res?.data) return mapApiTokenToFrontend(res.data as Record<string, unknown>);
      throw new Error('Failed to generate token');
    },
    () => {
      const tokens = getMockTokens();
      const nextNum = tokens.length + 1;
      const newToken: QueueToken = {
        tokenId: `TK-${String(nextNum).padStart(3, '0')}`,
        appointmentId,
        tokenNumber: `A-${String(nextNum + 10).padStart(2, '0')}`,
        patientName,
        status: 'Waiting',
        createdAt: new Date().toISOString(),
      };
      setMockTokens([...tokens, newToken]);
      return newToken;
    }
  );
}

export async function callNextPatient(): Promise<QueueToken | null> {
  return withMockFallback(
    async () => {
      const res = await callNextPatientApi();
      if (res?.success && res?.data) return mapApiTokenToFrontend(res.data as Record<string, unknown>);
      return null;
    },
    () => {
      const tokens = getMockTokens();
      const waiting = tokens.find((t) => t.status === 'Waiting');
      if (!waiting) return null;
      const updated = tokens.map((t) =>
        t.tokenId === waiting.tokenId ? { ...t, status: 'Called' as TokenStatus } : t
      );
      setMockTokens(updated);
      return { ...waiting, status: 'Called' };
    }
  );
}

export async function updateTokenStatus(tokenId: string, status: TokenStatus): Promise<QueueToken | null> {
  return withMockFallback(
    async () => {
      const res = await updateTokenStatusApi(tokenId, { status });
      if (res?.success && res?.data) return mapApiTokenToFrontend(res.data as Record<string, unknown>);
      return null;
    },
    () => {
      const tokens = getMockTokens();
      let updatedToken: QueueToken | null = null;
      const updated = tokens.map((t) => {
        if (t.tokenId === tokenId) {
          updatedToken = { ...t, status };
          return updatedToken;
        }
        return t;
      });
      setMockTokens(updated);
      return updatedToken;
    }
  );
}
