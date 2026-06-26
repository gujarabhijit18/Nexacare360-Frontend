import type { PageId } from '@/context/AppContext';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import type { UserRole } from '@/data/roles';
import { VALID_ROLES } from '@/data/roles';

export const PAGE_LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  'pharmacy-dashboard': 'Pharmacy Dashboard',
  'pharmacy-medicines': 'Medicines',
  'pharmacy-inventory': 'Inventory',
  'pharmacy-prescriptions': 'Prescriptions',
  'pharmacy-billing': 'Billing',
  'pharmacy-suppliers': 'Suppliers',
  'pharmacy-purchases': 'Purchases',
  'pharmacy-reports': 'Reports',
  patients: 'Patients',
  'doctor-management': 'Doctors',
  'department-management': 'Departments',
  'staff-management': 'Staff',
  'bed-allocation': 'Bed Allocation',
  appointments: 'Appointments',
  billing: 'Billing & Payments',
  expenses: 'Expense Management',
  insurance: 'Insurance Management',
  'transaction-history': 'Transaction History',
  inventory: 'Resource Management',
  reports: 'Analytics & Reports',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
  'ai-assistant': 'AI Assistant',
  'nurse-vitals': 'Vitals Monitoring',
  'nurse-medications': 'Medications',
  'nurse-tasks': 'Tasks',
  'nurse-lab': 'Lab & Reports',
  'nurse-communication': 'Communication',
  'nurse-shifts': 'Shift Management',
  'reception-token-queue': 'Token / Queue Management',
  'reception-billing': 'Basic Billing Information',
  'reception-check-in': 'Check-In / Check-Out',
  'prescription-management': 'Prescription Management',
  'medical-records': 'Medical Records',
  'lab-reports': 'Lab Reports',
  'lab-patient-test-management': 'Patient Test Management',
  'lab-test-orders': 'Test Orders',
  'lab-samples': 'Sample Collection',
  'lab-processing': 'Test Processing',
  'lab-report-approval': 'Reports & Approval',
  'lab-result-sharing': 'Result Sharing',
  'lab-analytics': 'Reports & Analytics',
};

export const EXTRA_NAV_ROUTES: Record<
  string,
  { label: string; roles: UserRole[] }
> = {
  'confirm-visit-list': {
    label: 'Confirm Visit List',
    roles: ['admin', 'doctor'],
  },
};

const PAGE_KEYWORDS: Partial<Record<PageId | string, string[]>> = {
  patients: ['patient', 'register', 'records'],
  'doctor-management': ['doctor', 'physician', 'specialist'],
  'staff-management': ['staff', 'employee', 'nurse', 'receptionist'],
  'department-management': ['department', 'dept'],
  appointments: ['appointment', 'schedule', 'booking', 'slot'],
  'confirm-visit-list': ['confirm', 'visit', 'completed'],
  billing: ['billing', 'payment', 'invoice'],
  inventory: ['inventory', 'stock', 'resource'],
  reports: ['report', 'analytics', 'insight'],
  'bed-allocation': ['bed', 'ward', 'room'],
  'prescription-management': ['prescription', 'medicine', 'rx'],
  'medical-records': ['medical', 'record', 'history'],
  'lab-reports': ['lab', 'test', 'report'],
  notifications: ['notification', 'alert'],
  profile: ['profile', 'account'],
  settings: ['settings', 'preference'],
  'ai-assistant': ['ai', 'assistant', 'bot'],
};

export interface NavSearchResult {
  id: string;
  label: string;
  path: string;
  score: number;
}

function resolveRole(role?: string): UserRole {
  if (role && VALID_ROLES.includes(role as UserRole)) {
    return role as UserRole;
  }
  return 'admin';
}

function buildPath(role: UserRole, pageId: string): string {
  return pageId === 'dashboard' ? `/${role}/dashboard` : `/${role}/${pageId}`;
}

function scoreMatch(query: string, id: string, label: string, keywords: string[]): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;

  const labelLower = label.toLowerCase();
  const idLower = id.toLowerCase();

  if (labelLower === q || idLower === q) return 100;
  if (labelLower.startsWith(q)) return 80;
  if (idLower.startsWith(q)) return 70;
  if (labelLower.includes(q)) return 60;
  if (idLower.includes(q)) return 50;
  if (keywords.some((k) => k.includes(q) || q.includes(k))) return 40;
  if (keywords.some((k) => k.startsWith(q))) return 45;

  return 0;
}

export function getNavSearchResults(role: string | undefined, query: string): NavSearchResult[] {
  const validRole = resolveRole(role);
  const q = query.trim();
  if (!q) return [];

  const pageIds = ROLE_NAV_ITEMS[validRole] || [];
  const results: NavSearchResult[] = [];

  for (const pageId of pageIds) {
    const label = PAGE_LABELS[pageId] || pageId;
    const keywords = PAGE_KEYWORDS[pageId] || [];
    const score = scoreMatch(q, pageId, label, keywords);
    if (score > 0) {
      results.push({
        id: pageId,
        label,
        path: buildPath(validRole, pageId),
        score,
      });
    }
  }

  for (const [routeId, config] of Object.entries(EXTRA_NAV_ROUTES)) {
    if (!config.roles.includes(validRole)) continue;
    const keywords = PAGE_KEYWORDS[routeId] || [];
    const score = scoreMatch(q, routeId, config.label, keywords);
    if (score > 0) {
      results.push({
        id: routeId,
        label: config.label,
        path: buildPath(validRole, routeId),
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}
