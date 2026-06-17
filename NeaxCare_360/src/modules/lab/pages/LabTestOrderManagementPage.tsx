import { useState, useMemo } from 'react';
import { Search, ClipboardList, Printer, Trash2, Calendar, FileText, ArrowRight, X, User, CheckCircle, RefreshCw, AlertTriangle } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { useApp } from '@/context/AppContext';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { motion, AnimatePresence } from 'framer-motion';

export function LabTestOrderManagementPage() {
  const { testOrders, createOrderFromPrescription, cancelOrder, updateOrderStatus } = useLab();
  const { patients } = useApp();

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

  // Modals
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionPatientName) {
      showToast('Patient Name is required.', 'error');
      return;
    }

    try {
      createOrderFromPrescription({
        patientName: prescriptionPatientName,
        doctorName: prescriptionDoctorName,
        testType: prescriptionTestType,
        priority: prescriptionPriority,
        notes: prescriptionNotes,
      });

      showToast('Order created from prescription successfully.', 'success');
      setShowCreateModal(false);
      
      // Reset form
      setPrescriptionPatientName('');
      setPrescriptionDoctorName('Dr. Alexander Ross');
      setPrescriptionTestType('Complete Blood Count (CBC)');
      setPrescriptionPriority('Normal');
      setPrescriptionNotes('');
    } catch (err) {
      showToast('Failed to create order.', 'error');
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

  const handleUpdateStatus = (status: any) => {
    if (!selectedOrder) return;
    try {
      updateOrderStatus(selectedOrder.id, status);
      showToast(`Order status updated to ${status}.`, 'success');
      setShowStatusModal(false);
      setSelectedOrder(null);
    } catch (err) {
      showToast('Failed to update status.', 'error');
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
        <Button
          onClick={() => setShowCreateModal(true)}
          className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold"
        >
          <ClipboardList size={15} className="mr-2" />
          Order from Prescription
        </Button>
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
                    onClick={() => {
                      setSelectedOrder(row);
                      setShowStatusModal(true);
                    }}
                    className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold text-left flex items-center gap-1 ${getStatusBadgeClass(row.status)}`}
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
                  <label className="text-[9px] font-semibold text-slate-400">Doctor Name</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionDoctorName}
                    onChange={(e) => setPrescriptionDoctorName(e.target.value)}
                  >
                    <option className="bg-[#0b0f19]" value="Dr. Alexander Ross">Dr. Alexander Ross (Cardiologist)</option>
                    <option className="bg-[#0b0f19]" value="Dr. Sarah Vance">Dr. Sarah Vance (Neurologist)</option>
                    <option className="bg-[#0b0f19]" value="Dr. Emily Chen">Dr. Emily Chen (Pulmonologist)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-slate-400">Diagnostic Test Type</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionTestType}
                    onChange={(e) => setPrescriptionTestType(e.target.value)}
                  >
                    <option className="bg-[#0b0f19]" value="Complete Blood Count (CBC)">Complete Blood Count (CBC)</option>
                    <option className="bg-[#0b0f19]" value="Lipid Panel">Lipid Panel</option>
                    <option className="bg-[#0b0f19]" value="Troponin Test">Troponin Test</option>
                    <option className="bg-[#0b0f19]" value="CT Scan Brain">CT Scan Brain</option>
                    <option className="bg-[#0b0f19]" value="X-Ray Chest">X-Ray Chest</option>
                    <option className="bg-[#0b0f19]" value="Liver Function Test (LFT)">Liver Function Test (LFT)</option>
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

      {/* Update Status Modal */}
      <AnimatePresence>
        {showStatusModal && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4"
            >
              <div>
                <h4 className="font-bold text-sm text-white">Update Status for {selectedOrder.id}</h4>
                <p className="text-slate-400 text-xs mt-1">Select current state of diagnostics workflow.</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {['Pending', 'In Progress', 'Completed', 'Approved'].map(status => (
                  <button
                    key={status}
                    onClick={() => handleUpdateStatus(status)}
                    className={`p-3 rounded-xl border text-center font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                      selectedOrder.status === status
                        ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400'
                        : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-xs">{status}</span>
                  </button>
                ))}
              </div>

              <div className="flex justify-end text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowStatusModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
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
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
