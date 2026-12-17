import type { PageId } from '@/context/AppContext';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import { getAccessSnapshot, visiblePages } from '@/modules/access/accessControl';
import type { UserRole } from '@/data/roles';
import { VALID_ROLES } from '@/data/roles';

export const PAGE_LABELS: Record<PageId, string> = {
  dashboard: 'Dashboard',
  'pharmacy-dashboard': 'Pharmacy Dashboard',
  'pharmacy-medicines': 'Medicines',
  'pharmacy-inventory': 'Inventory',
  'pharmacy-prescriptions': 'Prescriptions',
  'pharmacy-dispense': 'Dispense & Returns',
  'pharmacy-billing': 'Pharmacy Billing',
  'pharmacy-suppliers': 'Suppliers',
  'pharmacy-purchases': 'Purchase Management',
  'pharmacy-reports': 'Reports',
  patients: 'Patients',
  'doctor-management': 'Doctors',
  'department-management': 'Departments',
  'staff-management': 'Staff',
  'bed-allocation': 'Bed Allocation',
  consultation: 'Doctor Consultation',
  admissions: 'IPD Admissions',
  'admissions-new': 'New IPD Admission',
  ipd: 'IPD Treatment Chart',
  discharge: 'Discharge Management',
  'discharge-clearances': 'Discharge Clearances',
  housekeeping: 'Housekeeping Queue',
  emergency: 'ED Emergency Triage',
  'radiology-orders': 'Radiology Orders',
  'radiology-schedule': 'Radiology Schedule',
  'radiology-processing': 'Radiology Processing',
  'radiology-reports': 'Radiology Reports',
  appointments: 'Appointments',
  billing: 'Billing & Payments',
  subscription: 'Subscription',
  expenses: 'Expense Management',
  insurance: 'Insurance Management',
  'transaction-history': 'Transaction Management',
  inventory: 'Inventory Management',
  reports: 'Analytics & Reports',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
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
  'nurse-management': 'Nurse Management',
  'lab-patient-test-management': 'New Lab Test',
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
  'voice-ai': {
    label: 'Voice AI',
    roles: ['admin'],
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
  subscription: ['subscription', 'plan', 'upgrade', 'invoice', 'billing cycle'],
  'pharmacy-billing': ['pharma', 'billing', 'pharmacy', 'invoice', 'medicine'],
  inventory: ['inventory', 'stock', 'resource'],
  reports: ['report', 'analytics', 'insight'],
  'bed-allocation': ['bed', 'ward', 'room'],
  'prescription-management': ['prescription', 'medicine', 'rx'],
  'medical-records': ['medical', 'record', 'history'],
  'lab-reports': ['lab', 'test', 'report'],
  'nurse-management': ['nurse', 'management', 'task', 'assign', 'patient', 'communication', 'emergency', 'alerts'],
  notifications: ['notification', 'alert'],
  profile: ['profile', 'account'],
  settings: ['settings', 'preference'],
  'voice-ai': ['voice', 'ai', 'exotel', 'twilio', 'callback', 'faq', 'reception'],
};

export type NavSearchKind = 'page' | 'patient' | 'doctor' | 'staff' | 'appointment';

export type SearchableEntityKind = Exclude<NavSearchKind, 'page'>;

export interface NavSearchResult {
  id: string;
  label: string;
  path: string;
  score: number;
  kind?: NavSearchKind;
  subtitle?: string;
}

const ENTITY_PAGE_MAP: Record<SearchableEntityKind, PageId> = {
  patient: 'patients',
  doctor: 'doctor-management',
  staff: 'staff-management',
  appointment: 'appointments',
};

export const ENTITY_SECTION_LABELS: Record<SearchableEntityKind, string> = {
  patient: 'Patients',
  doctor: 'Doctors',
  staff: 'Staff',
  appointment: 'Appointments',
};

function resolveRole(role?: string): UserRole {
  if (role && VALID_ROLES.includes(role as UserRole)) {
    return role as UserRole;
  }
  return 'admin';
}

function buildPath(role: UserRole, pageId: string): string {
  return pageId === 'dashboard' ? `/${role}/dashboard` : `/${role}/${pageId}`;
}

export function getSearchableEntityKinds(role?: string): SearchableEntityKind[] {
  const validRole = resolveRole(role);
  const pageIds = visiblePages(ROLE_NAV_ITEMS[validRole] || [], getAccessSnapshot());
  return (Object.keys(ENTITY_PAGE_MAP) as SearchableEntityKind[]).filter((kind) =>
    pageIds.includes(ENTITY_PAGE_MAP[kind])
  );
}

function entityPath(role: UserRole, kind: SearchableEntityKind): string {
  return buildPath(role, ENTITY_PAGE_MAP[kind]);
}

function fullName(first?: string, last?: string, fallback = 'Unknown'): string {
  const name = `${first || ''} ${last || ''}`.trim();
  return name || fallback;
}

export function mapPatientSearchResults(
  role: string | undefined,
  items: Array<{
    id?: number | string;
    first_name?: string;
    last_name?: string;
    name?: string;
    patient_code?: string;
    phone?: string;
  }>
): NavSearchResult[] {
  const validRole = resolveRole(role);
  const path = entityPath(validRole, 'patient');
  return (items || []).slice(0, 5).map((p, i) => {
    const label =
      p.name?.trim() || fullName(p.first_name, p.last_name, `Patient #${p.id ?? i}`);
    const subtitle = [p.patient_code, p.phone].filter(Boolean).join(' · ');
    return {
      id: `patient-${p.id ?? i}`,
      kind: 'patient' as const,
      label,
      subtitle: subtitle || undefined,
      path,
      score: 55,
    };
  });
}

export function mapDoctorSearchResults(
  role: string | undefined,
  items: Array<{
    id?: number | string;
    first_name?: string;
    last_name?: string;
    doctor_code?: string;
    specialization?: string;
  }>
): NavSearchResult[] {
  const validRole = resolveRole(role);
  const path = entityPath(validRole, 'doctor');
  return (items || []).slice(0, 5).map((d, i) => {
    const label = `Dr. ${fullName(d.first_name, d.last_name, `#${d.id ?? i}`)}`;
    const subtitle = [d.doctor_code, d.specialization].filter(Boolean).join(' · ');
    return {
      id: `doctor-${d.id ?? i}`,
      kind: 'doctor' as const,
      label,
      subtitle: subtitle || undefined,
      path,
      score: 55,
    };
  });
}

export function mapStaffSearchResults(
  role: string | undefined,
  items: Array<{
    id?: number | string;
    full_name?: string;
    staff_code?: string;
    role_name?: string;
    phone?: string | null;
  }>
): NavSearchResult[] {
  const validRole = resolveRole(role);
  const path = entityPath(validRole, 'staff');
  return (items || []).slice(0, 5).map((s, i) => {
    const label = s.full_name?.trim() || `Staff #${s.id ?? i}`;
    const subtitle = [s.staff_code, s.role_name, s.phone].filter(Boolean).join(' · ');
    return {
      id: `staff-${s.id ?? i}`,
      kind: 'staff' as const,
      label,
      subtitle: subtitle || undefined,
      path,
      score: 55,
    };
  });
}

export function mapAppointmentSearchResults(
  role: string | undefined,
  items: Array<{
    id?: number | string;
    appointment_number?: string;
    patient_name?: string;
    doctor_name?: string;
    appointment_date?: string;
    appointment_time?: string;
    patient?: { name?: string; full_name?: string; first_name?: string; last_name?: string };
    doctor?: { first_name?: string; last_name?: string; name?: string };
  }>
): NavSearchResult[] {
  const validRole = resolveRole(role);
  const path = entityPath(validRole, 'appointment');
  return (items || []).slice(0, 5).map((a, i) => {
    const patientName =
      a.patient_name ||
      a.patient?.full_name ||
      a.patient?.name ||
      fullName(a.patient?.first_name, a.patient?.last_name, '');
    const doctorName =
      a.doctor_name ||
      a.doctor?.name ||
      fullName(a.doctor?.first_name, a.doctor?.last_name, '');
    const label =
      patientName ||
      a.appointment_number ||
      `Appointment #${a.id ?? i}`;
    const subtitle = [
      doctorName ? (doctorName.startsWith('Dr.') ? doctorName : `Dr. ${doctorName}`) : '',
      a.appointment_date,
      a.appointment_time,
      a.appointment_number,
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      id: `appointment-${a.id ?? i}`,
      kind: 'appointment' as const,
      label,
      subtitle: subtitle || undefined,
      path,
      score: 50,
    };
  });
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

  const pageIds = visiblePages(ROLE_NAV_ITEMS[validRole] || [], getAccessSnapshot());
  const results: NavSearchResult[] = [];

  for (const pageId of pageIds) {
    const label =
      validRole === 'pharmacy' && pageId === 'pharmacy-billing'
        ? 'Pharma Billing'
        : PAGE_LABELS[pageId] || pageId;
    const keywords = PAGE_KEYWORDS[pageId] || [];
    const score = scoreMatch(q, pageId, label, keywords);
    if (score > 0) {
      results.push({
        id: pageId,
        kind: 'page',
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
        kind: 'page',
        label: config.label,
        path: buildPath(validRole, routeId),
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}
