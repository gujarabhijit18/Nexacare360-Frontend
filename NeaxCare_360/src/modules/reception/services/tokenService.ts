import type { QueueToken, TokenStatus } from '../types';
import { getMockTokens, setMockTokens } from '../data/mockTokens';

export async function fetchTokens(params?: Record<string, string>): Promise<QueueToken[]> {
  // Return local mock queue directly since backend endpoints are not implemented
  return getMockTokens();
}

export async function generateToken(appointmentId: string, patientName: string): Promise<QueueToken> {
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

export async function callNextPatient(): Promise<QueueToken | null> {
  const tokens = getMockTokens();
  const waiting = tokens.find((t) => t.status === 'Waiting');
  if (!waiting) return null;
  const updated = tokens.map((t) =>
    t.tokenId === waiting.tokenId ? { ...t, status: 'Called' as TokenStatus } : t
  );
  setMockTokens(updated);
  return { ...waiting, status: 'Called' };
}

export async function updateTokenStatus(tokenId: string, status: TokenStatus): Promise<QueueToken | null> {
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
