export interface Appointment {
  id: string;
  patientId: string;
  doctorId?: string;
  patientName: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  status: 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled';
  type: 'Consultation' | 'Follow-up' | 'Lab Test' | 'Surgery' | 'Emergency';
  room: string;
  notes: string;
  symptoms?: string;
  documentId?: number | null;
  document?: {
    id?: number;
    file_name?: string;
    file_url?: string;
  } | null;
}

export interface AppointmentNameLookups {
  patientsById?: Record<string, { first_name?: string; last_name?: string; full_name?: string; name?: string }>;
  doctorsById?: Record<string, { first_name?: string; last_name?: string; full_name?: string; name?: string; specialization?: string }>;
}

type PersonLike = {
  first_name?: string;
  last_name?: string;
  full_name?: string;
  name?: string;
};

function formatPatientName(person: PersonLike): string {
  const fromParts = `${person.first_name || ''} ${person.last_name || ''}`.trim();
  return fromParts || person.full_name || person.name || '';
}

function formatDoctorName(person: PersonLike): string {
  const name = formatPatientName(person);
  return name ? (name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`) : '';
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
  if (id && String(id) !== 'undefined') {
    return `${label} #${id}`;
  }
  return `Unknown ${label}`;
}

export function buildAppointmentNameLookups(
  patients: { id: number | string; first_name?: string; last_name?: string }[],
  doctors: { id: number | string; first_name?: string; last_name?: string; specialization?: string }[]
): AppointmentNameLookups {
  const patientsById: Record<string, { first_name?: string; last_name?: string }> = {};
  const doctorsById: Record<string, { first_name?: string; last_name?: string; specialization?: string }> = {};

  for (const patient of patients) {
    patientsById[String(patient.id)] = patient;
  }
  for (const doctor of doctors) {
    doctorsById[String(doctor.id)] = doctor;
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
    const doctor = appt.doctorId ? lookups.doctorsById?.[appt.doctorId] : undefined;

    const patientName = patient
      ? resolvePersonDisplayName(patient, 'Patient', appt.patientId)
      : appt.patientName && appt.patientName !== 'Unknown Patient'
        ? appt.patientName
        : resolvePersonDisplayName(undefined, 'Patient', appt.patientId);

    const doctorName = doctor
      ? resolvePersonDisplayName(doctor, 'Doctor', appt.doctorId)
      : appt.doctorName && appt.doctorName !== 'Unknown Doctor'
        ? appt.doctorName
        : resolvePersonDisplayName(undefined, 'Doctor', appt.doctorId);

    const specialty =
      doctor?.specialization ||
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
  },
];

export const queuePatients = [
  { id: 'Q-1', patientName: 'Tony Stark', type: 'Emergency', doctor: 'Dr. Alexander Ross', queueNo: 'ER-01', waitTime: '2 min', status: 'Immediate' },
  { id: 'Q-2', patientName: 'Steve Rogers', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-12', waitTime: '15 min', status: 'Waiting' },
  { id: 'Q-3', patientName: 'Natasha Romanoff', type: 'Follow-up', doctor: 'Dr. Alexander Ross', queueNo: 'A-13', waitTime: '22 min', status: 'Waiting' },
  { id: 'Q-4', patientName: 'Wanda Maximoff', type: 'Lab Test', doctor: 'Dr. Bruce Banner', queueNo: 'L-04', waitTime: '8 min', status: 'Prepped' },
  { id: 'Q-5', patientName: 'Clinton Barton', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-14', waitTime: '30 min', status: 'Waiting' }
];

export function mapApiAppointmentToFrontend(item: any, lookups?: AppointmentNameLookups): Appointment {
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
  if (item.doctor) {
    doctorName = formatDoctorName(item.doctor);
  } else if (item.doctor_name) {
    const rawName = String(item.doctor_name).trim();
    doctorName = rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
  } else if (lookups?.doctorsById?.[String(item.doctor_id)]) {
    doctorName = formatDoctorName(lookups.doctorsById[String(item.doctor_id)]);
  }

  const specialty =
    item.doctor?.specialization ||
    lookups?.doctorsById?.[String(item.doctor_id)]?.specialization ||
    item.specialty ||
    'General Medicine';

  // Map backend status to frontend status
  let status: Appointment['status'] = 'Scheduled';
  const apiStatus = (item.appointment_status || item.status || 'Pending').toLowerCase().trim();
  if (
    apiStatus === 'completed' ||
    apiStatus === 'done' ||
    apiStatus === 'finished' ||
    apiStatus === 'fulfilled' ||
    apiStatus === 'served' ||
    apiStatus === 'attended' ||
    apiStatus === 'visited' ||
    apiStatus === 'confirm' ||
    apiStatus === 'confirmed'
  ) {
    status = 'Completed';
  } else if (
    apiStatus === 'in-progress' ||
    apiStatus === 'in_progress' ||
    apiStatus === 'in progress' ||
    apiStatus === 'in consultation' ||
    apiStatus === 'in_consultation' ||
    apiStatus === 'in-consultation' ||
    apiStatus === 'checked-in' ||
    apiStatus === 'checked_in' ||
    apiStatus === 'checked in'
  ) {
    status = 'In-Progress';
  } else if (
    apiStatus === 'cancelled' ||
    apiStatus === 'canceled' ||
    apiStatus === 'no_show' ||
    apiStatus === 'no-show' ||
    apiStatus === 'noshow' ||
    apiStatus === 'absent'
  ) {
    status = 'Cancelled';
  } else {
    status = 'Scheduled';
  }

  // Check date & time: if an appointment's date and scheduled time have passed, it should not remain Scheduled
  const rawDate = item.appointment_date || item.date || '';
  const rawTime = item.appointment_time || item.time || '';
  if (rawDate && status === 'Scheduled') {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    if (rawDate < todayStr) {
      status = 'Completed';
    } else if (rawDate === todayStr && rawTime) {
      let hours = 0;
      let minutes = 0;
      const timeMatch = String(rawTime).match(/(\d+):(\d+)\s*(AM|PM)?/i);
      if (timeMatch) {
        hours = parseInt(timeMatch[1], 10);
        minutes = parseInt(timeMatch[2], 10);
        const ampm = timeMatch[3]?.toUpperCase();
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;

        // Appointment scheduled time + standard 30 min duration buffer
        const apptEndTimeObj = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes + 30);
        if (apptEndTimeObj <= now) {
          status = 'Completed';
        }
      }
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

  return {
    id: String(item.id),
    patientId: String(item.patient_id),
    doctorId: String(item.doctor_id),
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
  };
}
