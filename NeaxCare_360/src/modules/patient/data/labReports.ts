import type { LabReport } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const initialLabReports: LabReport[] = [
  // Rahul Sharma (PAT-NC-001) at Hosp 1 (HOSP-001)
  {
    id: 'LAB-001',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    testName: 'Complete Blood Count (CBC)',
    doctor: 'Dr. Priya Nair',
    collectionDate: '2026-03-14',
    reportDate: '2026-03-15',
    status: 'Completed',
    resultSummary: 'All parameters within normal range. Hemoglobin 14.2 g/dL.',
  },
  {
    id: 'LAB-002',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    testName: 'HbA1c (Glycated Hemoglobin)',
    doctor: 'Dr. Rajesh Kumar',
    collectionDate: '2026-07-10',
    reportDate: null,
    status: 'Pending',
    resultSummary: 'Sample under processing at Pune central lab',
  },

  // Priya Sharma (PAT-NC-002) at Hosp 1
  {
    id: 'LAB-003',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-002',
    testName: 'Antenatal Panel & Double Marker',
    doctor: 'Dr. Priya Nair',
    collectionDate: '2026-05-10',
    reportDate: '2026-05-12',
    status: 'Completed',
    resultSummary: 'Low risk screening score. Hemoglobin 12.1 g/dL.',
  },

  // Aarav Sharma (PAT-NC-003) at Hosp 1
  {
    id: 'LAB-004',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-003',
    testName: 'Pediatric Allergy Panel',
    doctor: 'Dr. Arjun Desai',
    collectionDate: '2026-04-18',
    reportDate: '2026-04-19',
    status: 'Completed',
    resultSummary: 'Mild sensitivity to dust mites. IgE level 120 IU/mL.',
  },

  // Rahul Sharma at Hosp 2
  {
    id: 'LAB-005',
    hospitalId: 'HOSP-002',
    patientId: 'PAT-NC-001',
    testName: 'Lipid Profile & Hs-CRP',
    doctor: 'Dr. Meera Iyer',
    collectionDate: '2026-06-08',
    reportDate: '2026-06-09',
    status: 'Completed',
    resultSummary: 'Total cholesterol 210 mg/dL, LDL 135 mg/dL.',
  },

  // Vikram Malhotra at Hosp 1
  {
    id: 'LAB-006',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-101',
    testName: 'Knee MRI Scan & Radiography',
    doctor: 'Dr. Vikram Singh',
    collectionDate: '2026-07-11',
    reportDate: null,
    status: 'Pending',
    resultSummary: 'Radiology analysis in progress',
  },
];
