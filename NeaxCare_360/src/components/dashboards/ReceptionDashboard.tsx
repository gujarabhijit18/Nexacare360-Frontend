import { useState, useEffect, useMemo } from 'react';
import {
  Users, Clock, Calendar, Phone, CheckCircle, AlertCircle, Volume2, Plus, Search, Trash2, 
  UserCheck, UserX, Receipt, Send, Printer, User, Sparkles, RefreshCw, X, ShieldAlert,
  CreditCard, Coins, Check, ArrowRight,
  Play
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { demoDoctors } from '@/data/doctors';
import { AnimatePresence, motion } from 'framer-motion';

// Queue item interface
interface QueueItem {
  id: string;
  tokenNo: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  visitType: string;
  waitTime: string;
  status: 'Waiting' | 'Calling' | 'In Consultation' | 'Completed' | 'Absent';
  checkInTime: string;
  room: string;
}

// Bill interface mapping to BillingPage
interface Bill {
  bill_id: string;
  patient_id: string;
  appointment_id: string;
  total_amount: number;
  payment_status: 'Paid' | 'Pending' | 'Refunded';
  payment_method: 'Cash' | 'Card' | 'UPI' | 'Insurance';
  created_at: string;
}

const QUEUE_STORAGE_KEY = 'nexacare_local_queue';
const BILLS_STORAGE_KEY = 'nexacare_local_bills';

export function ReceptionDashboard() {
  const { appointments, patients, addPatient, bookAppointment, updateAppointmentStatus } = useApp();
  const insights = getInsightsForRole('reception');

  // Tabs state
  const [activeTab, setActiveTab] = useState<'queue' | 'checkin' | 'billing' | 'workflow'>('queue');

  // Queue state
  const [queue, setQueue] = useState<QueueItem[]>(() => {
    const stored = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        // Fallback
      }
    }
    // Seed initial queue
    return [
      { id: 'Q-1', tokenNo: 'TK-01', patientId: 'P-1001', patientName: 'Eleanor Vance', visitType: 'Emergency', doctorName: 'Dr. Alexander Ross', waitTime: '2 min', status: 'In Consultation', checkInTime: '18:10', room: 'Room 302' },
      { id: 'Q-2', tokenNo: 'TK-02', patientId: 'P-1002', patientName: 'Arthur Dent', visitType: 'Consultation', doctorName: 'Dr. Sarah Vance', waitTime: '15 min', status: 'Waiting', checkInTime: '18:15', room: 'Room 105' },
      { id: 'Q-3', tokenNo: 'TK-03', patientId: 'P-1003', patientName: 'Sarah Connor', visitType: 'Follow-up', doctorName: 'Dr. Alexander Ross', waitTime: '22 min', status: 'Waiting', checkInTime: '18:18', room: 'Room 302' },
      { id: 'Q-4', tokenNo: 'TK-04', patientId: 'P-1004', patientName: 'Bruce Wayne', visitType: 'Lab Test', doctorName: 'Dr. Emily Chen', waitTime: '8 min', status: 'Waiting', checkInTime: '18:20', room: 'Room 102' }
    ];
  });

  // Bills list state (synced with main Billing page)
  const [bills, setBills] = useState<Bill[]>(() => {
    const stored = localStorage.getItem(BILLS_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {}
    }
    return [];
  });

  // Voice announcement state
  const [announcingItem, setAnnouncingItem] = useState<QueueItem | null>(null);

  // Walk-in form state
  const [walkinName, setWalkinName] = useState('');
  const [walkinAge, setWalkinAge] = useState('');
  const [walkinGender, setWalkinGender] = useState('Male');
  const [walkinPhone, setWalkinPhone] = useState('');
  const [walkinDoctor, setWalkinDoctor] = useState('');
  const [walkinType, setWalkinType] = useState('Consultation');

  // Scheduled checkin search query
  const [apptSearchQuery, setApptSearchQuery] = useState('');

  // Billing Preview Modal state
  const [checkoutItem, setCheckoutItem] = useState<QueueItem | null>(null);
  const [checkoutApptId, setCheckoutApptId] = useState('');
  const [consultationFee, setConsultationFee] = useState(120);
  const [registrationFee, setRegistrationFee] = useState(20);
  const [extraFee, setExtraFee] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<Bill['payment_method']>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [successToast, setSuccessToast] = useState('');

  // Check-in/Check-out workflow state
  const [selectedPatientForCheckout, setSelectedPatientForCheckout] = useState<QueueItem | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<'arrival' | 'assign-doctor' | 'completed' | null>(null);
  const [selectedDoctorForAssign, setSelectedDoctorForAssign] = useState('');
  const [checkoutNotes, setCheckoutNotes] = useState('');

  // Save queue to local storage
  useEffect(() => {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  }, [queue]);

  // Save bills to local storage
  useEffect(() => {
    localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
  }, [bills]);

  // Toast notification auto-dismiss
  useEffect(() => {
    if (successToast) {
      const timer = setTimeout(() => setSuccessToast(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [successToast]);

  // Get Room assignment by doctor name
  const getRoomForDoctor = (docName: string): string => {
    const doc = demoDoctors.find(d => d.name === docName);
    if (!doc) return 'Room 101';
    switch (doc.id) {
      case 'doc-1': return 'Room 302 (Cardiology)';
      case 'doc-2': return 'Room 105 (Emergency)';
      case 'doc-3': return 'Room 102 (Pediatrics)';
      case 'doc-4': return 'Room 204 (Orthopedics)';
      case 'doc-5': return 'Room 210 (Neurology)';
      default: return 'Room 101';
    }
  };

  // Get consultation fee based on doctor specialty
  const getFeeForDoctor = (docName: string): number => {
    const doc = demoDoctors.find(d => d.name === docName);
    if (!doc) return 120;
    if (doc.specialty.includes('Cardiology')) return 150;
    if (doc.specialty.includes('Emergency')) return 180;
    if (doc.specialty.includes('Neurology')) return 160;
    return 100;
  };

  // 1. Generate Token Number helper
  const getNextTokenNumber = (type: string) => {
    const prefix = type === 'Emergency' ? 'ER' : type === 'Lab Test' ? 'L' : 'TK';
    const matches = queue.filter(q => q.tokenNo.startsWith(prefix));
    let maxNum = 0;
    matches.forEach(m => {
      const numStr = m.tokenNo.replace(prefix + '-', '');
      const num = parseInt(numStr, 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    });
    // Fallback if formatting was different
    if (maxNum === 0 && matches.length > 0) {
      maxNum = matches.length;
    }
    return `${prefix}-${String(maxNum + 1).padStart(2, '0')}`;
  };

  // 2. Call Next Patient with Text-to-Speech
  const handleCallPatient = (item: QueueItem) => {
    // Announce via state for UI animation
    setAnnouncingItem(item);
    
    // Voice call announcement using SpeechSynthesis API
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const text = `Calling token ${item.tokenNo.replace('-', ' ')}. Patient ${item.patientName}. Please proceed to ${item.room}.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.85;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }

    // Update queue status
    setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'Calling' } : q));
    setSuccessToast(`Calling patient ${item.patientName} (${item.tokenNo})`);
    
    // Clear announcing highlight after 5 seconds
    setTimeout(() => {
      setAnnouncingItem(null);
    }, 5000);
  };

  // Set consultation in progress
  const handleStartConsultation = (item: QueueItem) => {
    setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: 'In Consultation' } : q));
    setSuccessToast(`${item.patientName} is now in consultation.`);
  };

  // Trigger Checkout / Completed (opens billing preview)
  const handleCompleteConsultation = (item: QueueItem) => {
    // Find matching appointment for this patient
    const matchingAppt = appointments.find(a => 
      a.patientName.toLowerCase() === item.patientName.toLowerCase() && 
      a.status !== 'Completed' &&
      a.status !== 'Cancelled'
    );
    
    setCheckoutItem(item);
    setCheckoutApptId(matchingAppt?.id ?? '');
    setConsultationFee(getFeeForDoctor(item.doctorName));
    setRegistrationFee(20);
    setExtraFee(item.visitType === 'Lab Test' ? 60 : item.visitType === 'Emergency' ? 100 : 0);
    setPaymentMethod('Cash');
    setPaymentStatus('Paid');
    setShowPrintPreview(false);
    setShowBillingModal(true);
  };

  // Save bill summary and send to Billing Department
  const handleSendToBilling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutItem) return;

    const totalAmount = consultationFee + registrationFee + extraFee;
    const newBill: Bill = {
      bill_id: `BILL-${String(100 + bills.length + 1).padStart(3, '0')}`,
      patient_id: checkoutItem.patientId || `P-${Date.now().toString().slice(-4)}`,
      appointment_id: checkoutApptId || `APT-WK-${Date.now().toString().slice(-3)}`,
      total_amount: totalAmount,
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      created_at: new Date().toISOString().split('T')[0]
    };

    // Save to shared billing registry
    setBills(prev => [newBill, ...prev]);

    // Update appointment status to Completed in global Context
    if (checkoutApptId) {
      updateAppointmentStatus(checkoutApptId, 'Completed');
    }

    // Set queue status to Completed
    setQueue(prev => prev.map(q => q.id === checkoutItem.id ? { ...q, status: 'Completed' } : q));

    setSuccessToast(`Bill sent to Billing Department. Status: ${paymentStatus}`);
    setShowBillingModal(false);
    setCheckoutItem(null);
  };

  // Get next waiting patient in queue
  const getNextWaitingPatient = (): QueueItem | null => {
    return queue.find(q => q.status === 'Waiting') || null;
  };

  // Automatically call next waiting patient
  const handleCallNextPatient = () => {
    const nextPatient = getNextWaitingPatient();
    if (!nextPatient) {
      setSuccessToast("No waiting patients in queue.");
      return;
    }
    handleCallPatient(nextPatient);
  };

  // CHECK-IN/CHECK-OUT WORKFLOW
  // Step 1: Mark Patient Arrival
  const handleMarkArrival = (patient: QueueItem) => {
    setSelectedPatientForCheckout(patient);
    setCheckoutStep('arrival');
    setSuccessToast(`${patient.patientName} arrival marked at ${new Date().toLocaleTimeString()}`);
    setTimeout(() => {
      setCheckoutStep('assign-doctor');
      setSuccessToast(`Proceed to assign doctor for ${patient.patientName}`);
    }, 1500);
  };

  // Step 2: Assign Doctor
  const handleAssignDoctor = () => {
    if (!selectedPatientForCheckout || !selectedDoctorForAssign) {
      alert("Please select a doctor for assignment");
      return;
    }
    
    const updatedQueue = queue.map(q => {
      if (q.id === selectedPatientForCheckout.id) {
        return {
          ...q,
          doctorName: selectedDoctorForAssign,
          room: getRoomForDoctor(selectedDoctorForAssign),
          status: 'In Consultation' as const
        };
      }
      return q;
    });
    
    setQueue(updatedQueue);
    setSuccessToast(`Doctor ${selectedDoctorForAssign} assigned to ${selectedPatientForCheckout.patientName}`);
    setCheckoutStep('completed');
    setSelectedDoctorForAssign('');
  };

  // Step 3: Mark Consultation Completed
  const handleMarkConsultationCompleted = () => {
    if (!selectedPatientForCheckout) return;

    // Find matching appointment for billing
    const matchingAppt = appointments.find(a => 
      a.patientName.toLowerCase() === selectedPatientForCheckout.patientName.toLowerCase() && 
      a.status !== 'Completed' &&
      a.status !== 'Cancelled'
    );

    setCheckoutItem(selectedPatientForCheckout);
    setCheckoutApptId(matchingAppt?.id ?? '');
    setConsultationFee(getFeeForDoctor(selectedPatientForCheckout.doctorName));
    setRegistrationFee(20);
    setExtraFee(selectedPatientForCheckout.visitType === 'Lab Test' ? 60 : selectedPatientForCheckout.visitType === 'Emergency' ? 100 : 0);
    setPaymentMethod('Cash');
    setPaymentStatus('Paid');
    setShowPrintPreview(false);
    setShowBillingModal(true);
    
    setSuccessToast(`Consultation completed for ${selectedPatientForCheckout.patientName}. Opening billing...`);
    
    // Reset checkout workflow
    setTimeout(() => {
      setSelectedPatientForCheckout(null);
      setCheckoutStep(null);
      setCheckoutNotes('');
    }, 2000);
  };

  // Reset Checkout Workflow
  const handleResetCheckoutWorkflow = () => {
    setSelectedPatientForCheckout(null);
    setCheckoutStep(null);
    setSelectedDoctorForAssign('');
    setCheckoutNotes('');
  };

  // Reset Queue
  const handleResetQueue = () => {
    if (window.confirm("Are you sure you want to reset the active queue board?")) {
      localStorage.removeItem(QUEUE_STORAGE_KEY);
      window.location.reload();
    }
  };

  // Mark Patient Arrival (Check-in from Appointment)
  const handleCheckinAppointment = (appt: any) => {
    const checkinTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const tokenNo = getNextTokenNumber(appt.type);
    const room = getRoomForDoctor(appt.doctorName);
    
    const newQueueItem: QueueItem = {
      id: `Q-${Date.now()}`,
      tokenNo,
      patientId: appt.patientId,
      patientName: appt.patientName,
      doctorName: appt.doctorName,
      visitType: appt.type,
      waitTime: '10 min',
      status: 'Waiting',
      checkInTime: checkinTime,
      room
    };

    // Add to queue
    setQueue(prev => [...prev, newQueueItem]);
    
    // Update appointment status in global AppContext
    updateAppointmentStatus(appt.id, 'In-Progress');
    
    setSuccessToast(`Checked in ${appt.patientName}. Token: ${tokenNo}`);
  };

  // Walk-in register and check-in
  const handleWalkinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkinName || !walkinPhone || !walkinDoctor) {
      alert("Please fill in Name, Phone and select an assigned Doctor.");
      return;
    }

    // Store values before resetting form
    const patientName = walkinName;
    const doctorName = walkinDoctor;
    const visitType = walkinType;
    const checkinTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const tokenNo = getNextTokenNumber(visitType);
    const room = getRoomForDoctor(doctorName);
    
    // Generate new patient ID
    const nextPatientId = `P-${1000 + patients.length + 1}`;
    
    // 1. Add patient to global list
    addPatient({
      name: patientName,
      age: parseInt(walkinAge) || 30,
      gender: walkinGender,
      phone: walkinPhone,
      email: `${patientName.toLowerCase().replace(/\s+/g, '')}@gmail.com`,
      address: 'Walk-in Registration Desk',
      lastVisit: new Date().toISOString().split('T')[0],
      status: 'Outpatient',
      room,
      primaryDoctor: doctorName,
      vitals: { heartRate: 72, bloodPressure: '120/80', temperature: '98.6°F', oxygenLevel: 98 },
      symptoms: ['Routine Outpatient Visit'],
      allergies: ['None'],
      medications: [],
      bloodType: ''
    });

    // 2. Register appointment in global list
    const nextApptId = `APT-${String(appointments.length + 1).padStart(3, '0')}`;
    bookAppointment({
      patientId: nextPatientId,
      patientName: patientName,
      doctorName: doctorName,
      specialty: demoDoctors.find(d => d.name === doctorName)?.specialty ?? 'General Practice',
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'In-Progress',
      type: visitType as any,
      room,
      notes: 'Registered at reception desk as a walk-in patient.'
    });

    // 3. Create queue item
    const newQueueItem: QueueItem = {
      id: `Q-${Date.now()}`,
      tokenNo,
      patientId: nextPatientId,
      patientName: patientName,
      doctorName: doctorName,
      visitType: visitType,
      waitTime: '15 min',
      status: 'Waiting',
      checkInTime: checkinTime,
      room
    };

    setQueue(prev => [...prev, newQueueItem]);
    
    // Reset Form - ALL fields including doctor and visit type
    setWalkinName('');
    setWalkinAge('');
    setWalkinPhone('');
    setWalkinDoctor('');
    setWalkinType('Consultation');
    setWalkinGender('Male');
    
    // Show success toast with stored values
    setSuccessToast(`✓ "${patientName}" registered | Token: ${tokenNo} | Doctor: ${doctorName} | ${room}`);
  };

  // Change queue status manually
  const handleStatusChange = (id: string, status: QueueItem['status']) => {
    setQueue(prev => prev.map(q => q.id === id ? { ...q, status } : q));
  };

  // Delete queue item
  const handleDeleteQueue = (id: string) => {
    if (confirm("Remove patient from queue?")) {
      setQueue(prev => prev.filter(q => q.id !== id));
      setSuccessToast("Patient removed from queue board.");
    }
  };

  // Filter today's appointments (Scheduled)
  const todayDateStr = new Date().toISOString().split('T')[0];
  const pendingAppointments = useMemo(() => {
    return appointments.filter(a => 
      a.date === todayDateStr && 
      a.status === 'Scheduled' &&
      a.patientName.toLowerCase().includes(apptSearchQuery.toLowerCase())
    );
  }, [appointments, apptSearchQuery, todayDateStr]);

  // Statistics counters
  const activeQueueCount = queue.filter(q => q.status !== 'Completed' && q.status !== 'Absent').length;
  const waitingCount = queue.filter(q => q.status === 'Waiting' || q.status === 'Calling').length;
  const inConsultCount = queue.filter(q => q.status === 'In Consultation').length;
  const completedTodayCount = queue.filter(q => q.status === 'Completed').length;
  const billingOutstanding = bills.filter(b => b.payment_status === 'Pending').reduce((sum, b) => sum + b.total_amount, 0);

  return (
    <div className="space-y-6 text-left relative">
      {/* Toast Notification */}
      <AnimatePresence>
        {successToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-20 right-6 z-50 p-4 rounded-xl shadow-xl bg-slate-900 border border-emerald-500/20 text-white flex items-center gap-3"
          >
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle size={16} />
            </div>
            <div>
              <p className="text-xs font-bold">{successToast}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Reception Workspace</h1>
          <p className="text-xs text-slate-400 mt-1">Manage outpatient check-ins, doctors assignment, real-time calling queue, and billing summaries.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleResetQueue} className="flex items-center gap-2 text-xs font-bold">
            <RefreshCw size={12} />
            Reset Board
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Active Queue Length" value={`${activeQueueCount}`} change={`${waitingCount} waiting, ${inConsultCount} active`} icon={Users} color="blue" />
        <KpiCard title="Walk-Ins & Tokens" value={`${queue.length}`} change="AI optimized wait" icon={Clock} color="cyan" />
        <KpiCard title="Completed Consultations" value={`${completedTodayCount}`} change={`${inConsultCount} currently in-progress`} icon={Calendar} color="emerald" />
        <KpiCard title="Pending Billings" value={`Rs ${billingOutstanding}`} change={`${bills.filter(b => b.payment_status === 'Pending').length} invoices unpaid`} icon={Receipt} color="purple" />
      </div>

      {/* Tab Selector */}
      <div className="flex border-b border-white/10 gap-1.5 p-1 rounded-xl bg-black/20 w-fit flex-wrap">
        <button
          onClick={() => setActiveTab('queue')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'queue' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Clock size={14} />
          Live Queue Board ({activeQueueCount})
        </button>
        <button
          onClick={() => setActiveTab('workflow')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'workflow' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <UserCheck size={14} />
          Check-In/Out Workflow
        </button>
        <button
          onClick={() => setActiveTab('checkin')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'checkin' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <UserCheck size={14} />
          Check-in Desk ({pendingAppointments.length})
        </button>
        <button
          onClick={() => setActiveTab('billing')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'billing' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Receipt size={14} />
          Billing Ledger ({bills.length})
        </button>
      </div>

      {/* Main Workspace Panels */}
      <div className={`grid gap-6 ${activeTab === 'workflow' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-3'}`}>
        
        {/* Workspace Center Panel */}
        <div className={`space-y-6 ${activeTab === 'workflow' ? '' : 'lg:col-span-2'}`}>
          <AnimatePresence mode="wait">
            
            {/* TAB 1: Queue Board */}
            {activeTab === 'queue' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Visual Audio Announcing Screen */}
                {queue.some(q => q.status === 'Calling') && (
                  <GlassCard className="border-indigo-500/30 bg-indigo-950/20 overflow-hidden relative">
                    <div className="absolute right-0 top-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl animate-pulse" />
                    <div className="flex items-center gap-4">
                      <div className="p-3.5 rounded-xl bg-indigo-500/20 text-indigo-400 animate-bounce">
                        <Volume2 size={24} className="stroke-[2.5]" />
                      </div>
                      <div className="flex-1">
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block">Active Speaker Call</span>
                        {(() => {
                          const callingItem = queue.find(q => q.status === 'Calling');
                          return (
                            <h3 className="text-lg font-bold text-white mt-0.5">
                              Calling Token <span className="font-mono text-cyan-400">{callingItem?.tokenNo}</span> : {callingItem?.patientName} to {callingItem?.room}
                            </h3>
                          );
                        })()}
                      </div>
                    </div>
                  </GlassCard>
                )}

                {/* Queue Board Table */}
                <GlassCard className="p-0 overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-sm uppercase tracking-wider text-white">Live Outpatient Queue Board</h4>
                      <p className="text-[10px] text-slate-500">Real-time status tracking for patients waiting for consultation.</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                          <th className="py-3 px-4">Token (PK)</th>
                          <th className="py-3 px-4">Patient</th>
                          <th className="py-3 px-4">Assigned Doctor</th>
                          <th className="py-3 px-4">Visit Type</th>
                          <th className="py-3 px-4">Check-in Time</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {queue.filter(q => q.status !== 'Completed').length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-500 italic">
                              Queue is empty. Register walk-ins or check in appointments.
                            </td>
                          </tr>
                        ) : (
                          queue.filter(q => q.status !== 'Completed').map(item => {
                            const isAnnouncing = announcingItem?.id === item.id;
                            return (
                              <tr
                                key={item.id}
                                className={`transition-all duration-300 ${
                                  isAnnouncing 
                                    ? 'bg-indigo-500/10 border-l-4 border-l-indigo-500' 
                                    : item.status === 'Calling' 
                                      ? 'bg-cyan-500/[0.03] animate-pulse'
                                      : item.status === 'In Consultation'
                                        ? 'bg-emerald-500/[0.01]'
                                        : 'hover:bg-white/[0.01]'
                                }`}
                              >
                                <td className="py-3.5 px-4 font-mono font-bold text-cyan-400">
                                  {item.tokenNo}
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="font-semibold text-white">{item.patientName}</div>
                                  <div className="text-[9px] text-slate-500 font-mono">{item.patientId}</div>
                                </td>
                                <td className="py-3.5 px-4 text-slate-300">
                                  <div className="font-semibold">{item.doctorName}</div>
                                  <div className="text-[9px] text-slate-500">{item.room}</div>
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                    item.visitType === 'Emergency'
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                      : item.visitType === 'Lab Test'
                                        ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
                                        : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
                                  }`}>
                                    {item.visitType}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-mono text-slate-400">
                                  {item.checkInTime}
                                </td>
                                <td className="py-3.5 px-4">
                                  <select
                                    value={item.status}
                                    onChange={(e) => handleStatusChange(item.id, e.target.value as any)}
                                    className="bg-black/30 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-300 focus:outline-none focus:border-indigo-500"
                                  >
                                    <option value="Waiting">Waiting</option>
                                    <option value="Calling">Calling</option>
                                    <option value="In Consultation">In Consult</option>
                                    <option value="Absent">Absent</option>
                                  </select>
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      onClick={() => handleCallPatient(item)}
                                      title="Call Patient Audio"
                                      className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 transition-all cursor-pointer"
                                    >
                                      <Volume2 size={13} />
                                    </button>
                                    {item.status !== 'In Consultation' ? (
                                      <button
                                        onClick={() => handleStartConsultation(item)}
                                        title="Start Consultation"
                                        className="p-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 transition-all cursor-pointer"
                                      >
                                        <Play size={13} />
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => handleCompleteConsultation(item)}
                                        title="Complete Visit & Bill"
                                        className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all cursor-pointer"
                                      >
                                        <CheckCircle size={13} />
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleDeleteQueue(item.id)}
                                      title="Remove from Queue"
                                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer"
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
                </GlassCard>
              </motion.div>
            )}

            {/* TAB 2: Check-in Desk */}
            {activeTab === 'checkin' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Search Bar for Appointments */}
                <div className="flex gap-4">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3.5 top-3 text-slate-500 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search patient name in appointments..."
                      value={apptSearchQuery}
                      onChange={(e) => setApptSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Today's Scheduled Appointments */}
                <GlassCard className="p-0 overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/5">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-white">Today's Scheduled Arrivals</h4>
                    <p className="text-[10px] text-slate-500">Filter list of expected patients scheduled for today ({todayDateStr}).</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                          <th className="py-3 px-4">Appt ID</th>
                          <th className="py-3 px-4">Patient</th>
                          <th className="py-3 px-4">Time</th>
                          <th className="py-3 px-4">Visit Type</th>
                          <th className="py-3 px-4">Scheduled Doctor</th>
                          <th className="py-3 px-4">Room</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {pendingAppointments.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-500 italic">
                              No scheduled appointments found for today.
                            </td>
                          </tr>
                        ) : (
                          pendingAppointments.map(appt => (
                            <tr key={appt.id} className="hover:bg-white/[0.01]">
                              <td className="py-3.5 px-4 font-mono font-bold text-indigo-300">
                                {appt.id}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-white">{appt.patientName}</div>
                                <div className="text-[9px] text-slate-500 font-mono">{appt.patientId}</div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-300">
                                {appt.time}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                  appt.type === 'Surgery' 
                                    ? 'bg-purple-500/10 border-purple-500/20 text-purple-300'
                                    : appt.type === 'Emergency'
                                      ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                      : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
                                }`}>
                                  {appt.type}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-white">
                                {appt.doctorName}
                              </td>
                              <td className="py-3.5 px-4 text-slate-400">
                                {getRoomForDoctor(appt.doctorName)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <Button
                                  size="sm"
                                  onClick={() => handleCheckinAppointment(appt)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-[10px] font-bold cursor-pointer"
                                >
                                  <UserCheck size={11} />
                                  Check In
                                </Button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </GlassCard>

                {/* Checkin History */}
                <GlassCard className="p-0 overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/5">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-white font-heading">Checked-in Patient Logs</h4>
                    <p className="text-[10px] text-slate-500">History of checked-in patient visits recorded today.</p>
                  </div>
                  <div className="p-4">
                    {queue.length === 0 ? (
                      <p className="text-xs text-slate-500 italic text-center py-6">No check-ins logged today.</p>
                    ) : (
                      <div className="space-y-2">
                        {queue.map(q => (
                          <div key={q.id} className="flex justify-between items-center p-3.5 rounded-xl bg-black/20 border border-white/5">
                            <div className="flex items-center gap-3">
                              <div className={`p-2 rounded-lg ${
                                q.status === 'Completed' 
                                  ? 'bg-emerald-500/10 text-emerald-400' 
                                  : q.status === 'In Consultation' 
                                    ? 'bg-cyan-500/10 text-cyan-400' 
                                    : 'bg-amber-500/10 text-amber-400'
                              }`}>
                                <User size={14} />
                              </div>
                              <div>
                                <h5 className="font-bold text-xs text-white">{q.patientName}</h5>
                                <p className="text-[9.5px] text-slate-400 mt-0.5">
                                  Doctor: <span className="text-slate-300 font-semibold">{q.doctorName}</span> · Visit: {q.visitType}
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold border mb-1 ${
                                q.status === 'Completed'
                                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                  : q.status === 'In Consultation'
                                    ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
                                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                              }`}>
                                {q.status}
                              </span>
                              <p className="text-[9px] font-mono text-slate-500">In: {q.checkInTime}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </GlassCard>
              </motion.div>
            )}

            {/* TAB 2.5: Patient Check-In/Check-Out Workflow */}
            {activeTab === 'workflow' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Workflow Header */}
                <GlassCard className="relative overflow-hidden border-blue-500/30 bg-gradient-to-br from-blue-950/40 to-black/30">
                  <div className="absolute -right-8 -top-8 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
                  <div className="absolute -left-8 -bottom-8 w-32 h-32 bg-purple-500/5 rounded-full blur-2xl" />
                  
                  <div className="relative z-10">
                    <h2 className="text-2xl font-bold text-white mb-2 flex items-center gap-3">
                      <UserCheck size={28} className="text-blue-400" />
                      Patient Check-In/Check-Out System
                    </h2>
                    <p className="text-sm text-slate-300">Complete workflow: Patient Arrival → Doctor Assignment → Consultation Completion</p>
                  </div>
                </GlassCard>

                {/* Main Workflow Panel - Full Width */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  
                  {/* Left: Patient Selection */}
                  <GlassCard className="border-blue-500/30 bg-gradient-to-br from-blue-950/30 to-black/20">
                    <h3 className="font-bold text-lg uppercase tracking-wider text-white mb-4 flex items-center gap-2">
                      <Users size={20} className="text-blue-400" />
                      Available Patients to Check-In
                    </h3>

                    {!selectedPatientForCheckout ? (
                      <div className="space-y-3">
                        {queue.filter(q => q.status === 'Waiting').length === 0 ? (
                          <div className="text-center py-12 text-slate-400 italic">
                            <Clock size={32} className="mx-auto mb-2 opacity-50" />
                            <p>No waiting patients in queue</p>
                          </div>
                        ) : (
                          <div className="space-y-3 max-h-96 overflow-y-auto">
                            {queue.filter(q => q.status === 'Waiting').map(patient => (
                              <button
                                key={patient.id}
                                onClick={() => handleMarkArrival(patient)}
                                className="w-full p-4 rounded-xl bg-gradient-to-r from-blue-500/10 to-cyan-500/10 hover:from-blue-500/20 hover:to-cyan-500/20 border border-blue-500/20 hover:border-blue-500/40 text-left transition-all group"
                              >
                                <div className="flex justify-between items-start mb-2">
                                  <div className="flex-1">
                                    <p className="font-bold text-white text-base group-hover:text-blue-300 transition-colors">{patient.patientName}</p>
                                    <p className="text-xs text-slate-400 mt-1">Patient ID: <span className="font-mono text-slate-300">{patient.patientId}</span></p>
                                  </div>
                                  <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30 font-mono font-bold">
                                    {patient.tokenNo}
                                  </Badge>
                                </div>
                                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                                  <div>
                                    <p className="text-slate-500 font-bold text-sm">Visit Type</p>
                                    <p className="text-slate-300 mt-0.5 font-semibold">{patient.visitType}</p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500 font-bold text-sm">Wait Time</p>
                                    <p className="text-amber-400 mt-0.5 font-semibold">{patient.waitTime}</p>
                                  </div>
                                  <div>
                                    <p className="text-slate-500 font-bold text-sm">Check-in</p>
                                    <p className="text-cyan-400 font-mono mt-0.5 font-semibold">{patient.checkInTime}</p>
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <p className="text-slate-400 mb-3">Patient selected:</p>
                        <p className="text-2xl font-bold text-blue-300 mb-4">{selectedPatientForCheckout.patientName}</p>
                        <Button
                          onClick={handleResetCheckoutWorkflow}
                          variant="secondary"
                          className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold py-2 px-4 cursor-pointer"
                        >
                          Select Different Patient
                        </Button>
                      </div>
                    )}
                  </GlassCard>

                  {/* Right: Workflow Steps */}
                  {selectedPatientForCheckout && (
                    <div className="space-y-4">
                      {/* Step 1: Arrival */}
                      <GlassCard className={`border-2 transition-all ${
                        checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                          ? 'bg-emerald-500/10 border-emerald-500/40'
                          : 'bg-slate-500/10 border-slate-500/20'
                      }`}>
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className={`p-3 rounded-lg ${
                              checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-slate-500/20 text-slate-400'
                            }`}>
                              <Check size={20} />
                            </div>
                            <div>
                              <p className="text-xs font-bold uppercase text-slate-400 tracking-widest">Step 1</p>
                              <p className="text-lg font-bold text-white">Mark Patient Arrival</p>
                            </div>
                          </div>
                          {checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed' && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">✓ Complete</Badge>
                          )}
                        </div>
                        {checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed' ? (
                          <div className="text-base text-emerald-300">
                            ✓ Patient arrived at <span className="font-mono font-bold text-emerald-400">{selectedPatientForCheckout.checkInTime}</span>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">Click "Mark Arrival" to record patient's check-in time</p>
                        )}
                      </GlassCard>

                      {/* Step 2: Assign Doctor */}
                      <GlassCard className={`border-2 transition-all ${
                        checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                          ? 'bg-cyan-500/10 border-cyan-500/40'
                          : 'bg-slate-500/10 border-slate-500/20'
                      }`}>
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className={`p-3 rounded-lg ${
                              checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                                ? 'bg-cyan-500/20 text-cyan-400'
                                : 'bg-slate-500/20 text-slate-400'
                            }`}>
                              <Users size={24} />
                            </div>
                            <div>
                              <p className="text-xs font-bold uppercase text-slate-400 tracking-widest">Step 2</p>
                              <p className="text-lg font-bold text-white">Assign Doctor</p>
                            </div>
                          </div>
                          {checkoutStep === 'completed' && (
                            <Badge className="bg-cyan-500/20 text-cyan-300 border-cyan-500/30">✓ Complete</Badge>
                          )}
                        </div>

                        {checkoutStep !== 'assign-doctor' && checkoutStep !== null ? (
                          <div className="text-base text-cyan-300">
                            ✓ Doctor: <span className="font-bold text-cyan-400">{selectedPatientForCheckout.doctorName}</span> in <span className="font-bold font-mono text-cyan-400">{selectedPatientForCheckout.room}</span>
                          </div>
                        ) : checkoutStep === 'assign-doctor' ? (
                          <div className="space-y-3">
                            <select
                              value={selectedDoctorForAssign}
                              onChange={(e) => setSelectedDoctorForAssign(e.target.value)}
                              className="w-full bg-black/40 border border-cyan-500/30 rounded-lg px-3 py-2.5 text-base text-slate-300 focus:outline-none focus:border-cyan-500 transition-colors"
                            >
                              <option value="">Select Doctor...</option>
                              {demoDoctors.map(doc => (
                                <option key={doc.id} value={doc.name}>
                                  {doc.name} - {doc.specialty}
                                </option>
                              ))}
                            </select>
                            <Button
                              onClick={handleAssignDoctor}
                              disabled={!selectedDoctorForAssign}
                              className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-600 text-white font-bold py-3 rounded-lg transition-all cursor-pointer text-base"
                            >
                              Confirm Doctor Assignment
                            </Button>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">Complete Step 1 first to assign a doctor</p>
                        )}
                      </GlassCard>

                      {/* Step 3: Completed */}
                      <GlassCard className={`border-2 transition-all ${
                        checkoutStep === 'completed'
                          ? 'bg-emerald-500/10 border-emerald-500/40'
                          : 'bg-slate-500/10 border-slate-500/20'
                      }`}>
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className={`p-3 rounded-lg ${
                              checkoutStep === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-slate-500/20 text-slate-400'
                            }`}>
                              <CheckCircle size={24} />
                            </div>
                            <div>
                              <p className="text-xs font-bold uppercase text-slate-400 tracking-widest">Step 3</p>
                              <p className="text-lg font-bold text-white">Mark Consultation Completed</p>
                            </div>
                          </div>
                          {checkoutStep === 'completed' && (
                            <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">Ready</Badge>
                          )}
                        </div>

                        {checkoutStep === 'completed' ? (
                          <div className="space-y-3">
                            <textarea
                              value={checkoutNotes}
                              onChange={(e) => setCheckoutNotes(e.target.value)}
                              placeholder="Add consultation notes (optional)..."
                              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-base text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 resize-none"
                              rows={3}
                            />
                            <Button
                              onClick={handleMarkConsultationCompleted}
                              className="w-full bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold py-3 rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer text-base"
                            >
                              <CheckCircle size={18} />
                              Complete & Process Billing
                            </Button>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">Complete Steps 1 & 2 to finalize consultation</p>
                        )}
                      </GlassCard>
                    </div>
                  )}
                </div>

                {/* Workflow Status Summary */}
                {selectedPatientForCheckout && (
                  <GlassCard className="bg-gradient-to-r from-slate-900 to-slate-800 border-slate-600">
                    <h3 className="font-bold text-base uppercase tracking-wider text-white mb-4">Current Workflow Status</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div className="p-3 rounded-lg bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                        <p className="text-slate-400 dark:text-slate-300 font-bold mb-2 text-xs">Patient Name</p>
                        <p className="text-slate-900 dark:text-white font-bold text-base">{selectedPatientForCheckout.patientName}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                        <p className="text-slate-400 dark:text-slate-300 font-bold mb-2 text-xs">Token</p>
                        <p className="text-cyan-600 dark:text-cyan-400 font-mono font-bold text-lg">{selectedPatientForCheckout.tokenNo}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                        <p className="text-slate-400 dark:text-slate-300 font-bold mb-2 text-xs">Assigned Doctor</p>
                        <p className="text-blue-600 dark:text-blue-300 font-bold text-base">{selectedPatientForCheckout.doctorName || 'Pending'}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-white/10">
                        <p className="text-slate-400 dark:text-slate-300 font-bold mb-2 text-xs">Room</p>
                        <p className="text-emerald-600 dark:text-emerald-300 font-bold text-base">{selectedPatientForCheckout.room || 'Pending'}</p>
                      </div>
                    </div>
                  </GlassCard>
                )}
              </motion.div>
            )}

            {/* TAB 3: Billing Ledger */}
            {activeTab === 'billing' && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Billing History */}
                <GlassCard className="p-0 overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/5">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-white">Billing History (Sync Ledger)</h4>
                    <p className="text-[10px] text-slate-500">Real-time synced bills sent to the accountant billing desk.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                          <th className="py-3 px-4">Bill ID (PK)</th>
                          <th className="py-3 px-4">Patient</th>
                          <th className="py-3 px-4">Appointment</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Method</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {bills.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-500 italic">
                              No billing summaries generated yet. Complete a consultation.
                            </td>
                          </tr>
                        ) : (
                          bills.map(b => (
                            <tr key={b.bill_id} className="hover:bg-white/[0.01]">
                              <td className="py-3.5 px-4 font-mono font-bold text-indigo-300">
                                {b.bill_id}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-white">
                                  {patients.find(p => p.id === b.patient_id)?.name ?? b.patient_id}
                                </div>
                                <div className="text-[9px] text-slate-500 font-mono">{b.patient_id}</div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-400">
                                {b.appointment_id}
                              </td>
                              <td className="py-3.5 px-4 font-mono font-bold text-white">
                                Rs {b.total_amount}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                  b.payment_method === 'Cash' 
                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                                    : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                                }`}>
                                  {b.payment_method}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                  b.payment_status === 'Paid'
                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                }`}>
                                  {b.payment_status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    const qItem: any = {
                                      patientId: b.patient_id,
                                      patientName: patients.find(p => p.id === b.patient_id)?.name ?? 'Walk-in Patient',
                                      doctorName: 'Assigned Doctor',
                                      visitType: 'Consultation',
                                      tokenNo: 'TK-N/A'
                                    };
                                    setCheckoutItem(qItem);
                                    setCheckoutApptId(b.appointment_id);
                                    setConsultationFee(b.total_amount - 20);
                                    setRegistrationFee(20);
                                    setExtraFee(0);
                                    setPaymentMethod(b.payment_method);
                                    setPaymentStatus(b.payment_status as any);
                                    setShowPrintPreview(true);
                                    setShowBillingModal(true);
                                  }}
                                  className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/20 text-[10px] font-bold flex items-center gap-1.5 ml-auto cursor-pointer"
                                >
                                  <Printer size={11} />
                                  Print Receipt
                                </Button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </GlassCard>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        {/* TAB SIDE PANEL: Walk-in Registration Desk */}
        {activeTab !== 'workflow' && (
        <div className="space-y-6">
          
          {/* TOKEN QUEUE SYSTEM - Next Patient Display */}
          <GlassCard className="relative overflow-hidden border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 to-black/20">
            <div className="absolute -right-8 -top-8 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl" />
            <div className="absolute -left-8 -bottom-8 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl" />
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1 font-heading flex items-center gap-2">
                    <Clock size={16} className="text-emerald-400" />
                    Token Queue System
                  </h4>
                  <p className="text-[9px] text-slate-400">Real-time patient calling queue</p>
                </div>
                <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-bold text-[10px]">
                  {activeQueueCount} Active
                </Badge>
              </div>

              {/* Next Patient Card */}
              <div className="mb-4 p-4 rounded-xl bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-emerald-500/20">
                {getNextWaitingPatient() ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Next Patient:</span>
                      <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {getNextWaitingPatient()?.tokenNo}
                      </span>
                    </div>
                    <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                      <div>
                        <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Patient Name</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{getNextWaitingPatient()?.patientName}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Doctor</p>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{getNextWaitingPatient()?.doctorName}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Room</p>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{getNextWaitingPatient()?.room}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Check-in</p>
                          <p className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">{getNextWaitingPatient()?.checkInTime}</p>
                        </div>
                        <div>
                          <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Wait Time</p>
                          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">{getNextWaitingPatient()?.waitTime}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-sm text-slate-400 italic">No waiting patients</p>
                    <p className="text-[9px] text-slate-500 mt-1">Queue is cleared</p>
                  </div>
                )}
              </div>

              {/* Call Next Patient Button */}
              <Button
                onClick={handleCallNextPatient}
                disabled={!getNextWaitingPatient()}
                className={`w-full font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                  getNextWaitingPatient()
                    ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white shadow-lg shadow-emerald-500/30 cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Volume2 size={16} />
                Call Next Patient
              </Button>

              {/* Queue Statistics */}
              <div className="mt-4 grid grid-cols-2 gap-3 text-[10px]">
                <div className="p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                  <p className="text-indigo-300 font-bold">Waiting</p>
                  <p className="text-xl font-bold text-white mt-0.5">{waitingCount}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                  <p className="text-cyan-300 font-bold">In Progress</p>
                  <p className="text-xl font-bold text-white mt-0.5">{inConsultCount}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-emerald-300 font-bold">Completed</p>
                  <p className="text-xl font-bold text-white mt-0.5">{completedTodayCount}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20">
                  <p className="text-rose-300 font-bold">Total Tokens</p>
                  <p className="text-xl font-bold text-white mt-0.5">{queue.length}</p>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* PATIENT CHECK-IN/CHECK-OUT WORKFLOW */}
          <GlassCard className="relative overflow-hidden border-blue-500/30 bg-gradient-to-br from-blue-950/30 to-black/20">
            <div className="absolute -right-8 -top-8 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl" />
            <div className="absolute -left-8 -bottom-8 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl" />
            
            <div className="relative z-10">
              <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1 font-heading flex items-center gap-2">
                <UserCheck size={16} className="text-blue-400" />
                Patient Check-In/Check-Out
              </h4>
              <p className="text-sm text-slate-300 mb-4 font-medium">Complete 3-step workflow: Arrival → Doctor Assignment → Completion</p>

              {!selectedPatientForCheckout ? (
                <div className="space-y-3">
                  {/* Select Patient from Queue */}
                  <div>
                    <label className="text-[9px] uppercase font-bold text-slate-400 mb-2 block">Select Patient from Waiting Queue</label>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {queue.filter(q => q.status === 'Waiting').length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-4 italic">No waiting patients</p>
                      ) : (
                        queue.filter(q => q.status === 'Waiting').map(patient => (
                          <button
                            key={patient.id}
                            onClick={() => handleMarkArrival(patient)}
                            className="w-full p-3 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 hover:border-blue-500/40 text-left transition-all text-xs text-white"
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-bold">{patient.patientName}</p>
                                <p className="text-[9px] text-slate-400 mt-0.5">Token: <span className="font-mono text-cyan-400">{patient.tokenNo}</span></p>
                              </div>
                              <span className="text-[9px] text-slate-400">{patient.waitTime}</span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Current Patient Info */}
                  <div className="p-3.5 rounded-lg bg-slate-100/70 dark:bg-black/40 border border-slate-200 dark:border-blue-500/20">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="text-[9px] text-slate-400 dark:text-slate-300 uppercase font-bold">Current Patient</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{selectedPatientForCheckout.patientName}</p>
                      </div>
                      <Badge className="bg-blue-500/20 text-blue-600 dark:text-blue-300 border-blue-500/30 text-[9px] font-bold">
                        {selectedPatientForCheckout.tokenNo}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-white/10 text-[9px]">
                      <div>
                        <p className="text-slate-400 dark:text-slate-300 font-bold">Visit Type</p>
                        <p className="text-slate-800 dark:text-slate-300 mt-0.5 font-semibold">{selectedPatientForCheckout.visitType}</p>
                      </div>
                      <div>
                        <p className="text-slate-400 dark:text-slate-300 font-bold">Check-in Time</p>
                        <p className="text-cyan-600 dark:text-cyan-400 font-mono mt-0.5 font-bold">{selectedPatientForCheckout.checkInTime}</p>
                      </div>
                    </div>
                  </div>

                  {/* Workflow Steps */}
                  <div className="space-y-2">
                    {/* Step 1: Arrival */}
                    <div className={`p-3 rounded-lg border-2 transition-all ${
                      checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-slate-500/10 border-slate-500/20'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <Check size={14} className={checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed' ? 'text-emerald-400' : 'text-slate-400'} />
                        <p className="text-[9px] font-bold uppercase text-slate-300">Step 1: Mark Patient Arrival</p>
                      </div>
                      <p className={`text-[9px] ${checkoutStep === 'arrival' || checkoutStep === 'assign-doctor' || checkoutStep === 'completed' ? 'text-emerald-300' : 'text-slate-400'}`}>
                        ✓ Patient arrival marked at {selectedPatientForCheckout.checkInTime}
                      </p>
                    </div>

                    {/* Step 2: Assign Doctor */}
                    <div className={`p-3 rounded-lg border-2 transition-all ${
                      checkoutStep === 'assign-doctor' || checkoutStep === 'completed'
                        ? 'bg-cyan-500/10 border-cyan-500/30'
                        : 'bg-slate-500/10 border-slate-500/20'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <Users size={14} className={checkoutStep === 'assign-doctor' || checkoutStep === 'completed' ? 'text-cyan-400' : 'text-slate-400'} />
                        <p className="text-[9px] font-bold uppercase text-slate-300">Step 2: Assign Doctor</p>
                      </div>
                      
                      {checkoutStep !== 'assign-doctor' && checkoutStep !== null ? (
                        <p className={`text-[9px] ${checkoutStep === 'completed' ? 'text-cyan-300' : 'text-slate-400'}`}>
                          ✓ Doctor: <span className="font-bold text-cyan-300">{selectedPatientForCheckout.doctorName}</span> in <span className="font-bold text-cyan-300">{selectedPatientForCheckout.room}</span>
                        </p>
                      ) : checkoutStep === 'assign-doctor' ? (
                        <div className="space-y-2">
                          <select
                            value={selectedDoctorForAssign}
                            onChange={(e) => setSelectedDoctorForAssign(e.target.value)}
                            className="w-full bg-black/30 border border-cyan-500/20 rounded-lg px-2 py-1.5 text-[9px] text-slate-300 focus:outline-none focus:border-cyan-500"
                          >
                            <option value="">Select Doctor...</option>
                            {demoDoctors.map(doc => (
                              <option key={doc.id} value={doc.name}>
                                {doc.name} - {doc.specialty}
                              </option>
                            ))}
                          </select>
                          <Button
                            onClick={handleAssignDoctor}
                            disabled={!selectedDoctorForAssign}
                            className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-600 text-white text-[9px] font-bold py-1.5 cursor-pointer"
                          >
                            Assign Doctor
                          </Button>
                        </div>
                      ) : (
                        <p className="text-[9px] text-slate-400">Pending doctor assignment...</p>
                      )}
                    </div>

                    {/* Step 3: Completed */}
                    <div className={`p-3 rounded-lg border-2 transition-all ${
                      checkoutStep === 'completed'
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : 'bg-slate-500/10 border-slate-500/20'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle size={16} className={checkoutStep === 'completed' ? 'text-emerald-400' : 'text-slate-400'} />
                        <p className="text-xs font-bold uppercase text-slate-300">Step 3: Mark Consultation Completed</p>
                      </div>
                      
                      {checkoutStep === 'completed' ? (
                        <div className="space-y-2">
                          <textarea
                            value={checkoutNotes}
                            onChange={(e) => setCheckoutNotes(e.target.value)}
                            placeholder="Add consultation notes (optional)..."
                            className="w-full bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-[9px] text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 resize-none"
                            rows={2}
                          />
                          <Button
                            onClick={handleMarkConsultationCompleted}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-bold py-1.5 flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <CheckCircle size={12} />
                            Complete & Bill
                          </Button>
                        </div>
                      ) : (
                        <p className="text-[9px] text-slate-400">Complete patient consultation...</p>
                      )}
                    </div>
                  </div>

                  {/* Cancel Workflow */}
                  <Button
                    onClick={handleResetCheckoutWorkflow}
                    variant="secondary"
                    className="w-full bg-slate-700 hover:bg-slate-600 text-white text-[9px] font-bold py-1.5 cursor-pointer"
                  >
                    Cancel Workflow
                  </Button>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Walk-in Register Form */}
          <GlassCard className="relative overflow-hidden">
            <div className="absolute right-0 top-0 w-20 h-20 bg-indigo-500/5 rounded-full blur-xl" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1 font-heading flex items-center gap-2">
              <Plus size={16} className="text-indigo-400" />
              Walk-in Check-in Desk
            </h4>
            <p className="text-[10px] text-slate-500 mb-4">Quickly check-in walk-in arrivals without appointment.</p>
            
            <form onSubmit={handleWalkinSubmit} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Patient Full Name</label>
                <Input
                  required
                  placeholder="e.g. Wanda Maximoff"
                  value={walkinName}
                  onChange={(e) => setWalkinName(e.target.value)}
                  className="bg-black/30 border-white/10 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Age</label>
                  <Input
                    type="number"
                    placeholder="Age"
                    value={walkinAge}
                    onChange={(e) => setWalkinAge(e.target.value)}
                    className="bg-black/30 border-white/10 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Gender</label>
                  <select
                    value={walkinGender}
                    onChange={(e) => setWalkinGender(e.target.value)}
                    className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Phone Number</label>
                <Input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={walkinPhone}
                  onChange={(e) => setWalkinPhone(e.target.value)}
                  className="bg-black/30 border-white/10 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Assign Doctor</label>
                <select
                  required
                  value={walkinDoctor}
                  onChange={(e) => setWalkinDoctor(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select Doctor...</option>
                  {demoDoctors.map(d => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.specialty})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Visit / Consultation Type</label>
                <select
                  value={walkinType}
                  onChange={(e) => setWalkinType(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                >
                  <option value="Consultation">General Consultation</option>
                  <option value="Follow-up">Follow-up Visit</option>
                  <option value="Lab Test">Laboratory Test</option>
                  <option value="Emergency">Emergency Room</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus size={14} />
                Register Arrival & Generate Token
              </button>
            </form>
          </GlassCard>

          {/* AI Helper Widget */}
          <GlassCard className="relative overflow-hidden border-indigo-500/20">
            <div className="absolute right-0 top-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl" />
            <h4 className="font-bold text-sm text-white mb-2 flex items-center gap-2">
              <Sparkles size={16} className="text-cyan-400 stroke-[2]" />
              AI Queue Co-Pilot
            </h4>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Queue wait optimizer predicts a peak load of <span className="text-cyan-400 font-semibold">14 patients at 12:30 PM</span>. Recommends assigning 1 extra nurse to General Consultation Desk.
            </p>
            <div className="mt-3 pt-3 border-t border-white/5 flex justify-between items-center text-[10px]">
              <span className="text-slate-500">Wait Optimization</span>
              <span className="text-emerald-400 font-bold">Active</span>
            </div>
          </GlassCard>
          
          {insights.length > 0 && <AIInsightCard {...insights[0]} />}
        </div>
        )}
      </div>

      {/* BILLING PREVIEW & RECEIPT GENERATOR MODAL */}
      <AnimatePresence>
        {showBillingModal && checkoutItem && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowBillingModal(false);
                setCheckoutItem(null);
              }}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] max-h-[92vh] bg-[#0b0f19] border border-white/10 rounded-2xl p-6 z-50 overflow-y-auto text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-white">
                  {showPrintPreview ? "Receipt Print Preview" : "Billing desk preview"}
                </h3>
                <button
                  onClick={() => {
                    setShowBillingModal(false);
                    setCheckoutItem(null);
                  }}
                  className="p-1 rounded hover:bg-white/5 cursor-pointer text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              {!showPrintPreview ? (
                /* Billing Config Form */
                <form onSubmit={handleSendToBilling} className="space-y-4 text-left">
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-white/5 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 font-bold">Patient (Checkout):</span>
                      <span className="text-white font-semibold">{checkoutItem.patientName}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 font-bold">Token Number:</span>
                      <span className="font-mono text-cyan-400 font-bold">{checkoutItem.tokenNo}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 font-bold">Assigned Doctor:</span>
                      <span className="text-white font-semibold">{checkoutItem.doctorName}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 font-bold">Visit Type:</span>
                      <span className="text-white font-semibold">{checkoutItem.visitType}</span>
                    </div>
                  </div>

                  {/* Pricing Inputs */}
                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Consultation Fee (Rs)</label>
                      <Input
                        type="number"
                        required
                        min={0}
                        value={consultationFee}
                        onChange={(e) => setConsultationFee(Number(e.target.value))}
                        className="bg-black/30 border-white/10 font-mono text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Registration Fee (Rs)</label>
                      <Input
                        type="number"
                        required
                        min={0}
                        value={registrationFee}
                        onChange={(e) => setRegistrationFee(Number(e.target.value))}
                        className="bg-black/30 border-white/10 font-mono text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Additional Charges (Lab / Emergency / Service)</label>
                      <Input
                        type="number"
                        min={0}
                        value={extraFee}
                        onChange={(e) => setExtraFee(Number(e.target.value))}
                        className="bg-black/30 border-white/10 font-mono text-xs text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-bold text-slate-400">Payment Method</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as any)}
                          className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="UPI">UPI</option>
                          <option value="Insurance">Insurance</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-bold text-slate-400">Payment Status</label>
                        <select
                          value={paymentStatus}
                          onChange={(e) => setPaymentStatus(e.target.value as any)}
                          className="w-full bg-[#0b0f19] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                        >
                          <option value="Paid">Paid (Confirmed)</option>
                          <option value="Pending">Pending / Unpaid</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="pt-3 border-t border-white/5 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>Subtotal Charges:</span>
                      <span>Rs {consultationFee + registrationFee}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Additional Service Charge:</span>
                      <span>Rs {extraFee}</span>
                    </div>
                    <div className="flex justify-between text-white font-extrabold text-sm pt-1">
                      <span>Grand Total Summary:</span>
                      <span className="text-cyan-400 font-mono">Rs {consultationFee + registrationFee + extraFee}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowPrintPreview(true)}
                      className="w-full text-xs font-bold py-2.5 flex items-center justify-center gap-1.5"
                    >
                      <Printer size={13} />
                      Receipt Preview
                    </Button>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 transition-all font-bold text-xs text-white shadow-lg shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Send size={13} />
                      Send to Billing Dept
                    </button>
                  </div>
                </form>
              ) : (
                /* Styled Thermal Receipt Display */
                <div className="space-y-4 text-center">
                  <div className="bg-white text-slate-900 font-mono text-[11px] p-5 border border-slate-300 rounded-lg shadow-inner text-left mx-auto max-w-[340px]">
                    <div className="text-center pb-4 border-b border-dashed border-slate-400 space-y-1">
                      <h4 className="font-extrabold text-xs tracking-wider uppercase">NEXACARE 360 AI MEDICAL</h4>
                      <p className="text-[9px] text-slate-500">742 HEALTH AVENUE, SG METROPOLIS</p>
                      <p className="text-[9px] text-slate-500">TEL: +91 555-0100</p>
                    </div>

                    <div className="py-3 border-b border-dashed border-slate-400 space-y-1">
                      <p>DATE: {new Date().toISOString().split('T')[0]}</p>
                      <p>REC NO: RC-{Math.floor(100000 + Math.random() * 900000)}</p>
                      <p>PATIENT: {checkoutItem.patientName}</p>
                      <p>PATIENT ID: {checkoutItem.patientId}</p>
                      <p>DOCTOR: {checkoutItem.doctorName}</p>
                      <p className="font-bold text-cyan-800">TOKEN: {checkoutItem.tokenNo}</p>
                    </div>

                    <div className="py-3 border-b border-dashed border-slate-400 space-y-2">
                      <div className="flex justify-between">
                        <span>1x OP CONSULTATION FEE</span>
                        <span>{consultationFee.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>1x DESK REGISTRATION FEE</span>
                        <span>{registrationFee.toFixed(2)}</span>
                      </div>
                      {extraFee > 0 && (
                        <div className="flex justify-between">
                          <span>1x VISIT EXTRA SERVICES</span>
                          <span>{extraFee.toFixed(2)}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 space-y-1.5">
                      <div className="flex justify-between font-extrabold text-xs">
                        <span>TOTAL PAID</span>
                        <span>Rs {(consultationFee + registrationFee + extraFee).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>METHOD: {paymentMethod.toUpperCase()}</span>
                        <span>STATUS: {paymentStatus.toUpperCase()}</span>
                      </div>
                    </div>

                    {/* Barcode representation */}
                    <div className="text-center pt-5 pb-2">
                      <div className="inline-flex gap-[1px] h-6 bg-slate-900 w-48 mb-1 items-stretch overflow-hidden">
                        {[4, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 3, 1, 2, 4].map((width, idx) => (
                          <div key={idx} className="bg-slate-900" style={{ flexGrow: width }} />
                        ))}
                      </div>
                      <p className="text-[8px] text-slate-400 font-mono tracking-widest">*{checkoutItem.tokenNo}*</p>
                    </div>

                    <p className="text-[8px] text-slate-500 text-center font-sans tracking-wide mt-2">
                      Thank you for choosing Nexacare 360.<br />Powered by Advanced Clinic Co-Pilot AI.
                    </p>
                  </div>

                  <div className="flex justify-between gap-3 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowPrintPreview(false)}
                      className="w-full text-xs font-bold py-2.5 flex items-center justify-center gap-1"
                    >
                      <ArrowRight size={13} className="rotate-180" />
                      Back to details
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        window.print();
                        setSuccessToast("Sent invoice print stream to queue.");
                      }}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 flex items-center justify-center gap-1.5"
                    >
                      <Printer size={13} />
                      Print receipt
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
