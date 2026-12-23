import { demoDoctors } from './doctors';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId?: string;
  patientName: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  status: 'Scheduled' | 'Confirmed' | 'Checked-In' | 'In-Progress' | 'Completed' | 'Checked-Out' | 'Cancelled' | 'Admitted' | 'Waiting';
  type: 'Consultation' | 'Follow-up' | 'Lab Test' | 'Surgery' | 'Emergency' | 'OPD' | 'IPD';
  room: string;
  notes: string;
  symptoms?: string;
  documentId?: number | null;
  document?: {
    id?: number;
    file_name?: string;
    file_url?: string;
  } | null;
  appointmentNumber?: string;
  departmentId?: string;
  appointmentType?: string;
  appointmentStatus?: string | null;
  tokenStatus?: string | null;
  tokenNumber?: number | null;
  queueToken?: string | null;
  queueStatus?: string | null;
  admissionStatus?: string | null;
  admissionNumber?: string | null;
  admissionRecommended?: boolean;
  admissionReason?: string | null;
  expectedLos?: number | null;
  recommendedWard?: string | null;
  triageLevel?: number | null;
  triageNotes?: string | null;
  disposition?: string | null;
  referredTo?: string | null;
  referralReason?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  bedAllocation?: AppointmentBedAllocation | null;
  consultation_fee?: number | null;
  consultationFee?: number | null;
  fee?: number | null;
  doctor?: any;
}

export interface AppointmentBedAllocation {
  bed_id?: number | null;
  bed_name?: string | null;
  bed_type?: string | null;
  room_id?: number | null;
  room_number?: number | null;
  room_name?: string | null;
  floor_id?: number | null;
  floor_number?: number | null;
  floor_name?: string | null;
  allocation_time?: string | null;
  admission_date?: string | null;
}

export function normalizeBedAllocation(raw: unknown): AppointmentBedAllocation | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '—') return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') return normalizeBedAllocation(parsed);
    } catch {
      return null;
    }
    return null;
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;

  const bed = raw as Record<string, unknown>;
  return {
    bed_id: (bed.bed_id ?? bed.id) as number | null | undefined,
    bed_name: (bed.bed_name ?? bed.name) as string | null | undefined,
    bed_type: (bed.bed_type ?? bed.type) as string | null | undefined,
    room_id: bed.room_id as number | null | undefined,
    room_number: (bed.room_number ?? bed.room) as number | null | undefined,
    room_name: bed.room_name as string | null | undefined,
    floor_id: bed.floor_id as number | null | undefined,
    floor_number: bed.floor_number as number | null | undefined,
    floor_name: bed.floor_name as string | null | undefined,
    allocation_time: (bed.allocation_time ?? bed.allocated_at ?? bed.created_at) as string | null | undefined,
    admission_date: bed.admission_date as string | null | undefined,
  };
}

export function hasActiveBedAllocation(bed?: AppointmentBedAllocation | null): boolean {
  if (!bed) return false;
  return Boolean(bed.bed_id || bed.bed_name || bed.room_name || bed.room_number);
}

export interface AppointmentNameLookups {
  patientsById?: Record<string, { first_name?: string; last_name?: string; full_name?: string; name?: string }>;
  doctorsById?: Record<
    string,
    {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      full_name?: string;
      name?: string;
      specialization?: string;
      consultation_fee?: number;
      consultationFee?: number;
      fee?: number;
    }
  >;
}

type PersonLike = {
  first_name?: string;
  last_name?: string;
  full_name?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  doctor_name?: string;
  doctorName?: string;
  patient_name?: string;
  patientName?: string;
  physician_name?: string;
  physicianName?: string;
  user?: {
    first_name?: string;
    last_name?: string;
    full_name?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    fullName?: string;
    [key: string]: any;
  };
  doctor?: any;
  patient?: any;
  [key: string]: any;
};

function formatPatientName(person: PersonLike): string {
  if (!person) return '';
  const u = person.user || {};
  const doc = person.doctor || {};
  const pat = person.patient || {};

  const fName = person.first_name || person.firstName || u.first_name || u.firstName || doc.first_name || pat.first_name || '';
  const lName = person.last_name || person.lastName || u.last_name || u.lastName || doc.last_name || pat.last_name || '';
  const fromParts = `${fName} ${lName}`.trim();

  return (
    fromParts ||
    person.full_name ||
    person.fullName ||
    person.name ||
    person.patient_name ||
    person.patientName ||
    person.doctor_name ||
    person.doctorName ||
    person.physician_name ||
    person.physicianName ||
    u.full_name ||
    u.fullName ||
    u.name ||
    doc.full_name ||
    doc.fullName ||
    doc.name ||
    pat.full_name ||
    pat.fullName ||
    pat.name ||
    ''
  );
}

function formatDoctorName(person: PersonLike): string {
  const name = formatPatientName(person);
  if (!name) return '';
  return name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
}

function resolvePersonDisplayName(
  person: PersonLike | undefined,
  label: 'Patient' | 'Doctor',
  id?: string | number
): string {
  if (person) {
    const raw = label === 'Doctor' ? formatDoctorName(person) : formatPatientName(person);
    if (raw) return raw;
  }
  const idStr = String(id ?? '').trim();
  if (label === 'Doctor') {
    if (idStr && idStr !== 'undefined' && idStr !== 'null') {
      const cleanDigits = idStr.replace(/\D/g, '');
      const demoMatch = demoDoctors.find(
        (d) =>
          String(d.id).toLowerCase() === idStr.toLowerCase() ||
          String(d.id).replace(/\D/g, '') === cleanDigits ||
          (cleanDigits && (d.id === `doc-${cleanDigits}` || d.id === `D-${cleanDigits}` || d.id === `doc-${parseInt(cleanDigits, 10)}`))
      );
      if (demoMatch) {
        return formatDoctorName(demoMatch);
      }
      return cleanDigits ? `Doctor #${cleanDigits}` : `Doctor #${idStr}`;
    }
    return 'Doctor Not Assigned';
  }
  if (idStr && idStr !== 'undefined' && idStr !== 'null') {
    return `${label} #${idStr}`;
  }
  return `Unknown ${label}`;
}

export function buildAppointmentNameLookups(
  patients: { id: number | string; first_name?: string; last_name?: string; name?: string; full_name?: string }[],
  doctors: {
    id: number | string;
    first_name?: string;
    last_name?: string;
    specialization?: string;
    name?: string;
    full_name?: string;
    user_id?: number | string;
    doctor_id?: number | string;
    doctor_code?: string;
    consultation_fee?: number;
    consultationFee?: number;
    fee?: number;
    user?: any;
    [key: string]: any;
  }[]
): AppointmentNameLookups {
  const patientsById: Record<string, { first_name?: string; last_name?: string; full_name?: string; name?: string }> = {};
  const doctorsById: Record<
    string,
    {
      id?: number | string;
      first_name?: string;
      last_name?: string;
      full_name?: string;
      name?: string;
      specialization?: string;
      consultation_fee?: number;
      consultationFee?: number;
      fee?: number;
      [key: string]: any;
    }
  > = {};

  for (const patient of patients || []) {
    patientsById[String(patient.id)] = patient;
  }

  // Pre-seed demo doctors as baseline
  for (const demoDoc of demoDoctors) {
    const dId = String(demoDoc.id).trim();
    const cleanId = dId.replace(/\D/g, '');
    doctorsById[dId] = demoDoc as any;
    doctorsById[dId.toLowerCase()] = demoDoc as any;
    if (cleanId) {
      doctorsById[cleanId] = demoDoc as any;
      doctorsById[`d-${cleanId}`] = demoDoc as any;
      doctorsById[`doc-${cleanId}`] = demoDoc as any;
    }
    const cleanName = (demoDoc.name || '').replace(/^dr\.\s*/i, '').trim().toLowerCase();
    if (cleanName) {
      doctorsById[cleanName] = demoDoc as any;
      doctorsById[`dr. ${cleanName}`] = demoDoc as any;
    }
  }

  for (const doctor of doctors || []) {
    const dId = String(doctor.id ?? '').trim();
    const cleanId = dId.replace(/\D/g, '');
    if (doctor.id != null) {
      doctorsById[dId] = doctor;
      doctorsById[dId.toLowerCase()] = doctor;
    }
    if (cleanId) {
      doctorsById[cleanId] = doctor;
      doctorsById[`d-${cleanId}`] = doctor;
      doctorsById[`doc-${cleanId}`] = doctor;
    }
    if (doctor.user_id != null) {
      const uId = String(doctor.user_id).trim();
      doctorsById[uId] = doctor;
      const cleanUId = uId.replace(/\D/g, '');
      if (cleanUId) {
        doctorsById[cleanUId] = doctor;
        doctorsById[`d-${cleanUId}`] = doctor;
        doctorsById[`doc-${cleanUId}`] = doctor;
      }
    }
    if (doctor.doctor_id != null) {
      const docId = String(doctor.doctor_id).trim();
      doctorsById[docId] = doctor;
      const cleanDocId = docId.replace(/\D/g, '');
      if (cleanDocId) {
        doctorsById[cleanDocId] = doctor;
        doctorsById[`d-${cleanDocId}`] = doctor;
        doctorsById[`doc-${cleanDocId}`] = doctor;
      }
    }
    if (doctor.user?.id != null) {
      const usrId = String(doctor.user.id).trim();
      doctorsById[usrId] = doctor;
      const cleanUsrId = usrId.replace(/\D/g, '');
      if (cleanUsrId) doctorsById[cleanUsrId] = doctor;
    }
    if (doctor.doctor_code) {
      doctorsById[String(doctor.doctor_code)] = doctor;
      doctorsById[String(doctor.doctor_code).toLowerCase()] = doctor;
    }
    const dFullName = `${doctor.first_name || doctor.user?.first_name || ''} ${doctor.last_name || doctor.user?.last_name || ''}`.trim().toLowerCase();
    if (dFullName) {
      doctorsById[dFullName] = doctor;
      doctorsById[`dr. ${dFullName}`] = doctor;
    }
    const dName = String(doctor.name || doctor.full_name || doctor.user?.name || doctor.user?.full_name || '').trim().toLowerCase();
    if (dName) {
      const noDr = dName.replace(/^dr\.\s*/i, '');
      doctorsById[dName] = doctor;
      doctorsById[noDr] = doctor;
      doctorsById[`dr. ${noDr}`] = doctor;
    }
  }

  return { patientsById, doctorsById };
}

export function enrichAppointmentsWithNames(
  appointments: Appointment[],
  lookups: AppointmentNameLookups
): Appointment[] {
  if (!lookups.patientsById && !lookups.doctorsById) return appointments;

  return appointments.map((appt) => {
    const patient = lookups.patientsById?.[appt.patientId];
    const docIdStr = String(appt.doctorId ?? '').trim();
    const cleanDocDigits = docIdStr.replace(/\D/g, '');
    const doctor = docIdStr
      ? (lookups.doctorsById?.[docIdStr] ||
         (cleanDocDigits ? lookups.doctorsById?.[cleanDocDigits] : undefined) ||
         lookups.doctorsById?.[docIdStr.toLowerCase()] ||
         (cleanDocDigits ? lookups.doctorsById?.[`d-${cleanDocDigits}`] : undefined) ||
         (cleanDocDigits ? lookups.doctorsById?.[`doc-${cleanDocDigits}`] : undefined))
      : undefined;

    const patientName = patient
      ? resolvePersonDisplayName(patient, 'Patient', appt.patientId)
      : appt.patientName && appt.patientName !== 'Unknown Patient' && !appt.patientName.startsWith('Patient #')
        ? appt.patientName
        : resolvePersonDisplayName(undefined, 'Patient', appt.patientId);

    const hasGenericDoctorName =
      !appt.doctorName ||
      appt.doctorName === 'Unknown Doctor' ||
      appt.doctorName.startsWith('Doctor #') ||
      appt.doctorName === 'Doctor Not Assigned' ||
      appt.doctorName === 'Dr. ' ||
      /^(Dr\.\s*)?\d+$/.test(appt.doctorName.trim());

    let doctorName = '';
    if (doctor) {
      doctorName = resolvePersonDisplayName(doctor, 'Doctor', appt.doctorId);
    } else if (appt.doctor) {
      doctorName = formatDoctorName(appt.doctor);
    } else if (!hasGenericDoctorName) {
      doctorName = appt.doctorName.startsWith('Dr.') ? appt.doctorName : `Dr. ${appt.doctorName}`;
    } else {
      doctorName = resolvePersonDisplayName(undefined, 'Doctor', appt.doctorId);
    }

    const specialty =
      doctor?.specialization ||
      (doctor as any)?.specialty ||
      appt.doctor?.specialization ||
      appt.doctor?.specialty ||
      appt.specialty ||
      'General Medicine';

    return { ...appt, patientName, doctorName, specialty };
  });
}

const getOffsetDateStr = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const demoAppointments: Appointment[] = [
  {
    id: 'APT-1001',
    patientId: 'P-1001',
    patientName: 'Eleanor Vance',
    doctorId: 'D-01',
    doctorName: 'Dr. Sarah Vance',
    specialty: 'Cardiology',
    date: getOffsetDateStr(-1),
    time: '09:30 AM',
    status: 'Completed',
    type: 'Consultation',
    room: 'Room 302',
    notes: 'Follow-up consultation completed yesterday.',
    consultation_fee: 650,
    consultationFee: 650,
    fee: 650,
  },
  {
    id: 'APT-1002',
    patientId: 'P-1002',
    patientName: 'Arthur Dent',
    doctorId: 'D-02',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'General Medicine',
    date: getOffsetDateStr(-1),
    time: '11:00 AM',
    status: 'Completed',
    type: 'Follow-up',
    room: 'Room 105',
    notes: 'Routine checkup completed yesterday.',
    consultation_fee: 500,
    consultationFee: 500,
    fee: 500,
  },
  {
    id: 'APT-1003',
    patientId: 'P-1003',
    patientName: 'Sarah Connor',
    doctorId: 'D-01',
    doctorName: 'Dr. Sarah Vance',
    specialty: 'Cardiology',
    date: getOffsetDateStr(0),
    time: '10:00 AM',
    status: 'Scheduled',
    type: 'Consultation',
    room: 'Room 302',
    notes: 'Scheduled for today.',
    consultation_fee: 650,
    consultationFee: 650,
    fee: 650,
  },
  {
    id: 'APT-1004',
    patientId: 'P-1004',
    patientName: 'Bruce Wayne',
    doctorId: 'D-03',
    doctorName: 'Dr. Bruce Banner',
    specialty: 'Radiology',
    date: getOffsetDateStr(0),
    time: '02:00 PM',
    status: 'In-Progress',
    type: 'Lab Test',
    room: 'Room 102',
    notes: 'Lab test scheduled for today.',
    consultation_fee: 450,
    consultationFee: 450,
    fee: 450,
  },
  {
    id: 'APT-1005',
    patientId: 'P-1005',
    patientName: 'Clinton Barton',
    doctorId: 'D-02',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'General Medicine',
    date: getOffsetDateStr(1),
    time: '10:30 AM',
    status: 'Scheduled',
    type: 'Consultation',
    room: 'Room 105',
    notes: 'Scheduled for tomorrow.',
    consultation_fee: 500,
    consultationFee: 500,
    fee: 500,
  },
];

export const queuePatients = [
  { id: 'Q-1', patientName: 'Tony Stark', type: 'Emergency', doctor: 'Dr. Alexander Ross', queueNo: 'ER-01', waitTime: '2 min', status: 'Immediate' },
  { id: 'Q-2', patientName: 'Steve Rogers', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-12', waitTime: '15 min', status: 'Waiting' },
  { id: 'Q-3', patientName: 'Natasha Romanoff', type: 'Follow-up', doctor: 'Dr. Alexander Ross', queueNo: 'A-13', waitTime: '22 min', status: 'Waiting' },
  { id: 'Q-4', patientName: 'Wanda Maximoff', type: 'Lab Test', doctor: 'Dr. Bruce Banner', queueNo: 'L-04', waitTime: '8 min', status: 'Prepped' },
  { id: 'Q-5', patientName: 'Clinton Barton', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-14', waitTime: '30 min', status: 'Waiting' }
];

const normalizeStatusToken = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .trim();

export const formatStatusLabel = (value: unknown): string | null => {
  const token = normalizeStatusToken(value);
  if (!token) return null;

  const canonicalLabels: Record<string, string> = {
    pending: 'Pending',
    scheduled: 'Pending',
    confirmed: 'Confirmed',
    confirm: 'Confirmed',
    completed: 'Completed',
    complete: 'Completed',
    waiting: 'Waiting',
    cancelled: 'Cancelled',
    canceled: 'Cancelled',
    cancel: 'Cancelled',
    'checked in': 'Checked-In',
    'checked out': 'Checked-Out',
    'in progress': 'In-Progress',
  };

  return canonicalLabels[token] || token.replace(/\b\w/g, (character) => character.toUpperCase());
};

const appointmentStatusFieldValues = (item: any): unknown[] => {
  if (!item) return [];
  return [
    item.appointment_status,
    item.appointmentStatus,
    item.status,
    item.queue_status,
    item.queueStatus,
    item.queue?.status,
    item.visit_status,
    item.visitStatus,
    item.token_status,
    item.tokenStatus,
    item.admission_status,
    item.admissionStatus,
  ];
};

const hasStatusToken = (item: any, match: (token: string) => boolean): boolean =>
  appointmentStatusFieldValues(item).some((value) => {
    const token = normalizeStatusToken(value);
    return Boolean(token) && match(token);
  });

const primaryAppointmentStatus = (item: any): string =>
  normalizeStatusToken(item?.appointment_status || item?.appointmentStatus || item?.status);

const matchesPrimaryOrFallback = (item: any, match: (token: string) => boolean): boolean => {
  const primary = primaryAppointmentStatus(item);
  if (primary) return match(primary);
  return hasStatusToken(item, match);
};

const isCancelledStatusToken = (token: string) =>
  token === 'cancelled' || token === 'canceled' || token === 'cancel' || token === 'no show' || token === 'noshow' || token === 'absent';

const isCheckedOutStatusToken = (token: string) =>
  token === 'checked out' || token === 'checkout' || token === 'complete checkout';

const isCompletedStatusToken = (token: string) =>
  token === 'completed' || token === 'complete' || token === 'done' || token === 'finished' || token === 'fulfilled' || token === 'served' || token === 'attended' || token === 'visited';

const isAdmittedStatusToken = (token: string) => token === 'admitted';

const isCheckedInStatusToken = (token: string) =>
  token === 'checked in' || token === 'checkin';

const isInProgressStatusToken = (token: string) =>
  token === 'in progress' || token === 'inprogress' || token === 'in consultation';

const isWaitingStatusToken = (token: string) =>
  token === 'waiting' ||
  token.startsWith('waiting ') ||
  token === 'queued' ||
  token === 'in queue' ||
  token === 'waitlisted' ||
  token === 'wait list' ||
  token === 'on queue';

const isConfirmedStatusToken = (token: string) =>
  token === 'confirmed' || token === 'confirm';

const isPendingStatusToken = (token: string) =>
  token === 'pending';

const isScheduledStatusToken = (token: string) =>
  token === 'scheduled';

export function isWaitingApiAppointment(item: any): boolean {
  if (!item) return false;
  if (
    isCompletedApiAppointment(item) ||
    isCheckedOutApiAppointment(item) ||
    isCancelledApiAppointment(item) ||
    isAdmittedApiAppointment(item) ||
    isCheckedInApiAppointment(item) ||
    isInProgressApiAppointment(item)
  ) {
    return false;
  }
  return hasStatusToken(item, isWaitingStatusToken);
}

export function isPendingApiAppointment(item: any): boolean {
  if (!item) return false;
  if (
    isCompletedApiAppointment(item) ||
    isCheckedOutApiAppointment(item) ||
    isCancelledApiAppointment(item) ||
    isAdmittedApiAppointment(item) ||
    isCheckedInApiAppointment(item) ||
    isInProgressApiAppointment(item)
  ) {
    return false;
  }
  const qStatus = String(item.queue_status || item.queueStatus || '').toLowerCase().trim();
  if (qStatus === 'completed' || Boolean(item.check_out_time)) {
    return false;
  }
  const primary = primaryAppointmentStatus(item);
  if (primary) {
    return (
      isPendingStatusToken(primary) ||
      isScheduledStatusToken(primary) ||
      isConfirmedStatusToken(primary)
    );
  }
  return true;
}

export function isConfirmedApiAppointment(item: any): boolean {
  return matchesPrimaryOrFallback(item, isConfirmedStatusToken);
}

export function isCompletedApiAppointment(item: any): boolean {
  if (!item) return false;
  const primary = primaryAppointmentStatus(item);
  if (primary) {
    if (isCancelledStatusToken(primary) || isCheckedOutStatusToken(primary)) return false;
    return isCompletedStatusToken(primary);
  }
  return matchesPrimaryOrFallback(item, isCompletedStatusToken);
}

export function isCheckedOutApiAppointment(item: any): boolean {
  if (!item) return false;
  const primary = primaryAppointmentStatus(item);
  if (primary) {
    if (isCancelledStatusToken(primary) || isCompletedStatusToken(primary)) return false;
    return isCheckedOutStatusToken(primary);
  }
  return matchesPrimaryOrFallback(item, isCheckedOutStatusToken);
}

export function isAdmittedApiAppointment(item: any): boolean {
  if (!item) return false;
  const admissionRaw = normalizeStatusToken(item.admission_status || item.admissionStatus);
  return admissionRaw === 'admitted' || hasStatusToken(item, isAdmittedStatusToken);
}

export function isCancelledApiAppointment(item: any): boolean {
  return hasStatusToken(item, isCancelledStatusToken);
}

export function isCheckedInApiAppointment(item: any): boolean {
  return hasStatusToken(item, isCheckedInStatusToken);
}

export function isInProgressApiAppointment(item: any): boolean {
  return hasStatusToken(item, isInProgressStatusToken);
}

/** Matches backend total_scheduled bucket: pending, confirmed, and other pre-visit statuses. */
export function isScheduledApiAppointment(item: any): boolean {
  if (!item) return false;
  const primary = primaryAppointmentStatus(item);
  if (primary) {
    if (
      isCancelledStatusToken(primary) ||
      isCheckedOutStatusToken(primary) ||
      isCompletedStatusToken(primary) ||
      isCheckedInStatusToken(primary) ||
      isInProgressStatusToken(primary) ||
      isWaitingStatusToken(primary) ||
      isAdmittedStatusToken(primary)
    ) {
      return false;
    }
    return (
      isPendingStatusToken(primary) ||
      isConfirmedStatusToken(primary) ||
      isScheduledStatusToken(primary)
    );
  }
  if (isAdmittedApiAppointment(item) || isWaitingApiAppointment(item) || isCompletedApiAppointment(item) || isCheckedOutApiAppointment(item) || isCancelledApiAppointment(item) || isCheckedInApiAppointment(item) || isInProgressApiAppointment(item)) {
    return false;
  }
  return true;
}

export function isScheduledFrontendStatus(status: Appointment['status']): boolean {
  return status === 'Scheduled' || status === 'Confirmed';
}

export function mapApiAppointmentToFrontend(
  item: any,
  lookups?: AppointmentNameLookups,
  options?: { preserveScheduledStatus?: boolean }
): Appointment {
  let patientName = '';

  // Extract real patient name if booked via AI Voice Agent/portal
  const textToParse = `${item.notes || ''} | ${item.symptoms || ''}`;
  if (textToParse.includes('Patient:')) {
    const parts = textToParse.split('|');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('Patient:')) {
        patientName = trimmed.split('Patient:')[1]?.trim();
        break;
      }
    }
  }

  // Fallback to standard patient name checks
  if (!patientName) {
    if (item.patient) {
      patientName = formatPatientName(item.patient);
    } else if (item.patient_name) {
      patientName = String(item.patient_name).trim();
    } else if (item.patient_full_name) {
      patientName = String(item.patient_full_name).trim();
    } else if (lookups?.patientsById?.[String(item.patient_id)]) {
      patientName = formatPatientName(lookups.patientsById[String(item.patient_id)]);
    }
  }

  let doctorName = '';
  let foundDoctor: any = null;

  if (item.doctor) {
    const formatted = formatDoctorName(item.doctor);
    if (formatted) {
      foundDoctor = item.doctor;
      doctorName = formatted;
    }
  } else if (item.doctor_name) {
    const rawName = String(item.doctor_name).trim();
    if (rawName && !rawName.toLowerCase().startsWith('doctor #')) {
      doctorName = rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
    }
  }

  const rawDocId = item.doctor_id ?? item.doctorId ?? item.doctor?.id;
  if (!doctorName && rawDocId != null && lookups?.doctorsById) {
    const docIdStr = String(rawDocId).trim();
    const docIdDigits = docIdStr.replace(/\D/g, '');
    const matched =
      lookups.doctorsById[docIdStr] ||
      (docIdDigits ? lookups.doctorsById[docIdDigits] : undefined) ||
      lookups.doctorsById[docIdStr.toLowerCase()] ||
      (docIdDigits ? lookups.doctorsById[`d-${docIdDigits}`] : undefined) ||
      (docIdDigits ? lookups.doctorsById[`doc-${docIdDigits}`] : undefined);
    if (matched) {
      const formattedMatched = formatDoctorName(matched);
      if (formattedMatched) {
        foundDoctor = matched;
        doctorName = formattedMatched;
      }
    }
  }

  if (!doctorName && rawDocId != null) {
    doctorName = resolvePersonDisplayName(undefined, 'Doctor', rawDocId);
  }

  const specialty =
    foundDoctor?.specialization ||
    item.doctor?.specialization ||
    lookups?.doctorsById?.[String(item.doctor_id)]?.specialization ||
    item.specialty ||
    'General Medicine';

  // Journey status follows appointment_status/status first so Confirm can
  // advance to Check-In even if queue/token is still "waiting".
  let status: Appointment['status'] = 'Scheduled';
  const statusFromToken = (token: string): Appointment['status'] | null => {
    if (!token) return null;
    if (isCancelledStatusToken(token)) return 'Cancelled';
    if (isCheckedOutStatusToken(token)) return 'Checked-Out';
    if (isCompletedStatusToken(token)) return 'Completed';
    if (isAdmittedStatusToken(token)) return 'Admitted';
    if (isCheckedInStatusToken(token)) return 'Checked-In';
    if (isInProgressStatusToken(token)) return 'In-Progress';
    if (isConfirmedStatusToken(token)) return 'Confirmed';
    if (isWaitingStatusToken(token)) return 'Waiting';
    if (isPendingStatusToken(token) || isScheduledStatusToken(token)) return 'Scheduled';
    return null;
  };
  const primaryMapped = statusFromToken(primaryAppointmentStatus(item));
  // Queue can be waiting while appointment_status stays pending/scheduled.
  if ((!primaryMapped || primaryMapped === 'Scheduled') && isWaitingApiAppointment(item)) {
    status = 'Waiting';
  } else {
    status =
      primaryMapped ||
      (isAdmittedApiAppointment(item)
        ? 'Admitted'
        : isCheckedOutApiAppointment(item)
          ? 'Checked-Out'
          : isCompletedApiAppointment(item)
            ? 'Completed'
            : isCheckedInApiAppointment(item)
              ? 'Checked-In'
              : isInProgressApiAppointment(item)
                ? 'In-Progress'
                : isWaitingApiAppointment(item)
                  ? 'Waiting'
                  : isConfirmedApiAppointment(item)
                    ? 'Confirmed'
                    : 'Scheduled');
  }


  // Check date: if an appointment's date is in the past (before today), mark as Completed
  const rawDate = item.appointment_date || item.date || '';
  if (rawDate && status === 'Scheduled' && !options?.preserveScheduledStatus) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    if (rawDate < todayStr) {
      status = 'Completed';
    }
  }

  // Map backend time format (e.g. "10:30:00" -> "10:30 AM")
  let timeStr = item.appointment_time || item.time || '09:00 AM';
  if (timeStr.includes(':')) {
    const parts = timeStr.split(':');
    let hr = parseInt(parts[0], 10);
    const min = parts[1];
    const ampm = hr >= 12 ? 'PM' : 'AM';
    hr = hr % 12;
    if (hr === 0) hr = 12;
    timeStr = `${String(hr).padStart(2, '0')}:${min} ${ampm}`;
  }

  let categoryType = String(item.appointment_type || item.type || item.category || 'Consultation').trim();
  if (categoryType.toLowerCase() === 'string' || categoryType.toLowerCase() === 'undefined' || !categoryType) {
    categoryType = 'Consultation';
  } else {
    categoryType = categoryType.charAt(0).toUpperCase() + categoryType.slice(1);
  }

  const rawBedAllocation = item.bed_allocation || item.patient?.bed_allocation || item.patient?.current_bed;
  const normalizedBedAllocation = normalizeBedAllocation(rawBedAllocation);
  const bedAllocation = hasActiveBedAllocation(normalizedBedAllocation) ? normalizedBedAllocation : null;

  const docIdStr = rawDocId != null && String(rawDocId).trim() !== '' && String(rawDocId) !== 'undefined' && String(rawDocId) !== 'null' ? String(rawDocId).trim() : (foundDoctor?.id != null ? String(foundDoctor.id) : undefined);
  const rawTokenStatus =
    item.token_status ??
    item.tokenStatus ??
    item.queue_status ??
    item.queueStatus ??
    item.queue?.status ??
    item.token?.status;
  const rawAppointmentStatus =
    item.appointment_status ??
    item.appointmentStatus ??
    (rawTokenStatus == null && !isWaitingStatusToken(normalizeStatusToken(item.status))
      ? item.status
      : null);

  const rawConsultationFee =
    item.consultation_fee ??
    item.consultationFee ??
    item.fee ??
    item.doctor_fee ??
    item.doctorFee ??
    item.amount ??
    item.doctor?.consultation_fee ??
    item.doctor?.consultationFee ??
    item.doctor?.fee ??
    foundDoctor?.consultation_fee ??
    (foundDoctor as any)?.consultationFee ??
    (foundDoctor as any)?.fee;

  const parsedFee = rawConsultationFee != null && !isNaN(Number(rawConsultationFee)) ? Number(rawConsultationFee) : undefined;

  return {
    id: String(item.id),
    patientId: String(item.patient_id),
    doctorId: docIdStr,
    patientName: patientName || resolvePersonDisplayName(undefined, 'Patient', item.patient_id),
    doctorName: doctorName || resolvePersonDisplayName(undefined, 'Doctor', item.doctor_id),
    specialty: specialty,
    date: item.appointment_date || item.date || '',
    time: timeStr,
    status,
    type: categoryType as any,
    room: item.room || 'Room 102',
    notes: item.notes || '',
    symptoms: item.symptoms || '',
    documentId: item.document_id || item.document?.id || null,
    document: item.document || (item.file_url ? { id: item.document_id, file_name: item.file_name, file_url: item.file_url } : null),
    appointmentNumber: item.appointment_number || undefined,
    departmentId: item.department_id == null ? undefined : String(item.department_id),
    appointmentType: item.appointment_type || categoryType,
    appointmentStatus: formatStatusLabel(rawAppointmentStatus),
    tokenStatus: formatStatusLabel(rawTokenStatus),
    tokenNumber: item.token_number ?? null,
    queueToken: item.queue_token ?? null,
    queueStatus: item.queue_status ?? null,
    admissionStatus: item.admission_status ?? null,
    admissionNumber: item.admission_number ?? null,
    admissionRecommended: Boolean(item.admission_recommended),
    admissionReason: item.admission_reason ?? null,
    expectedLos: item.expected_los ?? null,
    recommendedWard: item.recommended_ward ?? null,
    triageLevel: item.triage_level ?? null,
    triageNotes: item.triage_notes ?? null,
    disposition: item.disposition ?? null,
    referredTo: item.referred_to ?? null,
    referralReason: item.referral_reason ?? null,
    checkInTime: item.check_in_time ?? null,
    checkOutTime: item.check_out_time ?? null,
    bedAllocation,
    consultation_fee: parsedFee,
    consultationFee: parsedFee,
    fee: parsedFee,
    doctor: item.doctor || foundDoctor || undefined,
  };
}
