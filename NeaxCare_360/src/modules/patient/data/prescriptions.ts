import type { Prescription } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const initialPrescriptions: Prescription[] = [
  // Rahul Sharma (PAT-NC-001) at Hosp 1 (HOSP-001)
  {
    id: 'RX-2026-001',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    doctor: 'Dr. Priya Nair',
    department: 'General Medicine',
    date: '2026-03-15',
    medicines: [
      { medicine: 'Paracetamol', dosage: '500mg', morning: true, afternoon: true, night: true, duration: '3 days' },
      { medicine: 'Vitamin C', dosage: '500mg', morning: true, afternoon: false, night: false, duration: '7 days' },
    ],
  },
  {
    id: 'RX-2026-003',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    doctor: 'Dr. Rajesh Kumar',
    department: 'Endocrinology',
    date: '2026-01-20',
    medicines: [
      { medicine: 'Metformin', dosage: '500mg', morning: true, afternoon: false, night: true, duration: 'Ongoing' },
      { medicine: 'Vitamin D3', dosage: '60,000 IU', morning: false, afternoon: false, night: false, duration: 'Weekly x 8 weeks' },
    ],
  },

  // Priya Sharma (PAT-NC-002) at Hosp 1
  {
    id: 'RX-2026-005',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-002',
    doctor: 'Dr. Priya Nair',
    department: 'Obstetrics & Gynecology',
    date: '2026-05-12',
    medicines: [
      { medicine: 'Iron & Folic Acid', dosage: '100mg/5mg', morning: true, afternoon: false, night: false, duration: 'Ongoing' },
      { medicine: 'Calcium Carbonate', dosage: '500mg', morning: false, afternoon: true, night: false, duration: 'Ongoing' },
    ],
  },

  // Aarav Sharma (PAT-NC-003) at Hosp 1
  {
    id: 'RX-2026-006',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-003',
    doctor: 'Dr. Arjun Desai',
    department: 'Pediatrics',
    date: '2026-04-20',
    medicines: [
      { medicine: 'Multivitamin Syrup', dosage: '5ml', morning: true, afternoon: false, night: false, duration: '30 days' },
    ],
  },

  // Rahul Sharma at Hosp 2
  {
    id: 'RX-2026-007',
    hospitalId: 'HOSP-002',
    patientId: 'PAT-NC-001',
    doctor: 'Dr. Meera Iyer',
    department: 'Cardiology',
    date: '2026-06-10',
    medicines: [
      { medicine: 'Atorvastatin', dosage: '10mg', morning: false, afternoon: false, night: true, duration: 'Ongoing' },
    ],
  },

  // Vikram Malhotra at Hosp 1
  {
    id: 'RX-2026-008',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-101',
    doctor: 'Dr. Vikram Singh',
    department: 'Orthopedics',
    date: '2026-07-10',
    medicines: [
      { medicine: 'Ibuprofen', dosage: '400mg', morning: true, afternoon: false, night: true, duration: '5 days' },
      { medicine: 'Pantoprazole', dosage: '40mg', morning: true, afternoon: false, night: false, duration: '5 days' },
    ],
  },
];
