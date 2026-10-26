import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export type PatientStatus = 'Critical' | 'Stable' | 'Discharged';
export type TaskStatus = 'Pending' | 'Completed' | 'Delayed';
export type TaskType = 'Dressing' | 'Injection' | 'Lab Sample Collection' | 'Vitals Check' | 'Medication';

export interface NurseTask {
  id: string;
  patientName: string;
  room: string;
  type: TaskType;
  scheduledTime: string;
  status: TaskStatus;
  notes?: string;
}

export interface MedicationSchedule {
  id: string;
  patientId: string;
  patientName: string;
  room: string;
  medicine: string;
  dosage: string;
  scheduledTime: string;
  administered: boolean;
  missed: boolean;
}

export interface DoctorInstruction {
  id: string;
  doctorName: string;
  patientName: string;
  instruction: string;
  priority: 'routine' | 'urgent';
  time: string;
  acknowledged: boolean;
}

export interface ChatMessage {
  id: string;
  from: string;
  role: 'doctor' | 'nurse';
  message: string;
  time: string;
}

export interface ShiftEntry {
  id: string;
  date: string;
  shift: string;
  ward: string;
  status: 'Scheduled' | 'Completed' | 'Absent';
  notes?: string | null;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  status: 'Present' | 'Late' | 'Absent' | 'Early Departure' | 'Completed';
  notes?: string | null;
  nurseId?: number | string;
  source?: string;
}

export interface HandoverNote {
  id: string;
  date: string;
  fromNurse: string;
  toNurse: string;
  ward: string;
  summary: string;
  criticalPatients: string[];
}

export const nurseTasks: NurseTask[] = [
  { id: 'NT-1', patientName: 'Eleanor Vance', room: 'ICU-B3', type: 'Dressing', scheduledTime: '08:00', status: 'Completed' },
  { id: 'NT-2', patientName: 'Eleanor Vance', room: 'ICU-B3', type: 'Injection', scheduledTime: '10:00', status: 'Pending' },
  { id: 'NT-3', patientName: 'Arthur Dent', room: 'Ward-A12', type: 'Lab Sample Collection', scheduledTime: '09:30', status: 'Delayed', notes: 'Patient fasting — delayed 30 min' },
  { id: 'NT-4', patientName: 'Sarah Connor', room: 'Ward-C5', type: 'Vitals Check', scheduledTime: '11:00', status: 'Pending' },
  { id: 'NT-5', patientName: 'Peter Parker', room: 'Ward-B8', type: 'Medication', scheduledTime: '12:00', status: 'Pending' },
  { id: 'NT-6', patientName: 'Tony Stark', room: 'ICU-A1', type: 'Dressing', scheduledTime: '14:00', status: 'Pending' },
];

export const nurseMedicationSchedule: MedicationSchedule[] = [
  { id: 'MED-1', patientId: 'P-1001', patientName: 'Eleanor Vance', room: 'ICU-B3', medicine: 'Metoprolol', dosage: '25mg', scheduledTime: '08:00', administered: true, missed: false },
  { id: 'MED-2', patientId: 'P-1001', patientName: 'Eleanor Vance', room: 'ICU-B3', medicine: 'Aspirin', dosage: '81mg', scheduledTime: '12:00', administered: false, missed: false },
  { id: 'MED-3', patientId: 'P-1002', patientName: 'Arthur Dent', room: 'Ward-A12', medicine: 'Saline IV', dosage: '500ml', scheduledTime: '09:00', administered: true, missed: false },
  { id: 'MED-4', patientId: 'P-1003', patientName: 'Sarah Connor', room: 'Ward-C5', medicine: 'Lisinopril', dosage: '10mg', scheduledTime: '07:00', administered: false, missed: true },
  { id: 'MED-5', patientId: 'P-1004', patientName: 'Peter Parker', room: 'Ward-B8', medicine: 'Ibuprofen', dosage: '400mg', scheduledTime: '14:00', administered: false, missed: false },
  { id: 'MED-6', patientId: 'P-1005', patientName: 'Tony Stark', room: 'ICU-A1', medicine: 'Heparin', dosage: '5000 units', scheduledTime: '18:00', administered: false, missed: false },
];

export const doctorInstructions: DoctorInstruction[] = [
  { id: 'DI-1', doctorName: 'Dr. Alexander Ross', patientName: 'Eleanor Vance', instruction: 'Monitor troponin levels every 4 hours. Notify if SpO2 drops below 92%.', priority: 'urgent', time: '06:30 AM', acknowledged: false },
  { id: 'DI-2', doctorName: 'Dr. Sarah Vance', patientName: 'Arthur Dent', instruction: 'Keep NPO until CT results reviewed. IV fluids at 125ml/hr.', priority: 'routine', time: '07:15 AM', acknowledged: true },
  { id: 'DI-3', doctorName: 'Dr. Alexander Ross', patientName: 'Tony Stark', instruction: 'Strict bed rest. Cardiac telemetry continuous monitoring.', priority: 'urgent', time: '08:00 AM', acknowledged: false },
];

export const doctorChatMessages: ChatMessage[] = [
  { id: 'CH-1', from: 'Dr. Alexander Ross', role: 'doctor', message: 'Please recheck Eleanor Vance vitals in 30 minutes.', time: '09:15 AM' },
  { id: 'CH-2', from: 'Nurse Clara Oswald', role: 'nurse', message: 'Vitals updated — HR 96, BP 133/86, SpO2 94%.', time: '09:20 AM' },
  { id: 'CH-3', from: 'Dr. Sarah Vance', role: 'doctor', message: 'Arthur Dent CT is clear. You can resume oral intake.', time: '10:45 AM' },
];

export const nurseShiftSchedule: ShiftEntry[] = [
  { id: 'SS-1', date: '2026-06-01', shift: 'Day (07:00 - 19:00)', ward: 'ICU & General', status: 'Completed' },
  { id: 'SS-2', date: '2026-06-02', shift: 'Day (07:00 - 19:00)', ward: 'ICU & General', status: 'Completed' },
  { id: 'SS-3', date: '2026-06-03', shift: 'Day (07:00 - 19:00)', ward: 'ICU & General', status: 'Scheduled' },
  { id: 'SS-4', date: '2026-06-04', shift: 'Night (19:00 - 07:00)', ward: 'ICU', status: 'Scheduled' },
  { id: 'SS-5', date: '2026-06-05', shift: 'Day (07:00 - 19:00)', ward: 'General Ward', status: 'Scheduled' },
];

export const nurseAttendance: AttendanceRecord[] = [
  { id: 'AT-1', date: '2026-06-01', checkIn: '06:55 AM', checkOut: '07:05 PM', status: 'Present' },
  { id: 'AT-2', date: '2026-06-02', checkIn: '07:08 AM', checkOut: '07:02 PM', status: 'Late' },
  { id: 'AT-3', date: '2026-06-03', checkIn: '06:58 AM', status: 'Present' },
];

export const handoverNotes: HandoverNote[] = [
  {
    id: 'HN-1',
    date: '2026-06-02',
    fromNurse: 'Nurse Amy Pond',
    toNurse: 'Nurse Clara Oswald',
    ward: 'ICU',
    summary: 'Eleanor Vance stable but requires close SpO2 monitoring. Tony Stark post-procedure — pain managed.',
    criticalPatients: ['Eleanor Vance', 'Tony Stark'],
  },
  {
    id: 'HN-2',
    date: '2026-06-01',
    fromNurse: 'Nurse Rory Williams',
    toNurse: 'Nurse Amy Pond',
    ward: 'General Ward',
    summary: 'Arthur Dent awaiting CT results. Sarah Connor missed morning Lisinopril — doctor notified.',
    criticalPatients: ['Arthur Dent'],
  },
];

export function getPatientNurseStatus(status: string, aiRiskLevel?: string): PatientStatus {
  if (status === 'Discharged') return 'Discharged';
  if (status === 'ICU' || aiRiskLevel === 'high') return 'Critical';
  return 'Stable';
}

export function checkVitalsAbnormal(reading: { heartRate: number; oxygenLevel: number; temperature: number; bloodPressure: string }) {
  const alerts: string[] = [];
  if (reading.heartRate > 120 || reading.heartRate < 50) alerts.push('Abnormal heart rate');
  if (reading.oxygenLevel < 92) alerts.push('Low oxygen level');
  if (reading.temperature > 100.4 || reading.temperature < 96) alerts.push('Abnormal temperature');
  const [sys] = reading.bloodPressure.split('/').map(Number);
  if (sys > 160 || sys < 90) alerts.push('Abnormal blood pressure');
  return alerts;
}
