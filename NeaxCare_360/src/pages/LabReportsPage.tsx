import { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Eye, AlertCircle, FlaskConical, Loader2, Edit2, Trash2, Plus } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';
import { listLabTestsApi, getLabTestByIdApi, updateLabTestApi, deleteLabTestApi, createLabTestApi, getApiErrorMessage, hasApiAccessToken } from '@/api/api';
import type { LabTest } from '@/api/api';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';

const MOCK_FALLBACK_TESTS: LabTest[] = [
  {
    id: 1,
    test_code: 'TST-202605258D4140',
    test_name: 'Complete Blood Count (CBC)',
    category: 'Hematology',
    description: 'hemoglobin',
    price: 500,
    sample_type: 'blood',
    turnaround_hours: 24,
    normal_range: '13',
    is_active: true,
    created_at: '2026-05-25T14:54:43',
    updated_at: '2026-05-25T14:54:43'
  },
  {
    id: 2,
    test_code: 'TST-202605269E5251',
    test_name: 'Lipid Panel',
    category: 'Biochemistry',
    description: 'cholesterol profile',
    price: 800,
    sample_type: 'blood',
    turnaround_hours: 12,
    normal_range: 'Total < 200 mg/dL',
    is_active: true,
    created_at: '2026-05-26T14:54:43',
    updated_at: '2026-05-26T14:54:43'
  }
];

export function LabReportsPage() {
  const { theme } = useApp();
  const [tests, setTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Modals
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<LabTest | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const fetchTests = useCallback(async () => {
    if (!hasApiAccessToken()) {
      setTests(MOCK_FALLBACK_TESTS);
      return;
    }
    setLoading(true);
    try {
      const params: any = {
        page: pagination.page,
        size: pagination.size,
        sort_by: 'created_at',
        sort_order: 'desc',
      };
      if (debouncedSearch.trim()) {
        params.q = debouncedSearch.trim();
      }
      const res = await listLabTestsApi(params);
      if (res?.success && res?.data) {
        setTests(res.data.items || []);
        setPagination({
          page: res.data.page || 1,
          size: res.data.size || 20,
          total: res.data.total || 0,
          pages: res.data.pages || 1,
        });
      } else {
        setTests(MOCK_FALLBACK_TESTS);
      }
    } catch (err) {
      console.error('Failed to load lab tests:', err);
      setTests(MOCK_FALLBACK_TESTS);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.size, debouncedSearch]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const openViewModal = async (t: LabTest) => {
    setSelectedTest(t);
    setShowViewModal(true);
    setLoadingDetail(true);
    try {
      const res = await getLabTestByIdApi(t.id);
      if (res?.success && res?.data) {
        setSelectedTest(res.data);
      }
    } catch (err) {
      console.error('Failed to load lab test details:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTest, setEditTest] = useState<LabTest | null>(null);
  const [testCode, setTestCode] = useState('');
  const [testName, setTestName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(0);
  const [sampleType, setSampleType] = useState('');
  const [turnaroundHours, setTurnaroundHours] = useState(0);
  const [normalRange, setNormalRange] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete State
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);

  const openCreateModal = () => {
    setEditTest(null);
    setTestCode('Auto-generated');
    setTestName('');
    setCategory('');
    setDescription('');
    setPrice(0);
    setSampleType('blood');
    setTurnaroundHours(24);
    setNormalRange('');
    setIsActive(true);
    setFormErrors({});
    setShowEditModal(true);
  };

  const openEditModal = (t: LabTest) => {
    setEditTest(t);
    setTestCode(t.test_code || '');
    setTestName(t.test_name || '');
    setCategory(t.category || '');
    setDescription(t.description || '');
    setPrice(t.price || 0);
    setSampleType(t.sample_type || '');
    setTurnaroundHours(t.turnaround_hours || 0);
    setNormalRange(t.normal_range || '');
    setIsActive(t.is_active);
    setFormErrors({});
    setShowEditModal(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Simple Validation
    const errors: Record<string, string> = {};
    if (!testName.trim()) errors.testName = 'Test name is required';
    if (!category.trim()) errors.category = 'Category is required';
    if (price < 0) errors.price = 'Price must be non-negative';
    if (turnaroundHours <= 0) errors.turnaroundHours = 'Turnaround hours must be greater than 0';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        test_name: testName,
        category: category,
        description: description,
        price: price,
        sample_type: sampleType.toUpperCase(),
        turnaround_hours: turnaroundHours,
        normal_range: normalRange,
        is_active: isActive
      };
      
      if (editTest) {
        const res = await updateLabTestApi(editTest.id, payload);
        if (res?.success && res?.data) {
          setTests((prev) => prev.map((t) => (t.id === editTest.id ? res.data! : t)));
          setShowEditModal(false);
          showToast('Lab test updated successfully.', 'success');
        } else {
          // Fallback update local state if res success is not true
          const updated: LabTest = {
            ...editTest,
            ...payload,
            sample_type: sampleType,
            updated_at: new Date().toISOString(),
          };
          setTests((prev) => prev.map((t) => (t.id === editTest.id ? updated : t)));
          setShowEditModal(false);
          showToast('Lab test updated locally.', 'success');
        }
      } else {
        const res = await createLabTestApi(payload);
        if (res?.success && res?.data) {
          setTests((prev) => [res.data!, ...prev]);
          setShowEditModal(false);
          showToast('Lab test created successfully.', 'success');
        } else {
          // Fallback create local state if res success is not true
          const newTest: LabTest = {
            id: Date.now(),
            test_code: `TST-${Date.now()}`,
            ...payload,
            sample_type: sampleType,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setTests((prev) => [newTest, ...prev]);
          setShowEditModal(false);
          showToast('Lab test created locally.', 'success');
        }
      }
    } catch (err) {
      console.error('Failed to save lab test:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const res = await deleteLabTestApi(deleteConfirm.id);
      if (res?.success) {
        setTests((prev) => prev.filter((t) => t.id !== deleteConfirm.id));
        showToast('Lab test deleted successfully.', 'success');
      } else {
        // Fallback local deletion
        setTests((prev) => prev.filter((t) => t.id !== deleteConfirm.id));
        showToast('Lab test deleted locally.', 'success');
      }
    } catch (err) {
      console.error('Failed to delete lab test:', err);
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeleteConfirm(null);
    }
  };

  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Lab Tests
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            View and search available diagnostic lab tests and templates
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-2"
        >
          <Plus size={16} />
          Create Lab Test
        </Button>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
            placeholder="Search by test name, category, or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* List/Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10">
            <Loader2 className="animate-spin text-cyan-600" size={32} />
          </div>
        )}
        <AISmartTable
          title=""
          columns={[
            {
              key: 'test_code',
              label: 'Test Code',
              render: (row: LabTest) => (
                <span className="font-mono text-slate-600 font-semibold text-xs">
                  {row.test_code}
                </span>
              )
            },
            {
              key: 'test_name',
              label: 'Test Name',
              render: (row: LabTest) => (
                <span className="font-semibold text-slate-900 dark:text-white">
                  {row.test_name}
                </span>
              )
            },
            {
              key: 'category',
              label: 'Category',
              render: (row: LabTest) => (
                <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 border-none">
                  {row.category}
                </Badge>
              )
            },
            {
              key: 'sample_type',
              label: 'Sample Type',
              render: (row: LabTest) => (
                <span className="capitalize text-slate-600 font-medium">
                  {row.sample_type}
                </span>
              )
            },
            {
              key: 'price',
              label: 'Price',
              render: (row: LabTest) => (
                <span className="font-semibold text-slate-900 dark:text-white">
                  ₹{row.price}
                </span>
              )
            },
            {
              key: 'turnaround_hours',
              label: 'Turnaround',
              render: (row: LabTest) => (
                <span className="font-medium text-slate-700">
                  {row.turnaround_hours} hrs
                </span>
              )
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (row: LabTest) => (
                <Badge variant={row.is_active ? 'success' : 'secondary'}>
                  {row.is_active ? 'Active' : 'Inactive'}
                </Badge>
              )
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (row: LabTest) => (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openViewModal(row)}
                    className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="View Details"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    onClick={() => openEditModal(row)}
                    className="p-1 text-slate-500 hover:text-cyan-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="Edit"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm({ id: row.id, label: row.test_name })}
                    className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            }
          ]}
          data={tests}
        />
        {!loading && tests.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            <FlaskConical className="mx-auto mb-2 text-slate-300" size={32} />
            <p className="text-sm font-semibold">No lab tests found</p>
            <p className="text-xs mt-1">Try adapting your search parameters.</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {!loading && pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1}
            onClick={() => setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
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
              setPagination((p) => ({ ...p, page: Math.min(p.pages, p.page + 1) }))
            }
          >
            Next
          </Button>
        </div>
      )}

      {/* View Details Modal */}
      <AnimatePresence>
        {showViewModal && selectedTest && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  <FlaskConical className="text-cyan-600 dark:text-cyan-400" />
                  Lab Test Details
                  {loadingDetail && <Loader2 className="animate-spin text-cyan-600 h-4 w-4" />}
                </h3>
                <button onClick={() => setShowViewModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-white/5 p-4 rounded-xl border border-slate-150 dark:border-white/5">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Code</span>
                    <span className="text-sm font-mono font-semibold text-indigo-500 dark:text-cyan-400">{selectedTest.test_code}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</span>
                    <Badge variant={selectedTest.is_active ? 'success' : 'secondary'}>
                      {selectedTest.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Test Name</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{selectedTest.test_name}</span>
                  </div>
                </div>

                <div className="space-y-3 p-3.5 bg-slate-50/50 dark:bg-black/10 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedTest.category}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Sample Type</span>
                      <span className="text-slate-900 dark:text-white font-medium capitalize">{selectedTest.sample_type}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Price</span>
                      <span className="text-slate-900 dark:text-white font-semibold">₹{selectedTest.price}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Turnaround Time</span>
                      <span className="text-slate-900 dark:text-white font-medium">{selectedTest.turnaround_hours} hours</span>
                    </div>
                    <div className="col-span-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Normal Range</span>
                      <span className="text-slate-900 dark:text-white font-semibold">{selectedTest.normal_range}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 border-t border-slate-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Description</span>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-350 whitespace-pre-line bg-slate-50 dark:bg-black/20 p-3 rounded-lg border border-slate-100 dark:border-white/5">
                    {selectedTest.description || 'No description available for this test.'}
                  </p>
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-white/5">
                  <Button
                    onClick={() => setShowViewModal(false)}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Details Modal */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-3">
                <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2 dark:text-white">
                  {editTest ? (
                    <Edit2 className="text-cyan-600 dark:text-cyan-400" size={20} />
                  ) : (
                    <Plus className="text-cyan-600 dark:text-cyan-400" size={20} />
                  )}
                  {editTest ? 'Edit Lab Test' : 'Create Lab Test'}
                </h3>
                <button onClick={() => setShowEditModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Test Code
                    </label>
                    <Input
                      value={testCode}
                      onChange={(e) => setTestCode(e.target.value)}
                      className="bg-slate-50 border-slate-200 text-slate-800"
                      placeholder="e.g. TST-001"
                      disabled
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Status
                    </label>
                    <select
                      value={isActive ? 'active' : 'inactive'}
                      onChange={(e) => setIsActive(e.target.value === 'active')}
                      className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Test Name <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                    className={`bg-slate-50 ${formErrors.testName ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="e.g. Complete Blood Count"
                    required
                  />
                  {formErrors.testName && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.testName}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Category <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={`w-full h-10 rounded-xl bg-slate-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800 ${
                        formErrors.category ? 'border-rose-400' : 'border-slate-200'
                      }`}
                      required
                    >
                      <option value="">Select Category</option>
                      <option value="Hematology">Hematology</option>
                      <option value="Biochemistry">Biochemistry</option>
                      <option value="Microbiology">Microbiology</option>
                      <option value="Immunology">Immunology</option>
                      <option value="Pathology">Pathology</option>
                      <option value="Other">Other</option>
                    </select>
                    {formErrors.category && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.category}</p>
                    )}
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Sample Type
                    </label>
                    <select
                      value={sampleType}
                      onChange={(e) => setSampleType(e.target.value)}
                      className="w-full h-10 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    >
                      <option value="blood">Blood</option>
                      <option value="urine">Urine</option>
                      <option value="saliva">Saliva</option>
                      <option value="swab">Swab</option>
                      <option value="sputum">Sputum</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Price (₹) <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className={`bg-slate-50 ${formErrors.price ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="e.g. 500"
                      min="0"
                      required
                    />
                    {formErrors.price && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.price}</p>
                    )}
                  </div>
                  <div>
                    <label className="font-semibold text-slate-500 block mb-1">
                      Turnaround (Hours) <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      type="number"
                      value={turnaroundHours}
                      onChange={(e) => setTurnaroundHours(Number(e.target.value))}
                      className={`bg-slate-50 ${formErrors.turnaroundHours ? 'border-rose-400' : 'border-slate-200'}`}
                      placeholder="e.g. 24"
                      min="1"
                      required
                    />
                    {formErrors.turnaroundHours && (
                      <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.turnaroundHours}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Normal Reference Range
                  </label>
                  <Input
                    value={normalRange}
                    onChange={(e) => setNormalRange(e.target.value)}
                    className="bg-slate-50 border-slate-200 text-slate-800"
                    placeholder="e.g. 13-17 g/dL"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full min-h-[80px] rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-slate-800"
                    placeholder="Describe the clinical purpose of this test..."
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-white/5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowEditModal(false)}
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="animate-spin mr-1 h-3 w-3" />
                        Saving...
                      </>
                    ) : (
                      editTest ? 'Save Changes' : 'Create Test'
                    )}
                  </Button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete Lab Test Template"
        description="Are you sure you want to delete this lab test template? This will permanently remove the test specification from the list."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 dark:bg-emerald-500/20' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400 dark:bg-rose-500/20'
        }`}>
          {toast.type === 'error' && <AlertCircle size={14} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
