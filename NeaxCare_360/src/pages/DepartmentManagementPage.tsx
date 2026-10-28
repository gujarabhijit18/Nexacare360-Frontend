import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus, Search, Edit2, Trash2, Building, Shield, Loader2
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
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
import {
  listDepartmentsApi,
  getDepartmentByIdApi,
  createDepartmentApi,
  updateDepartmentApi,
  deleteDepartmentApi,
  getApiErrorMessage,
} from '@/api/api';
import type { Department, PaginatedDepartments } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


type DepartmentRow = Department & {
  department_code?: string;
  staff_linked?: number;
  clinician_count?: number;
};

function normalizeDepartmentRow(row: unknown): DepartmentRow {
  const r = (row ?? {}) as Record<string, unknown>;
  const departmentId = Number(r.department_id ?? r.id ?? 0);
  const staffLinkedRaw = r.staff_linked ?? r.clinician_count ?? r.clinicians_count;
  const staffLinked =
    staffLinkedRaw != null && staffLinkedRaw !== '' ? Number(staffLinkedRaw) : undefined;

  return {
    department_id: departmentId,
    department_name: String(r.department_name ?? r.name ?? '').trim(),
    department_code: r.department_code != null ? String(r.department_code) : undefined,
    created_at: r.created_at != null ? String(r.created_at) : undefined,
    updated_at: r.updated_at != null ? String(r.updated_at) : undefined,
    staff_linked: Number.isFinite(staffLinked) ? staffLinked : undefined,
  };
}

function unwrapDepartmentsPaginated(res: unknown): PaginatedDepartments & { items: DepartmentRow[] } {
  const root = res as { data?: unknown };
  const payload =
    root?.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as PaginatedDepartments)
      : (root as PaginatedDepartments);

  const itemsRaw = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(root?.data)
      ? (root.data as unknown[])
      : [];

  const items = itemsRaw
    .map((item) => normalizeDepartmentRow(item))
    .filter((dept) => dept.department_id > 0 && dept.department_name);

  const total = Number(payload?.total) || items.length;
  const size = Number(payload?.size) || 100;
  const pages = Number(payload?.pages) || Math.max(1, Math.ceil(total / size));

  return {
    items,
    total,
    page: Number(payload?.page) || 1,
    size,
    pages,
  };
}

async function fetchAllDepartmentsFromApi(): Promise<PaginatedDepartments & { items: DepartmentRow[] }> {
  const firstPage = unwrapDepartmentsPaginated(await listDepartmentsApi({ page: 1, size: 100 }));
  let items = [...firstPage.items];

  if (firstPage.pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: firstPage.pages - 1 }, (_, index) =>
        listDepartmentsApi({ page: index + 2, size: firstPage.size })
      )
    );
    items = [...items, ...rest.flatMap((res) => unwrapDepartmentsPaginated(res).items)];
  }

  const seen = new Set<number>();
  const deduped = items.filter((dept) => {
    if (seen.has(dept.department_id)) return false;
    seen.add(dept.department_id);
    return true;
  });

  return {
    ...firstPage,
    items: deduped,
    total: firstPage.total || deduped.length,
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

function getDepartmentCode(dept?: Partial<DepartmentRow> | null) {
  if (!dept) return '';
  return String(dept.department_code ?? dept.department_id ?? '').trim();
}

function getStaffLinkedCount(dept?: Partial<DepartmentRow> | null): number {
  if (!dept) return 0;
  if (typeof dept.staff_linked === 'number' && Number.isFinite(dept.staff_linked)) {
    return dept.staff_linked;
  }
  if (typeof dept.clinician_count === 'number' && Number.isFinite(dept.clinician_count)) {
    return dept.clinician_count;
  }
  return 0;
}


export function DepartmentManagementPage() {
  const { t } = useTranslation();
  const pageBg = 'bg-violet-50 dark:bg-neutral-950';
  const pageTitle = t('departmentManagementPage.header.title', 'Department Management');
  const pageSubtitle = t('departmentManagementPage.header.subtitle', 'Admin Portal • Manage hospital departments and clinical units');

  const [allDepartments, setAllDepartments] = useState<DepartmentRow[]>([]);
  const [departmentsTotal, setDepartmentsTotal] = useState(0);
  const [departmentCodes, setDepartmentCodes] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('department-code-map');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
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
  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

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
      const paginated = await fetchAllDepartmentsFromApi();
      setAllDepartments(paginated.items);
      setDepartmentsTotal(paginated.total || paginated.items.length);
      setPagination((p) => ({
        ...p,
        total: paginated.total || paginated.items.length,
      }));
    } catch (err) {
      setAllDepartments([]);
      const msg = getApiErrorMessage(err);
      if (msg.toLowerCase().includes('authenticated')) {
        toast.error(t('departmentManagementPage.toasts.loginRequired', 'Please log in to view departments.'));
      } else {
        showApiError(err);
      }
    } finally {
      setLoading(false);
    }
  }, [toast, t]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const getDisplayDepartmentCode = useCallback((dept?: Partial<DepartmentRow> | null) => {
    if (!dept) return '';
    const apiCode = dept.department_code;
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
        setDeptDetail(normalizeDepartmentRow(res.data));
      }
    } catch (err) {
      showApiError(err);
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
        const normalized = normalizeDepartmentRow(res.data);
        setEditingDeptId(normalized.department_id);
        setDeptIdInput(getDisplayDepartmentCode(normalized));
        setDeptNameInput(normalized.department_name);
      }
    } catch (err) {
      showApiError(err);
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
      toast.warning(t('departmentManagementPage.toasts.codeExists', 'Department Code already exists. Please use a unique code.'));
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
        showToast(res?.message ?? t('departmentManagementPage.toasts.createdSuccess', 'Department created successfully'), 'success');
      } else if (editingDeptId != null) {
        const res = await updateDepartmentApi(editingDeptId, {
          department_code: trimmedDeptCode,
          department_name: trimmedDeptName,
        } as any);
        saveDepartmentCode(editingDeptId, trimmedDeptCode);
        if (res?.data?.department_id != null) {
          saveDepartmentCode(res.data.department_id, trimmedDeptCode);
        }
        showToast(res?.message ?? t('departmentManagementPage.toasts.updatedSuccess', 'Department updated successfully'), 'success');
      }
      setShowDeptModal(false);
      await fetchDepartments();
    } catch (err) {
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const requestDeptDelete = (id: number) => {
    const deptRow = allDepartments.find((d) => d.department_id === id);
    const staffCount = getStaffLinkedCount(deptRow);
    if (staffCount > 0) {
      toast.warning(t('departmentManagementPage.toasts.cannotDeleteWithStaff', { count: staffCount, defaultValue: `Cannot delete department. There are currently ${staffCount} staff members assigned to it. Reassign them first.` }));
      return;
    }
    setDeleteConfirm({
      id,
      label: deptRow?.department_name ?? String(id),
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteDepartmentApi(deleteConfirm.id);
      showToast(res?.message ?? t('departmentManagementPage.toasts.deletedSuccess', 'Department deleted successfully'), 'success');
      if (selectedDeptId === deleteConfirm.id) {
        setSelectedDeptId(null);
        setDeptDetail(null);
      }
      await fetchDepartments();
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const selectedDept =
    deptDetail ?? allDepartments.find((d) => d.department_id === selectedDeptId) ?? null;

  const totalStaffLinked = allDepartments.reduce(
    (sum, d) => sum + getStaffLinkedCount(d),
    0
  );

  return (
    <ResponsiveLayout
      className={`min-h-full min-w-0 max-w-full space-y-4 sm:space-y-5 md:space-y-6 ${pageBg} text-neutral-800 dark:text-neutral-200 px-3 py-4 sm:px-4 sm:py-5 md:px-6 md:py-6`}
      fullWidth
      padding="none"
      fluid
    >
      <div className="mx-auto w-full min-w-0 max-w-[96rem] space-y-4 sm:space-y-5 md:space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3 sm:pb-4 min-w-0">
          <div className="min-w-0 flex-1">
            <PageHeader title={pageTitle} />
            <p className="text-neutral-500 dark:text-neutral-400 text-xs sm:text-sm mt-1 break-words leading-snug">
              {pageSubtitle}
            </p>
          </div>
          <div className="shrink-0 w-full sm:w-auto flex justify-start sm:justify-end sm:mr-[100px]">
            <RefreshButton
              onRefresh={fetchDepartments}
              loading={loading}
            />
          </div>
        </header>

        <BentoGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          <BentoCell className="min-w-0">
            <StatCard
              title={t('departmentManagementPage.kpi.totalDepartments', 'Total Departments')}
              value={departmentsTotal || allDepartments.length}
              icon={Building}
              color="purple"
              className="h-full"
            />
          </BentoCell>
          <BentoCell className="min-w-0">
            <StatCard
              title={t('departmentManagementPage.kpi.staffLinked', 'Staff Linked')}
              value={totalStaffLinked}
              icon={Shield}
              color="emerald"
              className="h-full"
            />
          </BentoCell>
        </BentoGrid>

        <div className="space-y-3 sm:space-y-4 min-w-0">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-sm flex flex-col sm:flex-row sm:flex-wrap sm:items-stretch gap-3 min-w-0">
            <div className="relative w-full min-w-0 flex-1 sm:min-w-[12rem]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" aria-hidden />
              <Input
                className="w-full min-w-0 pl-10 pr-3 h-10 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-sm"
                placeholder={t('departmentManagementPage.search.placeholder', 'Search by department code or name...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={t('departmentManagementPage.search.ariaLabel', 'Search departments')}
              />
            </div>
            <Button
              onClick={openAddDeptModal}
              className="w-full sm:w-auto shrink-0 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs sm:text-sm py-2.5 px-4 shadow-sm sm:ml-auto"
            >
              <Plus size={14} className="mr-1 shrink-0" aria-hidden /> {t('departmentManagementPage.actions.addDepartment', 'Add Department')}
            </Button>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl sm:rounded-2xl shadow-sm min-w-0 max-w-full overflow-hidden">
            <p className="sr-only">{t('departmentManagementPage.table.scrollHint', 'Department list table. Scroll horizontally on small screens to view all columns.')}</p>
            <div
              className="w-full max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]"
              role="region"
              aria-label={t('departmentManagementPage.table.tableAriaLabel', 'Departments table')}
              tabIndex={0}
            >
              <table className="w-full min-w-[40rem] md:min-w-[48rem] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] sm:text-[11px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                    <th className="p-2 sm:p-3 md:p-4 whitespace-nowrap">{t('departmentManagementPage.table.srNo', 'Sr No')}</th>
                    <th className="p-2 sm:p-3 md:p-4 min-w-[6rem]">{t('departmentManagementPage.table.departmentCode', 'Department Code')}</th>
                    <th className="p-2 sm:p-3 md:p-4 min-w-[7rem]">{t('departmentManagementPage.table.departmentName', 'Department Name')}</th>
                    <th className="p-2 sm:p-3 md:p-4 min-w-[8.5rem]">{t('departmentManagementPage.table.createdAt', 'Created At')}</th>
                    <th className="p-2 sm:p-3 md:p-4 min-w-[8.5rem]">{t('departmentManagementPage.table.updatedAt', 'Updated At')}</th>
                    <th className="p-2 sm:p-3 md:p-4 whitespace-nowrap">{t('departmentManagementPage.table.clinicianCount', 'Clinician Count')}</th>
                    <th className="p-2 sm:p-3 md:p-4 text-right sticky right-0 z-[1] bg-neutral-50 dark:bg-neutral-800 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.35)] min-w-[7rem]">
                      {t('departmentManagementPage.table.actions', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-[11px] sm:text-xs text-neutral-700 dark:text-neutral-300">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-neutral-400 dark:text-neutral-500">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin" /> {t('departmentManagementPage.table.loading', 'Loading departments...')}
                        </span>
                      </td>
                    </tr>
                  ) : paginatedDepartments.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-neutral-400 dark:text-neutral-500 italic">
                        {debouncedSearch.trim()
                          ? t('departmentManagementPage.table.noMatch', 'No departments match your search.')
                          : t('departmentManagementPage.table.noFound', 'No departments found.')}
                      </td>
                    </tr>
                  ) : (
                    paginatedDepartments.items.map((dept, index) => {
                      const staffCount = getStaffLinkedCount(dept);
                      const serialNumber = (paginatedDepartments.page - 1) * pagination.size + index + 1;
                      return (
                        <tr
                          key={dept.department_id}
                          className="group hover:bg-neutral-50/50 transition-colors cursor-pointer"
                          onClick={() => openViewDept(dept)}
                        >
                          <td className="p-2 sm:p-3 md:p-4 font-semibold text-neutral-700 dark:text-neutral-300 whitespace-nowrap tabular-nums">{serialNumber}</td>
                          <td className="p-2 sm:p-3 md:p-4 font-mono text-cyan-600 dark:text-cyan-400 font-bold break-all max-w-[10rem] sm:max-w-none">
                            {getDisplayDepartmentCode(dept)}
                          </td>
                          <td className="p-2 sm:p-3 md:p-4 font-semibold text-neutral-900 dark:text-neutral-100 min-w-0 max-w-[12rem] sm:max-w-[16rem]">
                            <ExpandableText text={dept.department_name} maxLength={25} />
                          </td>
                          <td className="p-2 sm:p-3 md:p-4 text-neutral-500 dark:text-neutral-400 break-words min-w-[8rem]">{formatDateTime(dept.created_at)}</td>
                          <td className="p-2 sm:p-3 md:p-4 text-neutral-500 dark:text-neutral-400 break-words min-w-[8rem]">{formatDateTime(dept.updated_at)}</td>
                          <td className="p-2 sm:p-3 md:p-4 whitespace-nowrap">
                            <Badge variant="secondary" className="px-2 py-0.5 text-[10px] sm:text-xs max-w-full truncate">
                              {t('departmentManagementPage.table.cliniciansBadge', { count: staffCount, defaultValue: `${staffCount} Clinicians` })}
                            </Badge>
                          </td>
                          <td className="p-2 sm:p-3 md:p-4 text-right sticky right-0 z-[1] bg-white dark:bg-neutral-900 group-hover:bg-neutral-50/50 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.2)]">
                            <div className="flex justify-end flex-wrap gap-1 sm:gap-1.5">
                              <span onClick={(e) => e.stopPropagation()}>
                                <ViewActionButton
                                  onClick={() => openViewDept(dept)}
                                  title={t('departmentManagementPage.actions.viewDepartment', 'View Department')}
                                  size={13}
                                />
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditDeptModal(dept);
                                }}
                                className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition"
                                title={t('departmentManagementPage.actions.editDepartment', 'Edit Department')}
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestDeptDelete(dept.department_id);
                                }}
                                className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition"
                                title={t('departmentManagementPage.actions.deleteDepartment', 'Delete Department')}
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
            {!loading && paginatedDepartments.pages > 1 && (
              <Pagination
                page={paginatedDepartments.page}
                totalPages={paginatedDepartments.pages}
                totalItems={paginatedDepartments.total}
                pageSize={pagination.size}
                onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
                onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
                className="min-w-0"
              />
            )}
          </div>
        </div>

        <Sheet open={selectedDeptId != null} onOpenChange={(open) => { if (!open) { setSelectedDeptId(null); setDeptDetail(null); } }}>
          <SheetContent className="max-w-[min(32rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
            <SheetHeader className="flex-col items-stretch gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
              <SheetTitle className="min-w-0 text-base sm:text-lg break-words pr-2">{t('departmentManagementPage.drawer.title', 'Department Details')}</SheetTitle>
              <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto shrink-0">
                {selectedDept && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDeptModal(selectedDept)}
                      className="border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex-1 sm:flex-none min-w-0"
                    >
                      <Edit2 size={12} className="mr-1 shrink-0" /> {t('departmentManagementPage.actions.edit', 'Edit')}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => requestDeptDelete(selectedDept.department_id)}
                      className="bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex-1 sm:flex-none min-w-0"
                    >
                      <Trash2 size={12} className="mr-1 shrink-0" /> {t('departmentManagementPage.actions.delete', 'Delete')}
                    </Button>
                  </>
                )}
                <SheetCloseButton />
              </div>
            </SheetHeader>

            <SheetBody className="px-4 sm:px-6 min-w-0">
              {drawerLoading ? (
                <div className="flex justify-center py-12 gap-2 text-neutral-400 dark:text-neutral-500">
                  <Loader2 className="animate-spin" size={20} />
                  <span className="text-sm">{t('departmentManagementPage.drawer.loading', 'Loading department...')}</span>
                </div>
              ) : selectedDept ? (
                <DetailViewBody showClose={false}>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-neutral-50 dark:bg-neutral-800 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-100 dark:border-neutral-800 min-w-0">
                    <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center border border-neutral-200 dark:border-neutral-800 shadow-sm shrink-0 self-start">
                      <Building size={24} className="w-6 h-6" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight break-words">
                        {selectedDept.department_name}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-neutral-400 dark:text-neutral-500 mt-1 font-mono break-all">
                        {t('departmentManagementPage.drawer.codePrefix', 'Department Code: ')}{getDisplayDepartmentCode(selectedDept)}
                      </p>
                    </div>
                  </div>

                  <DetailViewGrid>
                    <DetailViewField label={t('departmentManagementPage.drawer.departmentCode', 'Department Code')} value={getDisplayDepartmentCode(selectedDept)} variant="highlight" />
                    <DetailViewField label={t('departmentManagementPage.drawer.departmentName', 'Department Name')} value={selectedDept.department_name} />
                    <DetailViewField label={t('departmentManagementPage.drawer.createdAt', 'Created At')} value={formatDetailDate(selectedDept.created_at)} variant="mono" />
                    <DetailViewField label={t('departmentManagementPage.drawer.updatedAt', 'Updated At')} value={formatDetailDate(selectedDept.updated_at)} variant="mono" />
                    <DetailViewField
                      label={t('departmentManagementPage.drawer.linkedClinicians', 'Linked Clinicians')}
                      value={
                        getStaffLinkedCount(selectedDept as DepartmentRow) === 0
                          ? t('departmentManagementPage.drawer.noStaffAssigned', 'No Staff Assigned')
                          : t('departmentManagementPage.drawer.staffCount', { count: getStaffLinkedCount(selectedDept as DepartmentRow), defaultValue: `${getStaffLinkedCount(selectedDept as DepartmentRow)} staff` })
                      }
                      fullWidth
                    />
                  </DetailViewGrid>
                </DetailViewBody>
              ) : null}
            </SheetBody>
          </SheetContent>
        </Sheet>

        <Sheet open={showDeptModal} onOpenChange={(open) => { if (!open) setShowDeptModal(false); }}>
          <SheetContent className="max-w-[min(28rem,calc(100vw-0.75rem))] sm:max-w-md">
            <SheetHeader className="flex-row items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
              <SheetTitle className="min-w-0 text-base sm:text-lg break-words pr-2">
                {deptModalMode === 'add' ? t('departmentManagementPage.form.addTitle', 'Add Department') : t('departmentManagementPage.form.editTitle', 'Edit Department')}
              </SheetTitle>
              <SheetCloseButton />
            </SheetHeader>

            <SheetBody className="px-4 sm:px-6">
              <form onSubmit={handleDeptSubmit} className="space-y-4 min-w-0">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    {t('departmentManagementPage.form.departmentCode', 'Department Code')}
                  </label>
                  <Input
                    placeholder={t('departmentManagementPage.form.departmentCodePlaceholder', 'e.g. DEP-108')}
                    value={deptIdInput}
                    onChange={(e) => setDeptIdInput(e.target.value)}
                    className="w-full min-w-0 h-10 text-xs sm:text-sm font-medium bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus-visible:ring-cyan-500/40"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    {t('departmentManagementPage.form.departmentName', 'Department Name')}
                  </label>
                  <Input
                    placeholder={t('departmentManagementPage.form.departmentNamePlaceholder', 'e.g. Oncology, Nephrology...')}
                    value={deptNameInput}
                    onChange={(e) => setDeptNameInput(e.target.value)}
                    maxLength={15}
                    className="w-full min-w-0 h-10 text-xs sm:text-sm font-medium bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus-visible:ring-cyan-500/40 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:dark:bg-neutral-800 disabled:text-neutral-500 disabled:dark:text-neutral-400 disabled:opacity-100"
                    required
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 sm:pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowDeptModal(false)}
                    className="w-full sm:w-auto border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    {t('departmentManagementPage.actions.cancel', 'Cancel')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    {submitting ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 size={14} className="animate-spin" />
                        {t('departmentManagementPage.actions.saving', 'Saving...')}
                      </span>
                    ) : deptModalMode === 'add' ? (
                      t('departmentManagementPage.actions.create', 'Create')
                    ) : (
                      t('departmentManagementPage.actions.saveChanges', 'Save Changes')
                    )}
                  </Button>
                </div>
              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>

        <ConfirmDeleteDialog
          open={deleteConfirm !== null}
          title={t('departmentManagementPage.deleteModal.title', 'Delete department?')}
          description={t('departmentManagementPage.deleteModal.description', 'This will permanently remove the department from your hospital directory. This action cannot be undone.')}
          itemLabel={deleteConfirm?.label}
          confirmLabel={t('departmentManagementPage.deleteModal.confirmLabel', 'Delete department')}
          onConfirm={executeConfirmedDelete}
          onCancel={() => setDeleteConfirm(null)}
        />
      </div>
    </ResponsiveLayout>
  );
}
