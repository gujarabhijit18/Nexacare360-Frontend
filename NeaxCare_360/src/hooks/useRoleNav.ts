import { useParams, useNavigate } from 'react-router-dom';
import type { UserRole } from '@/data/roles';
import { VALID_ROLES } from '@/data/roles';
import type { PageId } from '@/context/AppContext';

export function useRoleNav() {
  const { role } = useParams<{ role: string }>();
  const navigate = useNavigate();
  const validRole = (VALID_ROLES.includes(role as UserRole) ? role : 'admin') as UserRole;

  const goTo = (page: PageId) => {
    const path = page === 'dashboard' ? `/${validRole}/dashboard` : `/${validRole}/${page}`;
    navigate(path);
  };

  return { role: validRole, goTo, navigate };
}

export const ROLE_NAV_ITEMS: Record<UserRole, PageId[]> = {
  admin: ['dashboard', 'patients', 'doctor-management', 'department-management', 'staff-management', 'bed-allocation', 'appointments', 'billing', 'inventory', 'reports', 'notifications', 'profile', 'settings'],
  doctor: [
    'dashboard',
    'patients',
    'appointments',
    'prescription-management',
    'medical-records',
    'lab-reports',
    'reports',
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
    'notifications',
    'profile',
    'settings',
  ],
  reception: [
    'dashboard',
    'patients',
    'appointments',
    'reception-token-queue',
    'reception-billing',
    'reception-check-in',
    'notifications',
    'profile',
    'settings',
  ],
  accountant: ['dashboard', 'billing', 'expenses', 'insurance', 'transaction-history', 'reports', 'notifications', 'profile', 'settings'],
  pharmacy: [
    'pharmacy-dashboard',
    'pharmacy-medicines',
    'pharmacy-inventory',
    'pharmacy-prescriptions',
    'pharmacy-billing',
    'reception-billing',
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
    'notifications',
    'profile',
    'settings',
  ],
};
