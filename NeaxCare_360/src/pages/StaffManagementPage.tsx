import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, X, Activity, Phone, Mail, Clock, Edit2, Trash2,
  User, Building, LayoutList, Grid, Calendar, CheckCircle2, ChevronRight,
  UserCheck, Shield, Bookmark, MapPin, Check, Loader2, HelpCircle, ShieldAlert,
  Heart, FlaskConical, Pill, Calculator, UsersRound
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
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
  getStaffDashboardStatsApi,
  getStaffByDepartmentApi,
  getStaffByIdApi,
  createStaffApi,
  updateStaffApi,
  deleteStaffApi,
  updateStaffStatusApi,
  listDepartmentsApi,
  getApiErrorMessage,
  createNurseApi,
  registerApi,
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

const STAFF_ROLES = ['Nurse', 'Receptionist', 'Accountant', 'Pharmacist', 'Lab Technician'] as const;

export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  Nurse: 'Nurse',
  Reception: 'Receptionist',
  Receptionist: 'Receptionist',
  Accountant: 'Accountant',
  Pharmacy: 'Pharmacist',
  Pharmacist: 'Pharmacist',
  Lab: 'Lab Technician',
  'Lab Technician': 'Lab Technician',
};

function unwrapDepartmentsPaginated(res: any): PaginatedDepartments {
  const data = res?.data || res;
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    size: data?.size ?? 20,
    pages: data?.pages ?? 1,
  };
}

function unwrapStaffPaginated(res: any) {
  const data = res?.data || res;
  return {
    items: (data?.items ?? []) as Staff[],
    total: (data?.total ?? 0) as number,
    page: (data?.page ?? 1) as number,
    size: (data?.size ?? 20) as number,
    pages: (data?.pages ?? 1) as number,
  };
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

export function StaffManagementPage() {
  const pageBg = 'bg-emerald-50';
  const pageTitle = 'Staff Management';
  const pageSubtitle = 'Admin Portal • Manage nurses, admin, lab and support staff';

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
  const [allStaffForCount, setAllStaffForCount] = useState<Staff[]>([]);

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
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  // Debounce search query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Reset page when filter changes
  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch, deptFilter, statusFilter, roleFilter]);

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

  // API Call: Fetch Dashboard Stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await getStaffDashboardStatsApi();
      if (res?.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard statistics", err);
    }
  }, []);

  const fetchAllStaffForCount = useCallback(async () => {
    try {
      const res = await listStaffApi({ page: 1, size: 500 });
      const paginated = unwrapStaffPaginated(res);
      setAllStaffForCount(paginated.items);
    } catch (err) {
      console.error('Failed to fetch all staff for role count', err);
    }
  }, []);

  // API Call: Fetch Staff List
  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: any = {
        page: pagination.page,
        size: pagination.size,
      };

      if (debouncedSearch.trim()) {
        params.q = debouncedSearch.trim();
      }

      if (deptFilter !== 'All') {
        params.department_id = Number(deptFilter);
      }

      if (statusFilter !== 'All') {
        params.status = statusFilter === 'Active' ? 1 : 0;
      }

      const res = await listStaffApi(params);
      const paginated = unwrapStaffPaginated(res);

      setStaffList(paginated.items);
      setPagination((p) => ({
        ...p,
        total: paginated.total,
        pages: paginated.pages,
        page: paginated.page,
      }));
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setStaffList([]);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.size, debouncedSearch, deptFilter, statusFilter, showToast]);

  // Load initial data
  useEffect(() => {
    fetchDepartments();
    fetchStats();
    fetchAllStaffForCount();
  }, [fetchDepartments, fetchStats, fetchAllStaffForCount]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  // Client-side filtering by Role (since API doesn't support role filtering directly)
  const filteredStaffList = useMemo(() => {
    if (roleFilter === 'All') return staffList;
    const filterLower = roleFilter.toLowerCase();
    const filterDisplayLower = (ROLE_DISPLAY_NAMES[roleFilter] || roleFilter).toLowerCase();

    return staffList.filter((s) => {
      if (!s.role_name) return false;
      const dbRoleLower = s.role_name.toLowerCase();
      const displayRoleLower = (ROLE_DISPLAY_NAMES[s.role_name] || s.role_name).toLowerCase();

      return (
        dbRoleLower === filterLower ||
        dbRoleLower === filterDisplayLower ||
        displayRoleLower === filterLower ||
        displayRoleLower === filterDisplayLower
      );
    });
  }, [staffList, roleFilter]);

  const roleCounts = useMemo(() => {
    const source = allStaffForCount.length > 0 ? allStaffForCount : staffList;
    const counts: Record<string, number> = {
      Nurse: 0,
      Receptionist: 0,
      Accountant: 0,
      Pharmacist: 0,
      'Lab Technician': 0,
    };
    const isRoleMatch = (staffRole: string, targetRole: string) => {
      const targetLower = targetRole.toLowerCase();
      const targetDisplayLower = (ROLE_DISPLAY_NAMES[targetRole] || targetRole).toLowerCase();
      const dbLower = (staffRole || '').toLowerCase();
      const dbDisplayLower = (ROLE_DISPLAY_NAMES[staffRole] || staffRole || '').toLowerCase();
      return dbLower === targetLower || dbLower === targetDisplayLower || dbDisplayLower === targetLower || dbDisplayLower === targetDisplayLower;
    };
    for (const s of source) {
      if (!s.role_name) continue;
      for (const role of STAFF_ROLES as unknown as string[]) {
        if (isRoleMatch(s.role_name, role)) {
          counts[ROLE_DISPLAY_NAMES[role] || role] = (counts[ROLE_DISPLAY_NAMES[role] || role] || 0) + 1;
          break;
        }
      }
    }
    return counts;
  }, [allStaffForCount, staffList]);

  // Form field validations
  const getPhoneError = (number: string): string | undefined => {
    if (!number.trim()) return 'Mobile number is required.';
    if (!/^\d{10}$/.test(number)) {
      if (!/^\d+$/.test(number)) return 'Only digits allowed — no letters or symbols.';
      return 'Enter exactly 10 digits.';
    }
    if (!/^[6-9]/.test(number)) return 'Number must start with 6, 7, 8, or 9.';
    return undefined;
  };

  const getEmailError = (email: string): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) return 'Enter a valid email address (e.g. name@gmail.com).';
    return undefined;
  };

  // Status Toggle instant handler
  const handleToggleStatus = async (staff: Staff, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) {
      showToast('You do not have permission to change staff status.', 'error');
      return;
    }
    const newStatus = staff.status === 1 ? 0 : 1;
    // Optimistic UI update
    setStaffList((prev) =>
      prev.map((s) => (s.id === staff.id ? { ...s, status: newStatus } : s))
    );

    try {
      const res = await updateStaffStatusApi(staff.id, { status: newStatus });
      showToast(res?.message || 'Status updated successfully', 'success');
      fetchStats();
      fetchAllStaffForCount();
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
    setStaffForm({
      fullName: staff.full_name,
      email: staff.email,
      phone: stripCountryCode(staff.phone),
      password: '',
      staffCode: staff.staff_code,
      departmentId: String(staff.department_id),
      roleName: staff.role_name as any,
      status: staff.status,
    });
    setFormErrors({});
    setShowStaffModal(true);
  };

  // CRUD: Form Submit
  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    const errors: Record<string, string> = {};
    if (!staffForm.fullName.trim()) errors.fullName = 'Full name is required.';
    if (!staffForm.staffCode.trim()) errors.staffCode = 'Staff code is required.';
    if (!staffForm.departmentId) errors.departmentId = 'Department is required.';

    if (staffModalMode === 'add') {
      const pw = staffForm.password.trim();
      if (!pw) {
        errors.password = 'Password is required.';
      } else if (!/(?=.*[a-z])/.test(pw)) {
        errors.password = 'Password must contain at least one lowercase letter.';
      } else if (!/(?=.*[A-Z])/.test(pw)) {
        errors.password = 'Password must contain at least one uppercase letter.';
      } else if (!/(?=.*\d)/.test(pw)) {
        errors.password = 'Password must contain at least one number.';
      } else if (!/(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/.test(pw)) {
        errors.password = 'Password must contain at least one special character.';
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
        };
        const res = await createStaffApi(payload);
        showToast(res?.message || 'Staff created successfully', 'success');
      } else if (editingStaffId !== null) {
        const payload: StaffUpdatePayload = {
          full_name: staffForm.fullName.trim(),
          email: staffForm.email.trim(),
          phone: staffForm.phone.trim(),
          staff_code: staffForm.staffCode.trim(),
          department_id: Number(staffForm.departmentId),
          role_name: staffForm.roleName,
          status: staffForm.status,
        };
        const res = await updateStaffApi(editingStaffId, payload);
        showToast(res?.message || 'Staff updated successfully', 'success');
      }
      setShowStaffModal(false);
      fetchStaff();
      fetchStats();
      fetchAllStaffForCount();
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
      showToast('You do not have permission to delete staff.', 'error');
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
      showToast(res?.message || 'Staff deleted successfully', 'success');
      fetchStaff();
      fetchStats();
      fetchAllStaffForCount();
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
    <ResponsiveLayout className={`min-h-full space-y-6 ${pageBg} text-slate-800 p-4 md:p-6`} fullWidth padding="none">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              {pageTitle}
            </h1>
            {!isAdmin && (
              <Badge variant="secondary" className="flex items-center gap-1 bg-slate-200 text-slate-600 border-none px-2 py-0.5">
                <Shield size={12} /> Viewer Mode
              </Badge>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-0.5">{pageSubtitle}</p>
        </div>

        {/* View Mode & Actions */}
        <div className="flex items-center gap-3">
          {activeTab === 'staff' && (
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-lg transition-all ${viewMode === 'table' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-400 hover:text-slate-700'
                  }`}
                title="Table View"
              >
                <LayoutList size={16} />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-400 hover:text-slate-700'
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
              await fetchStats();
            }}
            loading={loading}
          />

          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
            {[
              { id: 'staff', label: 'Staff Directory', icon: UserCheck },
              { id: 'schedule', label: 'Duty Schedule', icon: Calendar },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${active
                    ? 'bg-white text-emerald-600 shadow-sm border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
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
              <Plus size={14} className="mr-1" /> Add Staff Member
            </Button>
          )}
        </div>
      </div>

      <div className={activeTab === 'staff' ? 'block' : 'hidden'}>
          {/* Stats Cards */}
      <BentoGrid>
        <BentoCell>
          <div
            onClick={() => setStatusFilter('All')}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${
              statusFilter === 'All'
                ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/30'
                : 'border-slate-200 hover:border-blue-300'
            }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('All');
              }
            }}
          >
            {statusFilter === 'All' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${
              statusFilter === 'All' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'
            }`}>
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Total Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.total_staff}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setStatusFilter('Active')}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${
              statusFilter === 'Active'
                ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
                : 'border-slate-200 hover:border-emerald-300'
            }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('Active');
              }
            }}
          >
            {statusFilter === 'Active' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${
              statusFilter === 'Active' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600'
            }`}>
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Active Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.active_staff}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setStatusFilter('Inactive')}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${
              statusFilter === 'Inactive'
                ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/30'
                : 'border-slate-200 hover:border-rose-300'
            }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('Inactive');
              }
            }}
          >
            {statusFilter === 'Inactive' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${
              statusFilter === 'Inactive' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600'
            }`}>
              <ShieldAlert size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Inactive Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.inactive_staff}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      {/* Role Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div
          onClick={() => setRoleFilter((prev) => (prev === 'Nurse' ? 'All' : 'Nurse'))}
          className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${roleFilter === 'Nurse'
            ? 'border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/30'
            : 'border-slate-200 hover:border-sky-300'
            }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRoleFilter((prev) => (prev === 'Nurse' ? 'All' : 'Nurse'));
            }
          }}
        >
          {roleFilter === 'Nurse' && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700 border border-sky-200 shadow-2xs">
              Selected
            </span>
          )}
          <div className={`p-3 rounded-xl transition-colors ${roleFilter === 'Nurse' ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-600'
            }`}>
            <Heart size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Nurse</p>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">{roleCounts['Nurse'] ?? 0}</h3>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter((prev) => (prev === 'Receptionist' ? 'All' : 'Receptionist'))}
          className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${roleFilter === 'Receptionist'
            ? 'border-violet-500 ring-2 ring-violet-500/20 bg-violet-50/30'
            : 'border-slate-200 hover:border-violet-300'
            }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRoleFilter((prev) => (prev === 'Receptionist' ? 'All' : 'Receptionist'));
            }
          }}
        >
          {roleFilter === 'Receptionist' && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-700 border border-violet-200 shadow-2xs">
              Selected
            </span>
          )}
          <div className={`p-3 rounded-xl transition-colors ${roleFilter === 'Receptionist' ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-600'
            }`}>
            <UsersRound size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Receptionist</p>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">{roleCounts['Receptionist'] ?? 0}</h3>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter((prev) => (prev === 'Accountant' ? 'All' : 'Accountant'))}
          className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${roleFilter === 'Accountant'
            ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30'
            : 'border-slate-200 hover:border-amber-300'
            }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRoleFilter((prev) => (prev === 'Accountant' ? 'All' : 'Accountant'));
            }
          }}
        >
          {roleFilter === 'Accountant' && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 shadow-2xs">
              Selected
            </span>
          )}
          <div className={`p-3 rounded-xl transition-colors ${roleFilter === 'Accountant' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-600'
            }`}>
            <Calculator size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Accountant</p>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">{roleCounts['Accountant'] ?? 0}</h3>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter((prev) => (prev === 'Pharmacist' ? 'All' : 'Pharmacist'))}
          className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${roleFilter === 'Pharmacist'
            ? 'border-teal-500 ring-2 ring-teal-500/20 bg-teal-50/30'
            : 'border-slate-200 hover:border-teal-300'
            }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRoleFilter((prev) => (prev === 'Pharmacist' ? 'All' : 'Pharmacist'));
            }
          }}
        >
          {roleFilter === 'Pharmacist' && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-700 border border-teal-200 shadow-2xs">
              Selected
            </span>
          )}
          <div className={`p-3 rounded-xl transition-colors ${roleFilter === 'Pharmacist' ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-600'
            }`}>
            <Pill size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Pharmacist</p>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">{roleCounts['Pharmacist'] ?? 0}</h3>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter((prev) => (prev === 'Lab Technician' ? 'All' : 'Lab Technician'))}
          className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${roleFilter === 'Lab Technician'
            ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/30'
            : 'border-slate-200 hover:border-indigo-300'
            }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRoleFilter((prev) => (prev === 'Lab Technician' ? 'All' : 'Lab Technician'));
            }
          }}
        >
          {roleFilter === 'Lab Technician' && (
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 shadow-2xs">
              Selected
            </span>
          )}
          <div className={`p-3 rounded-xl transition-colors ${roleFilter === 'Lab Technician' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-600'
            }`}>
            <FlaskConical size={20} />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Lab Technician</p>
            <h3 className="text-xl font-bold text-slate-900 mt-0.5">{roleCounts['Lab Technician'] ?? 0}</h3>
          </div>
        </div>
      </div>
      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus-visible:ring-emerald-500"
            placeholder="Search by ID, name, email or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filters */}
        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="All">All Roles</option>
          {STAFF_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_DISPLAY_NAMES[r] || r}
            </option>
          ))}
        </select>

        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
        >
          <option value="All">All Departments</option>
          {departments.map((d) => (
            <option key={d.department_id} value={String(d.department_id)}>
              {d.department_name}
            </option>
          ))}
        </select>

        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>

        {(searchQuery || roleFilter !== 'All' || deptFilter !== 'All' || statusFilter !== 'All') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setRoleFilter('All');
              setDeptFilter('All');
              setStatusFilter('All');
            }}
            className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1"
          >
            Clear Filters <X size={12} />
          </button>
        )}
      </div>

      {/* Main Staff content */}
      {loading ? (
        viewMode === 'table' ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-4"><TableSkeleton /></div>
        ) : (
          <GridSkeleton />
        )
      ) : error ? (
        <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl text-rose-500">
          <ShieldAlert size={36} className="mx-auto mb-2" />
          <p className="font-semibold">{error}</p>
          <Button onClick={fetchStaff} className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700 text-xs">
            Retry Loading
          </Button>
        </div>
      ) : filteredStaffList.length === 0 ? (
        <div className="text-center py-16 bg-white border border-dashed border-slate-200 rounded-2xl text-slate-400">
          <Search size={36} className="mx-auto text-slate-300 mb-2" />
          <p className="italic">No staff members match the filters or search query.</p>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-auto text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  <th className="p-4">Sr. No.</th>
                  <th className="p-4">Staff Code</th>
                  <th className="p-4">Name & Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Department</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredStaffList.map((staff, idx) => {
                  const dept = departments.find((d) => d.department_id === staff.department_id);
                  const srNo = (pagination.page - 1) * pagination.size + idx + 1;
                  return (
                    <tr
                      key={staff.id}
                      onClick={() => handleSelectStaff(staff)}
                      className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                    >
                      <td className="p-4 font-bold text-slate-500">{srNo}</td>
                      <td className="p-4 font-mono font-bold text-slate-500">{staff.staff_code}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {getInitials(staff.full_name)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors">
                              <ExpandableText text={staff.full_name} maxLength={22} />
                            </div>
                            <div className="text-[10px] text-slate-400"><ExpandableText text={staff.email} maxLength={25} /></div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                          {ROLE_DISPLAY_NAMES[staff.role_name] || staff.role_name}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div className="font-medium text-slate-800"><ExpandableText text={dept?.department_name || 'Unassigned'} maxLength={20} /></div>
                        <div className="text-[9px] text-slate-400">ID: {staff.department_id}</div>
                      </td>
                      <td className="p-4 text-slate-600">{stripCountryCode(staff.phone) || '—'}</td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => handleToggleStatus(staff, e)}
                            disabled={!isAdmin}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${staff.status === 1 ? 'bg-emerald-500' : 'bg-slate-200'
                              } ${!isAdmin ? 'cursor-not-allowed opacity-60' : ''}`}
                            aria-label={`Toggle status for ${staff.full_name}`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${staff.status === 1 ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                          <span className={`text-[10px] font-bold ${staff.status === 1 ? 'text-emerald-700' : 'text-slate-500'
                            }`}>
                            {staff.status === 1 ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          <ViewActionButton
                            onClick={() => handleSelectStaff(staff)}
                            title="View Details"
                            size={14}
                          />
                          {isAdmin && (
                            <>
                              <button
                                onClick={(e) => openEditStaffModal(staff, e)}
                                className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                                title="Edit Details"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={(e) => requestStaffDelete(staff, e)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
                                title="Delete Profile"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStaffList.map((staff) => {
            const dept = departments.find((d) => d.department_id === staff.department_id);
            return (
              <div
                key={staff.id}
                onClick={() => handleSelectStaff(staff)}
                className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-500/40 hover:shadow-md transition-all duration-300 group cursor-pointer relative"
              >
                <div className="flex justify-between items-start">
                  <div className="flex gap-3">
                    <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm shrink-0 border border-emerald-100">
                      {getInitials(staff.full_name)}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                        {staff.full_name}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {staff.staff_code} • {ROLE_DISPLAY_NAMES[staff.role_name] || staff.role_name}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleToggleStatus(staff, e)}
                    disabled={!isAdmin}
                    className={`capitalize px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${staff.status === 1
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                      : 'bg-slate-100 border-slate-200 text-slate-400'
                      }`}
                  >
                    {staff.status === 1 ? 'Active' : 'Inactive'}
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Building size={12} className="text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-800">{dept?.department_name || 'Unassigned'}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone size={12} className="text-slate-400 shrink-0" />
                    <span>{stripCountryCode(staff.phone) || '—'}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Mail size={12} className="text-slate-400 shrink-0" />
                    <span className="truncate">{staff.email}</span>
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                  <span className="text-[10px] text-slate-400">Created: {new Date(staff.created_at).toLocaleDateString()}</span>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    {isAdmin && (
                      <>
                        <button
                          onClick={(e) => openEditStaffModal(staff, e)}
                          className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                          title="Edit Details"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={(e) => requestStaffDelete(staff, e)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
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
      {!loading && pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          pageSize={pagination.size}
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
            <SheetTitle>Roster Profile</SheetTitle>
            <div className="flex items-center gap-2">
              {selectedStaff && isAdmin && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveTab('schedule');
                    }}
                    className="border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    <Calendar size={12} className="mr-1" /> View Schedule
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditStaffModal(selectedStaff)}
                    className="border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestStaffDelete(selectedStaff)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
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
                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg border border-slate-200 shadow-xs">
                    {getInitials(selectedStaff.full_name)}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-tight">{selectedStaff.full_name}</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {selectedStaff.staff_code} • {ROLE_DISPLAY_NAMES[selectedStaff.role_name] || selectedStaff.role_name}
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <Badge variant={selectedStaff.status === 1 ? 'success' : 'secondary'}>
                        {selectedStaff.status === 1 ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <DetailViewGrid>
                  <DetailViewField
                    label="Department"
                    value={departments.find((d) => d.department_id === selectedStaff.department_id)?.department_name || 'None Assigned'}
                  />
                  <DetailViewField label="Department ID" value={selectedStaff.department_id} variant="highlight" />
                  <DetailViewField label="Role" value={ROLE_DISPLAY_NAMES[selectedStaff.role_name] || selectedStaff.role_name} />
                  <DetailViewField label="Phone" value={stripCountryCode(selectedStaff.phone)} variant="mono" />
                  <DetailViewField label="Email" value={selectedStaff.email} fullWidth />
                  <DetailViewField label="Registered On" value={formatDetailDate(selectedStaff.created_at)} variant="mono" />
                  <DetailViewField label="Last Updated" value={formatDetailDate(selectedStaff.updated_at)} variant="mono" fullWidth />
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
              {staffModalMode === 'add' ? 'Add Staff Member' : 'Edit Staff Member'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form noValidate onSubmit={handleStaffSubmit} className="space-y-4 text-xs">
              {/* ID and Role Row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Role Assign</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500"
                    value={staffForm.roleName}
                    onChange={(e) => {
                      const r = e.target.value as any;
                      setStaffForm((prev) => ({ ...prev, roleName: r }));
                    }}
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_DISPLAY_NAMES[r] || r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Staff Code <span className="text-rose-500">*</span></label>
                  <Input
                    className={`bg-slate-50 ${formErrors.staffCode ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'} font-mono`}
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, staffCode: e.target.value }))}
                    disabled={staffModalMode === 'edit'}
                    required
                  />
                  {formErrors.staffCode && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.staffCode}</p>}
                </div>
              </div>

              {/* Name */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-500">Full Name <span className="text-rose-500">*</span></label>
                <Input
                  placeholder="e.g. Clara Oswald"
                  value={staffForm.fullName}
                  maxLength={40}
                  onChange={(e) => setStaffForm((prev) => ({ ...prev, fullName: e.target.value.slice(0, 41) }))}
                  className={`bg-slate-50 ${formErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                  required
                />
                {formErrors.fullName && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.fullName}</p>}
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Phone (10 digits) <span className="text-rose-500">*</span></label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder="e.g. 9876543210"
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
                    className={`bg-slate-50 ${formErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.phone && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.phone}</p>}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Email Address <span className="text-rose-500">*</span></label>
                  <Input
                    type="email"
                    placeholder="e.g. name@gmail.com"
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
                    className={`bg-slate-50 ${formErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.email && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.email}</p>}
                </div>
              </div>

              {/* Password (only show in 'add' mode) */}
              {staffModalMode === 'add' && (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Password <span className="text-rose-500">*</span></label>
                  <Input
                    type="password"
                    placeholder="e.g. SecurePass@123"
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
                    className={`bg-slate-50 ${formErrors.password ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.password && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.password}</p>}
                </div>
              )}

              {/* Department */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Department Assign <span className="text-rose-500">*</span></label>
                  <select
                    className={`w-full rounded-xl bg-slate-50 border px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500 ${formErrors.departmentId ? 'border-rose-400' : 'border-slate-200'}`}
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
                    <option value="">Select department</option>
                    {departments.map((dept) => (
                      <option key={dept.department_id} value={String(dept.department_id)}>
                        {dept.department_name} ({dept.department_id})
                      </option>
                    ))}
                  </select>
                  {formErrors.departmentId && (
                    <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.departmentId}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500"
                    value={staffForm.status}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, status: Number(e.target.value) }))}
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
                </div>
              </div>

              {/* Submit footer */}
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowStaffModal(false)} className="border-slate-200 text-slate-700">
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5">
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  {staffModalMode === 'add' ? 'Confirm Addition' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Remove staff member?"
        description="This will permanently delete this staff member from the database. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Remove member"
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
        <div key={i} className="flex gap-4 p-4 border-b border-slate-100 items-center">
          <div className="h-4 bg-slate-200 rounded w-16" />
          <div className="h-4 bg-slate-200 rounded w-48" />
          <div className="h-4 bg-slate-200 rounded w-24" />
          <div className="h-4 bg-slate-200 rounded w-32" />
          <div className="h-4 bg-slate-200 rounded w-28" />
          <div className="h-4 bg-slate-200 rounded w-16 ml-auto" />
        </div>
      ))}
    </div>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex gap-3 items-center">
            <div className="h-12 w-12 rounded-xl bg-slate-200 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
            </div>
          </div>
          <div className="h-px bg-slate-100" />
          <div className="space-y-2">
            <div className="h-3 bg-slate-200 rounded w-5/6" />
            <div className="h-3 bg-slate-200 rounded w-2/3" />
            <div className="h-3 bg-slate-200 rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
