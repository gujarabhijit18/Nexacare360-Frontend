import { getTodayAppointmentsApi, listAppointmentsApi, updateAppointmentApi, listDoctorsApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { DoctorOption, VisitAppointment, VisitStatus } from '../types';
import { getMockVisits, setMockVisitStatus, setMockVisits } from '../data/mockVisits';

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

function deriveVisitStatusFromAppointment(
  apiStatus: string,
  notes: string,
  doctorId?: string
): VisitStatus {
  const fromNotes = parseVisitStatusFromNotes(notes);
  if (fromNotes) return fromNotes;

  const s = apiStatus.toLowerCase();
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'completed') return 'Completed';
  if (s === 'in-progress' || s === 'in_progress') return 'In Consultation';
  if (doctorId) return 'Assigned';
  return 'Scheduled';
}

export function mapAppointmentToVisit(item: Record<string, unknown>): VisitAppointment {
  const appt = mapApiAppointmentToFrontend(item);
  const apiStatus = String(item.appointment_status ?? item.status ?? 'Scheduled');
  const visitStatus = deriveVisitStatusFromAppointment(apiStatus, appt.notes, appt.doctorId);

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

export async function fetchTodayVisits(): Promise<VisitAppointment[]> {
  return withVisitMockFallback(
    async () => {
      const res = await getTodayAppointmentsApi();
      if (res?.success && res?.data) {
        const visits = unwrapAppointmentList(res.data);
        if (visits.length > 0) return visits;
      }
      const listRes = await listAppointmentsApi({ page: 1, size: 1000 });
      if (listRes?.success && listRes?.data) {
        const visits = unwrapAppointmentList(listRes.data);
        if (visits.length > 0) return visits;
      }
      return getMockVisits();
    },
    () => getMockVisits()
  );
}

export async function searchVisits(query: string): Promise<VisitAppointment[]> {
  const allToday = await fetchTodayVisits();
  if (!query.trim()) return allToday;

  let extraVisits: VisitAppointment[] = [];
  try {
    const res = await listAppointmentsApi({ search: query, page: 1, size: 1000 });
    if (res?.success && res?.data) {
      extraVisits = unwrapAppointmentList(res.data);
    }
  } catch {
    // Fallback if listAppointmentsApi search fails
  }

  const map = new Map<string, VisitAppointment>();
  allToday.forEach((v) => map.set(v.appointmentId, v));
  extraVisits.forEach((v) => {
    if (!map.has(v.appointmentId)) {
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
  Scheduled: 'Arrived',
  Arrived: 'Checked In',
  'Checked In': 'Assigned',
  Assigned: 'In Consultation',
  'In Consultation': 'Completed',
  Completed: 'Checked Out',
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

  try {
    const payload: Record<string, unknown> = {
      notes: appendVisitStatusToNotes(extra?.notes ?? '', newStatus),
    };
    if (extra?.doctorId) payload.doctor_id = extra.doctorId;
    if (newStatus === 'In Consultation') payload.appointment_status = 'in-progress';
    if (newStatus === 'Completed' || newStatus === 'Checked Out') payload.appointment_status = 'completed';

    await updateAppointmentApi(visit.appointmentId, payload);
  } catch {
    setMockVisitStatus(visit.appointmentId, newStatus);
    const mocks = getMockVisits();
    setMockVisits(
      mocks.map((v) => (v.appointmentId === visit.appointmentId ? updated : v))
    );
  }

  return updated;
}
