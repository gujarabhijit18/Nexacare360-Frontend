import { useParams, useNavigate } from 'react-router-dom';
import type { UserRole } from '@/data/roles';
import { VALID_ROLES } from '@/data/roles';
import type { PageId } from '@/context/AppContext';

export function useRoleNav() {
  const { role } = useParams<{ role: string }>();
  const navigate = useNavigate();
  const validRole = (VALID_ROLES.includes(role as UserRole) ? role : 'admin') as UserRole;

  const goTo = (page: PageId, options?: { state?: any; search?: string }) => {
    const basePath = page === 'dashboard' ? `/${validRole}/dashboard` : `/${validRole}/${page}`;
    const path = options?.search
      ? `${basePath}${options.search.startsWith('?') ? '' : '?'}${options.search}`
      : basePath;
    navigate(path, { state: options?.state });
  };

  return { role: validRole, goTo, navigate };
}

export const ROLE_NAV_ITEMS: Record<UserRole, PageId[]> = {
  admin: [
    'dashboard',
    'patients',
    'appointments',
    'admissions',
    'discharge-clearances',
    'bed-allocation',
    'billing',
    // 'emergency',
    // 'housekeeping',
    'inventory',
    'doctor-management',
    'department-management',
    'staff-management',
    // 'consultation',
    // 'radiology-reports',
    'reports',
    'notifications',
    'profile',
    'settings',
  ],
  doctor: [
    'dashboard',
    'patients',
    'appointments',
    'prescription-management',
    'medical-records',
    'lab-reports',
    'admissions',
    'notifications',
    'profile',
    'settings',
  ],
  nurse: [
    'dashboard',
    'patients',
    'nurse-vitals',
    'nurse-medications',
    'nurse-tasks',
    'nurse-lab',
    'nurse-communication',
    'nurse-shifts',
    'admissions',
    // 'emergency',
    // 'consultation',
    // 'radiology-reports',
    'notifications',
    'profile',
    'settings',
  ],
  reception: [
    'dashboard',
    'patients',
    'appointments',
    'reception-token-queue',
    'reception-check-in',
    'reception-billing',
    'admissions',
    // 'emergency',
    // 'consultation',
    'notifications',
    'profile',
    'settings',
  ],
  accountant: [
    'dashboard',
    'billing',
    'pharmacy-billing',
    'expenses',
    'transaction-history',
    'admissions',
    'reports',
    'notifications',
    'profile',
    'settings',
  ],
  pharmacy: [
    'dashboard',
    'pharmacy-medicines',
    'pharmacy-inventory',
    'pharmacy-prescriptions',
    'pharmacy-dispense',
    'pharmacy-billing',
    'pharmacy-suppliers',
    'pharmacy-purchases',
    'pharmacy-reports',
    'notifications',
    'profile',
    'settings',
  ],
  lab: [
    'dashboard',
    'lab-patient-test-management',
    'lab-test-orders',
    'lab-samples',
    'lab-processing',
    'lab-report-approval',
    'lab-result-sharing',
    'lab-analytics',
    // 'radiology-reports',
    'notifications',
    'profile',
    'settings',
  ],
  housekeeping: [
    'housekeeping',
    'notifications',
    'profile',
    'settings',
  ],
  radiology: [
    'radiology-orders',
    'radiology-schedule',
    'radiology-processing',
    'radiology-reports',
    'notifications',
    'profile',
    'settings',
  ],
};

