import type { VisitAppointment, VisitStatus } from '../types';

export interface VisitTrackingStep {
  key: 'scheduled' | 'checked_in' | 'consultation' | 'checked_out';
  title: string;
  subtitle: string;
  timestamp?: string;
  state: 'completed' | 'current' | 'upcoming';
}

export interface VisitDurationSummary {
  minutes: number | null;
  formatted: string;
  isLive: boolean;
}

export interface PatientTrackingLookup {
  phone?: string;
  email?: string;
  code?: string;
}

const TRACKABLE_STATUSES = new Set([
  'checked in',
  'checked-in',
  'checked_in',
  'in consultation',
  'in-consultation',
  'in_consultation',
  'in-progress',
  'in_progress',
  'consulting',
  'checked out',
  'checked-out',
  'checked_out',
  'completed',
]);

/**
 * Returns true once a patient has reached Check-In or Check-Out/Completed stage,
 * so reception can inspect full visit tracking details.
 */
export function canViewVisitTracking(status?: string | null): boolean {
  if (!status) return false;
  return TRACKABLE_STATUSES.has(String(status).toLowerCase().trim());
}

/**
 * Strips internal frontend status tags like [VISIT_STATUS:Checked In] from clinical notes.
 */
export function cleanVisitNotes(notes?: string | null): string {
  if (!notes) return '';
  return String(notes).replace(/\[VISIT_STATUS:[^\]]+\]\s*/g, '').trim();
}

function firstNonEmpty(...values: unknown[]): string | undefined {
  for (const val of values) {
    if (val === null || val === undefined) continue;
    const str = String(val).trim();
    if (str && str !== 'null' && str !== 'undefined') return str;
  }
  return undefined;
}

export interface DeriveVisitStatusLocalFlags {
  cancelled?: boolean;
  completed?: boolean;
  checkedOut?: boolean;
  checkedIn?: boolean;
  confirmed?: boolean;
  override?: VisitStatus | null;
}

export interface DeriveVisitStatusInput {
  apiStatus?: string | null;
  notes?: string | null;
  doctorId?: string | null;
  isCancelledByAppt?: boolean;
  rawItem?: any;
  localFlags?: DeriveVisitStatusLocalFlags;
}

function normalizeVisitToken(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVisitStatusTag(notes?: string | null): VisitStatus | null {
  if (!notes || typeof notes !== 'string') return null;
  const match = notes.match(/\[VISIT_STATUS:([^\]]+)\]/);
  return match ? (match[1] as VisitStatus) : null;
}

/**
 * Derives VisitStatus while strictly separating Check-Out from Completed:
 * - Backend `queue_status`/`token_status` COMPLETED never overrides an active
 *   or Checked-Out appointment into Completed.
 * - Explicit `Checked Out` on the appointment only transitions to `Completed`
 *   when local appointment completion (`localFlags.completed`) is recorded.
 */
export function deriveVisitStatus({
  apiStatus,
  notes,
  doctorId,
  isCancelledByAppt,
  rawItem,
  localFlags,
}: DeriveVisitStatusInput): VisitStatus {
  const s = normalizeVisitToken(apiStatus || rawItem?.appointment_status || rawItem?.status);
  const explicitVisit = normalizeVisitToken(
    rawItem?.visit_status || rawItem?.visitStatus || rawItem?.check_in_status
  );
  const queueNorm = normalizeVisitToken(rawItem?.queue_status || rawItem?.token_status);

  if (
    isCancelledByAppt ||
    s === 'cancelled' ||
    s === 'canceled' ||
    explicitVisit === 'cancelled' ||
    explicitVisit === 'canceled'
  ) {
    return 'Cancelled';
  }

  if (
    s === 'checked out' ||
    s === 'checkout' ||
    explicitVisit === 'checked out' ||
    explicitVisit === 'checkout'
  ) {
    return localFlags?.completed ? 'Completed' : 'Checked Out';
  }

  if (
    s === 'completed' ||
    s === 'done' ||
    s === 'finished' ||
    s === 'success' ||
    s === 'paid' ||
    explicitVisit === 'completed' ||
    explicitVisit === 'done' ||
    explicitVisit === 'finished'
  ) {
    return 'Completed';
  }

  const isLiveCheckedOut =
    Boolean(rawItem?.checked_out_at) ||
    Boolean(rawItem?.check_out_time) ||
    rawItem?.checked_out === true;

  if (isLiveCheckedOut) {
    return localFlags?.completed ? 'Completed' : 'Checked Out';
  }

  if (
    s === 'in progress' ||
    s === 'in consultation' ||
    s === 'consulting' ||
    explicitVisit === 'in progress' ||
    explicitVisit === 'in consultation' ||
    explicitVisit === 'consulting' ||
    explicitVisit === 'calling' ||
    (!s && !explicitVisit && (queueNorm === 'in progress' || queueNorm === 'in consultation' || queueNorm === 'calling'))
  ) {
    return 'In Consultation';
  }

  const isLiveCheckedIn =
    Boolean(rawItem?.checked_in_at) ||
    Boolean(rawItem?.check_in_time) ||
    rawItem?.checked_in === true ||
    rawItem?.is_checked_in === true ||
    s === 'checked in' ||
    explicitVisit === 'checked in';

  if (isLiveCheckedIn) {
    return 'Checked In';
  }

  if (s === 'confirmed' || s === 'confirm' || explicitVisit === 'confirmed') {
    return 'Confirmed';
  }

  if (localFlags?.cancelled) {
    return 'Cancelled';
  }
  if (localFlags?.completed) {
    return 'Completed';
  }
  if (localFlags?.checkedOut) {
    return 'Checked Out';
  }
  if (s !== 'scheduled' && s !== 'pending' && s !== 'arrived') {
    if (localFlags?.checkedIn) {
      return 'Checked In';
    }
    if (localFlags?.confirmed) {
      return 'Confirmed';
    }
  }

  const fromNotes = parseVisitStatusTag(notes);
  if (fromNotes) {
    return fromNotes;
  }

  if (s !== 'scheduled' && s !== 'pending' && localFlags?.override) {
    return localFlags.override;
  }

  if (s === 'scheduled' || s === 'pending' || s === 'waiting') {
    return doctorId ? 'Scheduled' : 'Arrived';
  }
  return 'Arrived';
}

function normalizeStatusFromApi(raw: any, fallback: VisitStatus): VisitStatus {
  const vs = String(
    raw?.visit_status ||
      raw?.visitStatus ||
      raw?.check_in_status ||
      raw?.status ||
      raw?.appointment_status ||
      ''
  )
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!vs) {
    if (raw?.check_out_time || raw?.checked_out_at) {
      return fallback === 'Completed' ? 'Completed' : 'Checked Out';
    }
    return fallback;
  }
  if (vs === 'completed' || vs === 'done' || vs === 'finished') return 'Completed';
  if (vs === 'checked out' || vs === 'checkout') {
    return 'Checked Out';
  }
  if (raw?.check_out_time || raw?.checked_out_at) {
    return fallback === 'Completed' ? 'Completed' : 'Checked Out';
  }
  if (vs === 'in consultation' || vs === 'in progress') {
    return 'In Consultation';
  }
  if (vs === 'checked in' || raw?.check_in_time || raw?.checked_in_at) {
    return 'Checked In';
  }
  if (vs === 'confirmed' || vs === 'confirm') return 'Confirmed';
  if (vs === 'cancelled' || vs === 'canceled') return 'Cancelled';
  return fallback;
}

/**
 * Merges live appointment detail from GET /api/v1/appointments/{id} onto a VisitAppointment row.
 */
export function normalizeVisitTrackingDetail(
  visit: VisitAppointment,
  apiRaw?: any,
  patientLookup?: PatientTrackingLookup
): VisitAppointment {
  const data = apiRaw?.data?.data ?? apiRaw?.data ?? apiRaw;
  const src = data && typeof data === 'object' && !Array.isArray(data) ? data : {};

  const doctorObj = src.doctor && typeof src.doctor === 'object' ? src.doctor : {};
  const patientObj = src.patient && typeof src.patient === 'object' ? src.patient : {};
  const deptObj = src.department && typeof src.department === 'object' ? src.department : {};
  const admissionObj = src.admission && typeof src.admission === 'object' ? src.admission : {};

  const resolvedDoctorName = firstNonEmpty(
    src.doctor_name,
    src.doctorName,
    doctorObj.full_name,
    doctorObj.name,
    visit.doctorName
  ) || 'Unknown Doctor';

  const resolvedPatientName = firstNonEmpty(
    src.patient_name,
    src.patientName,
    [patientObj.first_name, patientObj.last_name].filter(Boolean).join(' ').trim(),
    patientObj.full_name,
    patientObj.name,
    visit.patientName
  ) || `Patient #${visit.patientId}`;

  return {
    ...visit,
    appointmentId: firstNonEmpty(src.id, src.appointment_id, visit.appointmentId) || visit.appointmentId,
    appointmentNumber: firstNonEmpty(
      src.appointment_number,
      src.appointmentNumber,
      visit.appointmentNumber
    ),
    patientId: firstNonEmpty(src.patient_id, src.patientId, patientObj.id, visit.patientId) || visit.patientId,
    patientName: resolvedPatientName,
    doctorId: firstNonEmpty(src.doctor_id, src.doctorId, doctorObj.id, visit.doctorId),
    doctorName: resolvedDoctorName,
    appointmentDate: firstNonEmpty(
      src.appointment_date,
      src.appointmentDate,
      src.date,
      src.scheduled_date,
      visit.appointmentDate
    ) || visit.appointmentDate,
    appointmentTime: firstNonEmpty(
      src.appointment_time,
      src.appointmentTime,
      src.time,
      src.scheduled_time,
      visit.appointmentTime
    ) || visit.appointmentTime,
    visitStatus: normalizeStatusFromApi(src, visit.visitStatus),
    checkInTime: firstNonEmpty(src.check_in_time, src.checked_in_at, src.checkInTime, visit.checkInTime),
    checkOutTime: firstNonEmpty(src.check_out_time, src.checked_out_at, src.checkOutTime, visit.checkOutTime),
    queueToken: firstNonEmpty(src.queue_token, src.token_number, src.queueToken, visit.queueToken),
    queueStatus: firstNonEmpty(src.queue_status, src.queueStatus, visit.queueStatus),
    departmentName: firstNonEmpty(src.department_name, deptObj.name, src.departmentName, visit.departmentName),
    appointmentType: firstNonEmpty(src.appointment_type, src.visit_type, src.appointmentType, visit.appointmentType),
    symptoms: firstNonEmpty(src.symptoms, visit.symptoms),
    reason: firstNonEmpty(src.reason, src.chief_complaint, visit.reason),
    notes: cleanVisitNotes(firstNonEmpty(src.notes, visit.notes)),
    patientPhone: firstNonEmpty(
      src.patient_phone,
      src.phone,
      patientObj.phone,
      patientObj.mobile,
      patientLookup?.phone,
      visit.patientPhone
    ),
    patientEmail: firstNonEmpty(
      src.patient_email,
      src.email,
      patientObj.email,
      patientLookup?.email,
      visit.patientEmail
    ),
    patientCode: firstNonEmpty(
      src.patient_code,
      patientObj.patient_code,
      patientLookup?.code,
      visit.patientCode
    ),
    admissionStatus: firstNonEmpty(
      src.admission_status,
      admissionObj.status,
      visit.admissionStatus
    ),
    admissionNumber: firstNonEmpty(
      src.admission_number,
      admissionObj.admission_number,
      visit.admissionNumber
    ),
    admissionRecommended:
      src.admission_recommended !== undefined ? Boolean(src.admission_recommended) : visit.admissionRecommended,
    recommendedWard: firstNonEmpty(src.recommended_ward, visit.recommendedWard),
    allocatedBedName: firstNonEmpty(
      src.allocated_bed_name,
      src.bed_name,
      admissionObj.bed_name,
      visit.allocatedBedName
    ),
    createdAt: firstNonEmpty(src.created_at, src.createdAt, visit.createdAt),
    updatedAt: firstNonEmpty(src.updated_at, src.updatedAt, visit.updatedAt),
    rawStatus: firstNonEmpty(src.status, src.appointment_status, visit.rawStatus),
  };
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

/**
 * Computes total duration between check-in and check-out (or live duration while still checked in).
 */
export function computeVisitDuration(
  checkInTime?: string | null,
  checkOutTime?: string | null,
  nowMs: number = Date.now()
): VisitDurationSummary {
  if (!checkInTime) {
    return { minutes: null, formatted: '—', isLive: false };
  }
  const inMs = new Date(checkInTime).getTime();
  if (Number.isNaN(inMs)) {
    return { minutes: null, formatted: '—', isLive: false };
  }

  if (checkOutTime) {
    const outMs = new Date(checkOutTime).getTime();
    if (!Number.isNaN(outMs) && outMs >= inMs) {
      const mins = Math.round((outMs - inMs) / 60_000);
      return { minutes: mins, formatted: formatDurationMinutes(mins), isLive: false };
    }
    return { minutes: null, formatted: '—', isLive: false };
  }

  if (nowMs >= inMs) {
    const mins = Math.round((nowMs - inMs) / 60_000);
    return { minutes: mins, formatted: formatDurationMinutes(mins), isLive: true };
  }

  return { minutes: 0, formatted: '0m', isLive: true };
}

/**
 * Builds the ordered 4-stage patient visit tracking timeline.
 */
export function buildVisitTrackingSteps(detail: VisitAppointment): VisitTrackingStep[] {
  const status = String(detail.visitStatus || '').toLowerCase().trim();
  const isCompleted = status === 'completed';
  const isCheckedOut = status === 'checked out' || isCompleted;
  const isInConsult = status === 'in consultation';
  const isCheckedIn = status === 'checked in' || isInConsult || isCheckedOut;

  const scheduledMeta = [detail.appointmentDate, detail.appointmentTime].filter(Boolean).join(' • ') || 'Scheduled';
  const checkInMeta = detail.checkInTime
    ? 'Patient arrived and checked in at reception'
    : isCheckedIn
      ? 'Checked in at reception desk'
      : 'Awaiting check-in';
  const consultMeta = detail.queueToken
    ? `Token ${detail.queueToken}${detail.queueStatus ? ` • ${detail.queueStatus}` : ''}`
    : detail.doctorName || 'Assigned Doctor';
  const checkOutMeta = isCompleted
    ? 'Visit completed and checked out'
    : isCheckedOut
      ? 'Patient checked out of clinic'
      : 'Pending check-out';

  return [
    {
      key: 'scheduled',
      title: 'Appointment Scheduled',
      subtitle: scheduledMeta,
      timestamp: detail.createdAt || detail.appointmentDate,
      state: isCheckedIn ? 'completed' : 'current',
    },
    {
      key: 'checked_in',
      title: 'Patient Checked In',
      subtitle: checkInMeta,
      timestamp: detail.checkInTime,
      state: isInConsult || isCheckedOut ? 'completed' : isCheckedIn ? 'current' : 'upcoming',
    },
    {
      key: 'consultation',
      title: isInConsult ? 'In Consultation' : 'Doctor Consultation',
      subtitle: consultMeta,
      state: isCheckedOut ? 'completed' : isCheckedIn ? 'current' : 'upcoming',
    },
    {
      key: 'checked_out',
      title: isCompleted ? 'Completed & Checked Out' : 'Checked Out',
      subtitle: checkOutMeta,
      timestamp: detail.checkOutTime || (isCompleted ? detail.updatedAt : undefined),
      state: isCheckedOut ? 'completed' : 'upcoming',
    },
  ];
}
