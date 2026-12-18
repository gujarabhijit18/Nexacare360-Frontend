import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus, Search, X, Phone, Mail, Edit2, Trash2,
  Building, LayoutList, Grid, Calendar, CheckCircle2,
  UserCheck, Shield, Loader2, ShieldAlert,
  Heart, FlaskConical, Pill, Calculator, UsersRound
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Badge } from '@/components/ui/badge';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatCard } from '@/components/cards/StatCard';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { Pagination } from '@/components/ui/Pagination';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import {
  listStaffApi,
  getStaffByIdApi,
  createStaffApi,
  updateStaffApi,
  deleteStaffApi,
  updateStaffStatusApi,
  listDepartmentsApi,
  getApiErrorMessage,
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import type {
  Staff,
  StaffCreatePayload,
  StaffUpdatePayload,
  StaffDashboardStats,
  Department,
  PaginatedDepartments,
} from '@/api/api';

import { StaffScheduleManagement } from '@/components/staff/StaffScheduleManagement';
import { PageHeader } from '@/components/layout/PageHeader';


const STAFF_ROLES = ['Nurse', 'Receptionist', 'Accountant', 'Pharmacist', 'Lab Technician'] as const;

const ROLE_DISPLAY_NAMES: Record<string, string> = {
  Nurse: 'Nurse',
  Reception: 'Receptionist',
  Receptionist: 'Receptionist',
  Accountant: 'Accountant',
  Pharmacy: 'Pharmacist',
  Pharmacist: 'Pharmacist',
  Lab: 'Lab Technician',
  'Lab Tech': 'Lab Technician',
  'Lab Technician': 'Lab Technician',
};

function normalizeStaffRole(role?: string | null): string {
  const normalized = (role || '').toLowerCase().trim().replace(/[_-]+/g, ' ');
  if (!normalized) return '';
  if (normalized === 'nurse') return 'Nurse';
  if (normalized === 'receptionist' || normalized === 'reception') return 'Receptionist';
  if (normalized === 'accountant') return 'Accountant';
  if (normalized === 'pharmacist' || normalized === 'pharmacy') return 'Pharmacist';
  if (
    normalized === 'lab technician' ||
    normalized === 'lab tech' ||
    normalized === 'lab'
  ) {
    return 'Lab Technician';
  }
  return (role || '').trim();
}

function getStaffRoleValue(staff: Staff): string {
  if (staff.role_name) return staff.role_name;
  if (typeof staff.role === 'string') return staff.role;
  return staff.role?.name || staff.role?.role_name || '';
}

function isStaffActive(staff: Pick<Staff, 'status'>): boolean {
  if (staff.status === 1) return true;
  const raw = String(staff.status ?? '').trim().toLowerCase();
  return raw === '1' || raw === 'active' || raw === 'true';
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function unwrapDepartmentsPaginated(res: unknown): PaginatedDepartments {
  const root = asRecord(res);
  const data = asRecord(root.data ?? root);
  return {
    items: Array.isArray(data.items) ? (data.items as Department[]) : [],
    total: typeof data.total === 'number' ? data.total : 0,
    page: typeof data.page === 'number' ? data.page : 1,
    size: typeof data.size === 'number' ? data.size : 20,
    pages: typeof data.pages === 'number' ? data.pages : 1,
  };
}

function unwrapStaffPaginated(res: unknown) {
  const root = asRecord(res);
  const data = asRecord(root.data ?? root);
  return {
    items: Array.isArray(data.items) ? (data.items as Staff[]) : [],
    total: typeof data.total === 'number' ? data.total : 0,
    page: typeof data.page === 'number' ? data.page : 1,
    size: typeof data.size === 'number' ? data.size : 20,
    pages: typeof data.pages === 'number' ? data.pages : 1,
    total_staff: typeof data.total_staff === 'number' ? data.total_staff : undefined,
    active_staff: typeof data.active_staff === 'number' ? data.active_staff : undefined,
    inactive_staff: typeof data.inactive_staff === 'number' ? data.inactive_staff : undefined,
    role_counts:
      data.role_counts && typeof data.role_counts === 'object'
        ? (data.role_counts as Record<string, number>)
        : undefined,
  };
}

function mapApiRoleCounts(roleCounts?: Record<string, number> | null): Record<string, number> {
  const counts: Record<string, number> = {
    Nurse: 0,
    Receptionist: 0,
    Accountant: 0,
    Pharmacist: 0,
    'Lab Technician': 0,
  };
  if (!roleCounts) return counts;

  for (const [key, value] of Object.entries(roleCounts)) {
    const canonical = normalizeStaffRole(key);
    const count = typeof value === 'number' ? value : Number(value) || 0;
    if (canonical in counts) {
      counts[canonical] += count;
    }
  }
  return counts;
}

function computeRoleCountsFromStaff(items: Staff[]): Record<string, number> {
  const counts: Record<string, number> = {
    Nurse: 0,
    Receptionist: 0,
    Accountant: 0,
    Pharmacist: 0,
    'Lab Technician': 0,
  };
  for (const item of items) {
    const canonical = normalizeStaffRole(getStaffRoleValue(item));
    if (canonical in counts) {
      counts[canonical] += 1;
    }
  }
  return counts;
}

async function fetchAllStaffPages() {
  const fetchWithPageSize = async (pageSize: number) => {
    const firstRes = await listStaffApi({ page: 1, size: pageSize });
    const first = unwrapStaffPaginated(firstRes);
    let allItems = [...first.items];
    const totalPages = first.pages || (first.total ? Math.ceil(first.total / pageSize) : 1);

    if (totalPages > 1) {
      const restPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, idx) =>
          listStaffApi({ page: idx + 2, size: pageSize }).then((r) => unwrapStaffPaginated(r).items)
        )
      );
      for (const pageItems of restPages) {
        allItems = allItems.concat(pageItems);
      }
    }

    const seen = new Set<number>();
    allItems = allItems.filter((item) => {
      if (!item || item.id == null || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });

    return {
      items: allItems,
      total: first.total || allItems.length,
      total_staff: first.total_staff,
      active_staff: first.active_staff,
      inactive_staff: first.inactive_staff,
      role_counts: first.role_counts,
    };
  };

  try {
    return await fetchWithPageSize(100);
  } catch (err: unknown) {
    const errObj = err as { response?: { status?: number }; status?: number } | null;
    const status = errObj?.response?.status ?? errObj?.status;
    if (status === 422 || status === 400) {
      return await fetchWithPageSize(20);
    }
    throw err;
  }
}

function getInitials(name: string) {
  if (!name) return 'ST';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function stripCountryCode(phone: string | null | undefined): string {
  if (!phone) return '';
  const clean = phone.replace(/\D/g, '');
  if (clean.length > 10) return clean.slice(-10);
  return phone;
}

function isNurseRole(role?: string | null) {
  return (role || '').trim().toLowerCase() === 'nurse';
}

export function StaffManagementPage() {
  const { t } = useTranslation();
  const pageBg = 'bg-emerald-50 dark:bg-neutral-950';
  const pageTitle = t('staffManagementPage.header.title');
  const pageSubtitle = t('staffManagementPage.header.subtitle');
  const roleLabel = useCallback((role: string) => {
    const canonical = normalizeStaffRole(role);
    const roleKeys: Record<string, string> = {
      Nurse: 'nurse',
      Receptionist: 'receptionist',
      Accountant: 'accountant',
      Pharmacist: 'pharmacist',
      'Lab Technician': 'labTechnician',
    };
    const key = roleKeys[canonical] || roleKeys[role];
    return key ? t(`staffManagementPage.roles.${key}`) : (ROLE_DISPLAY_NAMES[role] || role);
  }, [t]);

  const { currentUser } = useApp();
  const isAdmin = currentUser?.role === 'admin';

  // State Management
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<StaffDashboardStats>({
    total_staff: 0,
    active_staff: 0,
    inactive_staff: 0,
  });
  const [apiRoleCounts, setApiRoleCounts] = useState<Record<string, number>>({});

  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  // Filter and view states
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [activeTab, setActiveTab] = useState<'staff' | 'schedule'>('staff');
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);

  // Modal and Dialog states
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'add' | 'edit'>('add');
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);

  // Form states
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    staffCode: '',
    departmentId: '',
    roleName: 'Nurse' as typeof STAFF_ROLES[number],
    status: 1 as number,
    licenseNumber: '',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  // Debounce search query
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    }, 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // API Call: Fetch Departments
  const fetchDepartments = useCallback(async (): Promise<Department[]> => {
    try {
      const res = await listDepartmentsApi({ page: 1, size: 100 });
      const paginated = unwrapDepartmentsPaginated(res);
      setDepartments(paginated.items);
      return paginated.items;
    } catch (err) {
      console.error("Failed to load departments", err);
      return [];
    }
  }, []);

  // API Call: Fetch all Staff across pages so role/status/card counts and table stay consistent
  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAllStaffPages();
      const items = result.items;
      setStaffList(items);

      const fallbackActive = items.filter(isStaffActive).length;
      const fallbackTotal = items.length;
      const totalStaff = typeof result.total_staff === 'number' ? result.total_staff : fallbackTotal;
      const activeStaff = typeof result.active_staff === 'number' ? result.active_staff : fallbackActive;
      const inactiveStaff =
        typeof result.inactive_staff === 'number'
          ? result.inactive_staff
          : Math.max(0, totalStaff - activeStaff);

      setStats({
        total_staff: totalStaff,
        active_staff: activeStaff,
        inactive_staff: inactiveStaff,
      });

      const hasApiRoleCounts =
        result.role_counts && Object.keys(result.role_counts).length > 0;
      setApiRoleCounts(
        hasApiRoleCounts ? mapApiRoleCounts(result.role_counts) : computeRoleCountsFromStaff(items)
      );
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setStaffList([]);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load initial data
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      void fetchDepartments();
      void fetchStaff();
    });
    return () => {
      active = false;
    };
  }, [fetchDepartments, fetchStaff]);

  const departmentNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of departments) {
      map.set(d.department_id, d.department_name);
    }
    return map;
  }, [departments]);

  // Client-side filtering across all loaded staff (Role, Department, Status, Search)
  const filteredStaffList = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const normalizedFilterRole = roleFilter === 'All' ? '' : normalizeStaffRole(roleFilter);

    return staffList.filter((s) => {
      if (normalizedFilterRole) {
        const staffCanonicalRole = normalizeStaffRole(getStaffRoleValue(s));
        if (staffCanonicalRole !== normalizedFilterRole) return false;
      }

      if (deptFilter !== 'All' && String(s.department_id) !== deptFilter) {
        return false;
      }

      if (statusFilter === 'Active' && !isStaffActive(s)) return false;
      if (statusFilter === 'Inactive' && isStaffActive(s)) return false;

      if (query) {
        const deptName = departmentNameMap.get(s.department_id) || s.department?.department_name || '';
        const roleDisplay = roleLabel(getStaffRoleValue(s));
        const searchable = [
          String(s.id ?? ''),
          s.staff_code || '',
          s.full_name || '',
          s.email || '',
          s.phone || '',
          stripCountryCode(s.phone),
          getStaffRoleValue(s),
          roleDisplay,
          deptName,
          s.license_number || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(query)) return false;
      }

      return true;
    });
  }, [staffList, roleFilter, deptFilter, statusFilter, debouncedSearch, departmentNameMap, roleLabel]);

  const totalFiltered = filteredStaffList.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pagination.size));
  const currentPage = Math.min(pagination.page, totalPages);

  const paginatedStaffList = useMemo(() => {
    const start = (currentPage - 1) * pagination.size;
    return filteredStaffList.slice(start, start + pagination.size);
  }, [filteredStaffList, currentPage, pagination.size]);

  const roleCounts = useMemo(
    () =>
      Object.keys(apiRoleCounts).length > 0
        ? apiRoleCounts
        : computeRoleCountsFromStaff(staffList),
    [apiRoleCounts, staffList]
  );

  const handleSelectTotalCard = useCallback(() => {
    setStatusFilter('All');
    setRoleFilter('All');
    setDeptFilter('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setPagination((p) => ({ ...p, page: 1 }));
  }, []);

  const handleSelectStatusCard = useCallback(
    (targetStatus: 'Active' | 'Inactive') => {
      const isExclusiveActive =
        statusFilter === targetStatus &&
        roleFilter === 'All' &&
        deptFilter === 'All' &&
        !searchQuery.trim();
      setStatusFilter(isExclusiveActive ? 'All' : targetStatus);
      setRoleFilter('All');
      setDeptFilter('All');
      setSearchQuery('');
      setDebouncedSearch('');
      setPagination((p) => ({ ...p, page: 1 }));
    },
    [statusFilter, roleFilter, deptFilter, searchQuery]
  );

  const handleSelectRoleCard = useCallback(
    (targetRole: typeof STAFF_ROLES[number]) => {
      const isExclusiveActive =
        roleFilter === targetRole &&
        statusFilter === 'All' &&
        deptFilter === 'All' &&
        !searchQuery.trim();
      setRoleFilter(isExclusiveActive ? 'All' : targetRole);
      setStatusFilter('All');
      setDeptFilter('All');
      setSearchQuery('');
      setDebouncedSearch('');
      setPagination((p) => ({ ...p, page: 1 }));
    },
    [roleFilter, statusFilter, deptFilter, searchQuery]
  );

  // Form field validations
  const getPhoneError = (number: string): string | undefined => {
    if (!number.trim()) return t('staffManagementPage.validation.phoneRequired');
    if (!/^\d{10}$/.test(number)) {
      if (!/^\d+$/.test(number)) return t('staffManagementPage.validation.phoneDigits');
      return t('staffManagementPage.validation.phoneLength');
    }
    if (!/^[6-9]/.test(number)) return t('staffManagementPage.validation.phoneStart');
    return undefined;
  };

  const getEmailError = (email: string): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) return t('staffManagementPage.validation.emailRequired');
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) return t('staffManagementPage.validation.emailInvalid');
    return undefined;
  };

  // Status Toggle instant handler
  const handleToggleStatus = async (staff: Staff, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) {
      showToast(t('staffManagementPage.feedback.statusPermission'), 'error');
      return;
    }
    const newStatus = staff.status === 1 ? 0 : 1;
    // Optimistic UI update
    setStaffList((prev) =>
      prev.map((s) => (s.id === staff.id ? { ...s, status: newStatus } : s))
    );

    try {
      const res = await updateStaffStatusApi(staff.id, { status: newStatus });
      showToast(res?.message || t('staffManagementPage.feedback.statusUpdated'), 'success');
      fetchStaff();
    } catch (err) {
      // Revert status on failure
      setStaffList((prev) =>
        prev.map((s) => (s.id === staff.id ? { ...s, status: staff.status } : s))
      );
      showApiError(err);
    }
  };

  // CRUD: Open Add Staff
  const openAddStaffModal = async () => {
    if (!isAdmin) return;
    const depts = await fetchDepartments();
    setStaffModalMode('add');
    setEditingStaffId(null);
    setStaffForm({
      fullName: '',
      email: '',
      phone: '',
      password: '',
      staffCode: `STAFF${String(stats.total_staff + 1).padStart(3, '0')}`,
      departmentId: depts[0] ? String(depts[0].department_id) : '',
      roleName: 'Nurse',
      status: 1,
      licenseNumber: '',
    });
    setFormErrors({});
    setShowStaffModal(true);
  };

  // CRUD: Open Edit Staff
  const openEditStaffModal = async (staff: Staff, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isAdmin) return;
    await fetchDepartments();
    setStaffModalMode('edit');
    setEditingStaffId(staff.id);
    const normalizedRole = normalizeStaffRole(getStaffRoleValue(staff));
    const matchedRole =
      STAFF_ROLES.find((r) => r === normalizedRole) ??
      (staff.role_name as typeof STAFF_ROLES[number]);
    setStaffForm({
      fullName: staff.full_name,
      email: staff.email,
      phone: stripCountryCode(staff.phone),
      password: '',
      staffCode: staff.staff_code,
      departmentId: String(staff.department_id),
      roleName: matchedRole,
      status: staff.status,
      licenseNumber: staff.license_number || '',
    });
    setFormErrors({});
    setShowStaffModal(true);
  };

  // CRUD: Form Submit
  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const errors: Record<string, string> = {};
    if (!staffForm.fullName.trim()) errors.fullName = t('staffManagementPage.validation.fullNameRequired');
    if (!staffForm.staffCode.trim()) errors.staffCode = t('staffManagementPage.validation.staffCodeRequired');
    if (!staffForm.departmentId) errors.departmentId = t('staffManagementPage.validation.departmentRequired');
    if (staffForm.roleName === 'Nurse' && !staffForm.licenseNumber.trim()) {
      errors.licenseNumber = t('staffManagementPage.validation.licenseRequired');
    }

    if (staffModalMode === 'add') {
      const pw = staffForm.password.trim();
      if (!pw) {
        errors.password = t('staffManagementPage.validation.passwordRequired');
      } else if (!/(?=.*[a-z])/.test(pw)) {
        errors.password = t('staffManagementPage.validation.passwordLowercase');
      } else if (!/(?=.*[A-Z])/.test(pw)) {
        errors.password = t('staffManagementPage.validation.passwordUppercase');
      } else if (!/(?=.*\d)/.test(pw)) {
        errors.password = t('staffManagementPage.validation.passwordNumber');
      } else if (!/(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?])/.test(pw)) {
        errors.password = t('staffManagementPage.validation.passwordSpecial');
      }
    }

    const phoneErr = getPhoneError(staffForm.phone);
    if (phoneErr) errors.phone = phoneErr;

    const emailErr = getEmailError(staffForm.email);
    if (emailErr) errors.email = emailErr;

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (staffModalMode === 'add') {
        const payload: StaffCreatePayload = {
          full_name: staffForm.fullName.trim(),
          email: staffForm.email.trim(),
          phone: staffForm.phone.trim(),
          password: staffForm.password.trim(),
          staff_code: staffForm.staffCode.trim(),
          department_id: Number(staffForm.departmentId),
          role_name: staffForm.roleName,
          status: staffForm.status,
          ...(staffForm.roleName === 'Nurse' ? { license_number: staffForm.licenseNumber.trim() } : {}),
        };
        const res = await createStaffApi(payload);
        showToast(res?.message || t('staffManagementPage.feedback.created'), 'success');
      } else if (editingStaffId !== null) {
        const payload: StaffUpdatePayload = {
          full_name: staffForm.fullName.trim(),
          email: staffForm.email.trim(),
          phone: staffForm.phone.trim(),
          staff_code: staffForm.staffCode.trim(),
          department_id: Number(staffForm.departmentId),
          role_name: staffForm.roleName,
          status: staffForm.status,
          ...(staffForm.roleName === 'Nurse' ? { license_number: staffForm.licenseNumber.trim() } : {}),
        };
        const res = await updateStaffApi(editingStaffId, payload);
        showToast(res?.message || t('staffManagementPage.feedback.updated'), 'success');
      }
      setShowStaffModal(false);
      fetchStaff();
      if (selectedStaff && selectedStaff.id === editingStaffId) {
        // Update currently viewed staff details drawer
        const updatedDetail = await getStaffByIdApi(editingStaffId);
        if (updatedDetail?.data) setSelectedStaff(updatedDetail.data);
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // CRUD: Request Delete
  const requestStaffDelete = (staff: Staff, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isAdmin) {
      showToast(t('staffManagementPage.feedback.deletePermission'), 'error');
      return;
    }
    setDeleteConfirm({
      id: staff.id,
      label: staff.full_name,
    });
  };

  // CRUD: Execute Delete
  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteStaffApi(deleteConfirm.id);
      showToast(res?.message || t('staffManagementPage.feedback.deleted'), 'success');
      fetchStaff();
      if (selectedStaff?.id === deleteConfirm.id) {
        setSelectedStaff(null);
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };

  // View Detailed Profile
  const handleSelectStaff = async (staff: Staff) => {
    try {
      const res = await getStaffByIdApi(staff.id);
      if (res?.data) {
        setSelectedStaff(res.data);
      } else {
        setSelectedStaff(staff);
      }
    } catch {
      setSelectedStaff(staff);
    }
  };

  return (
    <ResponsiveLayout className={`min-h-full min-w-0 space-y-4 sm:space-y-6 ${pageBg} text-neutral-800 dark:text-neutral-200 p-3 sm:p-4 md:p-6`} fullWidth padding="none">
      {/* Header */}
      <div className="flex min-w-0 flex-col xl:flex-row xl:justify-between xl:items-center gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <PageHeader title={pageTitle} />
            {!isAdmin && (
              <Badge variant="secondary" className="flex items-center gap-1 bg-neutral-200 text-neutral-600 dark:text-neutral-400 border-none px-2 py-0.5">
                <Shield size={12} /> {t('staffManagementPage.header.viewerMode')}
              </Badge>
            )}
          </div>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">{pageSubtitle}</p>
        </div>

        {/* View Mode & Actions */}
        <div className="flex w-full flex-wrap items-center gap-2 sm:gap-3 xl:w-auto xl:justify-end">
          {activeTab === 'staff' && (
            <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-lg transition-all ${viewMode === 'table' ? 'bg-white dark:bg-neutral-900 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                title="Table View"
              >
                <LayoutList size={16} />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-neutral-900 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                title="Grid View"
              >
                <Grid size={16} />
              </button>
            </div>
          )}

          <RefreshButton
            onRefresh={async () => {
              await fetchStaff();
            }}
            loading={loading}
          />

          <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
            {[
              { id: 'staff', label: t('staffManagementPage.tabs.directory'), icon: UserCheck },
              { id: 'schedule', label: t('staffManagementPage.tabs.schedule'), icon: Calendar },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${active
                    ? 'bg-white dark:bg-neutral-900 text-emerald-600 dark:text-emerald-400 shadow-sm border border-neutral-200/50'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-white/60'
                    }`}
                >
                  <Icon size={14} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'staff' && isAdmin && (
            <Button
              onClick={openAddStaffModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2 px-4 shadow-sm"
            >
              <Plus size={14} className="mr-1" /> {t('staffManagementPage.actions.addStaff')}
            </Button>
          )}
        </div>
      </div>

      <div className={activeTab === 'staff' ? 'block space-y-3' : 'hidden'}>
        {/* Stats Cards */}
        {/* Unified Top Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-8 gap-2 md:gap-3">
          {(() => {
            const isTotalActive =
              statusFilter === 'All' &&
              roleFilter === 'All' &&
              deptFilter === 'All' &&
              !searchQuery.trim();
            const isActiveFilterSelected = statusFilter === 'Active' && roleFilter === 'All';
            const isInactiveFilterSelected = statusFilter === 'Inactive' && roleFilter === 'All';

            const roleCards: Array<{
              role: typeof STAFF_ROLES[number];
              icon: typeof Heart;
              color: 'sky' | 'violet' | 'amber' | 'teal' | 'indigo';
              activeRing: string;
              hoverBorder: string;
            }> = [
              {
                role: 'Nurse',
                icon: Heart,
                color: 'sky',
                activeRing: 'ring-2 ring-sky-500/40 bg-sky-50/40 dark:bg-sky-900/30',
                hoverBorder: 'hover:border-sky-300 dark:hover:border-sky-700',
              },
              {
                role: 'Receptionist',
                icon: UsersRound,
                color: 'violet',
                activeRing: 'ring-2 ring-violet-500/40 bg-violet-50/40 dark:bg-violet-900/30',
                hoverBorder: 'hover:border-violet-300 dark:hover:border-violet-700',
              },
              {
                role: 'Accountant',
                icon: Calculator,
                color: 'amber',
                activeRing: 'ring-2 ring-amber-500/40 bg-amber-50/40 dark:bg-amber-900/30',
                hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-700',
              },
              {
                role: 'Pharmacist',
                icon: Pill,
                color: 'teal',
                activeRing: 'ring-2 ring-teal-500/40 bg-teal-50/40 dark:bg-teal-900/30',
                hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-700',
              },
              {
                role: 'Lab Technician',
                icon: FlaskConical,
                color: 'indigo',
                activeRing: 'ring-2 ring-indigo-500/40 bg-indigo-50/40 dark:bg-indigo-900/30',
                hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-700',
              },
            ];

            return (
              <>
                <StatCard
                  title={t('staffManagementPage.stats.total')}
                  value={stats.total_staff}
                  icon={UserCheck}
                  color="blue"
                  className={`cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${isTotalActive
                    ? 'ring-2 ring-blue-500/40 bg-blue-50/40 dark:bg-blue-900/30'
                    : 'hover:border-blue-300 dark:hover:border-blue-700'
                    }`}
                  onClick={handleSelectTotalCard}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isTotalActive}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectTotalCard();
                    }
                  }}
                />

                <StatCard
                  title={t('staffManagementPage.stats.active')}
                  value={stats.active_staff}
                  icon={CheckCircle2}
                  color="emerald"
                  className={`cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${isActiveFilterSelected
                    ? 'ring-2 ring-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-900/30'
                    : 'hover:border-emerald-300 dark:hover:border-emerald-700'
                    }`}
                  onClick={() => handleSelectStatusCard('Active')}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isActiveFilterSelected}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectStatusCard('Active');
                    }
                  }}
                />

                <StatCard
                  title={t('staffManagementPage.stats.inactive')}
                  value={stats.inactive_staff}
                  icon={ShieldAlert}
                  color="rose"
                  className={`cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${isInactiveFilterSelected
                    ? 'ring-2 ring-rose-500/40 bg-rose-50/40 dark:bg-rose-900/30'
                    : 'hover:border-rose-300 dark:hover:border-rose-700'
                    }`}
                  onClick={() => handleSelectStatusCard('Inactive')}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isInactiveFilterSelected}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectStatusCard('Inactive');
                    }
                  }}
                />

                {roleCards.map((card) => {
                  const isRoleSelected = roleFilter === card.role && statusFilter === 'All';
                  return (
                    <StatCard
                      key={card.role}
                      title={roleLabel(card.role)}
                      value={roleCounts[card.role] ?? 0}
                      icon={card.icon}
                      color={card.color}
                      className={`cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${isRoleSelected ? card.activeRing : card.hoverBorder}`}
                      onClick={() => handleSelectRoleCard(card.role)}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isRoleSelected}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectRoleCard(card.role);
                        }
                      }}
                    />
                  );
                })}
              </>
            );
          })()}
        </div>
        {/* Filters Bar */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-2.5 rounded-xl shadow-xs flex flex-wrap items-center gap-2 md:gap-3">
          {/* Search */}
          <div className="relative w-full min-w-0 sm:flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              className="pl-9 h-9 text-xs bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus-visible:ring-emerald-500 rounded-lg"
              placeholder={t('staffManagementPage.filters.search')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Filters */}
          <select
            className="w-full min-w-0 sm:flex-1 xl:w-auto xl:flex-none xl:min-w-[130px] h-9 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-emerald-500"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('staffManagementPage.roles.all')}</option>
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>

          <select
            className="w-full min-w-0 sm:flex-1 xl:w-auto xl:flex-none xl:min-w-[130px] h-9 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-emerald-500"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('staffManagementPage.filters.allDepartments')}</option>
            {departments.map((d) => (
              <option key={d.department_id} value={String(d.department_id)}>
                {d.department_name}
              </option>
            ))}
          </select>

          <select
            className="w-full min-w-0 sm:flex-1 xl:w-auto xl:flex-none xl:min-w-[130px] h-9 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-emerald-500"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('staffManagementPage.filters.allStatuses')}</option>
            <option value="Active">{t('staffManagementPage.stats.active')}</option>
            <option value="Inactive">{t('staffManagementPage.stats.inactive')}</option>
          </select>

          {(searchQuery || roleFilter !== 'All' || deptFilter !== 'All' || statusFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setDebouncedSearch('');
                setRoleFilter('All');
                setDeptFilter('All');
                setStatusFilter('All');
                setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
              }}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-400 font-semibold flex items-center gap-1 h-9 px-2"
            >
              {t('staffManagementPage.filters.clear')} <X size={12} />
            </button>
          )}
        </div>

        {/* Main Staff content */}
        {loading ? (
          viewMode === 'table' ? (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4"><TableSkeleton /></div>
          ) : (
            <GridSkeleton />
          )
        ) : error ? (
          <div className="text-center py-16 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl text-rose-500">
            <ShieldAlert size={36} className="mx-auto mb-2" />
            <p className="font-semibold">{error || t('staffManagementPage.empty.loadError')}</p>
            <Button onClick={fetchStaff} className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700 text-xs">
              {t('staffManagementPage.empty.retry')}
            </Button>
          </div>
        ) : filteredStaffList.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-neutral-900 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-2xl text-neutral-400 dark:text-neutral-500">
            <Search size={36} className="mx-auto text-neutral-300 mb-2" />
            <p className="italic">{t('staffManagementPage.empty.noMatches')}</p>
          </div>
        ) : viewMode === 'table' ? (
          /* TABLE VIEW */
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-xs">
            <div className="max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[820px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                    <th className="px-4 py-3">{t('staffManagementPage.table.srNo')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.staffCode')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.nameEmail')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.role')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.department')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.phone')}</th>
                    <th className="px-4 py-3">{t('staffManagementPage.table.status')}</th>
                    <th className="px-4 py-3 text-right">{t('staffManagementPage.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm text-neutral-700 dark:text-neutral-300">
                  {paginatedStaffList.map((staff, idx) => {
                    const dept = departments.find((d) => d.department_id === staff.department_id);
                    const srNo = (currentPage - 1) * pagination.size + idx + 1;
                    return (
                      <tr
                        key={staff.id}
                        onClick={() => handleSelectStaff(staff)}
                        className="hover:bg-neutral-50/50 transition-colors cursor-pointer group"
                      >
                        <td className="px-4 py-3 font-medium text-neutral-500 dark:text-neutral-400">{srNo}</td>
                        <td className="px-4 py-3 font-medium text-neutral-700 dark:text-neutral-300">{staff.staff_code}</td>
                        <td className="px-4 py-3">
                          <div>
                            <div className="font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-emerald-600 dark:text-emerald-400 transition-colors">
                              <ExpandableText text={staff.full_name} maxLength={22} />
                            </div>
                            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5"><ExpandableText text={staff.email} maxLength={25} /></div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-neutral-700 dark:text-neutral-300">
                          {roleLabel(staff.role_name)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-neutral-800 dark:text-neutral-200"><ExpandableText text={dept?.department_name || t('staffManagementPage.details.noneAssigned')} maxLength={20} /></div>
                        </td>
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400 font-medium">{stripCountryCode(staff.phone) || '—'}</td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={!isAdmin}
                            onClick={(e) => handleToggleStatus(staff, e)}
                            className={`w-12 h-6 rounded-full transition-all duration-300 focus:outline-none relative flex items-center p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)] ${staff.status === 1 ? 'bg-emerald-500' : 'bg-rose-500'
                              } ${!isAdmin ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                            title={isAdmin ? 'Click to toggle status' : undefined}
                          >
                            <div
                              className={`w-4 h-4 bg-white dark:bg-neutral-900 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-300 ease-in-out ${staff.status === 1 ? 'transform translate-x-6' : 'transform translate-x-0'
                                }`}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex justify-end gap-1.5">
                            <ViewActionButton
                              onClick={() => handleSelectStaff(staff)}
                              title={t('staffManagementPage.actions.viewDetails')}
                              size={14}
                            />
                            {isAdmin && (
                              <>
                                <button
                                  onClick={(e) => openEditStaffModal(staff, e)}
                                  className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                                  title={t('staffManagementPage.actions.editDetails')}
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  onClick={(e) => requestStaffDelete(staff, e)}
                                  className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                                  title={t('staffManagementPage.actions.deleteProfile')}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* GRID VIEW */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 md:gap-6">
            {paginatedStaffList.map((staff) => {
              const dept = departments.find((d) => d.department_id === staff.department_id);
              return (
                <div
                  key={staff.id}
                  onClick={() => handleSelectStaff(staff)}
                  className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 hover:border-emerald-500/40 hover:shadow-md transition-all duration-300 group cursor-pointer relative"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-neutral-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0 border border-emerald-100">
                        {getInitials(staff.full_name)}
                      </div>
                      <div>
                        <h4 className="font-bold text-neutral-900 dark:text-neutral-100 group-hover:text-emerald-600 dark:text-emerald-400 transition-colors">
                          {staff.full_name}
                        </h4>
                        <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                          {staff.staff_code} • {roleLabel(staff.role_name)}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => handleToggleStatus(staff, e)}
                      disabled={!isAdmin}
                      className={`capitalize px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${staff.status === 1
                        ? 'bg-emerald-50 dark:bg-neutral-950 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                        : 'bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500'
                        }`}
                    >
                      {staff.status === 1 ? t('staffManagementPage.stats.active') : t('staffManagementPage.stats.inactive')}
                    </button>
                  </div>

                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                    <p className="flex items-center gap-2">
                      <Building size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">{dept?.department_name || t('staffManagementPage.details.noneAssigned')}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                      <span>{stripCountryCode(staff.phone) || '—'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                      <span className="truncate">{staff.email}</span>
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-between items-center text-xs">
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500">{t('staffManagementPage.actions.created', { date: new Date(staff.created_at).toLocaleDateString() })}</span>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      {isAdmin && (
                        <>
                          <button
                            onClick={(e) => openEditStaffModal(staff, e)}
                            className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                            title="Edit Details"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={(e) => requestStaffDelete(staff, e)}
                            className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                            title="Delete Profile"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalFiltered > 0 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={totalFiltered}
            pageSize={pagination.size}
            alwaysShow
            onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
            onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
          />
        )}
      </div>

      <div className={activeTab === 'schedule' ? 'block' : 'hidden'}>
        <StaffScheduleManagement
          staffList={staffList}
          isAdmin={isAdmin}
        />
      </div>

      {/* Profile Details Sheet Drawer */}
      <Sheet open={selectedStaff != null} onOpenChange={(open) => { if (!open) setSelectedStaff(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t('staffManagementPage.details.title')}</SheetTitle>
            <div className="flex items-center gap-2">
              {selectedStaff && isAdmin && (
                <>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditStaffModal(selectedStaff)}
                    className="border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestStaffDelete(selectedStaff)}
                    className="bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                  >
                    <Trash2 size={12} className="mr-1" /> Remove
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>

          <SheetBody>
            {selectedStaff && (
              <DetailViewBody showClose={false}>
                {/* Bio Details */}
                <div className="flex items-center gap-4 bg-neutral-50 dark:bg-neutral-800 p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800">
                  <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg border border-neutral-200 dark:border-neutral-800 shadow-xs">
                    {getInitials(selectedStaff.full_name)}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight">{selectedStaff.full_name}</h2>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
                      {selectedStaff.staff_code} • {roleLabel(selectedStaff.role_name)}
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <Badge variant={selectedStaff.status === 1 ? 'success' : 'secondary'}>
                        {selectedStaff.status === 1 ? t('staffManagementPage.stats.active') : t('staffManagementPage.stats.inactive')}
                      </Badge>
                    </div>
                  </div>
                </div>

                <DetailViewGrid>
                  <DetailViewField
                    label={t('staffManagementPage.details.department')}
                    value={departments.find((d) => d.department_id === selectedStaff.department_id)?.department_name || t('staffManagementPage.details.noneAssigned')}
                    variant="highlight"
                  />
                  <DetailViewField label={t('staffManagementPage.details.role')} value={roleLabel(selectedStaff.role_name)} />
                  <DetailViewField label={t('staffManagementPage.details.phone')} value={stripCountryCode(selectedStaff.phone)} variant="mono" />
                  <DetailViewField label={t('staffManagementPage.details.email')} value={selectedStaff.email} />
                  {isNurseRole(selectedStaff.role_name) && (
                    <DetailViewField
                      label={t('staffManagementPage.details.licenseNumber')}
                      value={selectedStaff.license_number || '—'}
                      variant="mono"
                    />
                  )}
                  <DetailViewField label={t('staffManagementPage.details.registeredOn')} value={formatDetailDate(selectedStaff.created_at)} variant="mono" />
                  <DetailViewField label={t('staffManagementPage.details.lastUpdated')} value={formatDetailDate(selectedStaff.updated_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Modal: Add & Edit Staff */}
      <Sheet open={showStaffModal} onOpenChange={(open) => { if (!open) setShowStaffModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {staffModalMode === 'add' ? t('staffManagementPage.form.addTitle') : t('staffManagementPage.form.editTitle')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form noValidate onSubmit={handleStaffSubmit} autoComplete="off" className="space-y-4 text-xs">
              {/* ID and Role Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.role')}</label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-emerald-500"
                    value={staffForm.roleName}
                    onChange={(e) => {
                      const r = e.target.value as typeof STAFF_ROLES[number];
                      setStaffForm((prev) => ({ ...prev, roleName: r }));
                    }}
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {roleLabel(r)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.staffCode')} <span className="text-rose-500">*</span></label>
                  <Input
                    className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.staffCode ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'} font-mono`}
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, staffCode: e.target.value }))}
                    disabled={staffModalMode === 'edit'}
                    required
                  />
                  {formErrors.staffCode && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.staffCode}</p>}
                </div>
              </div>

              {/* Name */}
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.fullName')} <span className="text-rose-500">*</span></label>
                <Input
                  placeholder={t('staffManagementPage.form.namePlaceholder')}
                  value={staffForm.fullName}
                  maxLength={40}
                  onChange={(e) => setStaffForm((prev) => ({ ...prev, fullName: e.target.value.slice(0, 41) }))}
                  className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                  required
                />
                {formErrors.fullName && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.fullName}</p>}
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.phone')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder={t('staffManagementPage.form.phonePlaceholder')}
                    value={staffForm.phone}
                    maxLength={10}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (!cleaned.length || ['6', '7', '8', '9'].includes(cleaned[0])) {
                        setStaffForm((prev) => ({ ...prev, phone: cleaned }));
                        if (formErrors.phone) {
                          setFormErrors((prev) => {
                            const next = { ...prev };
                            delete next.phone;
                            return next;
                          });
                        }
                      }
                    }}
                    onBlur={() => {
                      const phoneErr = getPhoneError(staffForm.phone);
                      setFormErrors((prev) => {
                        const next = { ...prev };
                        if (phoneErr) next.phone = phoneErr;
                        else delete next.phone;
                        return next;
                      });
                    }}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                  />
                  {formErrors.phone && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.phone}</p>}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.email')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="email"
                    name="nexacare-staff-email"
                    autoComplete="off"
                    placeholder={t('staffManagementPage.form.emailPlaceholder')}
                    value={staffForm.email}
                    onChange={(e) => {
                      setStaffForm((prev) => ({ ...prev, email: e.target.value }));
                      if (formErrors.email) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.email;
                          return next;
                        });
                      }
                    }}
                    onBlur={() => {
                      const emailErr = getEmailError(staffForm.email);
                      setFormErrors((prev) => {
                        const next = { ...prev };
                        if (emailErr) next.email = emailErr;
                        else delete next.email;
                        return next;
                      });
                    }}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                  />
                  {formErrors.email && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.email}</p>}
                </div>
              </div>

              {/* Password (only show in 'add' mode) */}
              {staffModalMode === 'add' && (
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.password')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="password"
                    name="nexacare-staff-password"
                    autoComplete="new-password"
                    placeholder={t('staffManagementPage.form.passwordPlaceholder')}
                    value={staffForm.password}
                    onChange={(e) => {
                      setStaffForm((prev) => ({ ...prev, password: e.target.value }));
                      if (formErrors.password) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.password;
                          return next;
                        });
                      }
                    }}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.password ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {formErrors.password && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.password}</p>}
                </div>
              )}

              {/* Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.department')} <span className="text-rose-500">*</span></label>
                  <select
                    className={`w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border px-3 py-2 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-emerald-500 ${formErrors.departmentId ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    value={staffForm.departmentId}
                    onChange={(e) => {
                      setStaffForm((prev) => ({ ...prev, departmentId: e.target.value }));
                      if (formErrors.departmentId) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.departmentId;
                          return next;
                        });
                      }
                    }}
                  >
                    <option value="">{t('staffManagementPage.form.selectDepartment')}</option>
                    {departments.map((dept) => (
                      <option key={dept.department_id} value={String(dept.department_id)}>
                        {dept.department_name} ({dept.department_id})
                      </option>
                    ))}
                  </select>
                  {formErrors.departmentId && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.departmentId}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.status')}</label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-emerald-500"
                    value={staffForm.status}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, status: Number(e.target.value) }))}
                  >
                    <option value={1}>{t('staffManagementPage.stats.active')}</option>
                    <option value={0}>{t('staffManagementPage.stats.inactive')}</option>
                  </select>
                </div>
              </div>

              {staffForm.roleName === 'Nurse' && (
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('staffManagementPage.form.licenseNumber')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('staffManagementPage.form.licensePlaceholder')}
                    value={staffForm.licenseNumber}
                    onChange={(e) => {
                      setStaffForm((prev) => ({ ...prev, licenseNumber: e.target.value }));
                      if (formErrors.licenseNumber) {
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.licenseNumber;
                          return next;
                        });
                      }
                    }}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${formErrors.licenseNumber ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                  />
                  {formErrors.licenseNumber && <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">{formErrors.licenseNumber}</p>}
                </div>
              )}

              {/* Submit footer */}
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowStaffModal(false)} className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {t('staffManagementPage.actions.cancel')}
                </Button>
                <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5">
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  {staffModalMode === 'add' ? t('staffManagementPage.actions.confirmAddition') : t('staffManagementPage.actions.saveChanges')}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title={t('staffManagementPage.delete.title')}
        description={t('staffManagementPage.delete.description')}
        itemLabel={deleteConfirm?.label}
        confirmLabel={t('staffManagementPage.actions.removeMember')}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </ResponsiveLayout>
  );
}

// Skeletons
function TableSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex gap-4 p-4 border-b border-neutral-100 dark:border-neutral-800 items-center">
          <div className="h-4 bg-neutral-200 rounded w-16" />
          <div className="h-4 bg-neutral-200 rounded w-48" />
          <div className="h-4 bg-neutral-200 rounded w-24" />
          <div className="h-4 bg-neutral-200 rounded w-32" />
          <div className="h-4 bg-neutral-200 rounded w-28" />
          <div className="h-4 bg-neutral-200 rounded w-16 ml-auto" />
        </div>
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 space-y-4">
          <div className="flex gap-3 items-center">
            <div className="h-12 w-12 rounded-xl bg-neutral-200 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-neutral-200 rounded w-3/4" />
              <div className="h-3 bg-neutral-200 rounded w-1/2" />
            </div>
          </div>
          <div className="h-px bg-neutral-100 dark:bg-neutral-800" />
          <div className="space-y-2">
            <div className="h-3 bg-neutral-200 rounded w-5/6" />
            <div className="h-3 bg-neutral-200 rounded w-2/3" />
            <div className="h-3 bg-neutral-200 rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
