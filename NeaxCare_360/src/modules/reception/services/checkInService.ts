import { getTodayAppointmentsApi, listAppointmentsApi, updateAppointmentApi, listDoctorsApi, checkInAppointmentApi, checkOutAppointmentApi, completeQueueTokenApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { DoctorOption, VisitAppointment, VisitStatus } from '../types';
import { getMockVisits, setMockVisitStatus, setMockVisits } from '../data/mockVisits';
import { updateTokenStatus } from './tokenService';

const VISIT_PREFIX = '[VISIT_STATUS:';

export function parseVisitStatusFromNotes(notes: string): VisitStatus | null {
  const match = notes.match(/\[VISIT_STATUS:([^\]]+)\]/);
  if (!match) return null;
  return match[1] as VisitStatus;
}

export function appendVisitStatusToNotes(notes: string, status: VisitStatus): string {
  const cleaned = notes.replace(/\[VISIT_STATUS:[^\]]+\]\s*/g, '').trim();
  return `${VISIT_PREFIX}${status}] ${cleaned}`.trim();
}

function getCancelledApptIdsFromStorage(): Set<string> {
  const cancelledIds = new Set<string>();
  try {
    const raw = localStorage.getItem('reception_queue_tokens_v8') || localStorage.getItem('reception_queue_tokens_v2');
    if (raw) {
      const tokens = JSON.parse(raw);
      if (Array.isArray(tokens)) {
        tokens.forEach((t: any) => {
          if (t.status === 'Cancelled' || String(t.status).toLowerCase() === 'cancelled') {
            if (t.appointmentId) cancelledIds.add(String(t.appointmentId));
            if (t.tokenId) cancelledIds.add(String(t.tokenId).replace(/^TK-?/i, ''));
          }
        });
      }
    }
  } catch (err) {
    console.warn('Error reading cancelled queue tokens:', err);
  }
  return cancelledIds;
}

function deriveVisitStatusFromAppointment(
  apiStatus: string,
  notes: string,
  doctorId?: string,
  isCancelledByAppt?: boolean,
  apptId?: string
): VisitStatus {
  const s = apiStatus.toLowerCase().trim();
  if (
    isCancelledByAppt ||
    s === 'cancelled' ||
    s === 'canceled' ||
    s === 'no_show' ||
    s === 'no-show' ||
    s === 'noshow'
  ) {
    return 'Cancelled';
  }

  if (apptId) {
    const cleanId = String(apptId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
    const cancelledIds = getCancelledApptIdsFromStorage();
    if (cancelledIds.has(String(apptId)) || cancelledIds.has(cleanId)) {
      return 'Cancelled';
    }
  }

  const fromNotes = parseVisitStatusFromNotes(notes);

  if (
    s === 'completed' ||
    s === 'checked-out' ||
    s === 'checked_out' ||
    s === 'checked out' ||
    s === 'success' ||
    s === 'paid' ||
    fromNotes === 'Completed' ||
    fromNotes === 'Checked Out'
  ) {
    return 'Completed';
  }
  if (
    s === 'in-progress' ||
    s === 'in_progress' ||
    s === 'in_consultation' ||
    s === 'in consultation' ||
    fromNotes === 'In Consultation'
  ) {
    return 'In Consultation';
  }
  if (s === 'checked-in' || s === 'checked_in' || s === 'checked in' || fromNotes === 'Checked In') {
    return 'Checked In';
  }

  if (fromNotes) return fromNotes;
  if (doctorId) return 'Assigned';
  return 'Scheduled';
}

export function mapAppointmentToVisit(item: Record<string, unknown>): VisitAppointment {
  const appt = mapApiAppointmentToFrontend(item);
  const apiStatus = String(item.appointment_status ?? item.status ?? appt.status ?? 'Scheduled');
  const isCancelled = appt.status === 'Cancelled';
  const visitStatus = deriveVisitStatusFromAppointment(apiStatus, appt.notes, appt.doctorId, isCancelled, appt.id);

  const appointmentNumber = String(
    item.appointment_number ??
    item.appointmentNumber ??
    item.appointment_no ??
    item.appointmentNo ??
    item.appointment_id ??
    item.id ??
    ''
  );

  return {
    appointmentId: appt.id,
    appointmentNumber,
    patientId: appt.patientId,
    patientName: appt.patientName,
    doctorId: appt.doctorId,
    doctorName: appt.doctorName,
    appointmentDate: appt.date,
    appointmentTime: appt.time,
    visitStatus,
  };
}

function unwrapAppointmentList(data: unknown): VisitAppointment[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data.map((item) => mapAppointmentToVisit(item as Record<string, unknown>));
  }
  const record = data as Record<string, unknown>;
  const items = record.items ?? record.appointments ?? record.data;
  if (Array.isArray(items)) {
    return items.map((item) => mapAppointmentToVisit(item as Record<string, unknown>));
  }
  return [];
}

async function withVisitMockFallback<T>(apiFn: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    const result = await apiFn();
    if (Array.isArray(result) && result.length === 0) return fallback();
    return result;
  } catch {
    return fallback();
  }
}

export function isTodayDate(dateStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayYmd = `${yyyy}-${mm}-${dd}`;

  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return clean.substring(0, 10) === todayYmd;
  }

  try {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }
  } catch {
    // fallback
  }

  return false;
}

export async function fetchTodayVisits(): Promise<VisitAppointment[]> {
  try {
    const res = await getTodayAppointmentsApi();
    if (res?.success && res?.data) {
      const visits = unwrapAppointmentList(res.data);
      const activeVisits = visits.filter((v) => v.visitStatus !== 'Cancelled');
      const todayOnly = activeVisits.filter((v) => isTodayDate(v.appointmentDate));
      if (todayOnly.length > 0 || visits.length > 0) return todayOnly.length > 0 ? todayOnly : activeVisits;
    }
    const listRes = await listAppointmentsApi({ page: 1, size: 1000 });
    if (listRes?.success && listRes?.data) {
      const visits = unwrapAppointmentList(listRes.data);
      const todayOnly = visits.filter((v) => v.visitStatus !== 'Cancelled' && isTodayDate(v.appointmentDate));
      if (todayOnly.length > 0) return todayOnly;
      return visits.filter((v) => v.visitStatus !== 'Cancelled');
    }
  } catch (err) {
    console.warn("Failed to fetch today's visits from API:", err);
  }
  return [];
}

export async function searchVisits(query: string): Promise<VisitAppointment[]> {
  const allToday = await fetchTodayVisits();
  if (!query.trim()) return allToday;

  let extraVisits: VisitAppointment[] = [];
  try {
    const res = await listAppointmentsApi({ search: query, page: 1, size: 1000 });
    if (res?.success && res?.data) {
      extraVisits = unwrapAppointmentList(res.data).filter(
        (v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled'
      );
    }
  } catch {
    // Fallback if listAppointmentsApi search fails
  }

  const map = new Map<string, VisitAppointment>();
  allToday.forEach((v) => {
    if (v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled') {
      map.set(v.appointmentId, v);
    }
  });
  extraVisits.forEach((v) => {
    if (!map.has(v.appointmentId) && v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled') {
      map.set(v.appointmentId, v);
    }
  });

  return Array.from(map.values());
}

export async function fetchDoctors(): Promise<DoctorOption[]> {
  try {
    const res = await listDoctorsApi({ page: 1, size: 1000 });
    if (res?.success && res?.data) {
      const data = res.data as unknown as Record<string, unknown>;
      const items = (data.items ?? data.doctors ?? data.data ?? data) as Record<string, unknown>[];
      if (Array.isArray(items)) {
        return items.map((d: any) => {
          const rawFee = d.consultation_fee ?? d.consultationFee ?? d.fee;
          return {
            id: String(d.id),
            name: `Dr. ${String(d.first_name ?? '')} ${String(d.last_name ?? '')}`.trim(),
            specialization: String(d.specialization ?? d.specialty ?? 'General Medicine'),
            consultation_fee: rawFee != null ? Number(rawFee) : undefined,
          };
        });
      }
    }
  } catch {
    // fallback
  }

  return [
    { id: 'D-01', name: 'Dr. Sarah Vance', specialization: 'Cardiology', consultation_fee: 800 },
    { id: 'D-02', name: 'Dr. Alexander Ross', specialization: 'General Medicine', consultation_fee: 500 },
    { id: 'D-03', name: 'Dr. Bruce Banner', specialization: 'Radiology', consultation_fee: 600 },
  ];
}

const NEXT_STATUS: Partial<Record<VisitStatus, VisitStatus>> = {
  Scheduled: 'Checked In',
  'Checked In': 'In Consultation',
  'In Consultation': 'Completed',
};

export function getNextVisitStatus(current: VisitStatus): VisitStatus | null {
  return NEXT_STATUS[current] ?? null;
}

export async function advanceVisitStatus(
  visit: VisitAppointment,
  newStatus: VisitStatus,
  extra?: { doctorId?: string; doctorName?: string; notes?: string }
): Promise<VisitAppointment> {
  const updated: VisitAppointment = {
    ...visit,
    visitStatus: newStatus,
    doctorId: extra?.doctorId ?? visit.doctorId,
    doctorName: extra?.doctorName ?? visit.doctorName,
  };

  const cleanId = String(visit.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
  const targetId = cleanId || visit.appointmentId;

  try {
    if (newStatus === 'Checked In') {
      try {
        await checkInAppointmentApi(targetId);
      } catch {
        try {
          await updateAppointmentApi(targetId, {
            notes: appendVisitStatusToNotes(extra?.notes ?? '', newStatus),
            appointment_status: 'Checked-In',
          } as any);
        } catch {
          // Fallback gracefully on backend error
        }
      }
    } else if (newStatus === 'Checked Out' || newStatus === 'Completed') {
      try {
        await checkInAppointmentApi(targetId);
      } catch {
        // Ignore if check-in fails or is already checked in
      }
      try {
        await checkOutAppointmentApi(targetId);
      } catch {
        // Fallback
      }
      try {
        await completeQueueTokenApi(targetId);
      } catch {
        // Fallback
      }
      try {
        await updateAppointmentApi(targetId, {
          notes: appendVisitStatusToNotes(extra?.notes ?? '', 'Completed'),
          appointment_status: 'Checked-Out',
        } as any);
      } catch {
        // Fallback
      }
      updateTokenStatus(`TK-${targetId}`, 'Completed').catch(() => {});
    } else {
      try {
        const payload: Record<string, unknown> = {
          notes: appendVisitStatusToNotes(extra?.notes ?? '', newStatus),
        };
        if (extra?.doctorId) payload.doctor_id = extra.doctorId;
        if (newStatus === 'In Consultation') payload.appointment_status = 'in-progress';

        await updateAppointmentApi(targetId, payload);
      } catch {
        // Fallback gracefully on backend error
      }
    }
  } catch {
    // Fallthrough fallback
  }

  setMockVisitStatus(visit.appointmentId, newStatus);
  const mocks = getMockVisits();
  setMockVisits(
    mocks.map((v) => (v.appointmentId === visit.appointmentId ? updated : v))
  );

  return updated;
}
