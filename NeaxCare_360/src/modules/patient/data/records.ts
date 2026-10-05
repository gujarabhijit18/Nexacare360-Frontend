import type { MedicalRecord } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const initialRecords: MedicalRecord[] = [
  // Rahul Sharma (PAT-NC-001) at Hosp 1 (HOSP-001)
  {
    id: 'REC-001',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    visitDate: '2026-03-15',
    doctor: 'Dr. Priya Nair',
    diagnosis: 'Viral Fever & Body Ache',
    treatment: 'Rest, hydration, antipyretics',
    prescription: 'Paracetamol 500mg TDS x 3 days',
    notes: 'Patient advised to return if fever persists beyond 5 days',
  },
  {
    id: 'REC-002',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    visitDate: '2026-01-20',
    doctor: 'Dr. Rajesh Kumar',
    diagnosis: 'Type 2 Diabetes - Controlled',
    treatment: 'Continue current medication, diet modification',
    prescription: 'Metformin 500mg BD',
    notes: 'HbA1c 6.8% - good metabolic control',
  },

  // Priya Sharma (PAT-NC-002) at Hosp 1
  {
    id: 'REC-003',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-002',
    visitDate: '2026-05-12',
    doctor: 'Dr. Priya Nair',
    diagnosis: 'Routine Antenatal Care',
    treatment: 'Folic acid and iron supplements',
    prescription: 'Iron 100mg OD, Folic Acid 5mg OD',
    notes: 'All vital signs normal. Fetal heart sound audible and regular.',
  },

  // Aarav Sharma (PAT-NC-003) at Hosp 1
  {
    id: 'REC-004',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-003',
    visitDate: '2026-04-20',
    doctor: 'Dr. Arjun Desai',
    diagnosis: 'Pediatric Growth & Vaccine Assessment',
    treatment: 'Booster Dose Vaccination given',
    prescription: 'Cetirizine Syrup 5ml SOS',
    notes: 'Height and weight tracking on 75th percentile.',
  },

  // Rahul Sharma at Hosp 2
  {
    id: 'REC-005',
    hospitalId: 'HOSP-002',
    patientId: 'PAT-NC-001',
    visitDate: '2026-06-10',
    doctor: 'Dr. Meera Iyer',
    diagnosis: 'Preventive Cardiac Evaluation',
    treatment: 'Exercise treadmill test, Lipid profile',
    prescription: 'Atorvastatin 10mg OD',
    notes: 'Mild hyperlipidemia noted. Diet control advised.',
  },

  // Vikram Malhotra at Hosp 1
  {
    id: 'REC-006',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-101',
    visitDate: '2026-07-10',
    doctor: 'Dr. Vikram Singh',
    diagnosis: 'Right Knee Joint Sprain',
    treatment: 'Ice compression, physical therapy',
    prescription: 'Ibuprofen 400mg BD x 5 days',
    notes: 'Avoid strenuous high-impact sports for 2 weeks',
  },

  // Neha Gupta at Hosp 1
  {
    id: 'REC-007',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-201',
    visitDate: '2026-06-05',
    doctor: 'Dr. Sneha Patel',
    diagnosis: 'Allergic Dermatitis',
    treatment: 'Topical corticosteroid ointment',
    prescription: 'Desonide cream 0.05% BD',
    notes: 'Patch test recommended if symptoms recur',
  },

  // Amit Verma at Hosp 1
  {
    id: 'REC-008',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-401',
    visitDate: '2026-07-14',
    doctor: 'Dr. Priya Nair',
    diagnosis: 'Stage 1 Hypertension',
    treatment: 'Sodium reduction, regular exercise',
    prescription: 'Telmisartan 40mg OD',
    notes: 'BP logged at 138/88 mmHg. Recheck in 1 month.',
  },
];
