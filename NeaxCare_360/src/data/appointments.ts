export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  status: 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled';
  type: 'Consultation' | 'Follow-up' | 'Lab Test' | 'Surgery' | 'Emergency';
  room: string;
  notes: string;
}

export const demoAppointments: Appointment[] = [];

export const queuePatients = [
  { id: 'Q-1', patientName: 'Tony Stark', type: 'Emergency', doctor: 'Dr. Alexander Ross', queueNo: 'ER-01', waitTime: '2 min', status: 'Immediate' },
  { id: 'Q-2', patientName: 'Steve Rogers', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-12', waitTime: '15 min', status: 'Waiting' },
  { id: 'Q-3', patientName: 'Natasha Romanoff', type: 'Follow-up', doctor: 'Dr. Alexander Ross', queueNo: 'A-13', waitTime: '22 min', status: 'Waiting' },
  { id: 'Q-4', patientName: 'Wanda Maximoff', type: 'Lab Test', doctor: 'Dr. Bruce Banner', queueNo: 'L-04', waitTime: '8 min', status: 'Prepped' },
  { id: 'Q-5', patientName: 'Clinton Barton', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-14', waitTime: '30 min', status: 'Waiting' }
];

export function mapApiAppointmentToFrontend(item: any): Appointment {
  const patientName = item.patient
    ? `${item.patient.first_name || ''} ${item.patient.last_name || ''}`.trim()
    : item.patient_name || `Patient #${item.patient_id}`;

  const doctorName = item.doctor
    ? `Dr. ${item.doctor.first_name || ''} ${item.doctor.last_name || ''}`.trim()
    : item.doctor_name || `Doctor #${item.doctor_id}`;

  const specialty = item.doctor?.specialization || item.specialty || 'General Medicine';

  // Map backend status to frontend status
  let status: Appointment['status'] = 'Scheduled';
  const apiStatus = (item.appointment_status || item.status || 'Pending').toLowerCase();
  if (apiStatus === 'completed') status = 'Completed';
  else if (apiStatus === 'cancelled') status = 'Cancelled';
  else if (apiStatus === 'in-progress' || apiStatus === 'in_progress') status = 'In-Progress';
  else if (apiStatus === 'confirmed' || apiStatus === 'scheduled') status = 'Scheduled';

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

  return {
    id: String(item.id),
    patientId: String(item.patient_id),
    patientName: patientName || 'Unknown Patient',
    doctorName: doctorName || 'Dr. Alexander Ross',
    specialty: specialty,
    date: item.appointment_date || item.date || '',
    time: timeStr,
    status,
    type: item.appointment_type || item.type || 'Consultation',
    room: item.room || 'Room 102',
    notes: item.notes || '',
  };
}
