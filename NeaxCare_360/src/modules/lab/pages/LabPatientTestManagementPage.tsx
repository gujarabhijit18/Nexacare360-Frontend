import { useState, useMemo, useEffect } from 'react';
import { Search, Plus, Printer, Eye, ClipboardList, User, Calendar, ShieldAlert, ArrowRight, X, Sparkles } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { useLab } from '../context/LabContext';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import { listLabTestsApi, listDoctorsApi, hasApiAccessToken } from '@/api/api';
import type { LabTest } from '@/api/api';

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
  const { registerPatientTest, testOrders } = useLab();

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
  
  const [testType, setTestType] = useState('Complete Blood Count (CBC)');
  const [selectedTestId, setSelectedTestId] = useState('');
  const [referredDoctor, setReferredDoctor] = useState('Dr. Alexander Ross');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Urgent' | 'Critical'>('Normal');
  const [remarks, setRemarks] = useState('');

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);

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
          const merged = [...apiItems];
          const standardTests = [
            { id: 1, test_name: "Complete Blood Count (CBC)", test_code: "CBC-01" },
            { id: 2, test_name: "Lipid Panel", test_code: "LIP-02" },
            { id: 3, test_name: "Troponin Test", test_code: "TRO-03" },
            { id: 4, test_name: "CT Scan Brain", test_code: "CTS-04" },
            { id: 5, test_name: "X-Ray Chest", test_code: "XRY-05" },
            { id: 6, test_name: "Liver Function Test (LFT)", test_code: "LFT-06" },
            { id: 7, test_name: "Thyroid Stimulating Hormone (TSH)", test_code: "TSH-07" },
            { id: 8, test_name: "Urine Routine Analysis", test_code: "URA-08" }
          ];
          standardTests.forEach(st => {
            const exists = apiItems.some(item => item.test_name.toLowerCase() === st.test_name.toLowerCase());
            if (!exists) {
              merged.push({
                id: st.id,
                test_name: st.test_name,
                test_code: st.test_code,
                category: "General",
                description: st.test_name,
                price: 1000,
                sample_type: "Blood",
                turnaround_hours: 24,
                normal_range: "N/A",
                is_active: true,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              } as any);
            }
          });
          setLabTests(merged);
          if (merged.length > 0) {
            setTestType(merged[0].test_name);
            setSelectedTestId(String(merged[0].id));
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
  
  // Form validations & alerts
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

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
      setTestType('Complete Blood Count (CBC)');
      setSelectedTestId('');
    }
    if (doctorsList.length > 0) {
      setSelectedDoctorId(String(doctorsList[0].id));
      setReferredDoctor(`Dr. ${doctorsList[0].first_name} ${doctorsList[0].last_name}`);
    } else {
      setReferredDoctor('Dr. Alexander Ross');
      setSelectedDoctorId('');
    }
    setPriority('Normal');
    setRemarks('');
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || !patientAge || !patientContact) {
      showToast('Please fill out all required fields.', 'error');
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

      showToast(`Test Registration Created. Order: ${orderId}`, 'success');
      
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
      showToast(err?.message || 'Registration failed.', 'error');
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
    setSelectedHistoryPatient(matched || { name: patientName, id: 'Unknown', age: 'N/A', gender: 'N/A', contact: 'N/A' });
    setShowHistoryModal(true);
  };

  // Get other test orders for this patient
  const patientHistoryOrders = useMemo(() => {
    if (!selectedHistoryPatient) return [];
    return testOrders.filter(o => o.patientName.toLowerCase() === selectedHistoryPatient.name.toLowerCase());
  }, [testOrders, selectedHistoryPatient]);

  return (
    <div className="space-y-6 text-slate-100">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Patient Test Registration</h1>
        <p className="text-slate-400 text-sm mt-0.5">Register new patients for laboratory diagnostics or select existing ones.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Registration Form */}
        <div className="lg:col-span-1">
          <GlassCard className="h-full border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
            <div className="flex justify-between items-center pb-2 border-b border-white/5">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Plus size={16} className="text-cyan-400" />
                Register Lab Test
              </h3>
              <button onClick={handleResetForm} className="text-[10px] text-slate-400 hover:text-white">Clear</button>
            </div>

            {/* Existing Patient Dropdown selection */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Search Existing Patient</label>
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
                  <option key={p.id} className="bg-[#0b0f19]" value={p.id}>{p.name} ({p.id})</option>
                ))}
              </select>
            </div>

            <form onSubmit={handleRegister} className="space-y-3.5 text-xs">
              <div className="space-y-2.5 p-3 rounded-xl bg-white/5 border border-white/5">
                <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Patient Demographics</p>
                
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Patient Name *</label>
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
                    <label className="text-[9px] font-semibold text-slate-400">Age *</label>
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
                    <label className="text-[9px] font-semibold text-slate-400">Gender *</label>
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
                  <label className="text-[9px] font-semibold text-slate-400">Contact Number *</label>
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
                  <label className="text-[9px] font-semibold text-slate-400">Address</label>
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
                    <label className="text-[9px] font-semibold text-slate-400">Auto Generated Lab ID</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-slate-400 font-mono"
                      value={previewLabTestId}
                      disabled
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Test Type</label>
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
                    {labTests.length > 0 ? (
                      labTests.map(t => (
                        <option key={t.id} className="bg-[#0b0f19]" value={String(t.id)}>{t.test_name}</option>
                      ))
                    ) : (
                      <>
                        <option className="bg-[#0b0f19]" value="Complete Blood Count (CBC)">Complete Blood Count (CBC)</option>
                        <option className="bg-[#0b0f19]" value="Lipid Panel">Lipid Panel</option>
                        <option className="bg-[#0b0f19]" value="Troponin Test">Troponin Test</option>
                        <option className="bg-[#0b0f19]" value="CT Scan Brain">CT Scan Brain</option>
                        <option className="bg-[#0b0f19]" value="X-Ray Chest">X-Ray Chest</option>
                        <option className="bg-[#0b0f19]" value="Liver Function Test (LFT)">Liver Function Test (LFT)</option>
                        <option className="bg-[#0b0f19]" value="Thyroid Stimulating Hormone (TSH)">Thyroid Stimulating Hormone (TSH)</option>
                        <option className="bg-[#0b0f19]" value="Urine Routine Analysis">Urine Routine Analysis</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Referred Doctor</label>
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
                      {doctorsList.length > 0 ? (
                        doctorsList.map(d => (
                          <option key={d.id} className="bg-[#0b0f19]" value={String(d.id)}>
                            Dr. {d.first_name} {d.last_name} ({d.specialization})
                          </option>
                        ))
                      ) : (
                        <>
                          <option className="bg-[#0b0f19]" value="Dr. Alexander Ross">Dr. Alexander Ross</option>
                          <option className="bg-[#0b0f19]" value="Dr. Sarah Jenkins">Dr. Sarah Jenkins</option>
                          <option className="bg-[#0b0f19]" value="Dr. Michael Chang">Dr. Michael Chang</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-slate-400">Priority</label>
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
                  <label className="text-[9px] font-semibold text-slate-400">Remarks / Clinical Notes</label>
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
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  className="pl-8 h-7 text-xs bg-white/5 border-white/10 text-white placeholder:text-slate-400"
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
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        row.priority === 'Critical' ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' :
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
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${
                        row.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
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
                              patientAge: 32, // Mock fallback
                              patientGender: 'Male',
                              patientContact: '9876543201',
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
                        <button
                          onClick={() => viewHistory(row.patientName)}
                          className="p-1 hover:bg-white/10 rounded-lg text-indigo-400"
                          title="View History"
                        >
                          <Eye size={12} />
                        </button>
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

      {/* Slip Modal */}
      <AnimatePresence>
        {showSlipModal && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <Printer className="text-cyan-400" size={16} />
                  Registration Slip Preview
                </span>
                <button onClick={() => setShowSlipModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              {/* Slip content printable area */}
              <div className="p-5 space-y-4 bg-white text-slate-800 text-[10px] leading-relaxed font-mono select-none" id="printable-slip">
                <div className="text-center pb-2 border-b border-dashed border-slate-300">
                  <h4 className="font-extrabold text-sm text-slate-900">NEXACARE DIAGNOSTICS</h4>
                  <p className="text-[8px] text-slate-500">123 Health Ave, Medical District</p>
                  <p className="text-[8px] text-slate-500 font-bold mt-1">TEST REGISTRATION SLIP</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-slate-700">
                  <div><span className="font-bold">Lab Test ID:</span> {selectedOrder.labTestId}</div>
                  <div><span className="font-bold">Order ID:</span> {selectedOrder.id}</div>
                  <div><span className="font-bold">Date:</span> {selectedOrder.registrationDate}</div>
                  <div><span className="font-bold">Priority:</span> {selectedOrder.priority}</div>
                </div>

                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="text-xs font-bold text-slate-900 uppercase">Patient Information</div>
                  <div><span className="font-bold">Name:</span> {selectedOrder.patientName}</div>
                  <div><span className="font-bold">Age/Gender:</span> {selectedOrder.patientAge} Y / {selectedOrder.patientGender}</div>
                  <div><span className="font-bold">Contact:</span> {selectedOrder.patientContact}</div>
                </div>

                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="text-xs font-bold text-slate-900 uppercase">Registered Diagnostic</div>
                  <div><span className="font-bold">Test Type:</span> {selectedOrder.testType}</div>
                  <div><span className="font-bold">Ref Doctor:</span> {selectedOrder.referredDoctor}</div>
                  {selectedOrder.remarks && <div><span className="font-bold">Remarks:</span> {selectedOrder.remarks}</div>}
                </div>

                <div className="text-center pt-4 border-t border-dashed border-slate-300 space-y-1">
                  <div className="inline-block px-4 py-1.5 bg-slate-100 rounded text-center text-xs font-bold border border-slate-200 tracking-widest">
                    * {selectedOrder.labTestId} *
                  </div>
                  <p className="text-[7px] text-slate-400 mt-1">Scan barcode at collection station.</p>
                </div>
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-end gap-2 text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowSlipModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                  Close
                </Button>
                <Button size="sm" onClick={() => {
                  window.print();
                }} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                  Print Slip
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* History Modal */}
      <AnimatePresence>
        {showHistoryModal && selectedHistoryPatient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <ClipboardList className="text-cyan-400" size={16} />
                  Patient Test History
                </span>
                <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="flex gap-4 p-3 bg-white/5 border border-white/5 rounded-xl text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-semibold">Patient Name</span>
                    <span className="font-bold text-white text-sm">{selectedHistoryPatient.name}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-semibold">Age / Gender</span>
                    <span className="text-white">{selectedHistoryPatient.age} Y / {selectedHistoryPatient.gender}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-semibold">Contact</span>
                    <span className="text-white">{selectedHistoryPatient.contact}</span>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <p className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">Historical Registrations ({patientHistoryOrders.length})</p>
                  
                  {patientHistoryOrders.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No past diagnostic registrations found.</p>
                  ) : (
                    <div className="space-y-2">
                      {patientHistoryOrders.map((o) => (
                        <div key={o.id} className="p-3 bg-white/5 border border-white/5 rounded-xl flex justify-between items-center text-xs">
                          <div>
                            <p className="font-semibold text-white">{o.testType}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">Order Ref: {o.id} • Doctor: {o.doctorName}</p>
                            {o.notes && <p className="text-[9px] text-slate-500 italic mt-1">Note: {o.notes}</p>}
                          </div>
                          <div className="text-right">
                            <span className={`px-2 py-0.5 rounded-lg text-[9px] font-semibold ${getStatusBadgeClass(o.status)}`}>
                              {o.status}
                            </span>
                            <p className="text-[9px] text-slate-500 mt-1">{o.orderDate}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-end text-xs">
                <Button size="sm" onClick={() => setShowHistoryModal(false)} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                  Close
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 dark:bg-emerald-500/20' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400 dark:bg-rose-500/20'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
