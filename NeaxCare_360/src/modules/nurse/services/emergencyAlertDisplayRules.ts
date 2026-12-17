/**
 * Pure resolvers for Nurse Communication -> Emergency Alerts display fields
 * (Patient Name, Doctor Name, and Nurse Name).
 * Kept framework-free with erasable TypeScript so Node `--test` can execute directly.
 */

export interface AlertPatientLookupEntry {
  dbId?: number;
  name?: string;
  room?: string;
  doctor?: string;
  doctorId?: number;
}

export interface AlertDoctorLookupEntry {
  id: number;
  name: string;
  specialty?: string;
}

export interface EmergencyAlertDisplayInput {
  patient_id?: number | string | null;
  patient_name?: string | null;
  nurse_id?: number | string | null;
  nurse_name?: string | null;
  doctor_id?: number | string | null;
  doctor_name?: string | null;
  appointment_id?: number | string | null;
  message?: string | null;
}

export function isPlaceholderPatientLabel(name?: string | null): boolean {
  const val = String(name || '').replace(/\s+/g, ' ').trim();
  if (!val || val === '—' || val === '-') return true;
  if (/^patient(\s*#?\d+)?$/i.test(val)) return true;
  if (/^pat-?\d+$/i.test(val)) return true;
  return false;
}

export function formatCleanDoctorDisplayName(raw?: string | null): string {
  const val = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!val || val === '—' || val === '-') return '';
  const stripped = val.replace(/^(?:dr(?:\.\s*|\s+))+/i, '').trim();
  if (!stripped) return '';
  const lower = stripped.toLowerCase();
  if (lower === 'physician' || lower === 'attending physician') {
    return '';
  }
  return `Dr. ${stripped}`;
}

export function extractPatientNameFromAlertMessage(message?: string | null): string {
  const msg = String(message || '');
  if (!msg) return '';

  // Matches: "Emergency Alert for Sivanad Hindole (Ward-A): ..."
  const emergencyForMatch = msg.match(/Emergency\s+Alert\s+for\s+(.+?)\s*\(/i);
  if (emergencyForMatch?.[1]) {
    const candidate = emergencyForMatch[1].trim();
    if (!isPlaceholderPatientLabel(candidate)) return candidate;
  }

  // Matches: "... triggered by Test Nurse for Sivanad Hindole (ID: #55, Ward-A)"
  const triggeredForMatch = msg.match(/triggered\s+by\s+.+?\s+for\s+(.+?)\s*\(/i);
  if (triggeredForMatch?.[1]) {
    const candidate = triggeredForMatch[1].trim();
    if (!isPlaceholderPatientLabel(candidate)) return candidate;
  }

  return '';
}

export function extractDoctorNameFromAlertMessage(message?: string | null): string {
  const msg = String(message || '');
  if (!msg) return '';

  // Matches: "[URGENT ATTN: Dr. Avinash Bachuvar]" or "[CODE BLUE - ATTN: Dr. Avinash Bachuvar]"
  const attnMatch = msg.match(/\[(?:URGENT\s+|CODE\s+BLUE\s*-\s*)?ATTN:\s*([^\]]+)\]/i);
  if (attnMatch?.[1]) {
    return formatCleanDoctorDisplayName(attnMatch[1]);
  }

  return '';
}

export function extractNurseNameFromAlertMessage(message?: string | null): string {
  const msg = String(message || '');
  if (!msg) return '';

  const matchTriggered = msg.match(/triggered\s+by\s+(.+?)\s+for\s+/i);
  if (matchTriggered?.[1]?.trim()) {
    return matchTriggered[1].trim();
  }

  const matchReported = msg.match(/\(Reported\s+by:\s*([^)]+)\)/i);
  if (matchReported?.[1]?.trim()) {
    return matchReported[1].trim();
  }

  return '';
}

/**
 * Resolves nurse full name from a `GET /api/v1/nurses` record without ever
 * colliding `nurse.user_id` against `staff.id`.
 */
export function matchNurseNameFromListItem(
  nurseItem: any,
  staffByUserId: Map<number, string>,
  staffByCode: Map<string, string>
): string {
  if (!nurseItem || typeof nurseItem !== 'object') return '';

  const combinedFirstLast = `${nurseItem.first_name || ''} ${nurseItem.last_name || ''}`.trim();
  const directName = String(
    nurseItem.full_name ||
      nurseItem.name ||
      combinedFirstLast ||
      nurseItem.user?.full_name ||
      nurseItem.user?.name ||
      nurseItem.staff?.full_name ||
      nurseItem.staff?.name ||
      ''
  ).trim();
  if (directName) return directName;

  const userIdNum = Number(nurseItem.user_id);
  if (nurseItem.user_id !== undefined && nurseItem.user_id !== null && Number.isFinite(userIdNum) && userIdNum > 0) {
    const byUserId = staffByUserId.get(userIdNum);
    if (byUserId) return byUserId;
  }

  const nurseCode = String(nurseItem.nurse_code || nurseItem.staff_code || '').trim().toUpperCase();
  if (nurseCode) {
    const byCode = staffByCode.get(nurseCode);
    if (byCode) return byCode;
  }

  return '';
}

function resolveDoctorFromApptObject(
  appt: any,
  doctorsMap: Map<string, AlertDoctorLookupEntry>
): string {
  if (!appt || typeof appt !== 'object') return '';

  const direct = formatCleanDoctorDisplayName(appt.doctor_name || appt.doctorName);
  if (direct) return direct;

  if (appt.doctor && typeof appt.doctor === 'object') {
    const nested = formatCleanDoctorDisplayName(
      appt.doctor.full_name ||
        appt.doctor.name ||
        `${appt.doctor.first_name || ''} ${appt.doctor.last_name || ''}`.trim() ||
        appt.doctor.user?.full_name ||
        appt.doctor.user?.name
    );
    if (nested) return nested;
  }

  const idCandidates = [
    appt.doctor_id,
    appt.doctorId,
    appt.doctor?.id,
    appt.doctor?.doctor_id,
    appt.doctor?.user_id,
  ].filter(v => v !== undefined && v !== null && String(v).trim() !== '');

  for (const cand of idCandidates) {
    const matched = doctorsMap.get(String(cand).trim());
    if (matched?.name) return formatCleanDoctorDisplayName(matched.name) || matched.name;
  }

  return '';
}

function resolvePatientNameFromApptObject(appt: any): string {
  if (!appt || typeof appt !== 'object') return '';
  const nestedPat =
    appt.patient && typeof appt.patient === 'object'
      ? appt.patient.full_name ||
        appt.patient.name ||
        `${appt.patient.first_name || ''} ${appt.patient.last_name || ''}`.trim()
      : '';
  const candidate = String(
    appt.patient_name || appt.patientName || nestedPat || ''
  ).trim();
  return !isPlaceholderPatientLabel(candidate) ? candidate : '';
}

export function resolveEmergencyAlertPatientName({
  alert,
  patientMap,
  hydratedPatientsMap,
  appointmentsByIdMap,
  appointmentsByPatientMap,
}: {
  alert: EmergencyAlertDisplayInput;
  patientMap?: Map<number, AlertPatientLookupEntry>;
  hydratedPatientsMap?: Map<number, AlertPatientLookupEntry>;
  appointmentsByIdMap?: Map<number, any>;
  appointmentsByPatientMap?: Map<number, any[]>;
}): string {
  if (!isPlaceholderPatientLabel(alert.patient_name)) {
    return String(alert.patient_name).trim();
  }

  const pid = Number(alert.patient_id);
  if (Number.isFinite(pid) && pid > 0) {
    const fromHydrated = hydratedPatientsMap?.get(pid);
    if (fromHydrated && !isPlaceholderPatientLabel(fromHydrated.name)) {
      return String(fromHydrated.name).trim();
    }

    const fromMap = patientMap?.get(pid);
    if (fromMap && !isPlaceholderPatientLabel(fromMap.name)) {
      return String(fromMap.name).trim();
    }
  }

  const apptId = Number(alert.appointment_id);
  if (Number.isFinite(apptId) && apptId > 0) {
    const linkedAppt = appointmentsByIdMap?.get(apptId);
    const fromAppt = resolvePatientNameFromApptObject(linkedAppt);
    if (fromAppt) return fromAppt;
  }

  if (Number.isFinite(pid) && pid > 0) {
    const patAppts = appointmentsByPatientMap?.get(pid) || [];
    for (const appt of patAppts) {
      const fromAppt = resolvePatientNameFromApptObject(appt);
      if (fromAppt) return fromAppt;
    }
  }

  const fromMessage = extractPatientNameFromAlertMessage(alert.message);
  if (fromMessage) return fromMessage;

  return Number.isFinite(pid) && pid > 0 ? `Patient #${pid}` : 'Patient';
}

export function resolveEmergencyAlertDoctorName({
  alert,
  patientMap,
  hydratedPatientsMap,
  appointmentsByIdMap,
  appointmentsByPatientMap,
  doctorsMap = new Map(),
}: {
  alert: EmergencyAlertDisplayInput;
  patientMap?: Map<number, AlertPatientLookupEntry>;
  hydratedPatientsMap?: Map<number, AlertPatientLookupEntry>;
  appointmentsByIdMap?: Map<number, any>;
  appointmentsByPatientMap?: Map<number, any[]>;
  doctorsMap?: Map<string, AlertDoctorLookupEntry>;
}): string {
  const direct = formatCleanDoctorDisplayName(alert.doctor_name);
  if (direct) return direct;

  if (alert.doctor_id !== undefined && alert.doctor_id !== null && String(alert.doctor_id).trim() !== '') {
    const byDocId = doctorsMap.get(String(alert.doctor_id).trim());
    if (byDocId?.name) return formatCleanDoctorDisplayName(byDocId.name) || byDocId.name;
  }

  const apptId = Number(alert.appointment_id);
  if (Number.isFinite(apptId) && apptId > 0) {
    const linkedAppt = appointmentsByIdMap?.get(apptId);
    const fromLinkedAppt = resolveDoctorFromApptObject(linkedAppt, doctorsMap);
    if (fromLinkedAppt) return fromLinkedAppt;
  }

  const pid = Number(alert.patient_id);
  if (Number.isFinite(pid) && pid > 0) {
    const patAppts = appointmentsByPatientMap?.get(pid) || [];
    for (const appt of patAppts) {
      const fromAppt = resolveDoctorFromApptObject(appt, doctorsMap);
      if (fromAppt) return fromAppt;
    }

    const patEntries = [patientMap?.get(pid), hydratedPatientsMap?.get(pid)];
    for (const entry of patEntries) {
      if (!entry) continue;
      const fromPatDoc = formatCleanDoctorDisplayName(entry.doctor);
      if (fromPatDoc) return fromPatDoc;
      if (entry.doctorId) {
        const byPatDocId = doctorsMap.get(String(entry.doctorId));
        if (byPatDocId?.name) return formatCleanDoctorDisplayName(byPatDocId.name) || byPatDocId.name;
      }
    }
  }

  return extractDoctorNameFromAlertMessage(alert.message);
}

/**
 * Filters records (clinical updates or emergency alerts) to only those belonging to
 * patients currently assigned to the active nurse. Checks patient membership rather than
 * `nurse_id` so multiple nurses assigned to the same patient share visibility cleanly.
 */
export function filterRecordsByAssignedPatients<
  T extends { patient_id?: number | string | null }
>(records: T[], assignedPatientIds: Set<number>): T[] {
  if (!Array.isArray(records) || !assignedPatientIds || assignedPatientIds.size === 0) {
    return [];
  }
  return records.filter((record) => {
    const pid = Number(record?.patient_id);
    return Number.isFinite(pid) && pid > 0 && assignedPatientIds.has(pid);
  });
}

const INACTIVE_PATIENT_STATUSES = new Set([
  'discharged',
  'inactive',
  'deceased',
  'expired',
  'cancelled',
  'canceled',
  'closed',
  'archived',
  'deleted',
]);

const INACTIVE_ASSIGNMENT_STATUSES = new Set([
  'inactive',
  'unassigned',
  'removed',
  'cancelled',
  'canceled',
  'discharged',
  'completed',
]);

/**
 * Returns true if the patient/assignment record represents an active inpatient
 * (not discharged, deceased, inactive, or unassigned).
 */
export function isPatientActiveForAlert(patient: any): boolean {
  if (!patient || typeof patient !== 'object') return false;

  if (
    patient.is_active === false ||
    patient.isActive === false ||
    patient.is_discharged === true ||
    patient.isDischarged === true ||
    patient.is_deleted === true ||
    patient.isDeleted === true ||
    patient.patient?.is_active === false ||
    patient.patient?.isActive === false ||
    patient.patient?.is_deleted === true ||
    patient.patient?.is_discharged === true
  ) {
    return false;
  }

  const statusCandidates = [
    patient.status,
    patient.patient_status,
    patient.patientStatus,
    patient.patient?.status,
    patient.patient?.patient_status,
  ];
  for (const raw of statusCandidates) {
    const token = String(raw ?? '').trim().toLowerCase();
    if (!token) continue;
    if (INACTIVE_PATIENT_STATUSES.has(token) || token.includes('discharg')) {
      return false;
    }
  }

  const admCandidates = [
    patient.admission_status,
    patient.admissionStatus,
    patient.admit_status,
    patient.patient?.admission_status,
  ];
  for (const raw of admCandidates) {
    const token = String(raw ?? '').trim().toLowerCase();
    if (token && token.includes('discharg')) {
      return false;
    }
  }

  const assignCandidates = [patient.assignment_status, patient.assignmentStatus];
  for (const raw of assignCandidates) {
    const token = String(raw ?? '').trim().toLowerCase();
    if (token && (INACTIVE_ASSIGNMENT_STATUSES.has(token) || token.includes('discharg'))) {
      return false;
    }
  }

  const dischargeDate =
    patient.discharge_date ??
    patient.discharged_date ??
    patient.discharged_at ??
    patient.patient?.discharge_date ??
    patient.patient?.discharged_date ??
    patient.patient?.discharged_at;
  if (dischargeDate !== undefined && dischargeDate !== null && String(dischargeDate).trim() !== '') {
    return false;
  }

  const bed = patient.bed_allocation;
  if (bed && typeof bed === 'object') {
    const bedStatusToken = String(bed.status ?? '').trim().toLowerCase();
    if (bedStatusToken.includes('discharg')) {
      return false;
    }
  }

  let hasActiveBed = false;
  if (typeof bed === 'string') {
    const trimmedBed = bed.trim().toLowerCase();
    hasActiveBed =
      trimmedBed.length > 0 && !['—', '-', 'none', 'null'].includes(trimmedBed);
  } else if (bed && typeof bed === 'object') {
    const hasBedIdentity = Boolean(
      bed.bed_id || bed.bed_name || bed.bed_number || bed.room_name || bed.room_number
    );
    const hasBedDischarge = Boolean(
      bed.discharged_date || bed.discharge_date || bed.discharged_at
    );
    hasActiveBed = hasBedIdentity && !hasBedDischarge;
  }

  const histories = [
    ...(Array.isArray(patient.bed_history) ? patient.bed_history : []),
    ...(Array.isArray(patient.bedHistory) ? patient.bedHistory : []),
  ];
  if (
    !hasActiveBed &&
    histories.length > 0 &&
    histories.every((entry: any) =>
      Boolean(entry?.discharged_date || entry?.discharge_date || entry?.discharged_at)
    )
  ) {
    return false;
  }

  return true;
}
