import type { Hospital, HospitalProfile } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const hospitalBaseLogo = (name: string, bg: string = '2563eb') => {
  const encoded = encodeURIComponent(name);
  return `https://ui-avatars.com/api/?name=${encoded}&background=${bg}&color=fff&size=128&font-size=0.33`;
};

export const hospitals: Hospital[] = [
  {
    id: 'HOSP-001',
    code: 'NC-PUNE-01',
    name: 'NexaCare Hospital Pune',
    city: 'Pune',
    state: 'Maharashtra',
    address: 'FC Road, Shivajinagar, Pune - 411005',
    logo: hospitalBaseLogo('NexaCare Hospital Pune', '2563eb'),
    speciality: 'Multi Speciality',
    status: 'active',
    lastVisitDate: '15 July 2026',
  },
  {
    id: 'HOSP-002',
    code: 'NC-MUM-02',
    name: 'NexaCare Super Specialty Hospital',
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'Hill Road, Bandra West, Mumbai - 400050',
    logo: hospitalBaseLogo('NexaCare Super Specialty', '0284c7'),
    speciality: 'Cardiology & Cardiac Surgery',
    status: 'active',
    lastVisitDate: '10 June 2026',
  },
  {
    id: 'HOSP-003',
    code: 'NC-NAG-03',
    name: 'NexaCare Family & Child Care Clinic',
    city: 'Nagpur',
    state: 'Maharashtra',
    address: 'Civil Lines, Nagpur - 440001',
    logo: hospitalBaseLogo('NexaCare Family Care', '0d9488'),
    speciality: 'Pediatrics & Orthopedics',
    status: 'active',
    lastVisitDate: '01 May 2026',
  },
  {
    id: 'HOSP-004',
    code: 'NC-DEL-04',
    name: 'NexaCare Health City Delhi',
    city: 'New Delhi',
    state: 'Delhi',
    address: 'Sector 18, Dwarka, New Delhi - 110075',
    logo: hospitalBaseLogo('NexaCare Health City', '4f46e5'),
    speciality: 'Oncology & Neurology',
    status: 'active',
    lastVisitDate: '12 February 2026',
  },
  {
    id: 'HOSP-005',
    code: 'NC-BLR-05',
    name: 'NexaCare Wellness & Diagnostic Hub',
    city: 'Bangalore',
    state: 'Karnataka',
    address: 'Electronic City Phase 1, Bangalore - 560100',
    logo: hospitalBaseLogo('NexaCare Wellness Hub', '7c3aed'),
    speciality: 'Diagnostics & Rehabilitation',
    status: 'active',
    lastVisitDate: '28 December 2025',
  },
];

export const patientHospitalProfiles: HospitalProfile[] = [
  {
    hospitalId: 'HOSP-001',
    hospitalName: 'NexaCare Hospital Pune',
    isPrimary: true,
    isActive: true,
    patientSince: '2024-01-15',
    specialization: 'Multi Speciality',
    address: 'FC Road, Shivajinagar, Pune',
    city: 'Pune',
    state: 'Maharashtra',
    lastVisitDate: '15 July 2026',
    photoUrl: hospitalBaseLogo('NexaCare Hospital Pune', '2563eb'),
  },
  {
    hospitalId: 'HOSP-002',
    hospitalName: 'NexaCare Super Specialty Hospital',
    isPrimary: false,
    isActive: true,
    patientSince: '2024-06-10',
    specialization: 'Cardiology & Cardiac Surgery',
    address: 'Hill Road, Bandra West, Mumbai',
    city: 'Mumbai',
    state: 'Maharashtra',
    lastVisitDate: '10 June 2026',
    photoUrl: hospitalBaseLogo('NexaCare Super Specialty', '0284c7'),
  },
];
