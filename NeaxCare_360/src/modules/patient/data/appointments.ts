import type { Appointment } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const today = new Date();
const formatDate = (d: Date) => d.toISOString().split('T')[0];
const addDays = (days: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() + days);
  return formatDate(d);
};

export const initialAppointments: Appointment[] = [
  // Rahul Sharma (PAT-NC-001) at Hosp 1 (HOSP-001)
  {
    id: 'APT-2026-001',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    doctorId: 'DOC-001',
    doctorName: 'Dr. Ananya Mehta',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Ananya+Mehta&background=0891b2&color=fff',
    department: 'Cardiology',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(0),
    time: '10:30 AM',
    status: 'Today',
    consultationType: 'In-Person',
    symptoms: 'Chest discomfort, mild breathlessness',
    notes: 'Bring previous ECG reports',
    fee: 1200,
  },
  {
    id: 'APT-2026-002',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    doctorId: 'DOC-004',
    doctorName: 'Dr. Rajesh Kumar',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Rajesh+Kumar&background=d97706&color=fff',
    department: 'Endocrinology',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(7),
    time: '02:00 PM',
    status: 'Upcoming',
    consultationType: 'Video',
    symptoms: 'Diabetes follow-up, HbA1c review',
    notes: 'Fasting blood sugar test required',
    fee: 1000,
  },

  // Priya Sharma (PAT-NC-002) at Hosp 1 (HOSP-001)
  {
    id: 'APT-2026-003',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-002',
    doctorId: 'DOC-003',
    doctorName: 'Dr. Priya Nair',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Priya+Nair&background=059669&color=fff',
    department: 'Obstetrics & Gynecology',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(3),
    time: '11:00 AM',
    status: 'Upcoming',
    consultationType: 'In-Person',
    symptoms: 'Routine antenatal checkup',
    notes: 'Ultrasound report review',
    fee: 1100,
  },

  // Aarav Sharma (PAT-NC-003) at Hosp 1 (HOSP-001)
  {
    id: 'APT-2026-004',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-003',
    doctorId: 'DOC-006',
    doctorName: 'Dr. Arjun Desai',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Arjun+Desai&background=2563eb&color=fff',
    department: 'Pediatrics',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(5),
    time: '04:30 PM',
    status: 'Upcoming',
    consultationType: 'In-Person',
    symptoms: 'Seasonal allergies, mild cough',
    notes: 'Growth and immunization checkup',
    fee: 850,
  },

  // Rahul Sharma at Hosp 2 (HOSP-002)
  {
    id: 'APT-2026-005',
    hospitalId: 'HOSP-002',
    patientId: 'PAT-NC-001',
    doctorId: 'DOC-007',
    doctorName: 'Dr. Meera Iyer',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Meera+Iyer&background=4f46e5&color=fff',
    department: 'Cardiology',
    hospital: 'NexaCare Super Specialty Hospital',
    date: addDays(-10),
    time: '02:00 PM',
    status: 'Completed',
    consultationType: 'In-Person',
    symptoms: 'Second opinion consultation',
    notes: 'Cardiac echo review ok',
    fee: 1500,
  },

  // Vikram Malhotra (PAT-NC-101) at Hosp 1
  {
    id: 'APT-2026-006',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-101',
    doctorId: 'DOC-002',
    doctorName: 'Dr. Vikram Singh',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Vikram+Singh&background=7c3aed&color=fff',
    department: 'Orthopedics',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(2),
    time: '09:30 AM',
    status: 'Upcoming',
    consultationType: 'In-Person',
    symptoms: 'Knee ligament evaluation',
    notes: 'Bring X-ray film',
    fee: 1400,
  },

  // Neha Gupta (PAT-NC-201) at Hosp 1
  {
    id: 'APT-2026-007',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-201',
    doctorId: 'DOC-005',
    doctorName: 'Dr. Sneha Patel',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Sneha+Patel&background=db2777&color=fff',
    department: 'Dermatology',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(4),
    time: '03:00 PM',
    status: 'Upcoming',
    consultationType: 'Video',
    symptoms: 'Skin flare-up consultation',
    notes: 'Send pictures prior to call',
    fee: 900,
  },

  // Amit Verma (PAT-NC-401) at Hosp 1
  {
    id: 'APT-2026-008',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-401',
    doctorId: 'DOC-003',
    doctorName: 'Dr. Priya Nair',
    doctorPhoto: 'https://ui-avatars.com/api/?name=Priya+Nair&background=059669&color=fff',
    department: 'General Medicine',
    hospital: 'NexaCare Hospital Pune',
    date: addDays(1),
    time: '10:00 AM',
    status: 'Upcoming',
    consultationType: 'In-Person',
    symptoms: 'High blood pressure check',
    notes: 'Regular BP log to be reviewed',
    fee: 800,
  },
];
