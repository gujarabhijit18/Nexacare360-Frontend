import type { Department } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const departments: Department[] = [
  { id: 'DEPT-001', name: 'Cardiology', hospitalId: 'HOSP-001' },
  { id: 'DEPT-002', name: 'Orthopedics', hospitalId: 'HOSP-001' },
  { id: 'DEPT-003', name: 'General Medicine', hospitalId: 'HOSP-001' },
  { id: 'DEPT-004', name: 'Dermatology', hospitalId: 'HOSP-001' },
  { id: 'DEPT-005', name: 'Endocrinology', hospitalId: 'HOSP-001' },
  { id: 'DEPT-006', name: 'Pediatrics', hospitalId: 'HOSP-002' },
  { id: 'DEPT-007', name: 'ENT', hospitalId: 'HOSP-002' },
  { id: 'DEPT-008', name: 'Neurology', hospitalId: 'HOSP-002' },
  { id: 'DEPT-009', name: 'Physiotherapy', hospitalId: 'HOSP-003' },
  { id: 'DEPT-010', name: 'General Medicine', hospitalId: 'HOSP-003' },
];
