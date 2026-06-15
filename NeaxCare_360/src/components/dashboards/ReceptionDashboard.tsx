import { useState, useEffect, useMemo } from 'react';
import {
  Users, Clock, Calendar, Phone, CheckCircle, Volume2, Plus, Search, Trash2,
  UserCheck, UserX, Receipt, Send, Printer, User, Sparkles, RefreshCw, X, ShieldAlert,
  CreditCard, Coins, Check, ArrowRight,
  Play, Ticket, Ban, Stethoscope, UserPlus, DollarSign, ClipboardList, Activity, Bell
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
      } catch (e) { }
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

  const totalRegisteredPatients = patients.length;
  const todayScheduledAppts = appointments.filter(a => a.date === todayDateStr).length;
  const checkedInToday = queue.length;
  const cancelledToday = appointments.filter(a => a.date === todayDateStr && a.status === 'Cancelled').length;
  const availableDocs = demoDoctors.filter(d => d.availability === 'available').length;
  const walkinToday = appointments.filter(a => a.date === todayDateStr && a.notes?.toLowerCase().includes('walk-in')).length;
  const pendingBillingCount = bills.filter(b => b.payment_status === 'Pending').length;
  const todayCollections = bills.filter(b => b.payment_status === 'Paid').reduce((sum, b) => sum + b.total_amount, 0);
  const pendingConfirmations = appointments.filter(a => a.date === todayDateStr && a.status === 'Scheduled').length;
  const rescheduledToday = appointments.filter(a => a.date === todayDateStr && a.notes?.toLowerCase().includes('rescheduled')).length;
  const totalPatientFootfall = queue.length;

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
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Registered Patients" value={`${totalRegisteredPatients}`} change="Total registered" icon={Users} color="blue" />
        <KpiCard title="Today's Appointments" value={`${todayScheduledAppts}`} change="Scheduled today" icon={Calendar} color="cyan" />
        <KpiCard title="Checked-in Patients" value={`${checkedInToday}`} change="Arrived & checked in" icon={UserCheck} color="emerald" />
        <KpiCard title="Waiting Patients" value={`${waitingCount}`} change="Waiting for consultation" icon={Clock} color="amber" />
        <KpiCard title="Completed Visits" value={`${completedTodayCount}`} change="Completed today" icon={CheckCircle} color="emerald" />
        <KpiCard title="Cancelled Appointments" value={`${cancelledToday}`} change="Cancelled today" icon={Ban} color="rose" />
        <KpiCard title="Available Doctors" value={`${availableDocs}`} change="Available right now" icon={Stethoscope} color="cyan" />
        <KpiCard title="Walk-in Patients" value={`${walkinToday}`} change="Walk-ins registered today" icon={UserPlus} color="purple" />
        <KpiCard title="Pending Billing" value={`${pendingBillingCount}`} change="Unpaid invoices today" icon={Receipt} color="rose" />
        <KpiCard title="Rescheduled Appointments" value={`${rescheduledToday}`} change="Rescheduled today" icon={RefreshCw} color="cyan" />
        <KpiCard title="Total Patient Footfall" value={`${totalPatientFootfall}`} change="Total visited today" icon={Activity} color="blue" />
      </div>

      {/* Main Workspace Panels */}
      <div className="space-y-6">
        {/* Doctor Availability Status Card */}
        <GlassCard className="p-0 overflow-hidden bg-white dark:!bg-white border-slate-200 dark:!border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 dark:!border-slate-200 flex justify-between items-center">
              <div>
                <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800">Doctor Availability Status</h4>
                <p className="text-[10px] text-slate-500">Real-time doctor duty and availability.</p>
              </div>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {demoDoctors.map(doc => {
                return (
                  <div key={doc.id} className="flex justify-between items-center p-3 rounded-xl bg-white border border-slate-200">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-xs">
                        {doc.name.replace('Dr. ', '').split(' ').map(n => n[0]).join('')}
                      </div>
                      <div>
                        <h5 className="font-bold text-xs text-slate-900">{doc.name}</h5>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        doc.availability === 'available'
                          ? 'bg-emerald-100 border-emerald-200 text-emerald-800'
                          : doc.availability === 'busy'
                            ? 'bg-amber-100 border-amber-200 text-amber-800'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}>
                        {doc.availability === 'available' ? 'Available' : doc.availability === 'busy' ? 'Busy' : 'Off Duty'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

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
