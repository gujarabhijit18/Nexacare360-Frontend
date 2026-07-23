import type { QueueToken, TokenStatus } from '../types';
import { getTodayAppointmentsApi, listPatientsApi, getPatientByIdApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { getMockTokens } from '../data/mockTokens';

const STORAGE_KEY = 'reception_queue_tokens_v2';

async function fetchPatientsLookup(patientIds: string[]): Promise<Record<string, string>> {
  const lookup: Record<string, string> = {};
  try {
    const res = await listPatientsApi({ page: 1, size: 100 });
    const items = Array.isArray(res?.data)
      ? res.data
      : (res?.data?.items ?? []);
    if (Array.isArray(items)) {
      items.forEach((p: any) => {
        const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
        if (name) {
          lookup[String(p.id)] = name;
        }
      });
    }
  } catch (err) {
    console.warn('Failed to fetch patients list for queue lookups:', err);
  }

  // Fetch missing patient IDs individually
  const missingIds = patientIds.filter(id => id && !lookup[id] && /^\d+$/.test(id));
  if (missingIds.length > 0) {
    await Promise.all(
      missingIds.map(async (id) => {
        try {
          const res = await getPatientByIdApi(id);
          if (res?.success && res?.data) {
            const p = res.data;
            const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
            if (name) {
              lookup[id] = name;
            }
          }
        } catch (err) {
          console.warn(`Failed to fetch individual patient details for ID ${id}:`, err);
        }
      })
    );
  }

  return lookup;
}

export async function fetchTokens(): Promise<QueueToken[]> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      storedTokens = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to parse stored tokens:', err);
  }

  try {
    const apptRes = await getTodayAppointmentsApi();
    if (apptRes?.success && apptRes?.data) {
      const items = Array.isArray(apptRes.data)
        ? apptRes.data
        : ((apptRes.data as any).items ?? []);

      if (Array.isArray(items) && items.length > 0) {
        // Collect patient IDs
        const patientIds = items
          .map(item => String(item.patient_id || item.patientId || ''))
          .filter(Boolean);
        
        const patientsLookup = await fetchPatientsLookup(patientIds);
        const todayTokens: QueueToken[] = [];

        items.forEach((item, index) => {
          const appt = mapApiAppointmentToFrontend(item);
          
          let patientName = appt.patientName;
          const pId = String(item.patient_id || item.patientId || '');
          if (pId && patientsLookup[pId]) {
            patientName = patientsLookup[pId];
          }
          if (pId) {
            patientName = `${patientName} (ID: ${pId})`;
          }

          const existing = storedTokens.find((t) => t.appointmentId === appt.id || t.tokenId === `TK-${appt.id}`);
          const apptStatusLower = (appt.status || '').toLowerCase();
          const isApptCancelled = apptStatusLower === 'cancelled' || apptStatusLower === 'canceled';

          if (existing) {
            existing.patientName = patientName;
            if (isApptCancelled) {
              existing.status = 'Cancelled';
              if (!existing.cancelReason) {
                const apptObj = appt as any;
                existing.cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || 'Cancelled by patient or reception';
              }
            } else if (apptStatusLower === 'completed') {
              existing.status = 'Completed';
            }
            todayTokens.push(existing);
          } else {
            let initialStatus: TokenStatus = 'Waiting';
            let cancelReason: string | undefined = undefined;
            if (apptStatusLower === 'completed') {
              initialStatus = 'Completed';
            } else if (isApptCancelled) {
              initialStatus = 'Cancelled';
              const apptObj = appt as any;
              cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || 'Cancelled by patient or reception';
            } else if (apptStatusLower === 'in-progress' || apptStatusLower === 'in_consultation') {
              initialStatus = 'In Consultation';
            }

            const nextNum = index + 1;
            const tokenNumber = `A-${String(nextNum).padStart(2, '0')}`;
            
            todayTokens.push({
              tokenId: `TK-${appt.id}`,
              appointmentId: appt.id,
              tokenNumber,
              patientName,
              status: initialStatus,
              createdAt: new Date().toISOString(),
              ...(cancelReason ? { cancelReason } : {}),
            });
          }
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(todayTokens));
        return todayTokens;
      }
    }
  } catch (err) {
    console.warn('Failed to load today\'s appointments from API, using local storage or fallback:', err);
  }

  // Fallback to mock tokens if no stored tokens or empty
  if (storedTokens.length === 0) {
    const mocks = getMockTokens();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mocks));
    return mocks;
  }

  return storedTokens;
}

export async function generateToken(appointmentId: string, patientName: string): Promise<QueueToken> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch {}

  // Check if token already exists
  const existing = storedTokens.find((t) => t.appointmentId === appointmentId);
  if (existing) {
    if (existing.status === 'Cancelled') {
      existing.status = 'Waiting';
      existing.createdAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedTokens));
    }
    return existing;
  }

  const nextNum = storedTokens.length + 1;
  const newToken: QueueToken = {
    tokenId: `TK-${appointmentId}`,
    appointmentId,
    tokenNumber: `A-${String(nextNum + 10).padStart(2, '0')}`,
    patientName,
    status: 'Waiting',
    createdAt: new Date().toISOString(),
  };

  storedTokens.push(newToken);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(storedTokens));
  return newToken;
}

export async function callNextPatient(): Promise<QueueToken | null> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch {}

  const waiting = storedTokens.find((t) => t.status === 'Waiting');
  if (!waiting) return null;

  const updated = storedTokens.map((t) =>
    t.tokenId === waiting.tokenId ? { ...t, status: 'Called' as TokenStatus } : t
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return { ...waiting, status: 'Called' };
}

export async function updateTokenStatus(tokenId: string, status: TokenStatus, cancelReason?: string): Promise<QueueToken | null> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch {}

  let updatedToken: QueueToken | null = null;
  const updated = storedTokens.map((t) => {
    if (t.tokenId === tokenId) {
      updatedToken = {
        ...t,
        status,
        ...(cancelReason ? { cancelReason } : t.cancelReason ? { cancelReason: t.cancelReason } : {}),
      };
      return updatedToken;
    }
    return t;
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updatedToken;
}
