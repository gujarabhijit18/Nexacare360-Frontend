import { useState, useMemo, useEffect } from 'react';
import { Search, Plus, Printer, ClipboardList, User, Calendar, ShieldAlert, ArrowRight, Sparkles, X } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { listLabTestsApi, listDoctorsApi, hasApiAccessToken, createLabTestApi, listDepartmentsApi } from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import type { LabTest } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';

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

  const handleCreateLabTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestName || !newTestPrice) {
      toast.error('Please fill in Test Name and Price.');
      return;
    }

    setIsCreatingTest(true);
    try {
      const payload: any = {
        test_name: newTestName.trim(),
        category: newTestCategory || 'Biochemistry',
        description: newTestDescription.trim() || 'Laboratory Diagnostic Test',
        price: Number(newTestPrice),
        sample_type: newSampleType.toLowerCase(),
        turnaround_hours: Number(newTurnaroundHours) || 24,
        normal_range: newNormalRange.trim() || 'Normal',
        department_id: selectedDepartmentId ? Number(selectedDepartmentId) : 1
      };

      const res = await createLabTestApi(payload);

      if (res?.success && res?.data) {
        toast.success(res.message || `Lab Test "${res.data.test_name}" created successfully!`);

        // Use actual API response data returned from backend
        if (res.data) setLabTests(prev => [res.data as typeof prev[number], ...prev]);

        // Reset Form
        setNewTestCode('');
        setNewTestName('');
        setNewTestCategory('Biochemistry');
        setNewSampleType('Blood');
        setNewTestPrice('');
        setNewTurnaroundHours('24');
        setNewNormalRange('');
        setNewTestDescription('');
        setNewTestStatus('Active');
        setIsCreateTestModalOpen(false);
      } else {
        toast.error(res?.message || 'Failed to create lab test.');
      }
    } catch (err: any) {
      showApiError(err, 'Failed to create lab test.');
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
  const previewLabTestId = useMemo(() => {
    return `L-${1000 + testOrders.length + 1}`;
  }, [testOrders]);

  // Handle selecting an existing patient
  const handleSelectPatient = (patientId: string) => {
    const p = patients.find(pat => pat.id === patientId);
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
    const matched = patients.find(p => p.name.toLowerCase() === patientName.toLowerCase());
    setSelectedHistoryPatient(matched || { name: patientName, id: '', age: '', gender: '', contact: '' });
    setShowHistoryModal(true);
  };

  // Get other test orders for this patient
  const patientHistoryOrders = useMemo(() => {
    if (!selectedHistoryPatient) return [];
    return testOrders.filter(o => o.patientName.toLowerCase() === selectedHistoryPatient.name.toLowerCase());
  }, [testOrders, selectedHistoryPatient]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6 text-neutral-100"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            {activeTab === 'create-lab-test' ? 'Create New Lab Test' : 'Patient Test Registration'}
          </h1>
          <p className="text-neutral-400 text-sm mt-0.5">
            {activeTab === 'create-lab-test'
              ? 'Add new diagnostic test definitions to the laboratory master catalog.'
              : 'Register new patients for laboratory diagnostics or select existing ones.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            onClick={() => setIsCreateTestModalOpen(true)}
            className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-cyan-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus size={15} />
            Create New Lab Test
          </Button>

          <div className="flex gap-2 bg-white/5 border border-white/10 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('create-lab-test')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'create-lab-test'
                  ? 'bg-cyan-500 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5'
                }`}
            >
              Test Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('patient-test-registration')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'patient-test-registration'
                  ? 'bg-cyan-500 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5'
                }`}
            >
              Patient Registration
            </button>
          </div>
          <RefreshButton onRefresh={refreshOrders} />
        </div>
      </div>

      {/* Tab 1: Master Lab Tests Catalog UI */}
      {activeTab === 'create-lab-test' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Create Lab Test Form */}
          <div className="lg:col-span-1">
            <GlassCard className="h-full border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
              <div className="flex justify-between items-center pb-3 border-b border-white/10">
                <div>
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <Sparkles size={18} className="text-cyan-400" />
                    Create Lab Test
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setNewTestCode('');
                      setNewTestName('');
                      setNewTestCategory('Biochemistry');
                      setNewSampleType('Blood');
                      setNewTestPrice('');
                      setNewTurnaroundHours('24');
                      setNewNormalRange('');
                      setNewTestDescription('');
                      setNewTestStatus('Active');
                    }}
                    className="text-[10px] text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <form onSubmit={handleCreateLabTestSubmit} className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Test Code *</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    placeholder="E.g., CBC-101, LPT-202"
                    value={newTestCode}
                    onChange={(e) => setNewTestCode(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Test Name *</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    placeholder="E.g., Complete Blood Count"
                    value={newTestName}
                    onChange={(e) => setNewTestName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Category / Dept</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={newTestCategory}
                      onChange={(e) => setNewTestCategory(e.target.value)}
                    >
                      <option className="bg-[#0b0f19]" value="Biochemistry">Biochemistry</option>
                      <option className="bg-[#0b0f19]" value="Hematology">Hematology</option>
                      <option className="bg-[#0b0f19]" value="Microbiology">Microbiology</option>
                      <option className="bg-[#0b0f19]" value="Pathology">Pathology</option>
                      <option className="bg-[#0b0f19]" value="Immunology">Immunology</option>
                      <option className="bg-[#0b0f19]" value="Radiology">Radiology</option>
                      <option className="bg-[#0b0f19]" value="Cardiology">Cardiology</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Sample Specimen</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={newSampleType}
                      onChange={(e) => setNewSampleType(e.target.value)}
                    >
                      <option className="bg-[#0b0f19]" value="Blood">Blood</option>
                      <option className="bg-[#0b0f19]" value="Urine">Urine</option>
                      <option className="bg-[#0b0f19]" value="Stool">Stool</option>
                      <option className="bg-[#0b0f19]" value="Saliva">Saliva</option>
                      <option className="bg-[#0b0f19]" value="Sputum">Sputum</option>
                      <option className="bg-[#0b0f19]" value="Tissue">Tissue</option>
                      <option className="bg-[#0b0f19]" value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Price (₹ / $) *</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white"
                      placeholder="E.g., 500"
                      type="number"
                      value={newTestPrice}
                      onChange={(e) => setNewTestPrice(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">Turnaround (Hours)</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white"
                      placeholder="E.g., 24"
                      type="number"
                      value={newTurnaroundHours}
                      onChange={(e) => setNewTurnaroundHours(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Normal Range Reference</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    placeholder="E.g., 4.5 - 11.0 x10^3/uL"
                    value={newNormalRange}
                    onChange={(e) => setNewNormalRange(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Status</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={newTestStatus}
                    onChange={(e) => setNewTestStatus(e.target.value as any)}
                  >
                    <option className="bg-[#0b0f19]" value="Active">Active</option>
                    <option className="bg-[#0b0f19]" value="Inactive">Inactive</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Description / Clinical Notes</label>
                  <textarea
                    className="w-full min-h-[50px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="Enter clinical guidelines or test notes..."
                    value={newTestDescription}
                    onChange={(e) => setNewTestDescription(e.target.value)}
                  />
                </div>

                <Button type="submit" disabled={isCreatingTest} className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold h-9 mt-2 disabled:opacity-50">
                  {isCreatingTest ? 'Creating Lab Test...' : <><Plus size={14} className="mr-1.5" /> Save Lab Test</>}
                </Button>
              </form>
            </GlassCard>
          </div>

          {/* Right: Master Lab Tests Catalog Table */}
          <div className="lg:col-span-2">
            <GlassCard className="h-full border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-2 border-b border-white/5">
                <h3 className="font-bold text-sm text-white">Laboratory Test Catalog</h3>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400" />
                  <Input
                    className="pl-8 h-7 text-xs bg-white/5 border-white/10 text-white placeholder:text-neutral-400"
                    placeholder="Search test code, name, category..."
                    value={masterTestSearchQuery}
                    onChange={(e) => setMasterTestSearchQuery(e.target.value)}
                  />
                </div>
                <Button
                  onClick={() => setIsCreateTestModalOpen(true)}
                  className="bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-semibold text-xs h-8 px-3 rounded-xl flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  Add Test Definition
                </Button>
              </div>

              <div className="overflow-hidden">
                <AISmartTable
                  title=""
                  columns={[
                    { key: 'test_code', label: 'Test Code', render: (row) => <span className="font-mono text-cyan-400 font-bold">{row.test_code || `LT-${row.id}`}</span> },
                    { key: 'test_name', label: 'Test Name', render: (row) => <span className="font-semibold text-white">{row.test_name}</span> },
                    { key: 'category', label: 'Category', render: (row) => <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/20 text-[10px]">{row.category}</Badge> },
                    { key: 'sample_type', label: 'Sample Type', render: (row) => <span className="capitalize text-slate-300">{row.sample_type}</span> },
                    { key: 'price', label: 'Price', render: (row) => <span className="font-bold text-emerald-400">₹{row.price}</span> },
                    { key: 'turnaround_hours', label: 'Turnaround', render: (row) => `${row.turnaround_hours || 24} hrs` },
                    {
                      key: 'is_active',
                      label: 'Status',
                      render: (row) => (
                        <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold ${row.is_active !== false
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                          {row.is_active !== false ? 'Active' : 'Inactive'}
                        </span>
                      )
                    }
                  ]}
                  data={filteredMasterTests}
                />
              </div>
            </GlassCard>
          </div>
        </div>
      )}

{/* Tab 2: Patient Test Registration UI */ }
{
  activeTab === 'patient-test-registration' && (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Registration Form */}
      <div className="lg:col-span-1">
        <GlassCard className="h-full border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
          <div className="flex justify-between items-center pb-2 border-b border-white/5">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Plus size={16} className="text-cyan-400" />
              Register Lab Test
            </h3>
            <button onClick={handleResetForm} className="text-[10px] text-neutral-400 hover:text-white">Clear</button>
          </div>

          {/* Existing Patient Dropdown selection */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Search Existing Patient</label>
            <select
              className="w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
              value={selectedPatientId}
              onChange={(e) => {
                if (e.target.value === 'new') {
                  handleResetForm();
                } else {
                  handleSelectPatient(e.target.value);
                }
              }}
            >
              <option className="bg-[#0b0f19]" value="new">-- Register New Patient --</option>
              {patients.map(p => (
                <option key={p.id} className="bg-[#0b0f19]" value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
            <div className="space-y-2.5 p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Patient Demographics</p>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-neutral-400">Patient Name *</label>
                <Input
                  className="h-8 text-xs bg-white/5 border-white/10 text-white"
                  placeholder="Enter name"
                  value={patientName}
                  disabled={!isNewPatient}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Age *</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    placeholder="Age"
                    type="number"
                    value={patientAge}
                    disabled={!isNewPatient}
                    onChange={(e) => setPatientAge(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Gender *</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={patientGender}
                    disabled={!isNewPatient}
                    onChange={(e) => setPatientGender(e.target.value as any)}
                  >
                    <option className="bg-[#0b0f19]" value="Male">Male</option>
                    <option className="bg-[#0b0f19]" value="Female">Female</option>
                    <option className="bg-[#0b0f19]" value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-neutral-400">Contact Number *</label>
                <Input
                  className="h-8 text-xs bg-white/5 border-white/10 text-white"
                  placeholder="Mobile number"
                  value={patientContact}
                  disabled={!isNewPatient}
                  onChange={(e) => setPatientContact(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-neutral-400">Address</label>
                <Input
                  className="h-8 text-xs bg-white/5 border-white/10 text-white"
                  placeholder="Residential Address"
                  value={patientAddress}
                  disabled={!isNewPatient}
                  onChange={(e) => setPatientAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2.5 p-3 rounded-xl bg-white/5 border border-white/5">
              <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Test Details</p>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1 col-span-2">
                  <label className="text-[9px] font-semibold text-neutral-400">Auto Generated Lab ID</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-neutral-400 font-mono"
                    value={previewLabTestId}
                    disabled
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-neutral-400">Test Type</label>
                <select
                  className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={selectedTestId}
                  onChange={(e) => {
                    setSelectedTestId(e.target.value);
                    const test = labTests.find(t => String(t.id) === e.target.value);
                    if (test) {
                      setTestType(test.test_name);
                    } else {
                      setTestType(e.target.value);
                    }
                  }}
                >
                  <option className="bg-[#0b0f19]" value="">
                    {labTests.length > 0 ? 'Select test type' : 'No tests available'}
                  </option>
                  {labTests.map(t => (
                    <option key={t.id} className="bg-[#0b0f19]" value={String(t.id)}>{t.test_name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Referred Doctor</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={selectedDoctorId}
                    onChange={(e) => {
                      setSelectedDoctorId(e.target.value);
                      const doc = doctorsList.find(d => String(d.id) === e.target.value);
                      if (doc) {
                        setReferredDoctor(`Dr. ${doc.first_name} ${doc.last_name}`);
                      } else {
                        setReferredDoctor(e.target.value);
                      }
                    }}
                  >
                    <option className="bg-[#0b0f19]" value="">
                      {doctorsList.length > 0 ? 'Select referred doctor' : 'No doctors available'}
                    </option>
                    {doctorsList.map(d => (
                      <option key={d.id} className="bg-[#0b0f19]" value={String(d.id)}>
                        Dr. {d.first_name} {d.last_name} ({d.specialization})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">Priority</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                  >
                    <option className="bg-[#0b0f19]" value="Normal">Normal</option>
                    <option className="bg-[#0b0f19]" value="Urgent">Urgent</option>
                    <option className="bg-[#0b0f19]" value="Critical">Critical (STAT)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-neutral-400">Remarks / Clinical Notes</label>
                <textarea
                  className="w-full min-h-[60px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Enter special remarks..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold h-9">
              Generate Test ID & Register
            </Button>
          </form>
        </GlassCard>
      </div>

      {/* Right: Existing Registrations list */}
      <div className="lg:col-span-2">
        <GlassCard className="h-full border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-2 border-b border-white/5">
            <h3 className="font-bold text-sm text-white">Pending Registrations</h3>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400" />
              <Input
                className="pl-8 h-7 text-xs bg-white/5 border-white/10 text-white placeholder:text-neutral-400"
                placeholder="Search by patient, order, test..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-hidden">
            <AISmartTable
              title=""
              columns={[
                { key: 'id', label: 'Order ID' },
                { key: 'patientName', label: 'Patient Name' },
                { key: 'testType', label: 'Test Type' },
                { key: 'doctorName', label: 'Doctor' },
                {
                  key: 'priority',
                  label: 'Priority',
                  render: (row) => (
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${row.priority === 'Critical' ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' :
                        row.priority === 'Urgent' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                          'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                      }`}>
                      {row.priority}
                    </span>
                  )
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${row.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
                        row.status === 'Completed' ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20' :
                          row.status === 'In Progress' ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' :
                            'bg-amber-500/10 text-amber-500'
                      }`}>
                      {row.status}
                    </span>
                  )
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  render: (row) => (
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedOrder({
                            ...row,
                            labTestId: `L-${row.id.split('-')[1]}`,
                            patientAge: '',
                            patientGender: '',
                            patientContact: '',
                            registrationDate: row.orderDate,
                            remarks: row.notes,
                          });
                          setShowSlipModal(true);
                        }}
                        className="p-1 hover:bg-white/10 rounded-lg text-cyan-400"
                        title="Print Registration Slip"
                      >
                        <Printer size={12} />
                      </button>
                      <ViewActionButton
                        onClick={() => viewHistory(row.patientName)}
                        title="View History"
                        size={12}
                        variant="dark"
                      />
                    </div>
                  )
                }
              ]}
              data={filteredOrders}
            />
          </div>
        </GlassCard>
      </div>
    </div>
  )
}

{/* Slip Modal */ }
<Sheet open={showSlipModal && !!selectedOrder} onOpenChange={(val) => { if (!val) setShowSlipModal(false); }}>
  <SheetContent>
    <SheetHeader>
      <SheetTitle className="flex items-center gap-1.5 text-sm">
        <Printer className="text-cyan-400" size={16} />
        Registration Slip Preview
      </SheetTitle>
      <SheetCloseButton />
    </SheetHeader>
    <SheetBody>
      {selectedOrder && (
        <DetailViewBody showClose={false}>
          <DetailViewGrid>
            <DetailViewField label="Lab Test ID" value={selectedOrder.labTestId} variant="highlight" />
            <DetailViewField label="Order ID" value={selectedOrder.id} variant="mono" />
            <DetailViewField label="Date" value={selectedOrder.registrationDate} variant="mono" />
            <DetailViewField label="Priority" value={selectedOrder.priority} />
            <DetailViewField label="Patient Name" value={selectedOrder.patientName} fullWidth />
            <DetailViewField
              label="Age / Gender"
              value={`${selectedOrder.patientAge} Y / ${selectedOrder.patientGender}`}
            />
            <DetailViewField label="Contact" value={selectedOrder.patientContact} />
            <DetailViewField label="Test Type" value={selectedOrder.testType} fullWidth />
            <DetailViewField label="Ref Doctor" value={selectedOrder.referredDoctor} />
            {selectedOrder.remarks && (
              <DetailViewField label="Remarks" value={selectedOrder.remarks} fullWidth />
            )}
          </DetailViewGrid>

          {/* Slip content printable area */}
          <div className="p-5 space-y-4 bg-white text-neutral-800 text-[10px] leading-relaxed font-mono select-none rounded-lg border border-neutral-200" id="printable-slip">
            <div className="text-center pb-2 border-b border-dashed border-neutral-300">
              <h4 className="font-extrabold text-sm text-neutral-900">NEXACARE DIAGNOSTICS</h4>
              <p className="text-[8px] text-neutral-500">123 Health Ave, Medical District</p>
              <p className="text-[8px] text-neutral-500 font-bold mt-1">TEST REGISTRATION SLIP</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-neutral-700">
              <div><span className="font-bold">Lab Test ID:</span> {selectedOrder.labTestId}</div>
              <div><span className="font-bold">Order ID:</span> {selectedOrder.id}</div>
              <div><span className="font-bold">Date:</span> {selectedOrder.registrationDate}</div>
              <div><span className="font-bold">Priority:</span> {selectedOrder.priority}</div>
            </div>

            <div className="border-t border-neutral-200 pt-2 space-y-1">
              <div className="text-xs font-bold text-neutral-900 uppercase">Patient Information</div>
              <div><span className="font-bold">Name:</span> {selectedOrder.patientName}</div>
              <div><span className="font-bold">Age/Gender:</span> {selectedOrder.patientAge} Y / {selectedOrder.patientGender}</div>
              <div><span className="font-bold">Contact:</span> {selectedOrder.patientContact}</div>
            </div>

            <div className="border-t border-neutral-200 pt-2 space-y-1">
              <div className="text-xs font-bold text-neutral-900 uppercase">Registered Diagnostic</div>
              <div><span className="font-bold">Test Type:</span> {selectedOrder.testType}</div>
              <div><span className="font-bold">Ref Doctor:</span> {selectedOrder.referredDoctor}</div>
              {selectedOrder.remarks && <div><span className="font-bold">Remarks:</span> {selectedOrder.remarks}</div>}
            </div>

            <div className="text-center pt-4 border-t border-dashed border-neutral-300 space-y-1">
              <div className="inline-block px-4 py-1.5 bg-neutral-100 rounded text-center text-xs font-bold border border-neutral-200 tracking-widest">
                * {selectedOrder.labTestId} *
              </div>
              <p className="text-[7px] text-neutral-400 mt-1">Scan barcode at collection station.</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 text-xs">
            <Button variant="outline" size="sm" onClick={() => setShowSlipModal(false)} className="text-neutral-700 border-neutral-200 hover:bg-neutral-50">
              Close
            </Button>
            <Button size="sm" onClick={() => {
              window.print();
            }} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
              Print Slip
            </Button>
          </div>
        </DetailViewBody>
      )}
    </SheetBody>
  </SheetContent>
</Sheet>

{/* History Modal */ }
<Sheet open={showHistoryModal && !!selectedHistoryPatient} onOpenChange={(val) => { if (!val) setShowHistoryModal(false); }}>
  <SheetContent>
    <SheetHeader>
      <SheetTitle className="flex items-center gap-1.5 text-sm">
        <ClipboardList className="text-cyan-400" size={16} />
        Patient Test History
      </SheetTitle>
      <SheetCloseButton />
    </SheetHeader>
    <SheetBody>
      {selectedHistoryPatient && (
        <DetailViewBody onClose={() => setShowHistoryModal(false)}>
          <DetailViewGrid>
            <DetailViewField label="Patient Name" value={selectedHistoryPatient.name} fullWidth />
            <DetailViewField
              label="Age / Gender"
              value={`${selectedHistoryPatient.age} Y / ${selectedHistoryPatient.gender}`}
            />
            <DetailViewField label="Contact" value={selectedHistoryPatient.contact} />
          </DetailViewGrid>

          <div className="space-y-3.5">
            <p className="text-[11px] font-bold text-cyan-600 uppercase tracking-wider">
              Historical Registrations ({patientHistoryOrders.length})
            </p>

            {patientHistoryOrders.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">No past diagnostic registrations found.</p>
            ) : (
              <div className="space-y-2">
                {patientHistoryOrders.map((o) => (
                  <div key={o.id} className="p-3 bg-white border border-neutral-200 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-semibold text-neutral-900">{o.testType}</p>
                      <p className="text-[10px] text-neutral-400 mt-0.5">Order Ref: {o.id} • Doctor: {o.doctorName}</p>
                      {o.notes && <p className="text-[9px] text-neutral-500 italic mt-1">Note: {o.notes}</p>}
                    </div>
                    <div className="text-right">
                      <span className={`px-2 py-0.5 rounded-lg text-[9px] font-semibold ${getStatusBadgeClass(o.status)}`}>
                        {o.status}
                      </span>
                      <p className="text-[9px] text-neutral-500 mt-1">{o.orderDate}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DetailViewBody>
      )}
    </SheetBody>
  </SheetContent>
</Sheet>
{/* Create New Lab Test Definition Modal */ }
{
  isCreateTestModalOpen && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl bg-[#0b0f19] border border-cyan-500/20 rounded-2xl shadow-2xl shadow-cyan-950/50 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-white/10 bg-white/5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Plus size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base text-white tracking-tight">New Lab Test Definition</h3>
              <p className="text-xs text-slate-400">Configure diagnostic test parameters in the master catalog</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateTestModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleCreateLabTestSubmit} className="p-6 space-y-4 text-xs overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Test Code *</label>
              <Input
                className="h-9 text-xs bg-white/5 border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                placeholder="E.g., CBC-101, LPT-202"
                value={newTestCode}
                onChange={(e) => setNewTestCode(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Test Name *</label>
              <Input
                className="h-9 text-xs bg-white/5 border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                placeholder="E.g., Complete Blood Count"
                value={newTestName}
                onChange={(e) => setNewTestName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Category / Dept</label>
              <select
                className="w-full h-9 rounded-xl bg-slate-900 border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
                className="w-full h-9 rounded-xl bg-slate-900 border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Price (₹ / $) *</label>
              <Input
                className="h-9 text-xs bg-white/5 border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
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
                className="h-9 text-xs bg-white/5 border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                placeholder="E.g., 24"
                type="number"
                value={newTurnaroundHours}
                onChange={(e) => setNewTurnaroundHours(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Normal Range Reference</label>
              <Input
                className="h-9 text-xs bg-white/5 border-white/10 text-white focus:border-cyan-500/50 rounded-xl"
                placeholder="E.g., 4.5 - 11.0 x10^3/uL"
                value={newNormalRange}
                onChange={(e) => setNewNormalRange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Status</label>
              <select
                className="w-full h-9 rounded-xl bg-slate-900 border border-white/10 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                value={newTestStatus}
                onChange={(e) => setNewTestStatus(e.target.value as any)}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Description / Clinical Notes</label>
            <textarea
              className="w-full min-h-[70px] rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
              placeholder="Enter clinical guidelines or test notes..."
              value={newTestDescription}
              onChange={(e) => setNewTestDescription(e.target.value)}
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                setNewTestCode('');
                setNewTestName('');
                setNewTestCategory('Biochemistry');
                setNewSampleType('Blood');
                setNewTestPrice('');
                setNewTurnaroundHours('24');
                setNewNormalRange('');
                setNewTestDescription('');
                setNewTestStatus('Active');
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Clear Form
            </button>
            <button
              type="button"
              onClick={() => setIsCreateTestModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <Button
              type="submit"
              disabled={isCreatingTest}
              className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold h-9 px-5 rounded-xl shadow-lg shadow-cyan-500/25 disabled:opacity-50"
            >
              {isCreatingTest ? 'Creating Lab Test...' : <><Plus size={14} className="mr-1.5" /> Save Lab Test</>}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

    </ResponsiveLayout >
  );
}
