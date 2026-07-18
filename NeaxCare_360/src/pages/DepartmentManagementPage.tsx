import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, X, Edit2, Trash2, Building, Shield, Loader2, Eye, RefreshCw
} from 'lucide-react';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Badge } from '@/components/ui/badge';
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
import { Pagination } from '@/components/ui/Pagination';
import {
  listDepartmentsApi,
  getDepartmentByIdApi,
  createDepartmentApi,
  updateDepartmentApi,
  deleteDepartmentApi,
  getApiErrorMessage,
  listDoctorsApi,
  listStaffApi,
} from '@/api/api';
import type { Department, PaginatedDepartments } from '@/api/api';

function unwrapDepartmentsPaginated(res: { data?: PaginatedDepartments }): PaginatedDepartments {
  const data = res?.data;
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    size: data?.size ?? 20,
    pages: data?.pages ?? 1,
  };
}

function formatDateTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getDepartmentCode(dept?: Partial<Department> | null) {
  if (!dept) return '';
  const departmentCode = (dept as Department & { department_code?: string }).department_code;
  return String(departmentCode ?? dept.department_id ?? '').trim();
}


export function DepartmentManagementPage() {
  const pageBg = 'bg-violet-50';
  const pageTitle = 'Department Management';
  const pageSubtitle = 'Admin Portal • Manage hospital departments and clinical units';

  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const [departmentCodes, setDepartmentCodes] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('department-code-map');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [allDoctors, setAllDoctors] = useState<any[]>([]);
  const [allStaff, setAllStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const [showDeptModal, setShowDeptModal] = useState(false);
  const [deptModalMode, setDeptModalMode] = useState<'add' | 'edit'>('add');
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null);
  const [deptIdInput, setDeptIdInput] = useState('');
  const [deptNameInput, setDeptNameInput] = useState('');

  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [deptDetail, setDeptDetail] = useState<Department | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: number;
    label: string;
  } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('department-code-map', JSON.stringify(departmentCodes));
  }, [departmentCodes]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch]);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const [res, docsRes, staffRes] = await Promise.all([
        listDepartmentsApi({
          page: 1,
          size: 1000,
        }),
        listDoctorsApi({ size: 999 }).catch(() => null),
        listStaffApi({ size: 999 }).catch(() => null),
      ]);

      const paginated = unwrapDepartmentsPaginated(res);
      setAllDepartments(paginated.items);
      setPagination((p) => ({
        ...p,
        total: paginated.total || paginated.items.length,
      }));

      const docs = docsRes?.data?.items || docsRes?.data || [];
      const staff = staffRes?.data?.items || staffRes?.data || [];
      setAllDoctors(Array.isArray(docs) ? docs : []);
      setAllStaff(Array.isArray(staff) ? staff : []);
    } catch (err) {
      setAllDepartments([]);
      const msg = getApiErrorMessage(err);
      showToast(
        msg.toLowerCase().includes('authenticated')
          ? 'Please log in to view departments.'
          : msg,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const getDisplayDepartmentCode = useCallback((dept?: Partial<Department> | null) => {
    if (!dept) return '';
    const apiCode = (dept as Department & { department_code?: string }).department_code;
    const mappedCode =
      dept.department_id != null ? departmentCodes[String(dept.department_id)] : undefined;
    return String(apiCode ?? mappedCode ?? getDepartmentCode(dept)).trim();
  }, [departmentCodes]);

  const saveDepartmentCode = useCallback((departmentId: number | string, code: string) => {
    const normalizedCode = code.trim();
    if (!normalizedCode) return;
    setDepartmentCodes((prev) => ({
      ...prev,
      [String(departmentId)]: normalizedCode,
    }));
  }, []);

  const filteredDepartments = useMemo(() => {
    if (!debouncedSearch.trim()) return allDepartments;
    const q = debouncedSearch.toLowerCase().trim();
    return allDepartments.filter(
      (dept) =>
        dept.department_name.toLowerCase().includes(q) ||
        getDisplayDepartmentCode(dept).toLowerCase().includes(q)
    );
  }, [allDepartments, debouncedSearch, getDisplayDepartmentCode]);

  const paginatedDepartments = useMemo(() => {
    const total = filteredDepartments.length;
    const pages = Math.max(1, Math.ceil(total / pagination.size));
    const page = Math.min(pagination.page, pages);
    const startIdx = (page - 1) * pagination.size;
    return {
      items: filteredDepartments.slice(startIdx, startIdx + pagination.size),
      total,
      pages,
      page,
    };
  }, [filteredDepartments, pagination.page, pagination.size]);

  const openViewDept = async (dept: Department) => {
    setSelectedDeptId(dept.department_id);
    setDeptDetail(dept);
    setDrawerLoading(true);
    try {
      const res = await getDepartmentByIdApi(dept.department_id);
      if (res?.data) {
        setDeptDetail(res.data);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setDrawerLoading(false);
    }
  };

  const openAddDeptModal = () => {
    setDeptModalMode('add');
    setEditingDeptId(null);
    setDeptIdInput(`DEP-${101 + allDepartments.length}`);
    setDeptNameInput('');
    setShowDeptModal(true);
  };

  const openEditDeptModal = async (dept: Department) => {
    setDeptModalMode('edit');
    setEditingDeptId(dept.department_id);
    setDeptIdInput(getDisplayDepartmentCode(dept));
    setDeptNameInput(dept.department_name);
    setShowDeptModal(true);

    try {
      const res = await getDepartmentByIdApi(dept.department_id);
      if (res?.data) {
        setEditingDeptId(res.data.department_id);
        setDeptIdInput(getDisplayDepartmentCode(res.data));
        setDeptNameInput(res.data.department_name);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptNameInput || !deptIdInput) return;

    const trimmedDeptCode = deptIdInput.trim();
    const trimmedDeptName = deptNameInput.trim();
    const normalizedCurrentCode = trimmedDeptCode.toLowerCase();

    if (
      allDepartments.some(
        (d) =>
          getDisplayDepartmentCode(d).toLowerCase() === normalizedCurrentCode &&
          (deptModalMode === 'add' || d.department_id !== editingDeptId)
      )
    ) {
      alert('Department Code already exists. Please use a unique code.');
      return;
    }

    setSubmitting(true);
    try {
      if (deptModalMode === 'add') {
        const res = await createDepartmentApi({
          department_code: trimmedDeptCode,
          department_name: trimmedDeptName,
        } as any);
        if (res?.data?.department_id != null) {
          saveDepartmentCode(res.data.department_id, trimmedDeptCode);
        }
        showToast(res?.message ?? 'Department created successfully', 'success');
      } else if (editingDeptId != null) {
        const res = await updateDepartmentApi(editingDeptId, {
          department_code: trimmedDeptCode,
          department_name: trimmedDeptName,
        } as any);
        saveDepartmentCode(editingDeptId, trimmedDeptCode);
        if (res?.data?.department_id != null) {
          saveDepartmentCode(res.data.department_id, trimmedDeptCode);
        }
        showToast(res?.message ?? 'Department updated successfully', 'success');
      }
      setShowDeptModal(false);
      await fetchDepartments();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const requestDeptDelete = (id: number) => {
    const staffCount = getStaffCountForDepartment(id);
    if (staffCount > 0) {
      alert(`Cannot delete department. There are currently ${staffCount} staff members assigned to it. Reassign them first.`);
      return;
    }
    const dept = allDepartments.find((d) => d.department_id === id);
    setDeleteConfirm({
      id,
      label: dept?.department_name ?? String(id),
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteDepartmentApi(deleteConfirm.id);
      showToast(res?.message ?? 'Department deleted successfully', 'success');
      if (selectedDeptId === deleteConfirm.id) {
        setSelectedDeptId(null);
        setDeptDetail(null);
      }
      await fetchDepartments();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  const selectedDept =
    deptDetail ?? allDepartments.find((d) => d.department_id === selectedDeptId) ?? null;

  const getStaffCountForDepartment = useCallback((departmentId: number): number => {
    const dept = allDepartments.find((d) => d.department_id === departmentId);
    const deptName = dept?.department_name || '';

    const docCount = allDoctors.filter((d) => {
      const dDeptId = (d as any).department_id;
      const dDeptName = d.department;
      return (
        (dDeptId != null && Number(dDeptId) === departmentId) ||
        (dDeptName && String(dDeptName).toLowerCase() === deptName.toLowerCase())
      );
    }).length;

    const staffCount = allStaff.filter((s) => {
      const sDeptId = (s as any).department_id;
      const sDeptName = s.department;
      return (
        (sDeptId != null && Number(sDeptId) === departmentId) ||
        (sDeptName && String(sDeptName).toLowerCase() === deptName.toLowerCase())
      );
    }).length;

    return docCount + staffCount;
  }, [allDepartments, allDoctors, allStaff]);

  const totalStaffLinked = allDepartments.reduce(
    (sum, d) => sum + getStaffCountForDepartment(d.department_id),
    0
  );

  return (
    <ResponsiveLayout className={`min-h-full space-y-6 ${pageBg} text-slate-800 p-4 md:p-6`} fullWidth padding="none">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">{pageSubtitle}</p>
        </div>
        <button
          onClick={fetchDepartments}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <BentoGrid>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <Building size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Total Departments
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{allDepartments.length}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Shield size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Staff Linked
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalStaffLinked}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      <div className="space-y-4">
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
              placeholder="Search by department code or name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            onClick={openAddDeptModal}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto"
          >
            <Plus size={14} className="mr-1" /> Add Department
          </Button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <th className="p-4">Sr No</th>
                <th className="p-4">Department Code</th>
                <th className="p-4">Department Name</th>
                <th className="p-4">Created At</th>
                <th className="p-4">Updated At</th>
                <th className="p-4">Clinician Count</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" /> Loading departments...
                    </span>
                  </td>
                </tr>
              ) : paginatedDepartments.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                    {debouncedSearch.trim()
                      ? 'No departments match your search.'
                      : 'No departments found.'}
                  </td>
                </tr>
              ) : (
                paginatedDepartments.items.map((dept, index) => {
                  const staffCount = getStaffCountForDepartment(dept.department_id);
                  const serialNumber = (paginatedDepartments.page - 1) * pagination.size + index + 1;
                  return (
                    <tr
                      key={dept.department_id}
                      className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                      onClick={() => openViewDept(dept)}
                    >
                      <td className="p-4 font-semibold text-slate-700">{serialNumber}</td>
                      <td className="p-4 font-mono text-cyan-600 font-bold">{getDisplayDepartmentCode(dept)}</td>
                      <td className="p-4 font-semibold text-slate-900">{dept.department_name}</td>
                      <td className="p-4 text-slate-500">{formatDateTime(dept.created_at)}</td>
                      <td className="p-4 text-slate-500">{formatDateTime(dept.updated_at)}</td>
                      <td className="p-4">
                        <Badge variant="secondary" className="px-2 py-0.5">
                          {staffCount} Clinicians
                        </Badge>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openViewDept(dept);
                            }}
                            className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-100 rounded-lg transition"
                            title="View Department"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditDeptModal(dept);
                            }}
                            className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-100 rounded-lg transition"
                            title="Edit Department"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDeptDelete(dept.department_id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition"
                            title="Delete Department"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          {!loading && paginatedDepartments.pages > 1 && (
            <Pagination
              page={paginatedDepartments.page}
              totalPages={paginatedDepartments.pages}
              totalItems={paginatedDepartments.total}
              pageSize={pagination.size}
              onPageChange={(nextPage) =>
                setPagination((p) => ({ ...p, page: nextPage }))
              }
            />
          )}
        </div>
      </div>

      <Sheet open={selectedDeptId != null} onOpenChange={(open) => { if (!open) { setSelectedDeptId(null); setDeptDetail(null); } }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Department Details</SheetTitle>
            <div className="flex items-center gap-2">
              {selectedDept && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditDeptModal(selectedDept)}
                    className="border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestDeptDelete(selectedDept.department_id)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>

          <SheetBody>
            {drawerLoading ? (
              <div className="flex justify-center py-12 gap-2 text-slate-400">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-sm">Loading department...</span>
              </div>
            ) : selectedDept ? (
              <div className="flex flex-col gap-6 text-slate-800">
                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center border border-slate-200 shadow-sm">
                    <Building size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-tight">
                      {selectedDept.department_name}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-mono">
                      Department Code: {getDisplayDepartmentCode(selectedDept)}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Department Information
                  </h4>
                  <div className="space-y-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Department Code:</span>
                      <span className="font-mono font-bold text-cyan-600">
                        {getDisplayDepartmentCode(selectedDept)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Department Name:</span>
                      <span className="font-semibold text-slate-800">
                        {selectedDept.department_name}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Created At:</span>
                      <span className="font-semibold text-slate-800">
                        {formatDateTime(selectedDept.created_at)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Updated At:</span>
                      <span className="font-semibold text-slate-800">
                        {formatDateTime(selectedDept.updated_at)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Linked Clinicians:</span>
                      {getStaffCountForDepartment(selectedDept.department_id) === 0 ? (
                        <span className="text-xs font-semibold text-slate-400 italic">
                          No Staff Assigned
                        </span>
                      ) : (
                        <Badge variant="secondary">
                          {getStaffCountForDepartment(selectedDept.department_id)} staff
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Sheet open={showDeptModal} onOpenChange={(open) => { if (!open) setShowDeptModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {deptModalMode === 'add' ? 'Add Department' : 'Edit Department'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form onSubmit={handleDeptSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-500">
                  Department Code
                </label>
                <Input
                  placeholder="e.g. DEP-108"
                  value={deptIdInput}
                  onChange={(e) => setDeptIdInput(e.target.value)}
                  className="h-10 text-xs font-medium bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus-visible:ring-cyan-500/40"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-500">
                  Department Name
                </label>
                <Input
                  placeholder="e.g. Oncology, Nephrology..."
                  value={deptNameInput}
                  onChange={(e) => setDeptNameInput(e.target.value)}
                  maxLength={15}
                  className="h-10 text-xs font-medium bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus-visible:ring-cyan-500/40 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:opacity-100"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowDeptModal(false)}
                  className="border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 size={14} className="animate-spin" />
                      Saving...
                    </span>
                  ) : deptModalMode === 'add' ? (
                    'Create'
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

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

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete department?"
        description="This will permanently remove the department from your hospital directory. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete department"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </ResponsiveLayout>
  );
}
