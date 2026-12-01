import type { Appointment } from '@/data/appointments';

export const DEFAULT_OFFLINE_SLOTS = [
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
] as const;

export function normalizeAppointmentSlot(timeStr: string): string {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const modifier = match[4];
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
  if (modifier) {
    if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
    if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function convert24hTo12hSlot(timeStr: string): string {
  if (!timeStr || typeof timeStr !== 'string') return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return '';
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return '';
  }
  const modifier = hours >= 12 ? 'PM' : 'AM';
  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${modifier}`;
}

export interface DoctorScheduleSlotItem {
  id?: number | string;
  day_of_week?: number | string;
  start_time?: string;
  end_time?: string;
  slot_duration_minutes?: number | string;
  is_active?: boolean;
  [key: string]: unknown;
}

export function expandDoctorScheduleToSlots(
  scheduleRows: DoctorScheduleSlotItem[] | unknown[] | null | undefined,
  date: string
): string[] {
  if (!Array.isArray(scheduleRows) || !date) return [];
  const dateObj = new Date(date);
  if (Number.isNaN(dateObj.getTime())) return [];
  const jsDay = dateObj.getDay();
  const apiDay0 = (jsDay + 6) % 7;
  const apiDay1 = jsDay === 0 ? 7 : jsDay;
  const daySlots = (scheduleRows as DoctorScheduleSlotItem[]).filter(
    (row) => row?.day_of_week === apiDay0 || row?.day_of_week === apiDay1
  );

  const seen = new Set<string>();
  const rawSlots: string[] = [];
  for (const slot of daySlots) {
    if (!slot?.start_time || !slot?.end_time) continue;
    const startParts = String(slot.start_time).split(':');
    const endParts = String(slot.end_time).split(':');
    const duration = Number(slot.slot_duration_minutes) || 30;
    let currentMin = parseInt(startParts[0], 10) * 60 + parseInt(startParts[1], 10);
    const endMin = parseInt(endParts[0], 10) * 60 + parseInt(endParts[1], 10);
    if (!Number.isFinite(currentMin) || !Number.isFinite(endMin)) continue;

    while (currentMin < endMin) {
      const h = Math.floor(currentMin / 60);
      const m = currentMin % 60;
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
      const display = convert24hTo12hSlot(timeStr);
      const key = normalizeAppointmentSlot(display);
      if (display && key && !seen.has(key)) {
        seen.add(key);
        rawSlots.push(display);
      }
      currentMin += duration;
    }
  }
  rawSlots.sort((a, b) => normalizeAppointmentSlot(a).localeCompare(normalizeAppointmentSlot(b)));
  return rawSlots;
}

export function isAppointmentSlotTaken(
  appointments: Appointment[],
  options: {
    doctorId: string;
    date: string;
    slot: string;
    doctorName?: string;
    ignoreAppointmentId?: string | number | null;
  }
): boolean {
  const slotKey = normalizeAppointmentSlot(options.slot);
  const doctorName = (options.doctorName || '').toLowerCase().replace(/^dr\.?\s*/, '').trim();
  return appointments.some((appt) => {
    if (options.ignoreAppointmentId != null && String(appt.id) === String(options.ignoreAppointmentId)) {
      return false;
    }
    if (String(appt.status || '').toLowerCase() === 'cancelled') return false;
    const sameDoctor =
      String(appt.doctorId) === String(options.doctorId) ||
      (doctorName && appt.doctorName.toLowerCase().includes(doctorName));
    return (
      sameDoctor &&
      appt.date === options.date &&
      normalizeAppointmentSlot(appt.time) === slotKey
    );
  });
}

export function filterFreeAppointmentSlots(
  slots: string[],
  appointments: Appointment[],
  options: {
    doctorId: string;
    date: string;
    doctorName?: string;
    ignoreAppointmentId?: string | number | null;
    todayStr: string;
  }
): string[] {
  const free = slots.filter(
    (slot) =>
      !isAppointmentSlotTaken(appointments, {
        doctorId: options.doctorId,
        date: options.date,
        slot,
        doctorName: options.doctorName,
        ignoreAppointmentId: options.ignoreAppointmentId,
      })
  );
  if (options.date !== options.todayStr) return free;
  const now = new Date();
  const currentTime24h = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return free.filter((slot) => normalizeAppointmentSlot(slot) > currentTime24h);
}

export function isAppointmentSlotConflictError(error: unknown): boolean {
  const err = error as {
    status?: number;
    slotConflict?: boolean;
    response?: { status?: number; data?: { message?: string } };
    message?: string;
  };
  if (err?.slotConflict) return true;
  const status = err?.status ?? err?.response?.status;
  const message = String(err?.message || err?.response?.data?.message || '').toLowerCase();
  if (status === 409) return true;
  return /already booked|slot.*(taken|unavailable|not available)|double.?book|conflict|fully booked/.test(message);
}
