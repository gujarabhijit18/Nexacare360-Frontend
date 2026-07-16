import { useState, useMemo, useEffect } from 'react';
import { Search, ClipboardList, Printer, Trash2, Calendar, FileText, ArrowRight, X, User, CheckCircle, RefreshCw, AlertTriangle, Eye } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { useApp } from '@/context/AppContext';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { motion, AnimatePresence } from 'framer-motion';
import { listLabTestsApi, hasApiAccessToken, getLabOrderByIdApi, listDoctorsApi, listAppointmentsApi } from '@/api/api';
import type { LabTest } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { Appointment } from '@/data/appointments';

export function LabTestOrderManagementPage() {
  const { testOrders, createOrderFromPrescription, cancelOrder, updateOrderStatus, refreshOrders } = useLab();
  const { patients, appointments } = useApp();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Form State for creating order
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [prescriptionPatientName, setPrescriptionPatientName] = useState('');
  const [prescriptionDoctorName, setPrescriptionDoctorName] = useState('Dr. Alexander Ross');
  const [prescriptionTestType, setPrescriptionTestType] = useState('Complete Blood Count (CBC)');
  const [prescriptionPriority, setPrescriptionPriority] = useState<'Normal' | 'Urgent' | 'Critical'>('Normal');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);

  useEffect(() => {
    const fetchDoctors = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          setDoctorsList(res.data.items);
          if (res.data.items.length > 0) {
            const firstDoc = res.data.items[0];
            setPrescriptionDoctorName(`Dr. ${firstDoc.first_name} ${firstDoc.last_name}`);
          }
        }
      } catch (err) {
        console.error('Failed to fetch doctors:', err);
      }
    };
    fetchDoctors();
  }, []);

  useEffect(() => {
    const fetchAppointments = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listAppointmentsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          const mapped = res.data.items.map((item: any) => mapApiAppointmentToFrontend(item));
          setAppointmentsList(mapped);
        }
      } catch (err) {
        console.error('Failed to fetch appointments:', err);
      }
    };
    fetchAppointments();
  }, []);

  useEffect(() => {
    setSelectedAppointmentId('');
  }, [prescriptionPatientName]);

  const patientAppointments = useMemo(() => {
    if (!prescriptionPatientName) return [];
    
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    const selectedPatient = patients.find(p => p.name.toLowerCase().trim() === prescriptionPatientName.toLowerCase().trim());
    const listToFilter = appointmentsList.length > 0 ? appointmentsList : appointments;
    
    return listToFilter.filter(appt => {
      const nameMatch = appt.patientName.toLowerCase().trim() === prescriptionPatientName.toLowerCase().trim();
      const idMatch = selectedPatient ? String(appt.patientId) === String(selectedPatient.id) : false;
      const dateMatch = appt.date ? appt.date <= todayStr : true;
      return (nameMatch || idMatch) && dateMatch;
    }).map(appt => {
      let doctorName = appt.doctorName;
      const isPlaceholder = !doctorName || 
                            doctorName === 'Unknown Doctor' || 
                            doctorName.toLowerCase().includes('doctor #') || 
                            !isNaN(Number(doctorName)) || 
                            doctorName.toLowerCase() === 'doctor';
                            
      if (isPlaceholder && doctorsList.length > 0) {
        let lookupId = appt.doctorId && appt.doctorId !== 'undefined' ? appt.doctorId : '';
        if (!lookupId && doctorName) {
          if (!isNaN(Number(doctorName))) {
            lookupId = doctorName;
          } else {
            const numMatch = doctorName.match(/\d+/);
            if (numMatch) {
              lookupId = numMatch[0];
            }
          }
        }
        if (lookupId) {
          const matchedDoc = doctorsList.find(d => String(d.id) === String(lookupId));
          if (matchedDoc) {
            doctorName = `Dr. ${matchedDoc.first_name || ''} ${matchedDoc.last_name || ''}`.trim();
          }
        }
      }
      return { ...appt, doctorName };
    });
  }, [appointmentsList, appointments, prescriptionPatientName, patients, doctorsList]);

  useEffect(() => {
    const fetchLabTests = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listLabTestsApi({ page: 1, size: 100 });
        if (res?.success && res?.data?.items) {
          const apiItems = res.data.items;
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
            setPrescriptionTestType(merged[0].test_name);
          }
        }
      } catch (err) {
        console.error('Failed to fetch lab tests:', err);
      }
    };
    fetchLabTests();
  }, []);

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        setIsRefreshing(true);
        try {
          await refreshOrders();
        } catch (err) {
          console.error('Failed to load initial orders:', err);
        } finally {
          setIsRefreshing(false);
        }
      }
    };
    initLoad();
  }, []);

  // Modals
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailedOrder, setDetailedOrder] = useState<any>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleRefresh = async () => {
    if (!hasApiAccessToken()) return;
    setIsRefreshing(true);
    try {
      await refreshOrders();
      showToast('Orders refreshed successfully.', 'success');
    } catch (err) {
      showToast('Failed to refresh orders.', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleViewDetail = async (order: any) => {
    setSelectedOrder(order);
    setDetailedOrder(null);
    setShowDetailModal(true);

    const idToFetch = order.dbId;
    if (!idToFetch || isNaN(Number(idToFetch))) {
      // Fallback to local mock order details directly (prevents calling /lab/orders/ or invalid strings)
      setDetailedOrder(order);
      return;
    }

    if (!hasApiAccessToken()) {
      setDetailedOrder(order);
      return;
    }

    setLoadingDetail(true);
    try {
      const res = await getLabOrderByIdApi(Number(idToFetch));
      if (res?.success && res?.data) {
        setDetailedOrder(res.data);
      } else {
        setDetailedOrder(order);
      }
    } catch (err) {
      console.error('Failed to fetch order details:', err);
      setDetailedOrder(order);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionPatientName) {
      showToast('Patient Name is required.', 'error');
      return;
    }

    try {
      const finalNotes = selectedAppointmentId
        ? `[Appointment: #${selectedAppointmentId}] ${prescriptionNotes}`.trim()
        : prescriptionNotes;

      await createOrderFromPrescription({
        patientName: prescriptionPatientName,
        doctorName: prescriptionDoctorName,
        testType: prescriptionTestType,
        priority: prescriptionPriority,
        notes: finalNotes,
      });

      showToast('Order created from prescription successfully.', 'success');
      setShowCreateModal(false);
      
      // Reset form
      setPrescriptionPatientName('');
      if (doctorsList.length > 0) {
        setPrescriptionDoctorName(`Dr. ${doctorsList[0].first_name} ${doctorsList[0].last_name}`);
      } else {
        setPrescriptionDoctorName('Dr. Alexander Ross');
      }
      setPrescriptionTestType(labTests.length > 0 ? labTests[0].test_name : 'Complete Blood Count (CBC)');
      setPrescriptionPriority('Normal');
      setPrescriptionNotes('');
      setSelectedAppointmentId('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to create order.', 'error');
    }
  };

  const handleCancel = () => {
    if (!selectedOrder) return;
    try {
      cancelOrder(selectedOrder.id);
      showToast(`Order ${selectedOrder.id} canceled.`, 'success');
      setShowCancelModal(false);
      setSelectedOrder(null);
    } catch (err) {
      showToast('Failed to cancel order.', 'error');
    }
  };

  const handleFetchStatus = async (order: any) => {
    const idToFetch = order.dbId;
    if (!idToFetch || isNaN(Number(idToFetch))) {
      showToast('Cannot fetch status for mock/local order.', 'error');
      return;
    }
    if (!hasApiAccessToken()) {
      showToast('Access token not found.', 'error');
      return;
    }

    try {
      const res = await getLabOrderByIdApi(Number(idToFetch));
      if (res?.success && res?.data) {
        const statusRaw = String(res.data.status).toLowerCase();
        const status =
          statusRaw === 'approved' ? 'Approved' :
          statusRaw === 'completed' ? 'Completed' :
          (statusRaw === 'processing' || statusRaw === 'in_progress' || statusRaw === 'collected' || statusRaw === 'sent_to_lab') ? 'In Progress' :
          'Pending';
        updateOrderStatus(order.id, status);
        showToast(`Fetched latest status from API: ${status}`, 'success');
      } else {
        showToast('Failed to fetch status from API.', 'error');
      }
    } catch (err) {
      console.error('Failed to fetch status from API:', err);
      showToast('Failed to fetch status from API.', 'error');
    }
  };

  const filteredOrders = useMemo(() => {
    return testOrders.filter(o => {
      const matchSearch =
        o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.testType.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.doctorName.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchStatus = statusFilter === 'All' || o.status === statusFilter;
      
      return matchSearch && matchStatus;
    });
  }, [testOrders, searchQuery, statusFilter]);

  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'Critical': return 'bg-rose-500/10 text-rose-500 border border-rose-500/20';
      case 'Urgent': return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
      default: return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Approved': return 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20';
      case 'Completed': return 'bg-purple-500/10 text-purple-500 border border-purple-500/20';
      case 'In Progress': return 'bg-blue-500/10 text-blue-500 border border-blue-500/20';
      default: return 'bg-amber-500/10 text-amber-500 border border-amber-500/20';
    }
  };

  return (
    <div className="space-y-6 text-slate-100">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Test Order Management</h1>
          <p className="text-slate-400 text-sm mt-0.5">Manage prescriptions, track order lifecycles, and handle cancellations.</p>
        </div>
        <div className="flex items-center gap-2">
          {hasApiAccessToken() && (
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="border-white/10 hover:bg-white/5 text-slate-300 font-bold"
            >
              <RefreshCw size={15} className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          )}
          <Button
            onClick={() => setShowCreateModal(true)}
            className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold"
          >
            <ClipboardList size={15} className="mr-2" />
            Order from Prescription
          </Button>
        </div>
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Search & Filter bar */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-slate-400"
              placeholder="Search by order ID, patient, doctor, or test type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            {['All', 'Pending', 'In Progress', 'Completed', 'Approved'].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  statusFilter === status
                    ? 'bg-cyan-500 border-cyan-500 text-white'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-hidden">
          <AISmartTable
            title=""
            columns={[
              { key: 'id', label: 'Order ID' },
              { key: 'patientName', label: 'Patient Name' },
              { key: 'doctorName', label: 'Doctor' },
              { key: 'testType', label: 'Test Type' },
              { key: 'orderDate', label: 'Order Date' },
              {
                key: 'priority',
                label: 'Priority',
                render: (row) => (
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${getPriorityBadgeClass(row.priority)}`}>
                    {row.priority}
                  </span>
                )
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <button
                    onClick={() => handleFetchStatus(row)}
                    className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold text-left flex items-center gap-1 ${getStatusBadgeClass(row.status)} hover:opacity-80 transition-opacity`}
                    title="Click to fetch latest status from API"
                  >
                    {row.status}
                    <RefreshCw size={8} />
                  </button>
                )
              },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleViewDetail(row)}
                      className="p-1 hover:bg-white/10 rounded-lg text-cyan-400"
                      title="View Details"
                    >
                      <Eye size={12} />
                    </button>
                    <button
                      onClick={() => {
                        setSelectedOrder(row);
                        setShowPrintModal(true);
                      }}
                      className="p-1 hover:bg-white/10 rounded-lg text-cyan-400"
                      title="Print Order Receipt"
                    >
                      <Printer size={12} />
                    </button>
                    {row.status === 'Pending' && (
                      <button
                        onClick={() => {
                          setSelectedOrder(row);
                          setShowCancelModal(true);
                        }}
                        className="p-1 hover:bg-white/10 rounded-lg text-rose-400"
                        title="Cancel Order"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                )
              }
            ]}
            data={filteredOrders}
          />
        </div>
      </GlassCard>

      {/* Prescription Order Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <ClipboardList className="text-cyan-400" size={16} />
                  Create Order from Prescription
                </span>
                <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateOrder} className="p-5 space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Select Patient *</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionPatientName}
                    onChange={(e) => setPrescriptionPatientName(e.target.value)}
                    required
                  >
                    <option className="bg-[#0b0f19]" value="">-- Select Patient --</option>
                    {patients.map(p => (
                      <option key={p.id} className="bg-[#0b0f19]" value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Select Appointment</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={selectedAppointmentId}
                    onChange={(e) => {
                      const apptId = e.target.value;
                      setSelectedAppointmentId(apptId);
                      const appt = patientAppointments.find(a => String(a.id) === apptId);
                      if (appt?.doctorName) {
                        setPrescriptionDoctorName(appt.doctorName);
                      }
                    }}
                    disabled={!prescriptionPatientName}
                  >
                    <option className="bg-[#0b0f19]" value="">
                      {!prescriptionPatientName 
                        ? '-- Choose Patient First --' 
                        : patientAppointments.length === 0 
                          ? '-- No Appointments Found --' 
                          : '-- Select Appointment --'}
                    </option>
                    {patientAppointments.map(appt => (
                      <option key={appt.id} className="bg-[#0b0f19]" value={appt.id}>
                        {appt.date} {appt.time} - {appt.type} ({appt.doctorName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Doctor Name</label>
                  {selectedAppointmentId ? (
                    <Input
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-slate-300 disabled:opacity-75 disabled:cursor-not-allowed"
                      value={prescriptionDoctorName}
                      disabled
                      readOnly
                    />
                  ) : (
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={prescriptionDoctorName}
                      onChange={(e) => setPrescriptionDoctorName(e.target.value)}
                    >
                      {doctorsList.length > 0 ? (
                        doctorsList.map((d) => {
                          const fullName = `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim();
                          return (
                            <option key={d.id} className="bg-[#0b0f19]" value={fullName}>
                              {fullName} {d.specialization ? `(${d.specialization})` : ''}
                            </option>
                          );
                        })
                      ) : (
                        <>
                          <option className="bg-[#0b0f19]" value="Dr. Alexander Ross">Dr. Alexander Ross (Cardiologist)</option>
                          <option className="bg-[#0b0f19]" value="Dr. Sarah Vance">Dr. Sarah Vance (Neurologist)</option>
                          <option className="bg-[#0b0f19]" value="Dr. Emily Chen">Dr. Emily Chen (Pulmonologist)</option>
                        </>
                      )}
                    </select>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Diagnostic Test Type</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionTestType}
                    onChange={(e) => setPrescriptionTestType(e.target.value)}
                  >
                    {labTests.length > 0 ? (
                      labTests.map(t => (
                        <option key={t.id} className="bg-[#0b0f19]" value={t.test_name}>{t.test_name}</option>
                      ))
                    ) : (
                      <>
                        <option className="bg-[#0b0f19]" value="Complete Blood Count (CBC)">Complete Blood Count (CBC)</option>
                        <option className="bg-[#0b0f19]" value="Lipid Panel">Lipid Panel</option>
                        <option className="bg-[#0b0f19]" value="Troponin Test">Troponin Test</option>
                        <option className="bg-[#0b0f19]" value="CT Scan Brain">CT Scan Brain</option>
                        <option className="bg-[#0b0f19]" value="X-Ray Chest">X-Ray Chest</option>
                        <option className="bg-[#0b0f19]" value="Liver Function Test (LFT)">Liver Function Test (LFT)</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Priority Level</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionPriority}
                    onChange={(e) => setPrescriptionPriority(e.target.value as any)}
                  >
                    <option className="bg-[#0b0f19]" value="Normal">Normal</option>
                    <option className="bg-[#0b0f19]" value="Urgent">Urgent</option>
                    <option className="bg-[#0b0f19]" value="Critical">Critical (STAT)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Prescription / Clinical Notes</label>
                  <textarea
                    className="w-full min-h-[60px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="E.g., fast for 12 hours prior to collection..."
                    value={prescriptionNotes}
                    onChange={(e) => setPrescriptionNotes(e.target.value)}
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2 text-xs">
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowCreateModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                    Cancel
                  </Button>
                  <Button size="sm" type="submit" className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    Create Order
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Receipt Preview Modal */}
      <AnimatePresence>
        {showPrintModal && selectedOrder && (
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
                  Receipt Slip
                </span>
                <button onClick={() => setShowPrintModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 bg-white text-slate-800 text-[10px] leading-relaxed font-mono select-none">
                <div className="text-center pb-2 border-b border-dashed border-slate-300">
                  <h4 className="font-extrabold text-sm text-slate-900">NEXACARE DIAGNOSTICS</h4>
                  <p className="text-[8px] text-slate-500">123 Health Ave, Medical District</p>
                  <p className="text-[8px] text-slate-500 font-bold mt-1">TEST ORDER SLIP</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-slate-700">
                  <div><span className="font-bold">Order ID:</span> {selectedOrder.id}</div>
                  <div><span className="font-bold">Date:</span> {selectedOrder.orderDate}</div>
                  <div><span className="font-bold">Priority:</span> {selectedOrder.priority}</div>
                  <div><span className="font-bold">Status:</span> {selectedOrder.status}</div>
                </div>

                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="text-xs font-bold text-slate-900 uppercase">Patient Information</div>
                  <div><span className="font-bold">Name:</span> {selectedOrder.patientName}</div>
                  <div><span className="font-bold">ID:</span> {selectedOrder.patientId}</div>
                </div>

                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="text-xs font-bold text-slate-900 uppercase">Diagnostic details</div>
                  <div><span className="font-bold">Test:</span> {selectedOrder.testType}</div>
                  <div><span className="font-bold">Physician:</span> {selectedOrder.doctorName}</div>
                  {selectedOrder.notes && <div><span className="font-bold">Clinical Notes:</span> {selectedOrder.notes}</div>}
                </div>

                <div className="text-center pt-4 border-t border-dashed border-slate-300 space-y-1">
                  <div className="inline-block px-4 py-1.5 bg-slate-100 rounded text-center text-xs font-bold border border-slate-200 tracking-widest">
                    * {selectedOrder.id} *
                  </div>
                </div>
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-end gap-2 text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowPrintModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                  Close
                </Button>
                <Button size="sm" onClick={() => {
                  window.print();
                }} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                  Print Receipt
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cancel Order Modal */}
      <AnimatePresence>
        {showCancelModal && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4"
            >
              <div className="flex gap-3 items-start text-xs">
                <div className="p-2 bg-rose-500/10 rounded-lg text-rose-500">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white">Cancel Order {selectedOrder.id}?</h4>
                  <p className="text-slate-400 mt-1">This will permanently cancel and delete the test order and its sample tracking records.</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowCancelModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                  Discard
                </Button>
                <Button size="sm" onClick={handleCancel} className="bg-rose-600 hover:bg-rose-700 text-white font-bold">
                  Confirm Cancel
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>



      {/* Detailed Order View Modal */}
      <AnimatePresence>
        {showDetailModal && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <FileText className="text-cyan-400" size={16} />
                  Lab Order Specifications
                </span>
                <button onClick={() => setShowDetailModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-xs">
                {loadingDetail ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-3">
                    <RefreshCw className="h-8 w-8 text-cyan-400 animate-spin" />
                    <span className="text-slate-400 font-medium text-xs">Retrieving database order records...</span>
                  </div>
                ) : detailedOrder ? (
                  <div className="space-y-6">
                    {/* Header info row */}
                    <div className="flex justify-between items-center bg-white/5 border border-white/5 p-4 rounded-xl">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Order Number</span>
                        <div className="text-sm font-bold text-white font-mono">{detailedOrder.order_number || detailedOrder.id}</div>
                      </div>
                      <div className="flex gap-2">
                        <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase ${getPriorityBadgeClass(detailedOrder.priority || selectedOrder.priority)}`}>
                          {detailedOrder.priority || selectedOrder.priority}
                        </span>
                        <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-md uppercase ${getStatusBadgeClass(detailedOrder.status || selectedOrder.status)}`}>
                          {detailedOrder.status || selectedOrder.status}
                        </span>
                      </div>
                    </div>

                    {/* Detailed grids */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Left: Patient & Request info */}
                      <div className="space-y-4">
                        <h4 className="text-[11px] font-bold text-cyan-400 border-b border-white/5 pb-1 uppercase tracking-wider">Order & Request Info</h4>
                        
                        <div className="space-y-3 text-slate-300">
                          <div>
                            <span className="text-[9px] font-semibold text-slate-500 block">Patient Name</span>
                            <span className="font-semibold text-white">{selectedOrder.patientName}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-semibold text-slate-500 block">Ordering Physician</span>
                            <span className="font-semibold text-white">
                              {detailedOrder?.doctor 
                                ? `Dr. ${detailedOrder.doctor.first_name || ''} ${detailedOrder.doctor.last_name || ''}`.trim() || detailedOrder.doctor.name 
                                : selectedOrder?.doctorName || (detailedOrder?.doctor_id ? `Doctor #${detailedOrder.doctor_id}` : 'N/A')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] font-semibold text-slate-500 block">Order Placed At</span>
                            <span className="font-semibold text-white">
                              {detailedOrder.ordered_at ? new Date(detailedOrder.ordered_at).toLocaleString() : selectedOrder.orderDate}
                            </span>
                          </div>
                          {detailedOrder.completed_at && (
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Completed At</span>
                              <span className="font-semibold text-white">{new Date(detailedOrder.completed_at).toLocaleString()}</span>
                            </div>
                          )}
                          <div>
                            <span className="text-[9px] font-semibold text-slate-500 block">Clinical Notes / Notes</span>
                            <span className="font-semibold text-white italic">{detailedOrder.notes || 'None provided'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Lab Test Specifications */}
                      <div className="space-y-4">
                        <h4 className="text-[11px] font-bold text-cyan-400 border-b border-white/5 pb-1 uppercase tracking-wider">Lab Test Specifications</h4>
                        
                        {detailedOrder.lab_test ? (
                          <div className="space-y-3 text-slate-300">
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Test Name</span>
                              <span className="font-bold text-white text-xs">{detailedOrder.lab_test.test_name}</span>
                            </div>
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Test Code</span>
                              <span className="font-semibold text-white font-mono text-[10px]">{detailedOrder.lab_test.test_code}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-[9px] font-semibold text-slate-500 block">Category</span>
                                <span className="font-semibold text-white">{detailedOrder.lab_test.category}</span>
                              </div>
                              <div>
                                <span className="text-[9px] font-semibold text-slate-500 block">Sample Type</span>
                                <span className="font-semibold text-white uppercase">{detailedOrder.lab_test.sample_type}</span>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-[9px] font-semibold text-slate-500 block">Price</span>
                                <span className="font-semibold text-emerald-400 font-mono">₹{detailedOrder.lab_test.price}</span>
                              </div>
                              <div>
                                <span className="text-[9px] font-semibold text-slate-500 block">Turnaround Time</span>
                                <span className="font-semibold text-white">{detailedOrder.lab_test.turnaround_hours} hours</span>
                              </div>
                            </div>
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Normal Reference Range</span>
                              <span className="font-semibold text-white font-mono text-[10px]">{detailedOrder.lab_test.normal_range || 'N/A'}</span>
                            </div>
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Description</span>
                              <p className="text-slate-400 text-[10px] leading-relaxed mt-0.5">{detailedOrder.lab_test.description || 'No description available.'}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3 text-slate-300">
                            <div>
                              <span className="text-[9px] font-semibold text-slate-500 block">Test Name</span>
                              <span className="font-bold text-white text-xs">{selectedOrder.testType}</span>
                            </div>
                            <p className="text-slate-500 italic text-[10px]">Test specifications were not returned by the backend database. Using offline fallbacks.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-slate-400">
                    Order details could not be parsed.
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-end gap-2 text-xs">
                <Button size="sm" onClick={() => setShowDetailModal(false)} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                  Close Detail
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
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
