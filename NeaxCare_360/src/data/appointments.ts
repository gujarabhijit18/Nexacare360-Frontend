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

export const demoAppointments: Appointment[] = [
  {
    id: 'APT-001',
    patientId: 'P-1001',
    patientName: 'Eleanor Vance',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'Cardiology',
    date: '2026-05-23',
    time: '09:00 AM',
    status: 'Scheduled',
    type: 'Consultation',
    room: 'Room 302',
    notes: 'Initial checkup after chest discomfort'
  },
  {
    id: 'APT-002',
    patientId: 'P-1002',
    patientName: 'Arthur Dent',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'Internal Medicine',
    date: '2026-05-23',
    time: '10:30 AM',
    status: 'In-Progress',
    type: 'Follow-up',
    room: 'Ward-204',
    notes: 'Evaluate concussion recovery and post-hydration status'
  },
  {
    id: 'APT-003',
    patientId: 'P-1003',
    patientName: 'Sarah Connor',
    doctorName: 'Dr. Sarah Vance',
    specialty: 'General Surgery',
    date: '2026-05-23',
    time: '11:45 AM',
    status: 'Scheduled',
    type: 'Surgery',
    room: 'OR-B',
    notes: 'Surgical closure of wound laceration'
  },
  {
    id: 'APT-004',
    patientId: 'P-1004',
    patientName: 'Bruce Wayne',
    doctorName: 'Dr. Sarah Vance',
    specialty: 'Orthopedics',
    date: '2026-05-23',
    time: '02:00 PM',
    status: 'Scheduled',
    type: 'Consultation',
    room: 'Room 105',
    notes: 'Joint rehabilitation follow-up and MRI review'
  },
  {
    id: 'APT-005',
    patientId: 'P-1006',
    patientName: 'Peter Parker',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'General Practice',
    date: '2026-05-23',
    time: '03:30 PM',
    status: 'Scheduled',
    type: 'Follow-up',
    room: 'Room 102',
    notes: 'Bi-annual physical examination'
  },
  {
    id: 'APT-006',
    patientId: 'P-1005',
    patientName: 'Ellen Ripley',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'Pulmonology',
    date: '2026-05-22',
    time: '04:00 PM',
    status: 'Completed',
    type: 'Lab Test',
    room: 'Lab-A',
    notes: 'Pulmonary function test after high pressure gas exposure'
  },
  {
    id: 'APT-007',
    patientId: 'P-1001',
    patientName: 'Eleanor Vance',
    doctorName: 'Dr. Alexander Ross',
    specialty: 'Cardiology',
    date: '2026-05-23',
    time: '08:15 AM',
    status: 'Completed',
    type: 'Emergency',
    room: 'ER-2',
    notes: 'Brought in via EMS due to severe sudden angina'
  }
];

export const queuePatients = [
  { id: 'Q-1', patientName: 'Tony Stark', type: 'Emergency', doctor: 'Dr. Alexander Ross', queueNo: 'ER-01', waitTime: '2 min', status: 'Immediate' },
  { id: 'Q-2', patientName: 'Steve Rogers', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-12', waitTime: '15 min', status: 'Waiting' },
  { id: 'Q-3', patientName: 'Natasha Romanoff', type: 'Follow-up', doctor: 'Dr. Alexander Ross', queueNo: 'A-13', waitTime: '22 min', status: 'Waiting' },
  { id: 'Q-4', patientName: 'Wanda Maximoff', type: 'Lab Test', doctor: 'Dr. Bruce Banner', queueNo: 'L-04', waitTime: '8 min', status: 'Prepped' },
  { id: 'Q-5', patientName: 'Clinton Barton', type: 'Consultation', doctor: 'Dr. Sarah Vance', queueNo: 'A-14', waitTime: '30 min', status: 'Waiting' }
];
