import { useState, useMemo, useEffect } from 'react';
import { Search, Plus, Printer, ClipboardList, User, Calendar, ShieldAlert, ArrowRight, Sparkles, X, Edit, Trash2 } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { listLabTestsApi, listDoctorsApi, hasApiAccessToken, createLabTestApi, listDepartmentsApi, updateLabTestApi, deleteLabTestApi, getLabTestByIdApi } from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import type { LabTest } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


const getStatusBadgeClass = (status: string) => {
  switch (status) {
    case 'Approved': return 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';
    case 'Completed': return 'bg-purple-500/10 text-purple-500 border border-purple-500/20';
    case 'In Progress': return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
    default: return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
  }
};

export function LabPatientTestManagementPage() {
  const { patients } = useApp();
  const { registerPatientTest, testOrders, refreshOrders } = useLab();
  const { toast } = useToast();

  // Active Tab state (Create New Lab Test is default 1st tab)
  const [activeTab, setActiveTab] = useState<'create-lab-test' | 'patient-test-registration'>('create-lab-test');

  const [testToDelete, setTestToDelete] = useState<string | number | null>(null);
  const [isDeletingTest, setIsDeletingTest] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');

  // Registration State
  const [isNewPatient, setIsNewPatient] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState('');

  // Form fields
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientContact, setPatientContact] = useState('');
  const [patientAddress, setPatientAddress] = useState('');

  const [testType, setTestType] = useState('');
  const [selectedTestId, setSelectedTestId] = useState('');
  const [referredDoctor, setReferredDoctor] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Urgent' | 'Critical'>('Normal');
  const [remarks, setRemarks] = useState('');

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);

  // Create New Lab Test Form State
  const [newTestCode, setNewTestCode] = useState('');
  const [newTestName, setNewTestName] = useState('');
  const [newTestCategory, setNewTestCategory] = useState('Biochemistry');
  const [newSampleType, setNewSampleType] = useState('Blood');
  const [newTestPrice, setNewTestPrice] = useState('');
  const [newTurnaroundHours, setNewTurnaroundHours] = useState('24');
  const [newNormalRange, setNewNormalRange] = useState('');
  const [newTestDescription, setNewTestDescription] = useState('');
  const [newTestStatus, setNewTestStatus] = useState<'Active' | 'Inactive'>('Active');
  const [masterTestSearchQuery, setMasterTestSearchQuery] = useState('');
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('1');
  const [isCreateTestModalOpen, setIsCreateTestModalOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);

  const [isViewTestModalOpen, setIsViewTestModalOpen] = useState(false);
  const [viewedTest, setViewedTest] = useState<LabTest | null>(null);
  const [viewingTestId, setViewingTestId] = useState<string | number | null>(null);

  const handleViewTest = async (id: string | number) => {
    setViewingTestId(id);
    try {
      const res = await getLabTestByIdApi(id);
      if (res?.success && res.data) {
        setViewedTest(res.data as LabTest);
        setIsViewTestModalOpen(true);
      } else {
        toast.error(res?.message || 'Failed to fetch lab test details.');
      }
    } catch (err: any) {
      showApiError(err, 'Failed to fetch lab test details.');
    } finally {
      setViewingTestId(null);
    }
  };

  const openCreateDrawer = () => {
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
    setIsCreateTestModalOpen(true);
  };

  const openEditDrawer = (test: LabTest) => {
    setEditingTestId(String(test.id));
    setNewTestCode(test.test_code || '');
    setNewTestName(test.test_name || '');
    setNewTestCategory(test.category || 'Biochemistry');
    setNewSampleType(test.sample_type ? test.sample_type.charAt(0).toUpperCase() + test.sample_type.slice(1) : 'Blood');
    setNewTestPrice(String(test.price || ''));
    setNewTurnaroundHours(String(test.turnaround_hours || '24'));
    setNewNormalRange(test.normal_range || '');
    setNewTestDescription(test.description || '');
    setNewTestStatus(test.is_active !== false ? 'Active' : 'Inactive');
    setSelectedDepartmentId(String(test.department_id || 1));
    setIsCreateTestModalOpen(true);
  };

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

  const handleTestFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestName || !newTestPrice) {
      toast.error('Please fill in Test Name and Price.');
      return;
    }

    setIsCreatingTest(true);
    try {
      const payload: any = {
        test_code: newTestCode.trim(),
        test_name: newTestName.trim(),
        category: newTestCategory || 'Biochemistry',
        description: newTestDescription.trim() || 'Laboratory Diagnostic Test',
        price: Number(newTestPrice),
        sample_type: newSampleType.toLowerCase(),
        turnaround_hours: Number(newTurnaroundHours) || 24,
        normal_range: newNormalRange.trim() || 'Normal',
        department_id: selectedDepartmentId ? Number(selectedDepartmentId) : 1,
        is_active: newTestStatus === 'Active'
      };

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
        } else {
          toast.error(res?.message || 'Failed to update lab test.');
        }
      } else {
        const res = await createLabTestApi(payload);
        if (res?.success && res?.data) {
          toast.success(res.message || `Lab Test "${res.data.test_name}" created successfully!`);
          setLabTests(prev => [(res.data as LabTest), ...prev]);
          setIsCreateTestModalOpen(false);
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

  useEffect(() => {
    const fetchLabTestsAndDoctors = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const [testsRes, doctorsRes] = await Promise.all([
          listLabTestsApi({ page: 1, size: 100 }),
          listDoctorsApi({ page: 1, size: 1000 }).catch(err => {
            console.error('Failed to fetch doctors in page:', err);
            return { success: false, data: { items: [] } };
          })
        ]);

        if (testsRes?.success && testsRes?.data?.items) {
          const apiItems = testsRes.data.items;
          setLabTests(apiItems);
          if (apiItems.length > 0) {
            setTestType(apiItems[0].test_name);
            setSelectedTestId(String(apiItems[0].id));
          } else {
            setTestType('');
            setSelectedTestId('');
          }
        }

        if (doctorsRes?.success && doctorsRes?.data?.items) {
          setDoctorsList(doctorsRes.data.items);
          if (doctorsRes.data.items.length > 0) {
            setSelectedDoctorId(String(doctorsRes.data.items[0].id));
            setReferredDoctor(`Dr. ${doctorsRes.data.items[0].first_name} ${doctorsRes.data.items[0].last_name}`);
          }
        }
      } catch (err) {
        console.error('Failed to fetch lab tests or doctors:', err);
      }
    };
    fetchLabTestsAndDoctors();
  }, []);

  // Modals
  const [showSlipModal, setShowSlipModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedHistoryPatient, setSelectedHistoryPatient] = useState<any>(null);

  // Generate a preview Lab Test ID for the form
  const previewLabTestId = "Pending Generation";

  // Handle selecting an existing patient
  const handleSelectPatient = (patientId: string) => {
    const p = patients.find(pat => pat.id === patientId && pat.dbId !== undefined);
    if (p) {
      setIsNewPatient(false);
      setSelectedPatientId(p.id);
      setPatientName(p.name);
      setPatientAge(String(p.age));
      setPatientGender(p.gender as any);
      setPatientContact(p.phone);
      setPatientAddress(p.address || '');
    }
  };

  const handleResetForm = () => {
    setIsNewPatient(true);
    setSelectedPatientId('');
    setPatientName('');
    setPatientAge('');
    setPatientGender('Male');
    setPatientContact('');
    setPatientAddress('');
    if (labTests.length > 0) {
      setTestType(labTests[0].test_name);
      setSelectedTestId(String(labTests[0].id));
    } else {
      setTestType('');
      setSelectedTestId('');
    }
    if (doctorsList.length > 0) {
      setSelectedDoctorId(String(doctorsList[0].id));
      setReferredDoctor(`Dr. ${doctorsList[0].first_name} ${doctorsList[0].last_name}`);
    } else {
      setReferredDoctor('');
      setSelectedDoctorId('');
    }
    setPriority('Normal');
    setRemarks('');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || !patientAge || !patientContact) {
      toast.error('Please fill out all required fields.');
      return;
    }

    try {
      const orderId = await registerPatientTest(
        {
          isNew: isNewPatient,
          patientId: isNewPatient ? undefined : selectedPatientId,
          name: patientName,
          age: Number(patientAge),
          gender: patientGender,
          contact: patientContact,
          address: patientAddress,
        },
        {
          testType,
          testTypeId: selectedTestId ? Number(selectedTestId) : undefined,
          doctorId: selectedDoctorId ? Number(selectedDoctorId) : undefined,
          referredDoctor,
          priority,
          remarks,
        }
      );

      toast.success(`Test Registration Created. Order: ${orderId}`);

      // Auto open slip preview
      const createdOrder = {
        id: orderId,
        labTestId: previewLabTestId,
        patientName,
        patientAge,
        patientGender,
        patientContact,
        testType,
        referredDoctor,
        priority,
        remarks,
        registrationDate: new Date().toLocaleDateString(),
      };
      setSelectedOrder(createdOrder);
      setShowSlipModal(true);
      handleResetForm();
    } catch (err: any) {
      showApiError(err, 'Registration failed.');
    }
  };

  // Filter registrations list to only show pending registrations
  const filteredOrders = useMemo(() => {
    return testOrders.filter(o => {
      if (o.dbId === undefined) return false;
      const isPending = o.status === 'Pending';
      if (!isPending) return false;

      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.patientName.toLowerCase().includes(q) ||
        o.testType.toLowerCase().includes(q) ||
        o.doctorName.toLowerCase().includes(q)
      );
    });
  }, [testOrders, searchQuery]);

  const viewHistory = (patientName: string) => {
    const matched = patients.find(p => p.dbId !== undefined && p.name.toLowerCase() === patientName.toLowerCase());
    setSelectedHistoryPatient(matched || { name: patientName, id: '', age: '', gender: '', contact: '' });
    setShowHistoryModal(true);
  };

  // Get other test orders for this patient
  const patientHistoryOrders = useMemo(() => {
    if (!selectedHistoryPatient) return [];
    return testOrders.filter(o => o.dbId !== undefined && o.patientName.toLowerCase() === selectedHistoryPatient.name.toLowerCase());
  }, [testOrders, selectedHistoryPatient]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6 text-neutral-100"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-neutral-900 tracking-tight">
            Laboratory Test List
          </h1>
          <p className="text-neutral-500 text-sm mt-0.5">
            Add new diagnostic test definitions to the laboratory master List.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 h-9 text-xs bg-white border-neutral-200 text-neutral-800 placeholder:text-neutral-400 rounded-xl focus:border-cyan-500/50"
              placeholder="Search test code, name, category..."
              value={masterTestSearchQuery}
              onChange={(e) => setMasterTestSearchQuery(e.target.value)}
            />
          </div>
          <Button
            onClick={openCreateDrawer}
            className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold text-xs h-9 px-4 rounded-xl flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-all whitespace-nowrap"
          >
            <Plus size={15} /> Create Lab Test
          </Button>
          <RefreshButton onRefresh={refreshOrders} />
        </div>
      </div>

      {/* Master Lab Tests Catalog UI */}
      <div className="grid grid-cols-1 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-100 text-[10px] uppercase font-bold text-neutral-500 tracking-wider">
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
                  {filteredMasterTests.map((test) => (
                    <tr key={test.id} className="hover:bg-neutral-50/50 transition-colors group">
                      <td className="px-4 py-3 font-mono font-medium text-cyan-600">{test.test_code || `LT-${test.id}`}</td>
                      <td className="px-4 py-3 font-semibold text-neutral-900">{test.test_name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 bg-blue-50 border border-blue-100 text-blue-600 rounded-md text-[10px]">{test.category}</span>
                      </td>
                      <td className="px-4 py-3 capitalize text-neutral-500">{test.sample_type}</td>
                      <td className="px-4 py-3 font-medium text-emerald-600">₹{test.price}</td>
                      <td className="px-4 py-3 text-neutral-500">{test.turnaround_hours || 24} hrs</td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${test.is_active !== false
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          : 'bg-rose-50 text-rose-600 border border-rose-200'
                          }`}>
                          {test.is_active !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <ViewActionButton
                            onClick={() => handleViewTest(test.id)}
                            title="View Lab Test"
                            size={14}
                            loading={viewingTestId === test.id}
                          />
                          <button
                            onClick={() => openEditDrawer(test)}
                            className="p-1.5 hover:bg-neutral-100 rounded-lg text-blue-500 transition-colors"
                            title="Edit Lab Test"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => setTestToDelete(test.id)}
                            className="p-1.5 hover:bg-neutral-100 rounded-lg text-rose-500 transition-colors"
                            title="Delete Lab Test"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      {/* Create/Edit Lab Test Drawer */}
      <Sheet open={isCreateTestModalOpen} onOpenChange={setIsCreateTestModalOpen}>
        <SheetContent className="bg-[#0b0f19] border-l border-white/10 sm:max-w-md w-full p-0 flex flex-col">
          <SheetHeader className="p-5 border-b border-white/10 bg-white/5 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-white font-bold">
              <Sparkles className="text-cyan-400" size={16} />
              {editingTestId ? 'Edit Lab Test Definition' : 'New Lab Test Definition'}
            </SheetTitle>
            <SheetCloseButton className="text-slate-400 hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto">
            <div className="p-4 bg-cyan-900/10 border-b border-cyan-500/20 text-xs text-cyan-200">
              {editingTestId ? 'Update diagnostic test parameters.' : 'Configure diagnostic test parameters in the master catalog.'}
            </div>
            <form onSubmit={handleTestFormSubmit} className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Test Code</label>
                <Input
                  className="h-9 text-xs bg-[#131b2c] border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                  placeholder="E.g., CBC-101"
                  value={newTestCode}
                  onChange={(e) => setNewTestCode(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Test Name *</label>
                <Input
                  className="h-9 text-xs bg-[#131b2c] border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                  placeholder="E.g., Complete Blood Count"
                  value={newTestName}
                  onChange={(e) => setNewTestName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Category / Dept</label>
                  <select
                    className="w-full h-9 rounded-xl bg-[#131b2c] border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Sample Specimen</label>
                  <select
                    className="w-full h-9 rounded-xl bg-[#131b2c] border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={newSampleType}
                    onChange={(e) => setNewSampleType(e.target.value)}
                  >
                    <option value="Blood">Blood</option>
                    <option value="Urine">Urine</option>
                    <option value="Stool">Stool</option>
                    <option value="Saliva">Saliva</option>
                    <option value="Sputum">Sputum</option>
                    <option value="Tissue">Tissue</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Price (₹ / $) *</label>
                  <Input
                    className="h-9 text-xs bg-[#131b2c] border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                    placeholder="E.g., 500"
                    type="number"
                    value={newTestPrice}
                    onChange={(e) => setNewTestPrice(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Turnaround (Hours)</label>
                  <Input
                    className="h-9 text-xs bg-[#131b2c] border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                    placeholder="E.g., 24"
                    type="number"
                    value={newTurnaroundHours}
                    onChange={(e) => setNewTurnaroundHours(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Normal Range Reference</label>
                <Input
                  className="h-9 text-xs bg-[#131b2c] border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                  placeholder="E.g., 4.5 - 11.0 x10^3/uL"
                  value={newNormalRange}
                  onChange={(e) => setNewNormalRange(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Status</label>
                <select
                  className="w-full h-9 rounded-xl bg-[#131b2c] border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={newTestStatus}
                  onChange={(e) => setNewTestStatus(e.target.value as any)}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Description / Notes</label>
                <textarea
                  className="w-full min-h-[70px] rounded-xl bg-[#131b2c] border border-white/10 p-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Enter clinical guidelines..."
                  value={newTestDescription}
                  onChange={(e) => setNewTestDescription(e.target.value)}
                />
              </div>

              <div className="pt-4 flex gap-3 pb-8">
                <Button
                  type="submit"
                  disabled={isCreatingTest}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold h-10 rounded-xl shadow-lg shadow-cyan-500/25 disabled:opacity-50"
                >
                  {isCreatingTest ? 'Saving...' : (editingTestId ? 'Update Lab Test' : 'Create Lab Test')}
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>

      {/* View Lab Test Details Sheet */}
      <Sheet open={isViewTestModalOpen} onOpenChange={setIsViewTestModalOpen}>
        <SheetContent className="bg-[#0b0f19] border-l border-white/10 sm:max-w-md w-full p-0 flex flex-col">
          <SheetHeader className="p-5 border-b border-white/10 bg-white/5 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-white font-bold">
              <Sparkles className="text-cyan-400" size={16} />
              Lab Test Details
            </SheetTitle>
            <SheetCloseButton className="text-slate-400 hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-5">
            {viewedTest ? (
              <DetailViewBody showClose={false}>
                <DetailViewGrid>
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
              <div className="flex items-center justify-center h-40 text-neutral-400 text-sm">
                Loading test details...
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={!!testToDelete}
        title="Delete Lab Test"
        description="Are you sure you want to delete this lab test? This action cannot be undone."
        onConfirm={handleDeleteTest}
        onCancel={() => setTestToDelete(null)}
        isDeleting={isDeletingTest}
      />

    </ResponsiveLayout >
  );
}
