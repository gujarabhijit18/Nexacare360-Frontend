/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search, Plus, Trash2, Edit, FlaskConical, Sparkles, Loader2
} from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  listLabTestsApi, hasApiAccessToken, createLabTestApi,
  listDepartmentsApi, updateLabTestApi, deleteLabTestApi, getLabTestByIdApi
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

export function LabPatientTestManagementPage() {
  const { toast } = useToast();

  // Test data and loading states
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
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
  const [newTestCategory, setNewTestCategory] = useState('Biochemistry');
  const [newSampleType, setNewSampleType] = useState('Blood');
  const [newTestPrice, setNewTestPrice] = useState('');
  const [newTurnaroundHours, setNewTurnaroundHours] = useState('24');
  const [newNormalRange, setNewNormalRange] = useState('');
  const [newTestDescription, setNewTestDescription] = useState('');
  const [newTestStatus, setNewTestStatus] = useState<'Active' | 'Inactive'>('Active');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('1');

  // View Lab Test Drawer State
  const [isViewTestModalOpen, setIsViewTestModalOpen] = useState(false);
  const [viewedTest, setViewedTest] = useState<LabTest | null>(null);
  const [viewingTestId, setViewingTestId] = useState<string | number | null>(null);

  // Fetch tests and departments from API
  const loadLabTests = useCallback(async () => {
    if (!hasApiAccessToken()) return;
    setIsLoadingTests(true);
    try {
      const [testsRes, deptsRes] = await Promise.all([
        listLabTestsApi({ page: 1, size: 500 }),
        listDepartmentsApi({ page: 1, size: 100 }).catch(() => null),
      ]);

      if (testsRes?.success && testsRes?.data) {
        const items = testsRes.data.items || (Array.isArray(testsRes.data) ? testsRes.data : []);
        setLabTests(items);
      }

      if (deptsRes?.success && deptsRes?.data) {
        const depts = Array.isArray(deptsRes.data) ? deptsRes.data : deptsRes.data.items || [];
        setDepartmentsList(depts);
      }
    } catch (err) {
      console.error('Failed to load lab tests:', err);
    } finally {
      setIsLoadingTests(false);
    }
  }, []);

  useEffect(() => {
    loadLabTests();
  }, [loadLabTests]);

  // Reset form helper
  const resetTestForm = useCallback(() => {
    setEditingTestId(null);
    setNewTestCode('');
    setNewTestName('');
    setNewTestCategory('Biochemistry');
    setNewSampleType('Blood');
    setNewTestPrice('');
    setNewTurnaroundHours('24');
    setNewNormalRange('');
    setNewTestDescription('');
    setNewTestStatus('Active');
    if (departmentsList.length > 0) {
      setSelectedDepartmentId(String(departmentsList[0].id || departmentsList[0].department_id || '1'));
    } else {
      setSelectedDepartmentId('1');
    }
  }, [departmentsList]);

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
    setNewTestCategory(test.category || 'Biochemistry');
    setNewSampleType(test.sample_type ? test.sample_type.charAt(0).toUpperCase() + test.sample_type.slice(1) : 'Blood');
    setNewTestPrice(test.price !== undefined ? String(test.price) : '');
    setNewTurnaroundHours(test.turnaround_hours !== undefined ? String(test.turnaround_hours) : '24');
    setNewNormalRange(test.normal_range || '');
    setNewTestDescription(test.description || '');
    setNewTestStatus(test.is_active !== false ? 'Active' : 'Inactive');
    setSelectedDepartmentId(String(test.department_id || 1));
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
          toast.error(res?.message || 'Failed to fetch lab test details.');
        }
      }
    } catch (err: any) {
      const local = labTests.find(t => String(t.id) === String(id));
      if (local) {
        setViewedTest(local);
        setIsViewTestModalOpen(true);
      } else {
        showApiError(err, 'Failed to fetch lab test details.');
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
        toast.success('Lab Test deleted successfully.');
        setLabTests(prev => prev.filter(t => String(t.id) !== String(testToDelete)));
      } else {
        toast.error(res?.message || 'Failed to delete lab test.');
      }
    } catch (err: any) {
      showApiError(err, 'Failed to delete lab test.');
    } finally {
      setIsDeletingTest(false);
      setTestToDelete(null);
    }
  };

  // Handle Form Submit (Create or Update)
  const handleTestFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestName.trim()) {
      toast.error('Please enter a Test Name.');
      return;
    }
    const priceNum = parseFloat(newTestPrice);
    if (isNaN(priceNum) || priceNum < 0) {
      toast.error('Please provide a valid price (0 or greater).');
      return;
    }

    setIsCreatingTest(true);
    try {
      const payload: any = {
        test_name: newTestName.trim(),
        category: newTestCategory.trim() || 'Biochemistry',
        description: newTestDescription.trim() || 'Laboratory Diagnostic Test',
        price: priceNum,
        sample_type: newSampleType.trim().toLowerCase(),
        turnaround_hours: Number(newTurnaroundHours) || 24,
        normal_range: newNormalRange.trim() || 'Normal',
        department_id: selectedDepartmentId ? Number(selectedDepartmentId) : 1,
        is_active: newTestStatus === 'Active',
      };

      if (newTestCode.trim()) {
        payload.test_code = newTestCode.trim();
      }

      if (editingTestId) {
        const res = await updateLabTestApi(editingTestId, payload);
        if (res?.success) {
          toast.success('Lab Test updated successfully!');
          if (res.data) {
            setLabTests(prev => prev.map(t => String(t.id) === editingTestId ? (res.data as LabTest) : t));
          } else {
            setLabTests(prev => prev.map(t => String(t.id) === editingTestId ? { ...t, ...payload } : t));
          }
          setIsCreateTestModalOpen(false);
          resetTestForm();
        } else {
          toast.error(res?.message || 'Failed to update lab test.');
        }
      } else {
        const res = await createLabTestApi(payload);
        if (res?.success && res?.data) {
          toast.success(res.message || `Lab Test "${res.data.test_name}" created successfully!`);
          setLabTests(prev => [(res.data as LabTest), ...prev]);
          setIsCreateTestModalOpen(false);
          resetTestForm();
        } else {
          toast.error(res?.message || 'Failed to create lab test.');
        }
      }
    } catch (err: any) {
      showApiError(err, editingTestId ? 'Failed to update lab test.' : 'Failed to create lab test.');
    } finally {
      setIsCreatingTest(false);
    }
  };

  // Filter tests by search query
  const filteredMasterTests = useMemo(() => {
    return labTests.filter(t => {
      const q = masterTestSearchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        (t.test_code && t.test_code.toLowerCase().includes(q)) ||
        (t.test_name && t.test_name.toLowerCase().includes(q)) ||
        (t.category && t.category.toLowerCase().includes(q)) ||
        (t.sample_type && t.sample_type.toLowerCase().includes(q))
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
          title="Laboratory Test List"
          subtitle="Add and manage diagnostic test definitions in the laboratory master catalog."
        />
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 h-9 text-xs bg-white border-neutral-200 text-neutral-800 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
              placeholder="Search test code, name, category..."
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
            <Plus size={15} /> Create Lab Test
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
                <th className="px-4 py-3">Sr. No</th>
                <th className="px-4 py-3">Test Code</th>
                <th className="px-4 py-3">Test Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Sample Type</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Turnaround</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700">
              {isLoadingTests ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="animate-spin text-blue-600" size={24} />
                      <span className="text-xs font-medium">Loading diagnostic tests...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedMasterTests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FlaskConical size={32} className="text-neutral-300" />
                      <p className="text-sm font-medium text-neutral-600">
                        {masterTestSearchQuery ? 'No matching tests found' : 'No diagnostic tests found'}
                      </p>
                      <p className="text-xs text-neutral-400">
                        {masterTestSearchQuery
                          ? 'Try adjusting your search criteria.'
                          : 'Click "Create Lab Test" above to add diagnostic tests to the catalog.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedMasterTests.map((test, index) => (
                  <tr key={test.id} className="hover:bg-neutral-50/70 transition-colors group">
                    <td className="px-4 py-3 font-medium text-neutral-500 text-xs">
                      {(masterPage - 1) * masterPageSize + index + 1}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-blue-600">
                      {test.test_code || `LT-${test.id}`}
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-900">
                      {test.test_name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-md text-[10px] font-medium">
                        {test.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 capitalize text-neutral-600">
                      {test.sample_type}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">
                      ₹{test.price}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {test.turnaround_hours || 24} hrs
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${
                          test.is_active !== false
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {test.is_active !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <ViewActionButton
                          onClick={() => handleViewTest(test.id)}
                          title="View Lab Test"
                          size={14}
                          loading={viewingTestId === test.id}
                        />
                        <button
                          onClick={() => openEditDrawer(test)}
                          className="p-1.5 hover:bg-neutral-100 rounded-lg text-blue-600 transition-colors cursor-pointer"
                          title="Edit Lab Test"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => setTestToDelete(test.id)}
                          className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-500 transition-colors cursor-pointer"
                          title="Delete Lab Test"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
        <SheetContent className="bg-white border-l border-neutral-200 sm:max-w-md md:max-w-lg w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-100 bg-neutral-50/70 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 font-bold">
              <FlaskConical className="text-blue-600" size={16} />
              {editingTestId ? 'Edit Lab Test Definition' : 'Create New Lab Test'}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700" />
          </SheetHeader>

          <div className="flex-1 overflow-y-auto">
            <div className="p-4 bg-blue-50/60 border-b border-blue-100/60 text-xs text-blue-700 flex items-center gap-2">
              <Sparkles className="text-blue-600 shrink-0" size={15} />
              <span>
                {editingTestId
                  ? 'Update diagnostic test parameters in the laboratory master catalog.'
                  : 'Configure test parameters, turnaround times, and reference values.'}
              </span>
            </div>

            <form id="lab-test-form" onSubmit={handleTestFormSubmit} className="p-5 space-y-4 text-xs">
              {/* Test Code & Test Name */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Test Code
                  </label>
                  <Input
                    className="h-9 text-xs bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                    placeholder="e.g. CBC-101"
                    value={newTestCode}
                    onChange={(e) => setNewTestCode(e.target.value)}
                  />
                  <span className="text-[10px] text-neutral-400">Auto-generated if empty</span>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Test Name <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    className="h-9 text-xs bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                    placeholder="e.g. Complete Blood Count (CBC)"
                    value={newTestName}
                    onChange={(e) => setNewTestName(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Category & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white border border-neutral-200 px-3 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newTestCategory}
                    onChange={(e) => setNewTestCategory(e.target.value)}
                  >
                    <option value="Biochemistry">Biochemistry</option>
                    <option value="Hematology">Hematology</option>
                    <option value="Microbiology">Microbiology</option>
                    <option value="Pathology">Pathology</option>
                    <option value="Immunology">Immunology</option>
                    <option value="Radiology">Radiology</option>
                    <option value="Cardiology">Cardiology</option>
                    <option value="Endocrinology">Endocrinology</option>
                    <option value="Serology">Serology</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Department
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white border border-neutral-200 px-3 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={selectedDepartmentId}
                    onChange={(e) => setSelectedDepartmentId(e.target.value)}
                  >
                    {departmentsList.length > 0 ? (
                      departmentsList.map((dept) => (
                        <option key={dept.id || dept.department_id} value={String(dept.id || dept.department_id)}>
                          {dept.name || dept.department_name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="1">Laboratory / Pathology</option>
                        <option value="2">Radiology & Imaging</option>
                        <option value="3">General Medicine</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Specimen Sample & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Sample Specimen <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white border border-neutral-200 px-3 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newSampleType}
                    onChange={(e) => setNewSampleType(e.target.value)}
                  >
                    <option value="Blood">Blood</option>
                    <option value="Serum">Serum</option>
                    <option value="Plasma">Plasma</option>
                    <option value="Urine">Urine</option>
                    <option value="Stool">Stool</option>
                    <option value="Sputum">Sputum</option>
                    <option value="Saliva">Saliva</option>
                    <option value="Swab">Swab</option>
                    <option value="Tissue">Tissue</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Catalog Status
                  </label>
                  <select
                    className="w-full h-9 rounded-lg bg-white border border-neutral-200 px-3 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={newTestStatus}
                    onChange={(e) => setNewTestStatus(e.target.value as any)}
                  >
                    <option value="Active">Active (Available for Orders)</option>
                    <option value="Inactive">Inactive (Disabled)</option>
                  </select>
                </div>
              </div>

              {/* Price & Turnaround Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Price (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-neutral-400 font-medium">₹</span>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      className="pl-7 h-9 text-xs bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                      placeholder="e.g. 450"
                      value={newTestPrice}
                      onChange={(e) => setNewTestPrice(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 block">
                    Turnaround Time
                  </label>
                  <div className="relative">
                    <Input
                      type="number"
                      min="1"
                      className="pr-12 h-9 text-xs bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                      placeholder="24"
                      value={newTurnaroundHours}
                      onChange={(e) => setNewTurnaroundHours(e.target.value)}
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-neutral-400 font-medium pointer-events-none">hrs</span>
                  </div>
                </div>
              </div>

              {/* Normal Range Reference */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 block">
                  Normal Range Reference
                </label>
                <Input
                  className="h-9 text-xs bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                  placeholder="e.g. 4.5 - 11.0 × 10^3 / µL, or Negative"
                  value={newNormalRange}
                  onChange={(e) => setNewNormalRange(e.target.value)}
                />
              </div>

              {/* Description & Clinical Notes */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 block">
                  Description & Clinical Notes
                </label>
                <textarea
                  className="w-full min-h-[75px] rounded-lg bg-white border border-neutral-200 p-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  placeholder="Clinical guidelines, sample preparation, or test notes..."
                  value={newTestDescription}
                  onChange={(e) => setNewTestDescription(e.target.value)}
                />
              </div>
            </form>
          </div>

          {/* Drawer Footer */}
          <div className="p-4 border-t border-neutral-100 bg-neutral-50/70 flex justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateTestModalOpen(false)}
              className="border-neutral-200 text-neutral-700 hover:bg-neutral-100 bg-white shadow-sm h-9 px-4 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Cancel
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
                  {editingTestId ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                <>
                  {editingTestId ? <Edit size={14} /> : <Plus size={14} />}
                  {editingTestId ? 'Update Lab Test' : 'Create Lab Test'}
                </>
              )}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* View Lab Test Details Drawer */}
      <Sheet open={isViewTestModalOpen} onOpenChange={setIsViewTestModalOpen}>
        <SheetContent className="bg-white border-l border-neutral-200 sm:max-w-md md:max-w-lg w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-100 bg-neutral-50/70 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 font-bold">
              <FlaskConical className="text-blue-600" size={16} />
              Lab Test Details
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700" />
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5 bg-white">
            {viewedTest ? (
              <DetailViewBody showClose={false}>
                <DetailViewGrid className="bg-neutral-50/80 border border-neutral-200">
                  <DetailViewField label="Test Code" value={viewedTest.test_code || `LT-${viewedTest.id}`} variant="highlight" />
                  <DetailViewField label="Test Name" value={viewedTest.test_name} />
                  <DetailViewField label="Category" value={viewedTest.category} />
                  <DetailViewField label="Sample Type" value={viewedTest.sample_type} className="capitalize" />
                  <DetailViewField label="Price" value={`₹${viewedTest.price}`} />
                  <DetailViewField label="Turnaround Hours" value={`${viewedTest.turnaround_hours || 24} hrs`} />
                  <DetailViewField label="Normal Range" value={viewedTest.normal_range || 'N/A'} />
                  <DetailViewField
                    label="Status"
                    value={viewedTest.is_active !== false ? 'Active' : 'Inactive'}
                    variant="badge"
                    badgeActive={viewedTest.is_active !== false}
                  />
                  <DetailViewField label="Description" value={viewedTest.description || 'No description provided.'} fullWidth />
                  <DetailViewField label="Created At" value={viewedTest.created_at ? new Date(viewedTest.created_at).toLocaleString() : 'N/A'} />
                  <DetailViewField label="Updated At" value={viewedTest.updated_at ? new Date(viewedTest.updated_at).toLocaleString() : 'N/A'} />
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 gap-2 text-neutral-400 text-xs">
                <Loader2 className="animate-spin text-blue-600" size={24} />
                <span>Loading test details...</span>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-neutral-100 bg-neutral-50/70 flex justify-end gap-2 shrink-0">
            {viewedTest && (
              <Button
                variant="outline"
                onClick={() => {
                  setIsViewTestModalOpen(false);
                  openEditDrawer(viewedTest);
                }}
                className="border-neutral-200 text-blue-600 hover:bg-blue-50 bg-white text-xs h-9 font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Edit size={13} /> Edit Test
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setIsViewTestModalOpen(false)}
              className="border-neutral-200 text-neutral-700 hover:bg-neutral-100 bg-white text-xs h-9 font-semibold rounded-lg cursor-pointer"
            >
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteDialog
        open={!!testToDelete}
        title="Delete Lab Test"
        description="Are you sure you want to delete this lab test? This action cannot be undone."
        onConfirm={handleDeleteTest}
        onCancel={() => setTestToDelete(null)}
        isDeleting={isDeletingTest}
      />
    </ResponsiveLayout>
  );
}
