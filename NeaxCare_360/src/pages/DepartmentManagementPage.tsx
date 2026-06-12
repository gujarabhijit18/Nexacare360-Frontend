import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, X, Edit2, Trash2, Building, Shield, Loader2, Eye,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  listDepartmentsApi,
  getDepartmentByIdApi,
  createDepartmentApi,
  updateDepartmentApi,
  deleteDepartmentApi,
  getApiErrorMessage,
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

function getStaffCountForDepartment(departmentId: number): number {
  try {
    const local = localStorage.getItem('nexacare_local_doctors_staff');
    if (!local) return 0;
    const staff = JSON.parse(local) as { department_id: string }[];
    return staff.filter((s) => s.department_id === String(departmentId)).length;
  } catch {
    return 0;
  }
}

export function DepartmentManagementPage() {
  const pageBg = 'bg-violet-50';
  const pageTitle = 'Department Management';
  const pageSubtitle = 'Admin Portal • Manage hospital departments and clinical units';

  const [departments, setDepartments] = useState<Department[]>([]);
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
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch]);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listDepartmentsApi({
        page: pagination.page,
        size: pagination.size,
      });
      const paginated = unwrapDepartmentsPaginated(res);
      setDepartments(paginated.items);
      setPagination((p) => ({
        ...p,
        total: paginated.total,
        pages: paginated.pages,
        page: paginated.page,
        size: paginated.size,
      }));
    } catch (err) {
      setDepartments([]);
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
  }, [pagination.page, pagination.size, showToast]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const filteredDepartments = departments.filter((dept) => {
    if (!debouncedSearch.trim()) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      dept.department_name.toLowerCase().includes(q) ||
      String(dept.department_id).includes(q)
    );
  });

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
    setDeptIdInput(`DEP-${101 + departments.length}`);
    setDeptNameInput('');
    setShowDeptModal(true);
  };

  const openEditDeptModal = async (dept: Department) => {
    setDeptModalMode('edit');
    setEditingDeptId(dept.department_id);
    setDeptIdInput(String(dept.department_id));
    setDeptNameInput(dept.department_name);
    setShowDeptModal(true);

    try {
      const res = await getDepartmentByIdApi(dept.department_id);
      if (res?.data) {
        setEditingDeptId(res.data.department_id);
        setDeptIdInput(String(res.data.department_id));
        setDeptNameInput(res.data.department_name);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptNameInput || !deptIdInput) return;

    if (deptModalMode === 'add') {
      if (departments.some((d) => String(d.department_id).toLowerCase() === deptIdInput.toLowerCase())) {
        alert('Department ID already exists. Please use a unique ID.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (deptModalMode === 'add') {
        const res = await createDepartmentApi({ department_name: deptNameInput.trim() });
        showToast(res?.message ?? 'Department created successfully', 'success');
      } else if (editingDeptId != null) {
        const res = await updateDepartmentApi(editingDeptId, {
          department_name: deptNameInput.trim(),
        });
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
    const dept = departments.find((d) => d.department_id === id);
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
    deptDetail ?? departments.find((d) => d.department_id === selectedDeptId) ?? null;

  const totalStaffLinked = departments.reduce(
    (sum, d) => sum + getStaffCountForDepartment(d.department_id),
    0
  );

  return (
    <div className={`min-h-full space-y-6 ${pageBg} p-4 md:p-6 text-slate-800`}>
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">{pageSubtitle}</p>
        </div>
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
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{pagination.total}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-cyan-50 text-cyan-600 rounded-xl">
              <Building size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                On This Page
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{departments.length}</h3>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                placeholder="Search by department ID or name..."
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
                  <th className="p-4">Dept ID (PK)</th>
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
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={16} className="animate-spin" /> Loading departments...
                      </span>
                    </td>
                  </tr>
                ) : filteredDepartments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                      {debouncedSearch.trim()
                        ? 'No departments match your search.'
                        : 'No departments found.'}
                    </td>
                  </tr>
                ) : (
                  filteredDepartments.map((dept) => {
                    const staffCount = getStaffCountForDepartment(dept.department_id);
                    return (
                      <tr
                        key={dept.department_id}
                        className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                        onClick={() => openViewDept(dept)}
                      >
                        <td className="p-4 font-mono text-cyan-600 font-bold">{dept.department_id}</td>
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
          </div>

          {!loading && pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))
                }
                className="border-slate-200 text-xs"
              >
                Previous
              </Button>
              <span className="text-xs text-slate-500 font-medium">
                Page {pagination.page} of {pagination.pages} ({pagination.total} total)
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() =>
                  setPagination((p) => ({
                    ...p,
                    page: Math.min(p.pages, p.page + 1),
                  }))
                }
                className="border-slate-200 text-xs"
              >
                Next
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#5B2D6E]/10 to-cyan-500/10 border border-[#5B2D6E]/20 p-5 rounded-2xl">
            <h4 className="font-bold text-sm text-[#5B2D6E] flex items-center gap-1.5">
              <Shield size={16} /> Relational Integrity Safeguard
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed mt-2">
              NexaCare 360 enforces active relational mapping. You cannot delete an active clinical
              department if staff roster members are currently linked as foreign keys (FK) to it.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">PK: department_id</Badge>
              <Badge variant="secondary">FK: doctor_id &rarr; department_id</Badge>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
            <h4 className="font-bold text-sm text-slate-900 mb-3">Roster Distribution</h4>
            <div className="space-y-3">
              {departments.map((d) => {
                const count = getStaffCountForDepartment(d.department_id);
                const percent = totalStaffLinked
                  ? Math.round((count / totalStaffLinked) * 100)
                  : 0;
                return (
                  <div key={d.department_id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">{d.department_name}</span>
                      <span className="text-slate-400">
                        {count} ({percent}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-cyan-500 h-full rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {departments.length === 0 && (
                <p className="text-xs text-slate-400 italic">No departments to display.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedDeptId != null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex justify-end"
          >
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => {
                setSelectedDeptId(null);
                setDeptDetail(null);
              }}
            />
            <motion.div
              initial={{ x: 450 }}
              animate={{ x: 0 }}
              exit={{ x: 450 }}
              className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-6 text-slate-800"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">Department Details</h3>
                <div className="flex gap-2">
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
                  <button
                    onClick={() => {
                      setSelectedDeptId(null);
                      setDeptDetail(null);
                    }}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {drawerLoading ? (
                <div className="flex justify-center py-12 gap-2 text-slate-400">
                  <Loader2 className="animate-spin" size={20} />
                  <span className="text-sm">Loading department...</span>
                </div>
              ) : selectedDept ? (
                <>
                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center border border-slate-200 shadow-sm">
                      <Building size={24} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 leading-tight">
                        {selectedDept.department_name}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono">
                        ID: {selectedDept.department_id}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Department Information
                    </h4>
                    <div className="space-y-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Department ID (PK):</span>
                        <span className="font-mono font-bold text-cyan-600">
                          {selectedDept.department_id}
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
                        <Badge variant="secondary">
                          {getStaffCountForDepartment(selectedDept.department_id)} staff
                        </Badge>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showDeptModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl p-6"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">
                  {deptModalMode === 'add' ? 'Add Department' : 'Edit Department'}
                </h3>
                <button
                  onClick={() => setShowDeptModal(false)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleDeptSubmit} className="space-y-4 pt-4 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">
                    Department ID (department_id PK)
                  </label>
                  <Input
                    placeholder="e.g. DEP-108"
                    value={deptIdInput}
                    onChange={(e) => setDeptIdInput(e.target.value)}
                    disabled={deptModalMode === 'edit'}
                    className="bg-slate-50 border-slate-200 font-mono"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Department Name</label>
                  <Input
                    placeholder="e.g. Oncology, Nephrology..."
                    value={deptNameInput}
                    onChange={(e) => setDeptNameInput(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowDeptModal(false)}
                    className="border-slate-200 text-slate-700"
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className={`fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${
              toast.type === 'success'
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
    </div>
  );
}
