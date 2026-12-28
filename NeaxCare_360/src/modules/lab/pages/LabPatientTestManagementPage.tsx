/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search, Plus, Trash2, Edit, FlaskConical, Sparkles, Loader2
} from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  listLabTestsApi, hasApiAccessToken, createLabTestApi,
  listDepartmentsApi, listDoctorsApi, getAvailableDoctorsApi, listPublicDoctorsApi,
  updateLabTestApi, deleteLabTestApi, getLabTestByIdApi, clearApiCache
} from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetCloseButton } from '@/components/ui/sheet';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import type { LabTest } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { normalizeAppLanguage } from '@/i18n';

const extractLabTestItems = (res: any): LabTest[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  const nested = res.data;
  if (Array.isArray(nested)) return nested;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(nested?.data)) return nested.data;
  if (Array.isArray(nested?.data?.items)) return nested.data.items;
  if (Array.isArray(res.items)) return res.items;
  return [];
};

const extractListMeta = (res: any): { total: number; pages: number } => {
  const nested = res?.data ?? res ?? {};
  const total = Number(nested.total ?? res?.total ?? 0) || 0;
  const size = Number(nested.size ?? res?.size ?? 0) || 0;
  const pages = Number(nested.pages ?? res?.pages ?? 0) || (size > 0 && total > 0 ? Math.ceil(total / size) : 0);
  return { total, pages };
};

const extractDepartmentItems = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  const nested = res.data;
  if (Array.isArray(nested)) return nested;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(res.items)) return res.items;
  return [];
};

const getDepartmentRecordId = (d: any): number | null => {
  const n = Number(d?.id ?? d?.department_id);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const getDepartmentRecordName = (d: any): string => {
  const id = getDepartmentRecordId(d);
  return String(d?.department_name || d?.name || (id ? `Department #${id}` : '')).trim();
};

const extractDoctorItems = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  const nested = res.data;
  if (Array.isArray(nested)) return nested;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(nested?.data)) return nested.data;
  if (Array.isArray(nested?.data?.items)) return nested.data.items;
  if (Array.isArray(nested?.doctors)) return nested.doctors;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.doctors)) return res.doctors;
  return [];
};

const getDoctorRecordId = (d: any): number | null => {
  const n = Number(d?.id ?? d?.doctor_id);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const getDoctorRecordName = (d: any): string => {
  const id = getDoctorRecordId(d);
  const user = d?.user || {};
  const first = d?.first_name || d?.firstName || user?.first_name || user?.firstName || '';
  const last = d?.last_name || d?.lastName || user?.last_name || user?.lastName || '';
  const full =
    `${first} ${last}`.trim() ||
    d?.name ||
    d?.full_name ||
    d?.doctor_name ||
    user?.name ||
    user?.full_name ||
    '';
  return String(full || (id ? `Doctor #${id}` : '')).trim();
};

const getDoctorDepartmentLabel = (doc: any, departments: any[]): string => {
  const direct =
    doc?.department_name ||
    (typeof doc?.department === 'string'
      ? doc.department
      : doc?.department?.department_name || doc?.department?.name) ||
    '';
  if (String(direct).trim()) return String(direct).trim();

  const deptId = Number(doc?.department_id ?? doc?.department?.id ?? doc?.department?.department_id);
  if (Number.isFinite(deptId) && deptId > 0) {
    const matched = departments.find((d) => getDepartmentRecordId(d) === deptId);
    if (matched) return getDepartmentRecordName(matched);
  }
  return '';
};

export const SAMPLE_SPECIMEN_OPTIONS = [
  'Whole Blood',
  'Serum',
  'Plasma',
  'Capillary Blood',
  'Venous Blood',
  'Arterial Blood',
  'Blood',
  'Urine',
  'Stool',
  'Sputum',
  'Saliva',
  'Swab',
  'Tissue',
  'Cerebrospinal Fluid (CSF)',
  'Other',
];

const normalizeSampleType = (val?: string): string => {
  if (!val) return 'Whole Blood';
  const clean = val.trim().toLowerCase();
  const matched = SAMPLE_SPECIMEN_OPTIONS.find((opt) => opt.toLowerCase() === clean);
  if (matched) return matched;
  return val.replace(/\b\w/g, (c) => c.toUpperCase());
};

export function LabPatientTestManagementPage() {
  const { t, i18n } = useTranslation();
  const currentLang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = currentLang === 'hi' ? 'hi-IN' : currentLang === 'mr' ? 'mr-IN' : 'en-IN';
  const { toast } = useToast();

  const getCategoryLabel = useCallback((category?: string) => {
    if (!category) return '';
    const key = category.toLowerCase().trim();
    return t(`labPatientTestManagementPage.categories.${key}`, category);
  }, [t]);

  const getSampleTypeLabel = useCallback((sampleType?: string) => {
    if (!sampleType) return '';
    const clean = sampleType.toLowerCase().trim();
    const keyMap: Record<string, string> = {
      'whole blood': 'wholeBlood',
      'serum': 'serum',
      'plasma': 'plasma',
      'capillary blood': 'capillaryBlood',
      'venous blood': 'venousBlood',
      'arterial blood': 'arterialBlood',
      'blood': 'blood',
      'urine': 'urine',
      'stool': 'stool',
      'sputum': 'sputum',
      'saliva': 'saliva',
      'swab': 'swab',
      'tissue': 'tissue',
      'tissue / biopsy': 'tissue',
      'cerebrospinal fluid (csf)': 'csf',
      'csf': 'csf',
      'other': 'other',
    };
    const key = keyMap[clean];
    if (key) {
      return t(`labPatientTestManagementPage.specimens.${key}`, sampleType);
    }
    return sampleType;
  }, [t]);

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [isLoadingTests, setIsLoadingTests] = useState(false);

  // Search & Pagination
  const [masterTestSearchQuery, setMasterTestSearchQuery] = useState('');
  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(20);

  // Deletion state
  const [testToDelete, setTestToDelete] = useState<string | number | null>(null);
  const [isDeletingTest, setIsDeletingTest] = useState(false);

  // Create / Edit Lab Test Drawer State
  const [isCreateTestModalOpen, setIsCreateTestModalOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [isCreatingTest, setIsCreatingTest] = useState(false);

  // Form fields
  const [newTestCode, setNewTestCode] = useState('');
  const [newTestName, setNewTestName] = useState('');
  const [newTestCategory, setNewTestCategory] = useState('');
  const [newSampleType, setNewSampleType] = useState('');
  const [newTestPrice, setNewTestPrice] = useState('');
  const [newTurnaroundHours, setNewTurnaroundHours] = useState('24');
  const [newNormalRange, setNewNormalRange] = useState('');
  const [newTestDescription, setNewTestDescription] = useState('');
  const [newTestStatus, setNewTestStatus] = useState<'Active' | 'Inactive'>('Active');
  const [newDepartmentId, setNewDepartmentId] = useState('');
  const [newDoctorId, setNewDoctorId] = useState('');

  // View Lab Test Drawer State
  const [isViewTestModalOpen, setIsViewTestModalOpen] = useState(false);
  const [viewedTest, setViewedTest] = useState<LabTest | null>(null);
  const [viewingTestId, setViewingTestId] = useState<string | number | null>(null);

  // Fetch tests and departments from the backend (catalog is not stored in localStorage).
  const loadLabTests = useCallback(async () => {
    setIsLoadingTests(true);
    try {
      if (!hasApiAccessToken()) {
        setLabTests([]);
        return;
      }

      const pageSize = 200;
      const firstRes = await listLabTestsApi({
        page: 1,
        size: pageSize,
        sort_by: 'id',
        sort_order: 'desc',
      });
      const byId = new Map<string, LabTest>();
      const addItems = (items: LabTest[]) => {
        items.forEach((t, idx) => {
          const key = String(
            t?.id ??
            (t as any)?.test_id ??
            t?.test_code ??
            t?.test_name ??
            `row-${byId.size}-${idx}`
          );
          if (key && !byId.has(key)) byId.set(key, t);
        });
      };
      addItems(extractLabTestItems(firstRes));

      const { total, pages } = extractListMeta(firstRes);
      const totalPages = Math.min(
        25,
        Math.max(pages || 1, total > 0 ? Math.ceil(total / pageSize) : 1)
      );

      if (totalPages > 1) {
        const remaining = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            listLabTestsApi({
              page: i + 2,
              size: pageSize,
              sort_by: 'id',
              sort_order: 'desc',
            }).catch(() => null)
          )
        );
        remaining.forEach((res) => addItems(extractLabTestItems(res)));
      }

      const apiItems = Array.from(byId.values()).sort((a, b) => Number(b.id) - Number(a.id));
      setLabTests(apiItems);

      let loadedDepts: any[] = [];
      try {
        const deptsRes = await listDepartmentsApi({ page: 1, size: 200 });
        loadedDepts = extractDepartmentItems(deptsRes);
        if (loadedDepts.length > 0) setDepartmentsList(loadedDepts);
      } catch {
        // Departments are only needed for labels; tests should still render.
      }

      try {
        clearApiCache('/doctors');
        clearApiCache('/public/doctors');

        const [firstDocsResInitial, availableDocsRes, publicDocsRes] = await Promise.all([
          listDoctorsApi({ page: 1, size: 100 }).catch(() => null),
          getAvailableDoctorsApi({ page: 1, size: 100 }).catch(() => null),
          listPublicDoctorsApi().catch(() => null),
        ]);

        let firstDocsRes = firstDocsResInitial;
        if (!firstDocsRes || extractDoctorItems(firstDocsRes).length === 0) {
          firstDocsRes = await listDoctorsApi().catch(() => null);
        }

        const firstDocs = extractDoctorItems(firstDocsRes);
        const docsMeta = extractListMeta(firstDocsRes);
        const totalDocPages = Math.max(1, docsMeta.pages || 1);
        const docPageSize = Number((firstDocsRes as any)?.data?.size ?? (firstDocsRes as any)?.size ?? 100) || 100;
        const extraDocPages =
          totalDocPages > 1
            ? await Promise.all(
                Array.from({ length: totalDocPages - 1 }, (_, i) =>
                  listDoctorsApi({ page: i + 2, size: docPageSize }).catch(() => null)
                )
              )
            : [];

        const availableDocs = extractDoctorItems(availableDocsRes);
        const publicDocs = extractDoctorItems(publicDocsRes);

        let perDeptPublicDocs: any[] = [];
        if (firstDocs.length === 0 && availableDocs.length === 0 && publicDocs.length === 0 && loadedDepts.length > 0) {
          const deptResults = await Promise.all(
            loadedDepts
              .map((dept) => getDepartmentRecordId(dept))
              .filter((id): id is number => id !== null)
              .map((deptId) => listPublicDoctorsApi({ department_id: deptId }).catch(() => null))
          );
          perDeptPublicDocs = deptResults.flatMap((res) => extractDoctorItems(res));
        }

        const allDocs = [
          ...firstDocs,
          ...extraDocPages.flatMap((res) => extractDoctorItems(res)),
          ...availableDocs,
          ...publicDocs,
          ...perDeptPublicDocs,
        ].filter((d) => d && !d.is_deleted);

        const dedupedById = new Map<number, any>();
        allDocs.forEach((doc) => {
          const id = getDoctorRecordId(doc);
          if (!id) return;
          const existing = dedupedById.get(id);
          dedupedById.set(id, existing ? { ...doc, ...existing } : doc);
        });
        const sortedDocs = Array.from(dedupedById.values()).sort((a, b) =>
          getDoctorRecordName(a).localeCompare(getDoctorRecordName(b))
        );
        if (sortedDocs.length > 0) setDoctorsList(sortedDocs);
      } catch {
        // Doctors are only needed for the create/edit form.
      }
    } catch (err) {
      console.error('Failed to load lab tests:', err);
      showApiError(err, t('labPatientTestManagementPage.toasts.fetchFailed', 'Failed to load lab tests from the server.'));
    } finally {
      setIsLoadingTests(false);
    }
  }, [t]);

  useEffect(() => {
    loadLabTests();
  }, [loadLabTests]);

  // Reset form helper
  const resetTestForm = useCallback(() => {
    setEditingTestId(null);
    setNewTestCode('');
    setNewTestName('');
    setNewTestCategory('');
    setNewSampleType('');
    setNewTestPrice('');
    setNewTurnaroundHours('24');
    setNewNormalRange('');
    setNewTestDescription('');
    setNewTestStatus('Active');
    setNewDepartmentId('');
    setNewDoctorId('');
  }, []);

  // Open Create Drawer
  const openCreateDrawer = () => {
    resetTestForm();
    setIsCreateTestModalOpen(true);
  };

  // Open Edit Drawer
  const openEditDrawer = (test: LabTest) => {
    setEditingTestId(String(test.id));
    setNewTestCode(test.test_code || '');
    setNewTestName(test.test_name || '');
    setNewTestCategory(test.category || '');
    setNewSampleType(test.sample_type ? normalizeSampleType(test.sample_type) : '');
    setNewTestPrice(test.price !== undefined ? String(test.price) : '');
    setNewTurnaroundHours(test.turnaround_hours !== undefined ? String(test.turnaround_hours) : '24');
    setNewNormalRange(test.normal_range || '');
    setNewTestDescription(test.description || '');
    setNewTestStatus(test.is_active !== false ? 'Active' : 'Inactive');
    setNewDepartmentId(test.department_id ? String(test.department_id) : '');
    setNewDoctorId((test as any).doctor_id ? String((test as any).doctor_id) : '');
    setIsCreateTestModalOpen(true);
  };

  // Handle View Test Details
  const handleViewTest = async (id: string | number) => {
    setViewingTestId(id);
    try {
      const res = await getLabTestByIdApi(id);
      if (res?.success && res.data) {
        setViewedTest(res.data as LabTest);
        setIsViewTestModalOpen(true);
      } else {
        const local = labTests.find(t => String(t.id) === String(id));
        if (local) {
          setViewedTest(local);
          setIsViewTestModalOpen(true);
        } else {
          toast.error(res?.message || t('labPatientTestManagementPage.toasts.fetchDetailsFailed', 'Failed to fetch lab test details.'));
        }
      }
    } catch (err: any) {
      const local = labTests.find(t => String(t.id) === String(id));
      if (local) {
        setViewedTest(local);
        setIsViewTestModalOpen(true);
      } else {
        showApiError(err, t('labPatientTestManagementPage.toasts.fetchDetailsFailed', 'Failed to fetch lab test details.'));
      }
    } finally {
      setViewingTestId(null);
    }
  };

  // Handle Delete Test
  const handleDeleteTest = async () => {
    if (!testToDelete) return;
    setIsDeletingTest(true);
    try {
      const res = await deleteLabTestApi(testToDelete);
      if (res?.success) {
        toast.success(t('labPatientTestManagementPage.toasts.deleteSuccess', 'Lab Test deleted successfully.'));
        setLabTests(prev => prev.filter(t => String(t.id) !== String(testToDelete)));
        await loadLabTests();
      } else {
        toast.error(res?.message || t('labPatientTestManagementPage.toasts.deleteFailed', 'Failed to delete lab test.'));
      }
    } catch (err: any) {
      showApiError(err, t('labPatientTestManagementPage.toasts.deleteFailed', 'Failed to delete lab test.'));
    } finally {
      setIsDeletingTest(false);
      setTestToDelete(null);
    }
  };

  // Handle Form Submit (Create or Update)
  const handleTestFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestName.trim()) {
      toast.error(t('labPatientTestManagementPage.toasts.enterTestName', 'Please enter a Test Name.'));
      return;
    }
    if (!newTestCategory.trim()) {
      toast.error(t('labPatientTestManagementPage.toasts.selectCategory', 'Please select a Category.'));
      return;
    }
    if (!newSampleType.trim()) {
      toast.error(t('labPatientTestManagementPage.toasts.selectSampleSpecimen', 'Please select a Sample Specimen.'));
      return;
    }
    const departmentIdNum = Number(newDepartmentId);
    if (!Number.isFinite(departmentIdNum) || departmentIdNum <= 0) {
      toast.error(t('labPatientTestManagementPage.toasts.selectDepartment', 'Please select a Department.'));
      return;
    }
    const doctorIdNum = Number(newDoctorId);
    if (!Number.isFinite(doctorIdNum) || doctorIdNum <= 0) {
      toast.error(t('labPatientTestManagementPage.toasts.selectDoctor', 'Please select a Doctor.'));
      return;
    }
    const priceNum = parseFloat(newTestPrice);
    if (isNaN(priceNum) || priceNum < 0) {
      toast.error(t('labPatientTestManagementPage.toasts.enterValidPrice', 'Please provide a valid price (0 or greater).'));
      return;
    }

    setIsCreatingTest(true);
    try {
      const payload: any = {
        test_name: newTestName.trim(),
        category: newTestCategory.trim(),
        description: newTestDescription.trim() || 'Laboratory Diagnostic Test',
        price: priceNum,
        sample_type: newSampleType.trim().toLowerCase(),
        turnaround_hours: Number(newTurnaroundHours) || 24,
        normal_range: newNormalRange.trim() || 'Normal',
        department_id: departmentIdNum,
        doctor_id: doctorIdNum,
        is_active: newTestStatus === 'Active',
      };

      if (newTestCode.trim()) {
        payload.test_code = newTestCode.trim();
      }

      if (editingTestId) {
        const res = await updateLabTestApi(editingTestId, payload);
        if (res?.success) {
          toast.success(t('labPatientTestManagementPage.toasts.updateSuccess', 'Lab Test updated successfully!'));
          const updatedItem = res.data ? (res.data as LabTest) : { ...payload, id: editingTestId };
          setLabTests(prev => prev.map(t => String(t.id) === editingTestId ? { ...t, ...updatedItem } : t));
          setIsCreateTestModalOpen(false);
          resetTestForm();
          await loadLabTests();
        } else {
          toast.error(res?.message || t('labPatientTestManagementPage.toasts.updateFailed', 'Failed to update lab test.'));
        }
      } else {
        const res = await createLabTestApi(payload);
        if (res?.success && res?.data) {
          const newTest = res.data as LabTest;
          toast.success(res.message || t('labPatientTestManagementPage.toasts.createSuccess', { name: newTest.test_name, defaultValue: `Lab Test "${newTest.test_name}" created successfully!` }));
          setLabTests(prev => [newTest, ...prev.filter(t => String(t.id) !== String(newTest.id))]);
          setIsCreateTestModalOpen(false);
          resetTestForm();
          await loadLabTests();
        } else {
          toast.error(res?.message || t('labPatientTestManagementPage.toasts.createFailed', 'Failed to create lab test.'));
        }
      }
    } catch (err: any) {
      showApiError(err, editingTestId
        ? t('labPatientTestManagementPage.toasts.updateFailed', 'Failed to update lab test.')
        : t('labPatientTestManagementPage.toasts.createFailed', 'Failed to create lab test.'));
    } finally {
      setIsCreatingTest(false);
    }
  };

  // Filter tests by search query (code, name, id, category, sample type)
  const filteredMasterTests = useMemo(() => {
    const q = masterTestSearchQuery.toLowerCase().trim();
    if (!q) return labTests;
    return labTests.filter((t) => {
      const anyT = t as any;
      const idStr = String(t.id ?? anyT.test_id ?? '').toLowerCase();
      const ltCode = idStr ? `lt-${idStr}` : '';
      const testCode = String(t.test_code || anyT.code || '').toLowerCase();
      const testName = String(t.test_name || anyT.name || '').toLowerCase();
      const category = String(t.category || anyT.test_category || '').toLowerCase();
      const sampleType = String(t.sample_type || anyT.specimen_type || '').toLowerCase();
      return (
        idStr.includes(q) ||
        ltCode.includes(q) ||
        testCode.includes(q) ||
        testName.includes(q) ||
        category.includes(q) ||
        sampleType.includes(q)
      );
    });
  }, [labTests, masterTestSearchQuery]);

  const totalMasterItems = filteredMasterTests.length;
  const totalMasterPages = Math.max(1, Math.ceil(totalMasterItems / masterPageSize));

  const paginatedMasterTests = useMemo(() => {
    const start = (masterPage - 1) * masterPageSize;
    return filteredMasterTests.slice(start, start + masterPageSize);
  }, [filteredMasterTests, masterPage, masterPageSize]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <PageTitleBlock
          title={t('labPatientTestManagementPage.title', 'Laboratory Test List')}
          subtitle={t('labPatientTestManagementPage.subtitle', 'Add and manage diagnostic test definitions in the laboratory master catalog.')}
        />
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 h-9 text-xs bg-white border-neutral-200 text-neutral-800 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
              placeholder={t('labPatientTestManagementPage.searchPlaceholder', 'Search test code, name, category...')}
              value={masterTestSearchQuery}
              onChange={(e) => {
                setMasterTestSearchQuery(e.target.value);
                setMasterPage(1);
              }}
            />
          </div>
          <Button
            onClick={openCreateDrawer}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} /> {t('labPatientTestManagementPage.createLabTest', 'Create Lab Test')}
          </Button>
          <RefreshButton onRefresh={loadLabTests} loading={isLoadingTests} />
        </div>
      </div>

      {/* Master Lab Tests Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-auto text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-100 text-[10px] uppercase font-bold text-neutral-500 tracking-wider">
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.srNo', 'Sr. No')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.testCode', 'Test Code')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.testName', 'Test Name')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.category', 'Category')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.sampleType', 'Sample Type')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.price', 'Price')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.reportTime', 'Report Time')}</th>
                <th className="px-4 py-3">{t('labPatientTestManagementPage.table.status', 'Status')}</th>
                <th className="px-4 py-3 text-right">{t('labPatientTestManagementPage.table.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700">
              {isLoadingTests ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="animate-spin text-blue-600" size={24} />
                      <span className="text-xs font-medium">{t('labPatientTestManagementPage.loading', 'Loading diagnostic tests...')}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedMasterTests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FlaskConical size={32} className="text-neutral-300" />
                      <p className="text-sm font-medium text-neutral-600">
                        {masterTestSearchQuery
                          ? t('labPatientTestManagementPage.noMatchingTestsFound', 'No matching tests found')
                          : t('labPatientTestManagementPage.noTestsFound', 'No diagnostic tests found')}
                      </p>
                      <p className="text-xs text-neutral-400">
                        {masterTestSearchQuery
                          ? t('labPatientTestManagementPage.emptySearchHint', 'Try adjusting your search criteria.')
                          : t('labPatientTestManagementPage.emptyStateHint', 'Click "Create Lab Test" above to add diagnostic tests to the catalog.')}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedMasterTests.map((test, index) => {
                  const anyTest = test as any;
                  const resolvedId = test.id ?? anyTest.test_id;
                  const resolvedCode = test.test_code || anyTest.code || (resolvedId ? `LT-${resolvedId}` : '—');
                  const resolvedName = test.test_name || anyTest.name || '—';
                  const resolvedCategory = test.category || anyTest.test_category || '';
                  const resolvedSampleType = test.sample_type || anyTest.specimen_type || '';
                  const resolvedPrice = test.price != null ? Number(test.price).toLocaleString('en-IN') : '0';
                  const resolvedTurnaround = test.turnaround_hours ?? anyTest.report_time_hours ?? 24;
                  const isActive =
                    typeof test.is_active === 'boolean'
                      ? test.is_active
                      : String(anyTest.status || 'active').toLowerCase() !== 'inactive';

                  return (
                  <tr
                    key={resolvedId ?? index}
                    className="hover:bg-neutral-50/70 transition-colors group cursor-pointer"
                    onClick={() => handleViewTest(resolvedId)}
                  >
                    <td className="px-4 py-3 font-medium text-neutral-500 text-xs">
                      {(masterPage - 1) * masterPageSize + index + 1}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-blue-600">
                      {resolvedCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-900">
                      {resolvedName}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-md text-[10px] font-medium">
                        {getCategoryLabel(resolvedCategory)}
                      </span>
                    </td>
                    <td className="px-4 py-3 capitalize text-neutral-600">
                      {getSampleTypeLabel(resolvedSampleType)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">
                      ₹{resolvedPrice}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {resolvedTurnaround} {t('labPatientTestManagementPage.hoursUnit', 'hrs')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                      >
                        {isActive
                          ? t('labPatientTestManagementPage.active', 'Active')
                          : t('labPatientTestManagementPage.inactive', 'Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        <ViewActionButton
                          onClick={() => handleViewTest(resolvedId)}
                          title={t('labPatientTestManagementPage.tooltips.viewTest', 'View Lab Test')}
                          size={14}
                          loading={viewingTestId === resolvedId}
                        />
                        <button
                          onClick={() => openEditDrawer(test)}
                          className="p-1.5 hover:bg-neutral-100 rounded-lg text-blue-600 transition-colors cursor-pointer"
                          title={t('labPatientTestManagementPage.tooltips.editTest', 'Edit Lab Test')}
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => setTestToDelete(resolvedId)}
                          className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-500 transition-colors cursor-pointer"
                          title={t('labPatientTestManagementPage.tooltips.deleteTest', 'Delete Lab Test')}
                        >
                          <Trash2 size={14} />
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
        <Pagination
          page={masterPage}
          totalPages={totalMasterPages}
          totalItems={totalMasterItems}
          pageSize={masterPageSize}
          onPageChange={setMasterPage}
          onPageSizeChange={setMasterPageSize}
        />
      </div>

      {/* Create / Edit Lab Test Drawer */}
      <Sheet open={isCreateTestModalOpen} onOpenChange={setIsCreateTestModalOpen}>
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md md:max-w-lg w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-100 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-900/60 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 dark:text-white font-bold">
              <FlaskConical className="text-blue-600 dark:text-blue-400" size={16} />
              {editingTestId
                ? t('labPatientTestManagementPage.drawer.editTitle', 'Edit Lab Test Definition')
                : t('labPatientTestManagementPage.drawer.createTitle', 'Create New Lab Test')}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>

          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19]">
            <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 border-b border-blue-100/60 dark:border-blue-900/40 text-xs text-blue-700 dark:text-blue-300 flex items-center gap-2">
              <Sparkles className="text-blue-600 dark:text-blue-400 shrink-0" size={15} />
              <span>
                {editingTestId
                  ? t('labPatientTestManagementPage.drawer.editSubtitle', 'Update diagnostic test parameters in the laboratory master catalog.')
                  : t('labPatientTestManagementPage.drawer.createSubtitle', 'Configure test parameters, turnaround times, and reference values.')}
              </span>
            </div>

            <form id="lab-test-form" onSubmit={handleTestFormSubmit} className="p-5 space-y-4 text-xs">
              {/* Test Code & Test Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.testCode', 'Test Code')}
                  </label>
                  <Input
                    className="h-9 text-xs bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                    placeholder={t('labPatientTestManagementPage.drawer.testCodePlaceholder', 'e.g. CBC-101')}
                    value={newTestCode}
                    onChange={(e) => setNewTestCode(e.target.value)}
                  />
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                    {t('labPatientTestManagementPage.drawer.testCodeHelper', 'Auto-generated if empty')}
                  </span>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.testName', 'Test Name')} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    className="h-9 text-xs bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                    placeholder={t('labPatientTestManagementPage.drawer.testNamePlaceholder', 'e.g. Complete Blood Count (CBC)')}
                    value={newTestName}
                    onChange={(e) => setNewTestName(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Category, Department ID & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.category', 'Category')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newTestCategory}
                    onChange={(e) => setNewTestCategory(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      {t('labPatientTestManagementPage.drawer.selectCategoryPlaceholder', 'Select Category')}
                    </option>
                    <option value="Biochemistry">{t('labPatientTestManagementPage.categories.biochemistry', 'Biochemistry')}</option>
                    <option value="Hematology">{t('labPatientTestManagementPage.categories.hematology', 'Hematology')}</option>
                    <option value="Microbiology">{t('labPatientTestManagementPage.categories.microbiology', 'Microbiology')}</option>
                    <option value="Pathology">{t('labPatientTestManagementPage.categories.pathology', 'Pathology')}</option>
                    <option value="Immunology">{t('labPatientTestManagementPage.categories.immunology', 'Immunology')}</option>
                    <option value="Radiology">{t('labPatientTestManagementPage.categories.radiology', 'Radiology')}</option>
                    <option value="Cardiology">{t('labPatientTestManagementPage.categories.cardiology', 'Cardiology')}</option>
                    <option value="Endocrinology">{t('labPatientTestManagementPage.categories.endocrinology', 'Endocrinology')}</option>
                    <option value="Serology">{t('labPatientTestManagementPage.categories.serology', 'Serology')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.departmentId', 'Department ID')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newDepartmentId}
                    onChange={(e) => setNewDepartmentId(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      {t('labPatientTestManagementPage.drawer.selectDepartmentPlaceholder', 'Select Department')}
                    </option>
                    {departmentsList.map((dept) => {
                      const id = getDepartmentRecordId(dept);
                      if (!id) return null;
                      return (
                        <option key={id} value={String(id)}>
                          {getDepartmentRecordName(dept)} ({id})
                        </option>
                      );
                    })}
                    {Boolean(newDepartmentId && !departmentsList.some((d) => String(getDepartmentRecordId(d)) === String(newDepartmentId))) && (
                      <option value={newDepartmentId}>
                        {t('labPatientTestManagementPage.drawer.departmentFallback', 'Department')} #{newDepartmentId}
                      </option>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.doctorId', 'Doctor ID')} <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newDoctorId}
                    onChange={(e) => setNewDoctorId(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      {t('labPatientTestManagementPage.drawer.selectDoctorPlaceholder', 'Select Doctor')}
                    </option>
                    {doctorsList.map((doc) => {
                      const id = getDoctorRecordId(doc);
                      if (!id) return null;
                      const deptLabel = getDoctorDepartmentLabel(doc, departmentsList);
                      const docName = getDoctorRecordName(doc);
                      return (
                        <option key={id} value={String(id)}>
                          {deptLabel ? `${docName} — ${deptLabel} (${id})` : `${docName} (${id})`}
                        </option>
                      );
                    })}
                    {Boolean(newDoctorId && !doctorsList.some((d) => String(getDoctorRecordId(d)) === String(newDoctorId))) && (
                      <option value={newDoctorId}>
                        {t('labPatientTestManagementPage.drawer.doctorFallback', 'Doctor')} #{newDoctorId}
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.catalogStatus', 'Catalog Status')}
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newTestStatus}
                    onChange={(e) => setNewTestStatus(e.target.value as any)}
                  >
                    <option value="Active">{t('labPatientTestManagementPage.drawer.activeOption', 'Active (Available for Orders)')}</option>
                    <option value="Inactive">{t('labPatientTestManagementPage.drawer.inactiveOption', 'Inactive (Disabled)')}</option>
                  </select>
                </div>
              </div>

              {/* Specimen Sample */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                  {t('labPatientTestManagementPage.drawer.sampleSpecimen', 'Sample Specimen')} <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={newSampleType}
                  onChange={(e) => setNewSampleType(e.target.value)}
                  required
                >
                  <option value="" disabled>
                    {t('labPatientTestManagementPage.drawer.selectSpecimenPlaceholder', 'Select Sample Specimen')}
                  </option>
                  <optgroup label={t('labPatientTestManagementPage.drawer.bloodSpecimensGroup', 'Blood Specimens')} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                    <option value="Whole Blood">{t('labPatientTestManagementPage.specimens.wholeBlood', 'Whole Blood')}</option>
                    <option value="Serum">{t('labPatientTestManagementPage.specimens.serum', 'Serum')}</option>
                    <option value="Plasma">{t('labPatientTestManagementPage.specimens.plasma', 'Plasma')}</option>
                    <option value="Capillary Blood">{t('labPatientTestManagementPage.specimens.capillaryBlood', 'Capillary Blood')}</option>
                    <option value="Venous Blood">{t('labPatientTestManagementPage.specimens.venousBlood', 'Venous Blood')}</option>
                    <option value="Arterial Blood">{t('labPatientTestManagementPage.specimens.arterialBlood', 'Arterial Blood')}</option>
                    <option value="Blood">{t('labPatientTestManagementPage.specimens.blood', 'Blood (General)')}</option>
                  </optgroup>
                  <optgroup label={t('labPatientTestManagementPage.drawer.otherSpecimensGroup', 'Other Laboratory Specimens')} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                    <option value="Urine">{t('labPatientTestManagementPage.specimens.urine', 'Urine')}</option>
                    <option value="Stool">{t('labPatientTestManagementPage.specimens.stool', 'Stool')}</option>
                    <option value="Sputum">{t('labPatientTestManagementPage.specimens.sputum', 'Sputum')}</option>
                    <option value="Saliva">{t('labPatientTestManagementPage.specimens.saliva', 'Saliva')}</option>
                    <option value="Swab">{t('labPatientTestManagementPage.specimens.swab', 'Swab')}</option>
                    <option value="Tissue">{t('labPatientTestManagementPage.specimens.tissue', 'Tissue / Biopsy')}</option>
                    <option value="Cerebrospinal Fluid (CSF)">{t('labPatientTestManagementPage.specimens.csf', 'Cerebrospinal Fluid (CSF)')}</option>
                    <option value="Other">{t('labPatientTestManagementPage.specimens.other', 'Other')}</option>
                  </optgroup>
                  {Boolean(newSampleType && !SAMPLE_SPECIMEN_OPTIONS.includes(newSampleType)) && (
                    <option value={newSampleType}>{getSampleTypeLabel(newSampleType)}</option>
                  )}
                </select>
              </div>

              {/* Price & Turnaround Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.price', 'Price (₹)')} <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-neutral-400 dark:text-neutral-500 font-medium">₹</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pl-7 h-9 text-xs bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                      placeholder={t('labPatientTestManagementPage.drawer.pricePlaceholder', 'e.g. 450')}
                      value={newTestPrice}
                      onChange={(e) => setNewTestPrice(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                    {t('labPatientTestManagementPage.drawer.turnaroundTime', 'Turnaround Time')}
                  </label>
                  <div className="relative">
                    <Input
                      type="number"
                      min="1"
                      className="pr-12 h-9 text-xs bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                      placeholder={t('labPatientTestManagementPage.drawer.turnaroundPlaceholder', '24')}
                      value={newTurnaroundHours}
                      onChange={(e) => setNewTurnaroundHours(e.target.value)}
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-neutral-400 dark:text-neutral-500 font-medium pointer-events-none">
                      {t('labPatientTestManagementPage.hoursUnit', 'hrs')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Normal Range Reference */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                  {t('labPatientTestManagementPage.drawer.normalRange', 'Normal Range Reference')}
                </label>
                <Input
                  className="h-9 text-xs bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                  placeholder={t('labPatientTestManagementPage.drawer.normalRangePlaceholder', 'e.g. 4.5 - 11.0 × 10^3 / µL, or Negative')}
                  value={newNormalRange}
                  onChange={(e) => setNewNormalRange(e.target.value)}
                />
              </div>

              {/* Description & Clinical Notes */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 block">
                  {t('labPatientTestManagementPage.drawer.description', 'Description & Clinical Notes')}
                </label>
                <textarea
                  className="w-full min-h-[75px] rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 p-2.5 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  placeholder={t('labPatientTestManagementPage.drawer.descriptionPlaceholder', 'Clinical guidelines, sample preparation, or test notes...')}
                  value={newTestDescription}
                  onChange={(e) => setNewTestDescription(e.target.value)}
                />
              </div>
            </form>
          </div>

          {/* Drawer Footer */}
          <div className="p-4 border-t border-neutral-100 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-900/60 flex justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateTestModalOpen(false)}
              className="border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 shadow-sm h-9 px-4 text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('labPatientTestManagementPage.drawer.cancel', 'Cancel')}
            </Button>
            <Button
              form="lab-test-form"
              type="submit"
              disabled={isCreatingTest}
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm h-9 px-5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isCreatingTest ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  {editingTestId
                    ? t('labPatientTestManagementPage.drawer.updating', 'Updating...')
                    : t('labPatientTestManagementPage.drawer.creating', 'Creating...')}
                </>
              ) : (
                <>
                  {editingTestId ? <Edit size={14} /> : <Plus size={14} />}
                  {editingTestId
                    ? t('labPatientTestManagementPage.drawer.updateButton', 'Update Lab Test')
                    : t('labPatientTestManagementPage.drawer.createButton', 'Create Lab Test')}
                </>
              )}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* View Lab Test Details Drawer */}
      <Sheet open={isViewTestModalOpen} onOpenChange={setIsViewTestModalOpen}>
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md md:max-w-lg w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-100 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-900/60 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 dark:text-white font-bold">
              <FlaskConical className="text-blue-600 dark:text-blue-400" size={16} />
              {t('labPatientTestManagementPage.viewDrawer.title', 'Lab Test Details')}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5 bg-white dark:bg-[#0b0f19]">
            {viewedTest ? (
              <DetailViewBody showClose={false}>
                <DetailViewGrid className="bg-neutral-50/80 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.testCode', 'Test Code')}
                    value={viewedTest.test_code || `LT-${viewedTest.id}`}
                    variant="highlight"
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.testName', 'Test Name')}
                    value={viewedTest.test_name}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.category', 'Category')}
                    value={getCategoryLabel(viewedTest.category)}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.departmentId', 'Department ID')}
                    value={(() => {
                      const deptId = viewedTest.department_id;
                      if (!deptId) return t('labPatientTestManagementPage.viewDrawer.na', 'N/A');
                      const matched = departmentsList.find((d) => getDepartmentRecordId(d) === Number(deptId));
                      const name = matched ? getDepartmentRecordName(matched) : (viewedTest.department || '');
                      return name ? `${name} (${deptId})` : String(deptId);
                    })()}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.doctorId', 'Doctor ID')}
                    value={(() => {
                      const docId = (viewedTest as any).doctor_id;
                      if (!docId) return t('labPatientTestManagementPage.viewDrawer.na', 'N/A');
                      const matched = doctorsList.find((d) => getDoctorRecordId(d) === Number(docId));
                      const name = matched ? getDoctorRecordName(matched) : ((viewedTest as any).doctor_name || (viewedTest as any).doctor || '');
                      return name ? `${name} (${docId})` : String(docId);
                    })()}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.sampleType', 'Sample Type')}
                    value={getSampleTypeLabel(viewedTest.sample_type)}
                    className="capitalize"
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.price', 'Price')}
                    value={`₹${viewedTest.price}`}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.turnaroundHours', 'Turnaround Hours')}
                    value={`${viewedTest.turnaround_hours || 24} ${t('labPatientTestManagementPage.hoursUnit', 'hrs')}`}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.normalRange', 'Normal Range')}
                    value={viewedTest.normal_range || t('labPatientTestManagementPage.viewDrawer.na', 'N/A')}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.status', 'Status')}
                    value={viewedTest.is_active !== false
                      ? t('labPatientTestManagementPage.active', 'Active')
                      : t('labPatientTestManagementPage.inactive', 'Inactive')}
                    variant="badge"
                    badgeActive={viewedTest.is_active !== false}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.description', 'Description')}
                    value={viewedTest.description || t('labPatientTestManagementPage.viewDrawer.noDescription', 'No description provided.')}
                    fullWidth
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.createdAt', 'Created At')}
                    value={viewedTest.created_at ? new Date(viewedTest.created_at).toLocaleString(dateLocale) : t('labPatientTestManagementPage.viewDrawer.na', 'N/A')}
                  />
                  <DetailViewField
                    label={t('labPatientTestManagementPage.viewDrawer.updatedAt', 'Updated At')}
                    value={viewedTest.updated_at ? new Date(viewedTest.updated_at).toLocaleString(dateLocale) : t('labPatientTestManagementPage.viewDrawer.na', 'N/A')}
                  />
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 gap-2 text-neutral-400 dark:text-neutral-500 text-xs">
                <Loader2 className="animate-spin text-blue-600 dark:text-blue-400" size={24} />
                <span>{t('labPatientTestManagementPage.viewDrawer.loading', 'Loading test details...')}</span>
              </div>
            )}
          </div>

        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteDialog
        open={!!testToDelete}
        title={t('labPatientTestManagementPage.deleteDialog.title', 'Delete Lab Test')}
        description={t('labPatientTestManagementPage.deleteDialog.description', 'Are you sure you want to delete this lab test? This action cannot be undone.')}
        onConfirm={handleDeleteTest}
        onCancel={() => setTestToDelete(null)}
        isDeleting={isDeletingTest}
      />
    </ResponsiveLayout>
  );
}
