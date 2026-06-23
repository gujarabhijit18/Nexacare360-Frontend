import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
<<<<<<< HEAD
  Plus, Search, X, Activity, Phone, Mail, Clock, Edit2, Trash2,
  User, Building, LayoutList, Grid, Calendar, CheckCircle2, ChevronRight,
  UserCheck, Shield, Bookmark, MapPin, Check, Loader2
=======
  Plus, Search, X, Phone, Mail, Clock, Edit2, Trash2,
  Building, LayoutList, Grid, Calendar, CheckCircle2,
  UserCheck, Shield, Bookmark, Check, Loader2, User, HelpCircle, ShieldAlert
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { useApp } from '@/context/AppContext';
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
import type {
  Staff,
  StaffCreatePayload,
  StaffUpdatePayload,
  StaffDashboardStats,
  Department,
  PaginatedDepartments,
} from '@/api/api';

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

  const [pagination, setPagination] = useState({
    page: 1,
    size: 9,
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
    staffCode: '',
    departmentId: '',
    roleName: 'Nurse' as typeof STAFF_ROLES[number],
    status: 1 as number,
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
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
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.size, debouncedSearch, deptFilter, statusFilter, showToast]);

  // Load initial data
  useEffect(() => {
    fetchDepartments();
    fetchStats();
  }, [fetchDepartments, fetchStats]);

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

<<<<<<< HEAD
  // Tab selections
  const [activeTab, setActiveTab] = useState<'staff' | 'schedule'>('staff');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Drawer selected staff
  const [selectedStaff, setSelectedStaff] = useState<DoctorStaff | null>(null);

  // Modals state
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'add' | 'edit'>('add');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);

  // Staff Form fields
  const [staffIdInput, setStaffIdInput] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffSpecialization, setStaffSpecialization] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffDeptId, setStaffDeptId] = useState('');
  const [staffRole, setStaffRole] = useState<'Doctor' | 'Nurse' | 'Reception' | 'Accountant' | 'Pharmacy' | 'Lab'>('Doctor');
  const [staffShift, setStaffShift] = useState('07:00 - 15:00');
  const [staffStatus, setStaffStatus] = useState<'on-duty' | 'off-duty' | 'break'>('on-duty');
  const [staffAvailability, setStaffAvailability] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string;
    label: string;
  } | null>(null);

  const [staffFormErrors, setStaffFormErrors] = useState<{ phone?: string; email?: string }>({});

  // Days list helper
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

=======
  // Form field validations
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
  const getPhoneError = (number: string): string | undefined => {
    if (number.trim() && !/^\d{10}$/.test(number)) {
      return 'Enter exactly 10 digits.';
    }
    return undefined;
  };

  const getEmailError = (email: string): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) return 'Enter a valid email address.';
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
    } catch (err) {
      // Revert status on failure
      setStaffList((prev) =>
        prev.map((s) => (s.id === staff.id ? { ...s, status: staff.status } : s))
      );
      showToast(getApiErrorMessage(err), 'error');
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
<<<<<<< HEAD
    setEditingStaffId(staff.doctor_id);
    setStaffIdInput(staff.doctor_id);
    setStaffName(staff.name);
    setStaffSpecialization(staff.specialization);

    // clean phone if needed
    let cleanPhone = staff.phone.replace(/\D/g, '');
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);
    setStaffPhone(cleanPhone);

    setStaffEmail(staff.email);
    setStaffDeptId(staff.department_id);
    setStaffRole(staff.role);
    setStaffShift(staff.shift);
    setStaffStatus(staff.status);
    setStaffAvailability(staff.availability);
    setStaffFormErrors({});
=======
    setEditingStaffId(staff.id);
    setStaffForm({
      fullName: staff.full_name,
      email: staff.email,
      phone: staff.phone ?? '',
      staffCode: staff.staff_code,
      departmentId: String(staff.department_id),
      roleName: staff.role_name as any,
      status: staff.status,
    });
    setFormErrors({});
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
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
          phone: staffForm.phone.trim() || undefined,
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
          phone: staffForm.phone.trim() || undefined,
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
      if (selectedStaff && selectedStaff.id === editingStaffId) {
        // Update currently viewed staff details drawer
        const updatedDetail = await getStaffByIdApi(editingStaffId);
        if (updatedDetail?.data) setSelectedStaff(updatedDetail.data);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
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
      if (selectedStaff?.id === deleteConfirm.id) {
        setSelectedStaff(null);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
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

<<<<<<< HEAD
  // Toggle availability days helper
  const handleDayToggle = (day: string) => {
    setStaffAvailability(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  // ----------------------------------------------------
  // Filtered Lists & KPIs
  // ----------------------------------------------------
  const scopedList = isDoctorPage
    ? doctorsAndStaff.filter((s) => s.role === 'Doctor')
    : doctorsAndStaff.filter((s) => s.role !== 'Doctor');

  const filteredDoctorsStaff = scopedList.filter(staff => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      staff.name.toLowerCase().includes(query) ||
      staff.doctor_id.toLowerCase().includes(query) ||
      staff.specialization.toLowerCase().includes(query) ||
      staff.phone.includes(query) ||
      staff.email.toLowerCase().includes(query);

    const matchesRole = roleFilter === 'All' || staff.role === roleFilter;
    const matchesDept = deptFilter === 'All' || staff.department_id === String(deptFilter);
    const matchesStatus = statusFilter === 'All' || staff.status === statusFilter;

    return matchesSearch && matchesRole && matchesDept && matchesStatus;
  });

  const totalCliniciansOnDuty = scopedList.filter(s => s.status === 'on-duty').length;
  const breakClinicians = scopedList.filter(s => s.status === 'break').length;

  return (
    <div className={`min-h-full space-y-6 ${pageBg} p-4 md:p-6 text-slate-800`}>

=======
  return (
    <div className={`min-h-full space-y-6 ${pageBg} p-4 md:p-6 text-slate-800`}>
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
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

<<<<<<< HEAD
        {/* Tab Selection */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
          {[
            { id: 'staff', label: 'Roster Directory', icon: UserCheck },
            { id: 'schedule', label: 'Duty Schedule', icon: Calendar },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${active
                  ? 'bg-white text-cyan-600 shadow-sm border border-slate-200/50'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                  }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
=======
        {/* View Mode & Actions */}
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg transition-all ${
                viewMode === 'table' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Table View"
            >
              <LayoutList size={16} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-all ${
                viewMode === 'grid' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Grid View"
            >
              <Grid size={16} />
            </button>
          </div>

          {isAdmin && (
            <Button
              onClick={openAddStaffModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2 px-4 shadow-sm"
            >
              <Plus size={14} className="mr-1" /> Add Staff Member
            </Button>
          )}
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
        </div>
      </div>

      {/* Stats Cards */}
      <BentoGrid>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4 hover:border-emerald-500/20 transition duration-200">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.total_staff}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4 hover:border-emerald-500/20 transition duration-200">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Active Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.active_staff}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4 hover:border-emerald-500/20 transition duration-200">
            <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
              <ShieldAlert size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Inactive Staff</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.inactive_staff}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

<<<<<<< HEAD
      {/* ======================================================================
          TAB 1: STAFF ROSTER DIRECTORY
          ====================================================================== */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                placeholder={isDoctorPage ? 'Search doctors by ID, name, specialty, email...' : 'Search staff by ID, name, role, email...'}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>

            {!isDoctorPage && (
              <select
                className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
              >
                <option value="All">All Roles</option>
                {STAFF_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            )}

            <select
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
              value={deptFilter}
              onChange={e => setDeptFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map(d => <option key={d.department_id} value={String(d.department_id)}>{d.department_name}</option>)}
            </select>

            <select
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="on-duty">On Duty</option>
              <option value="off-duty">Off Duty</option>
              <option value="break">On Break</option>
            </select>

            <Button onClick={openAddStaffModal} className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto">
              <Plus size={14} className="mr-1" /> {isDoctorPage ? 'Add Doctor' : 'Add Staff Member'}
            </Button>
          </div>

          {/* Grid Cards of Staff */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDoctorsStaff.map(staff => {
              const dept = departments.find(d => String(d.department_id) === staff.department_id);
              return (
                <div
                  key={staff.doctor_id}
                  onClick={() => handleSelectStaff(staff)}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-cyan-500/40 hover:shadow-md transition-all duration-300 group cursor-pointer relative"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="h-12 w-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold text-sm shrink-0 border border-cyan-100">
                        {staff.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">{staff.name}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">{staff.doctor_id} • {staff.role}</p>
                      </div>
                    </div>

                    <Badge
                      variant={
                        staff.status === 'on-duty'
                          ? 'success'
                          : staff.status === 'break'
                            ? 'warning'
                            : 'secondary'
                      }
                      className="capitalize"
                    >
                      {staff.status.replace('-', ' ')}
                    </Badge>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2"><Building size={12} className="text-slate-400 shrink-0" /> <span className="font-medium text-slate-800">{dept?.department_name || 'Unassigned'}</span></p>
                    <p className="flex items-center gap-2"><Bookmark size={12} className="text-slate-400 shrink-0" /> <span>{staff.specialization || 'Clinical Generalist'}</span></p>
                    <p className="flex items-center gap-2"><Phone size={12} className="text-slate-400 shrink-0" /> <span>{staff.phone}</span></p>
                    <p className="flex items-center gap-2"><Mail size={12} className="text-slate-400 shrink-0" /> <span className="truncate">{staff.email}</span></p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock size={12} />
                      <span>{staff.shift}</span>
                    </div>

                    <div className="flex gap-1">
                      <button
                        onClick={(e) => openEditStaffModal(staff, e)}
                        className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                        title="Edit Details"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        onClick={(e) => requestStaffDelete(staff.doctor_id, e)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
                        title="Delete Profile"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredDoctorsStaff.length === 0 && (
              <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-200 rounded-2xl text-slate-400">
                <Search size={36} className="mx-auto text-slate-300 mb-2" />
                <p className="italic">No roster members match your filters.</p>
              </div>
            )}
          </div>
=======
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
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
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
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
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
                {filteredStaffList.map((staff) => {
                  const dept = departments.find((d) => d.department_id === staff.department_id);
                  return (
                    <tr
                      key={staff.id}
                      onClick={() => handleSelectStaff(staff)}
                      className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                    >
                      <td className="p-4 font-mono font-bold text-slate-500">{staff.staff_code}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {getInitials(staff.full_name)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors">
                              {staff.full_name}
                            </div>
                            <div className="text-[10px] text-slate-400">{staff.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700">
                          {ROLE_DISPLAY_NAMES[staff.role_name] || staff.role_name}
                        </Badge>
                      </td>
<<<<<<< HEAD
                      {DAYS.map(d => {
                        const isAvailable = staff.availability.includes(d);
                        return (
                          <td key={d} className="p-4 text-center">
                            <button
                              onClick={() => {
                                const newAvail = isAvailable
                                  ? staff.availability.filter(day => day !== d)
                                  : [...staff.availability, d];
                                setDoctorsAndStaff(prev => prev.map(s => s.doctor_id === staff.doctor_id ? { ...s, availability: newAvail } : s));
                              }}
                              className={`h-7 w-7 rounded-full inline-flex items-center justify-center border transition-all ${isAvailable
                                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-600 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-300 hover:border-slate-300'
                                }`}
                            >
                              {isAvailable ? <Check size={12} strokeWidth={3} /> : d[0]}
                            </button>
                          </td>
                        );
                      })}
                      <td className="p-4 text-center">
                        <select
                          value={staff.status}
                          onChange={(e) => {
                            const newStatus = e.target.value as any;
                            setDoctorsAndStaff(prev => prev.map(s => s.doctor_id === staff.doctor_id ? { ...s, status: newStatus } : s));
                          }}
                          className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
=======
                      <td className="p-4">
                        <div className="font-medium text-slate-800">{dept?.department_name || 'Unassigned'}</div>
                        <div className="text-[9px] text-slate-400">ID: {staff.department_id}</div>
                      </td>
                      <td className="p-4 text-slate-600">{staff.phone || '—'}</td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => handleToggleStatus(staff, e)}
                          disabled={!isAdmin}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                            staff.status === 1
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100/70'
                          } ${!isAdmin && 'cursor-not-allowed opacity-80'}`}
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${staff.status === 1 ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                          {staff.status === 1 ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleSelectStaff(staff)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-slate-50 rounded-lg transition"
                            title="View Details"
                          >
                            <User size={14} />
                          </button>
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
                    className={`capitalize px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                      staff.status === 1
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
                    <span>{staff.phone || '—'}</span>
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
      {!loading && filteredStaffList.length > 0 && (
        <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs text-slate-500">
          <div>
            Showing <span className="font-semibold text-slate-700">{((pagination.page - 1) * pagination.size) + 1}</span> to{' '}
            <span className="font-semibold text-slate-700">
              {Math.min(pagination.page * pagination.size, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-slate-700">{pagination.total}</span> members
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
              className="border-slate-200 text-slate-700 text-xs py-1"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.pages}
              onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
              className="border-slate-200 text-slate-700 text-xs py-1"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Profile Details Sliding Side Drawer */}
      <AnimatePresence>
        {selectedStaff && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setSelectedStaff(null)} />

<<<<<<< HEAD
            <motion.div initial={{ x: 450 }} animate={{ x: 0 }} exit={{ x: 450 }} className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-6 text-slate-800">

              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">Roster Profile</h3>
                <div className="flex gap-2">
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
                    onClick={() => requestStaffDelete(selectedStaff.doctor_id)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Remove
                  </Button>
                  <button onClick={() => setSelectedStaff(null)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition">
=======
            <motion.div
              initial={{ x: 450 }}
              animate={{ x: 0 }}
              exit={{ x: 450 }}
              className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-6 text-slate-800"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">Roster Profile</h3>
                <div className="flex gap-1.5">
                  {isAdmin && (
                    <>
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
                  <button
                    onClick={() => setSelectedStaff(null)}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                  >
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Bio Details */}
              <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
<<<<<<< HEAD
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center font-bold text-lg border border-slate-200 shadow-sm">
                  {selectedStaff.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
=======
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-lg border border-slate-200 shadow-xs">
                  {getInitials(selectedStaff.full_name)}
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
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

              {/* Department Assignment */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assignments</h4>
                <div className="space-y-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Department:</span>
                    <span className="font-semibold text-slate-800">
                      {departments.find((d) => d.department_id === selectedStaff.department_id)?.department_name || 'None Assigned'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Department ID:</span>
                    <span className="font-mono font-bold text-emerald-600">{selectedStaff.department_id}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Role:</span>
                    <span className="font-semibold text-slate-800">{ROLE_DISPLAY_NAMES[selectedStaff.role_name] || selectedStaff.role_name}</span>
                  </div>
                </div>
              </div>

<<<<<<< HEAD
              {/* Roster / Availability schedule */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5"><Calendar size={12} /> Weekly Roster Days</h4>
                <div className="grid grid-cols-7 gap-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  {DAYS.map(day => {
                    const isAvailable = selectedStaff.availability.includes(day);
                    return (
                      <div
                        key={day}
                        className={`py-2 text-center rounded-xl font-bold text-xs ${isAvailable
                          ? 'bg-cyan-500/10 text-cyan-600 border border-cyan-500/20'
                          : 'text-slate-400 bg-slate-100'
                          }`}
                      >
                        {day}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contact info card */}
=======
              {/* Contact Info */}
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Records</h4>
                <div className="space-y-2 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs">
                  <p className="flex items-center gap-2.5">
                    <Phone size={13} className="text-slate-400" />
                    <span className="font-semibold">{selectedStaff.phone || '—'}</span>
                  </p>
                  <p className="flex items-center gap-2.5">
                    <Mail size={13} className="text-slate-400" />
                    <span className="font-semibold truncate">{selectedStaff.email}</span>
                  </p>
                </div>
              </div>

              {/* System Audit */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Metadata</h4>
                <div className="space-y-2 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs text-slate-600">
                  <p className="flex justify-between">
                    <span>Registered On:</span>
                    <span>{new Date(selectedStaff.created_at).toLocaleString()}</span>
                  </p>
                  <p className="flex justify-between">
                    <span>Last Updated:</span>
                    <span>{new Date(selectedStaff.updated_at).toLocaleString()}</span>
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Add & Edit Staff */}
      <AnimatePresence>
        {showStaffModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
<<<<<<< HEAD

=======
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">
                  {staffModalMode === 'add' ? 'Add Roster Member' : 'Edit Roster Member'}
                </h3>
                <button
                  onClick={() => setShowStaffModal(false)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleStaffSubmit} className="space-y-4 pt-4 text-xs">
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
                    <label className="font-semibold text-slate-500">Staff Code</label>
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
                  <label className="font-semibold text-slate-500">Full Name</label>
                  <Input
                    placeholder="e.g. Clara Oswald"
                    value={staffForm.fullName}
                    onChange={(e) => setStaffForm((prev) => ({ ...prev, fullName: e.target.value }))}
                    className={`bg-slate-50 ${formErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.fullName && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.fullName}</p>}
                </div>

                {/* Phone & Email */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Phone (10 digits)</label>
                    <Input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={staffForm.phone}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setStaffForm((prev) => ({ ...prev, phone: cleaned }));
                      }}
                      className={`bg-slate-50 ${formErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                    />
                    {formErrors.phone && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.phone}</p>}
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Email Address</label>
                    <Input
                      type="email"
                      placeholder="e.g. name@gmail.com"
                      value={staffForm.email}
                      onChange={(e) => setStaffForm((prev) => ({ ...prev, email: e.target.value }))}
                      className={`bg-slate-50 ${formErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {formErrors.email && <p className="text-[10px] text-rose-600 font-medium mt-0.5">{formErrors.email}</p>}
                  </div>
                </div>

                {/* Department */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Department Assign</label>
                    <select
                      className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500"
                      value={staffForm.departmentId}
                      onChange={(e) => setStaffForm((prev) => ({ ...prev, departmentId: e.target.value }))}
                    >
                      {departments.map((dept) => (
                        <option key={dept.department_id} value={String(dept.department_id)}>
                          {dept.department_name} ({dept.department_id})
                        </option>
                      ))}
                    </select>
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

<<<<<<< HEAD
                {/* Status Assignment */}
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Roster Duty Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                    value={staffStatus}
                    onChange={e => setStaffStatus(e.target.value as any)}
                  >
                    <option value="on-duty">On Duty</option>
                    <option value="off-duty">Off Duty</option>
                    <option value="break">On Break</option>
                  </select>
                </div>

                {/* Availability Checklist */}
                <div className="space-y-2">
                  <label className="font-semibold text-slate-500">Availability Days</label>
                  <p className="text-[10px] text-slate-400">Tap a day to toggle — selected days are highlighted.</p>
                  <div className="grid grid-cols-7 gap-2">
                    {DAYS.map(day => {
                      const selected = staffAvailability.includes(day);
                      return (
                        <button
                          type="button"
                          key={day}
                          onClick={() => handleDayToggle(day)}
                          aria-pressed={selected}
                          className={`min-w-0 py-2.5 rounded-xl border text-[11px] font-bold transition-all duration-200 ${selected
                            ? 'bg-cyan-600 border-cyan-600 text-white shadow-md shadow-cyan-600/25 scale-[1.02]'
                            : 'bg-white border-slate-200 text-slate-500 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700'
                            }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

=======
>>>>>>> b392976df1f3f636461d6e99fda3eb306784e2c8
                {/* Submit footer */}
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button type="button" variant="outline" onClick={() => setShowStaffModal(false)} className="border-slate-200 text-slate-700">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5">
                    {submitting && <Loader2 size={12} className="animate-spin" />}
                    {staffModalMode === 'add' ? 'Confirm Addition' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Messages */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className={`fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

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
    </div>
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
