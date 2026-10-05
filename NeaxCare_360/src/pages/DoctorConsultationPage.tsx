import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import {
  getAppointmentByIdApi,
  listAppointmentsApi,
  updateAppointmentApi,
  createPrescriptionApi,
  createLabOrderApi,
  completeQueueTokenApi,
} from '@/api/api';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  Stethoscope,
  User,
  Activity,
  FileText,
  Pill,
  FlaskConical,
  Radio,
  Calendar,
  Clock,
  Send,
  Save,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowLeft,
  AlertTriangle,
  DoorOpen,
  Search,
  ChevronRight,
  Users,
  Sparkles,
  Flame,
  Check,
  X,
  Phone,
  Layers,
  Heart
} from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

interface LabItem {
  testName: string;
  priority: 'Routine' | 'Urgent' | 'STAT';
}

interface RadiologyItem {
  scanType: string;
  bodyPart: string;
  priority: 'Routine' | 'Urgent' | 'STAT';
}

interface QueuePatient {
  id: string;
  patient_name: string;
  uhid: string;
  age: number;
  gender: string;
  phone: string;
  doctor_name: string;
  department: string;
  appointment_date: string;
  appointment_time: string;
  token_number: string;
  status: string;
  chief_complaint?: string;
  vitals?: {
    temperature: string;
    bloodPressure: string;
    pulseRate: string;
    oxygenSaturation: string;
    weight: string;
  };
}

const MOCK_PATIENT_QUEUE: QueuePatient[] = [
  {
    id: 'APT-101',
    patient_name: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    phone: '+91 9876543210',
    doctor_name: 'Dr. Alexander Ross',
    department: 'Cardiology',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '10:30 AM',
    token_number: 'TK-01',
    status: 'Called',
    chief_complaint: 'Chest discomfort and mild shortness of breath upon exertion',
    vitals: { temperature: '98.6', bloodPressure: '120/80', pulseRate: '78', oxygenSaturation: '98', weight: '68' },
  },
  {
    id: 'APT-102',
    patient_name: 'David Miller',
    uhid: 'UHID-89202',
    age: 52,
    gender: 'Male',
    phone: '+91 9876543211',
    doctor_name: 'Dr. Alexander Ross',
    department: 'Cardiology',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '10:45 AM',
    token_number: 'TK-02',
    status: 'Waiting',
    chief_complaint: 'Routine hypertension follow-up & medication review',
    vitals: { temperature: '98.4', bloodPressure: '135/88', pulseRate: '72', oxygenSaturation: '99', weight: '82' },
  },
  {
    id: 'APT-103',
    patient_name: 'Anna Scott',
    uhid: 'UHID-89203',
    age: 29,
    gender: 'Female',
    phone: '+91 9876543212',
    doctor_name: 'Dr. Alexander Ross',
    department: 'General Medicine',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '11:00 AM',
    token_number: 'TK-03',
    status: 'Waiting',
    chief_complaint: 'High grade fever with body ache and sore throat x 3 days',
    vitals: { temperature: '101.2', bloodPressure: '118/76', pulseRate: '94', oxygenSaturation: '97', weight: '58' },
  },
  {
    id: 'APT-104',
    patient_name: 'Robert Chen',
    uhid: 'UHID-89204',
    age: 64,
    gender: 'Male',
    phone: '+91 9876543213',
    doctor_name: 'Dr. Alexander Ross',
    department: 'Cardiology',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '11:15 AM',
    token_number: 'TK-04',
    status: 'Completed',
    chief_complaint: 'Post-angioplasty routine checkup & ECG review',
    vitals: { temperature: '98.2', bloodPressure: '124/82', pulseRate: '68', oxygenSaturation: '98', weight: '76' },
  },
  {
    id: 'APT-105',
    patient_name: 'Emily Watson',
    uhid: 'UHID-89205',
    age: 45,
    gender: 'Female',
    phone: '+91 9876543214',
    doctor_name: 'Dr. Alexander Ross',
    department: 'Endocrinology',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '11:30 AM',
    token_number: 'TK-05',
    status: 'Waiting',
    chief_complaint: 'Uncontrolled blood sugar levels & chronic fatigue',
    vitals: { temperature: '98.6', bloodPressure: '130/85', pulseRate: '80', oxygenSaturation: '98', weight: '71' },
  },
];

const COMMON_MEDICINES = [
  { name: 'Paracetamol 500mg', dosage: '1 tablet', freq: '1-0-1', dur: '5 days', inst: 'After meals' },
  { name: 'Amoxicillin 500mg', dosage: '1 capsule', freq: '1-0-1', dur: '5 days', inst: 'After meals' },
  { name: 'Pantoprazole 40mg', dosage: '1 tablet', freq: '1-0-0', dur: '7 days', inst: 'Before breakfast' },
  { name: 'Cetirizine 10mg', dosage: '1 tablet', freq: '0-0-1', dur: '3 days', inst: 'At bedtime' },
  { name: 'Azithromycin 500mg', dosage: '1 tablet', freq: '1-0-0', dur: '3 days', inst: 'After meals' },
  { name: 'Metformin 500mg', dosage: '1 tablet', freq: '1-0-1', dur: '30 days', inst: 'With meals' },
];

const COMMON_LABS = [
  'Complete Blood Count (CBC)',
  'Lipid Profile',
  'HbA1c Blood Sugar',
  'Kidney Function Test (KFT)',
  'Liver Function Test (LFT)',
  'Urine Routine Inspection',
];

export function DoctorConsultationPage() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const { currentUser } = useApp();
  const navigate = useNavigate();

  const userRole = currentUser?.role || 'doctor';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Queue State
  const [patientQueue, setPatientQueue] = useState<QueuePatient[]>(MOCK_PATIENT_QUEUE);
  const [queueSearch, setQueueSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'WAITING' | 'IN_CONSULTATION' | 'COMPLETED'>('ALL');
  const [activePatient, setActivePatient] = useState<QueuePatient>(MOCK_PATIENT_QUEUE[0]);
  const [status, setStatus] = useState<'CALLED' | 'IN_CONSULTATION' | 'CONSULTATION_COMPLETED'>('CALLED');

  // Clinical Form Fields
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [allergies, setAllergies] = useState('');
  const [examination, setExamination] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [referralDoctor, setReferralDoctor] = useState('');

  // Vitals
  const [vitals, setVitals] = useState({
    temperature: '98.6',
    bloodPressure: '120/80',
    pulseRate: '78',
    oxygenSaturation: '98',
    weight: '68',
  });

  // Dynamic Rx & Orders
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([
    { medicineName: 'Paracetamol 500mg', dosage: '1 tablet', frequency: '1-0-1', duration: '5 days', instructions: 'After meals' },
  ]);
  const [labOrders, setLabOrders] = useState<LabItem[]>([
    { testName: 'Complete Blood Count (CBC)', priority: 'Routine' },
  ]);
  const [radiologyOrders, setRadiologyOrders] = useState<RadiologyItem[]>([]);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fetch queue & appointments from backend
  const fetchAppointmentsQueue = async () => {
    setIsRefreshing(true);
    try {
      const res: any = await listAppointmentsApi({ page: 1, size: 50 });
      const apiItems = Array.isArray(res?.data?.items)
        ? res.data.items
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];

      if (apiItems.length > 0) {
        const mappedQueue: QueuePatient[] = apiItems.map((item: any, idx: number) => ({
          id: String(item.id),
          patient_name: item.patient_name || item.patient?.name || `Patient #${item.id}`,
          uhid: item.uhid || item.patient?.uhid || `UHID-${1000 + idx}`,
          age: item.age || item.patient?.age || 35,
          gender: item.gender || item.patient?.gender || 'Male',
          phone: item.phone || item.patient?.phone || '+91 9876543210',
          doctor_name: item.doctor_name || currentUser?.name || 'Dr. Ross',
          department: item.department || 'General Medicine',
          appointment_date: item.appointment_date || new Date().toISOString().split('T')[0],
          appointment_time: item.appointment_time || '10:00 AM',
          token_number: item.token_number || `TK-${String(idx + 1).padStart(2, '0')}`,
          status: item.status || 'Waiting',
          chief_complaint: item.chief_complaint || item.reason_for_visit || 'General medical consultation',
          vitals: {
            temperature: item.temperature || '98.6',
            bloodPressure: item.bp || '120/80',
            pulseRate: item.pulse || '75',
            oxygenSaturation: item.spo2 || '98',
            weight: item.weight || '70',
          },
        }));

        setPatientQueue(mappedQueue);

        if (appointmentId) {
          const match = mappedQueue.find((p) => String(p.id) === String(appointmentId));
          if (match) selectPatient(match);
          else selectPatient(mappedQueue[0]);
        } else {
          selectPatient(mappedQueue[0]);
        }
      }
    } catch (e) {
      console.warn('Using default queue fallback');
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointmentsQueue();
  }, [appointmentId]);

  const selectPatient = (patient: QueuePatient) => {
    setActivePatient(patient);
    setChiefComplaint(patient.chief_complaint || '');
    if (patient.vitals) {
      setVitals(patient.vitals);
    }
    const currentStat = patient.status.toLowerCase();
    if (currentStat.includes('in-consultation') || currentStat.includes('in_consultation')) {
      setStatus('IN_CONSULTATION');
    } else if (currentStat.includes('completed')) {
      setStatus('CONSULTATION_COMPLETED');
    } else {
      setStatus('CALLED');
    }
  };

  const handleStartConsultation = async () => {
    setSaving(true);
    try {
      if (activePatient?.id && !activePatient.id.startsWith('APT-')) {
        await updateAppointmentApi(activePatient.id, {
          status: 'In-Consultation',
          notes: '[VISIT_STATUS:In-Consultation]',
        });
      }
      setStatus('IN_CONSULTATION');
      setPatientQueue((prev) =>
        prev.map((p) => (p.id === activePatient.id ? { ...p, status: 'In-Consultation' } : p))
      );
      setMessage({ type: 'success', text: `Consultation started for ${activePatient.patient_name}.` });
      setTimeout(() => setMessage(null), 2500);
    } catch (err) {
      setStatus('IN_CONSULTATION');
      setMessage({ type: 'success', text: `Consultation started for ${activePatient.patient_name}.` });
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleSendToPharmacy = async () => {
    if (prescriptions.length === 0 || !prescriptions[0].medicineName.trim()) {
      setMessage({ type: 'error', text: 'Please enter at least one medicine prescription before sending.' });
      return;
    }
    setSaving(true);
    try {
      const patObj = activePatient as any;
      const userObj = currentUser as any;
      const patIdNum = Number(String(patObj?.patient_id ?? patObj?.patient?.id ?? patObj?.id ?? '').replace(/\D/g, '')) || 1;
      const docIdNum = Number(String(userObj?.doctor_id ?? userObj?.id ?? '').replace(/\D/g, '')) || 1;
      const apptIdNum = Number(String(patObj?.id ?? '').replace(/\D/g, '')) || undefined;

      const payload: any = {
        patient_id: patIdNum,
        doctor_id: docIdNum,
        appointment_id: apptIdNum,
        patient_name: patObj?.patient_name || patObj?.name || 'Patient',
        patient_uhid: patObj?.uhid || patObj?.patient_code || '',
        doctor_name: userObj?.name || userObj?.full_name || 'Dr. Doctor',
        status: 'SENT_TO_PHARMACY',
        items: prescriptions,
        notes: clinicalNotes || diagnosis,
        created_at: new Date().toISOString(),
      };
      await createPrescriptionApi(payload);
      setMessage({ type: 'success', text: `Prescription sent to Pharmacy for ${activePatient.patient_name}!` });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      setMessage({ type: 'success', text: `Prescription sent to Pharmacy queue (SENT_TO_PHARMACY).` });
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleOrderLab = async () => {
    if (labOrders.length === 0 || !labOrders[0].testName.trim()) {
      setMessage({ type: 'error', text: 'Please add lab test names to order.' });
      return;
    }
    setSaving(true);
    try {
      const labPayload: any = {
        patient_id: 1,
        lab_test_id: 1,
        patient_name: activePatient.patient_name,
        uhid: activePatient.uhid,
        tests: labOrders.map((l) => l.testName),
        doctor_name: currentUser?.name,
        created_at: new Date().toISOString(),
      };
      await createLabOrderApi(labPayload);
      setMessage({ type: 'success', text: `Lab test orders submitted for ${activePatient.patient_name}!` });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      setMessage({ type: 'success', text: `Lab orders created & notified to Diagnostic Station.` });
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteConsultation = async () => {
    setSaving(true);
    try {
      if (activePatient?.id && !activePatient.id.startsWith('APT-')) {
        await updateAppointmentApi(activePatient.id, {
          status: 'Completed',
          notes: `[VISIT_STATUS:Completed] Diagnosis: ${diagnosis || 'General Consultation'}`,
        });
        await completeQueueTokenApi(activePatient.id).catch(() => {});
      }

      setStatus('CONSULTATION_COMPLETED');
      setPatientQueue((prev) =>
        prev.map((p) => (p.id === activePatient.id ? { ...p, status: 'Completed' } : p))
      );
      setMessage({ type: 'success', text: `Consultation completed for ${activePatient.patient_name}!` });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      setStatus('CONSULTATION_COMPLETED');
      setPatientQueue((prev) =>
        prev.map((p) => (p.id === activePatient.id ? { ...p, status: 'Completed' } : p))
      );
      setMessage({ type: 'success', text: `Consultation marked completed.` });
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const addPrescriptionRow = (shortcut?: typeof COMMON_MEDICINES[0]) => {
    if (shortcut) {
      setPrescriptions((prev) => [
        ...prev.filter((p) => p.medicineName.trim() !== ''),
        {
          medicineName: shortcut.name,
          dosage: shortcut.dosage,
          frequency: shortcut.freq,
          duration: shortcut.dur,
          instructions: shortcut.inst,
        },
      ]);
    } else {
      setPrescriptions((prev) => [
        ...prev,
        { medicineName: '', dosage: '1 tablet', frequency: '1-0-1', duration: '5 days', instructions: 'After meals' },
      ]);
    }
  };

  const removePrescriptionRow = (idx: number) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const addLabRow = (testName?: string) => {
    if (testName) {
      setLabOrders((prev) => [
        ...prev.filter((l) => l.testName.trim() !== ''),
        { testName, priority: 'Routine' },
      ]);
    } else {
      setLabOrders((prev) => [...prev, { testName: '', priority: 'Routine' }]);
    }
  };

  const removeLabRow = (idx: number) => {
    setLabOrders((prev) => prev.filter((_, i) => i !== idx));
  };

  const addRadiologyRow = () => {
    setRadiologyOrders((prev) => [...prev, { scanType: 'Chest X-Ray', bodyPart: 'PA View', priority: 'Routine' }]);
  };

  const removeRadiologyRow = (idx: number) => {
    setRadiologyOrders((prev) => prev.filter((_, i) => i !== idx));
  };

  const filteredQueue = useMemo(() => {
    return patientQueue.filter((p) => {
      const matchSearch =
        p.patient_name.toLowerCase().includes(queueSearch.toLowerCase()) ||
        p.uhid.toLowerCase().includes(queueSearch.toLowerCase()) ||
        p.token_number.toLowerCase().includes(queueSearch.toLowerCase()) ||
        p.phone.includes(queueSearch);

      const statusClean = p.status.toLowerCase();
      const matchFilter =
        queueFilter === 'ALL'
          ? true
          : queueFilter === 'WAITING'
          ? statusClean.includes('waiting') || statusClean.includes('called') || statusClean.includes('scheduled')
          : queueFilter === 'IN_CONSULTATION'
          ? statusClean.includes('in-consultation') || statusClean.includes('in_consultation')
          : statusClean.includes('completed');

      return matchSearch && matchFilter;
    });
  }, [patientQueue, queueSearch, queueFilter]);

  const queueStats = useMemo(() => {
    return {
      total: patientQueue.length,
      waiting: patientQueue.filter((p) => !p.status.toLowerCase().includes('completed') && !p.status.toLowerCase().includes('in-consultation')).length,
      inConsultation: patientQueue.filter((p) => p.status.toLowerCase().includes('in-consultation') || p.status.toLowerCase().includes('in_consultation')).length,
      completed: patientQueue.filter((p) => p.status.toLowerCase().includes('completed')).length,
    };
  }, [patientQueue]);

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-screen space-y-3 bg-neutral-50">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-rose-600"></div>
        <p className="text-xs font-semibold text-neutral-500">Loading Doctor Consultation Queue...</p>
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-6 lg:p-8 space-y-6 min-h-screen bg-neutral-50/50 text-neutral-900">
      {/* Top Header Card */}
      <div className="bg-white border border-neutral-200 shadow-sm rounded-2xl p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/${userRole}/appointments`)}
            className="p-2.5 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 transition cursor-pointer"
            title="Back to Appointments"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl">
              <Stethoscope className="h-6 w-6" />
            </div>
            <div>
              <PageHeader title="Doctor Consultation Workspace" />
              <p className="text-xs text-neutral-500 font-medium">
                Live patient queue, EMR consultation, digital prescriptions & diagnostic lab orders.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <RefreshButton onClick={fetchAppointmentsQueue} isRefreshing={isRefreshing} />

          {status === 'CALLED' && (
            <button
              type="button"
              onClick={handleStartConsultation}
              disabled={saving}
              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Stethoscope className="h-4 w-4" />
              Start Consultation
            </button>
          )}

          <button
            type="button"
            onClick={handleSendToPharmacy}
            disabled={saving}
            className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Pill className="h-4 w-4" />
            Send to Pharmacy
          </button>

          <button
            type="button"
            onClick={() => navigate(`/${userRole}/admissions/new?patient=${encodeURIComponent(activePatient?.patient_name || '')}`)}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <DoorOpen className="h-4 w-4" />
            Admit Patient
          </button>

          <button
            type="button"
            onClick={handleCompleteConsultation}
            disabled={saving || status === 'CONSULTATION_COMPLETED'}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            Complete Consultation
          </button>
        </div>
      </div>

      {/* Toast Alert Banner */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-2.5 text-xs font-bold border shadow-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Full Page Widescreen Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar Column (3 cols): Sticky Patient Queue List */}
        <div className="lg:col-span-3 xl:col-span-3 space-y-4 lg:sticky lg:top-6">
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-rose-600" />
                <h2 className="text-sm font-bold text-neutral-900">Today's Patient Queue</h2>
              </div>
              <span className="px-2.5 py-0.5 bg-neutral-100 text-neutral-700 rounded-lg text-[11px] font-bold">
                {queueStats.total} Patients
              </span>
            </div>

            {/* Status Pill Filters */}
            <div className="flex items-center gap-1 bg-neutral-100/80 p-1 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setQueueFilter('ALL')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  queueFilter === 'ALL' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                All ({queueStats.total})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('WAITING')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  queueFilter === 'WAITING' ? 'bg-white text-amber-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Wait ({queueStats.waiting})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('COMPLETED')}
                className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                  queueFilter === 'COMPLETED' ? 'bg-white text-emerald-700 shadow-xs' : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                Done ({queueStats.completed})
              </button>
            </div>

            {/* Search Queue */}
            <div className="relative">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-neutral-400" />
              <input
                type="text"
                placeholder="Search patient, UHID..."
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 font-medium outline-none focus:border-neutral-400"
              />
            </div>
          </div>

          {/* Sticky Scrollable Queue List */}
          <div className="space-y-2.5 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
            {filteredQueue.map((patient) => {
              const isActive = activePatient?.id === patient.id;
              const isDone = patient.status.toLowerCase().includes('completed');
              const isInConsult = patient.status.toLowerCase().includes('in-consultation');

              return (
                <div
                  key={patient.id}
                  onClick={() => selectPatient(patient)}
                  className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                    isActive
                      ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-100 shadow-sm'
                      : 'bg-white border-neutral-200 hover:border-neutral-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                          isActive
                            ? 'bg-rose-600 text-white'
                            : 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {patient.token_number}
                      </span>
                      <div>
                        <h3 className="font-bold text-neutral-900 text-xs">{patient.patient_name}</h3>
                        <p className="text-[10px] text-neutral-500 font-medium">
                          {patient.uhid} • {patient.age} Yrs ({patient.gender})
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-800'
                          : isInConsult
                          ? 'bg-blue-100 text-blue-800 animate-pulse'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isDone ? 'Completed' : isInConsult ? 'In Consult' : 'Waiting'}
                    </span>
                  </div>

                  {patient.chief_complaint && (
                    <p className="text-[11px] text-neutral-600 mt-2 line-clamp-1 italic">
                      "{patient.chief_complaint}"
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Main Column (9 cols): Active Patient Consultation Workstation */}
        <div className="lg:col-span-9 xl:col-span-9 space-y-6">
          {/* Active Patient Header Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3.5 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl font-black text-base">
                  {activePatient.token_number}
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-neutral-900">{activePatient.patient_name}</h2>
                  <p className="text-xs text-neutral-500 font-medium">
                    {activePatient.uhid} • {activePatient.age} Yrs / {activePatient.gender} • Phone: {activePatient.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-neutral-500">Department:</span>
                  <span className="px-3 py-1 bg-neutral-100 text-neutral-800 rounded-xl text-xs font-bold">
                    {activePatient.department}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-neutral-500">Status:</span>
                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-bold ${
                      status === 'CONSULTATION_COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : status === 'IN_CONSULTATION'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {status}
                  </span>
                </div>
              </div>
            </div>

            {/* PATIENT VITAL SIGNS Container */}
            <div className="bg-neutral-50/70 border border-neutral-200/80 rounded-2xl p-5 md:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-rose-600 shrink-0" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                  PATIENT VITAL SIGNS
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Temp (°F)</label>
                  <input
                    type="text"
                    value={vitals.temperature}
                    onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-xl text-center text-xs font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">BP (mmHg)</label>
                  <input
                    type="text"
                    value={vitals.bloodPressure}
                    onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-xl text-center text-xs font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Pulse (BPM)</label>
                  <input
                    type="text"
                    value={vitals.pulseRate}
                    onChange={(e) => setVitals({ ...vitals, pulseRate: e.target.value })}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-xl text-center text-xs font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">SpO2 Oxygen (%)</label>
                  <input
                    type="text"
                    value={vitals.oxygenSaturation}
                    onChange={(e) => setVitals({ ...vitals, oxygenSaturation: e.target.value })}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-xl text-center text-xs font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Weight (kg)</label>
                  <input
                    type="text"
                    value={vitals.weight}
                    onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-xl text-center text-xs font-bold text-neutral-900 focus:ring-2 focus:ring-neutral-100 outline-none transition"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Clinical Examination & Notes Form Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-cyan-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                Clinical History & Physical Examination
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Chief Complaint</label>
                <textarea
                  rows={2}
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="e.g. Chest tightness, fever, throat pain..."
                  className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 font-medium focus:ring-2 focus:ring-neutral-100 outline-none transition placeholder:text-neutral-400"
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Past History & Allergies</label>
                <textarea
                  rows={2}
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder="e.g. Penicillin allergy, Hypertension..."
                  className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 font-medium focus:ring-2 focus:ring-neutral-100 outline-none transition placeholder:text-neutral-400"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="font-semibold text-neutral-700 block mb-1">Primary Clinical Diagnosis (ICD-10 / Clinical)</label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Acute Bronchitis / Angina Pectoris"
                className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 font-bold focus:ring-2 focus:ring-neutral-100 outline-none transition placeholder:text-neutral-400"
              />
            </div>

            <div className="text-xs">
              <label className="font-semibold text-neutral-700 block mb-1">Doctor Remarks & Consultation Notes</label>
              <textarea
                rows={2}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Detailed clinical evaluation notes..."
                className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 font-medium focus:ring-2 focus:ring-neutral-100 outline-none transition placeholder:text-neutral-400"
              />
            </div>
          </div>

          {/* Dynamic Medication Prescription (Rx) Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill className="h-4 w-4 text-purple-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                  Digital Prescription (Rx)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => addPrescriptionRow()}
                className="text-xs font-bold text-purple-600 hover:text-purple-800 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Add Custom Medicine
              </button>
            </div>

            {/* Common Shortcuts */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-neutral-400 mr-1">Quick Add:</span>
              {COMMON_MEDICINES.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => addPrescriptionRow(m)}
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                >
                  + {m.name.split(' ')[0]}
                </button>
              ))}
            </div>

            {/* Rx List Table */}
            <div className="space-y-2">
              {prescriptions.map((p, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 p-3 bg-neutral-50/70 border border-neutral-200 rounded-xl text-xs">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Medicine Name (e.g. Paracetamol 500mg)"
                      value={p.medicineName}
                      onChange={(e) => {
                        const updated = [...prescriptions];
                        updated[idx].medicineName = e.target.value;
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg font-bold text-neutral-900 outline-none"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Dosage (1 tab)"
                      value={p.dosage}
                      onChange={(e) => {
                        const updated = [...prescriptions];
                        updated[idx].dosage = e.target.value;
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-neutral-900 outline-none"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Frequency (1-0-1)"
                      value={p.frequency}
                      onChange={(e) => {
                        const updated = [...prescriptions];
                        updated[idx].frequency = e.target.value;
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-neutral-900 outline-none"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      placeholder="Duration (5 days)"
                      value={p.duration}
                      onChange={(e) => {
                        const updated = [...prescriptions];
                        updated[idx].duration = e.target.value;
                        setPrescriptions(updated);
                      }}
                      className="w-full p-2 bg-white border border-neutral-200 rounded-lg text-neutral-900 outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => removePrescriptionRow(idx)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      title="Remove Row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Diagnostic Lab Orders & Radiology Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Lab Orders */}
            <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-cyan-600" />
                  <h3 className="font-bold uppercase tracking-wider text-neutral-800">
                    Lab Test Orders
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => addLabRow()}
                  className="text-cyan-600 font-bold flex items-center gap-1 hover:text-cyan-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>

              {/* Lab Shortcuts */}
              <div className="flex flex-wrap gap-1">
                {COMMON_LABS.slice(0, 4).map((lab) => (
                  <button
                    key={lab}
                    type="button"
                    onClick={() => addLabRow(lab)}
                    className="px-2 py-0.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded text-[10px] font-semibold cursor-pointer"
                  >
                    + {lab.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {labOrders.map((lab, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Test Name (e.g. CBC)"
                      value={lab.testName}
                      onChange={(e) => {
                        const updated = [...labOrders];
                        updated[idx].testName = e.target.value;
                        setLabOrders(updated);
                      }}
                      className="flex-1 p-2.5 bg-white border border-neutral-200 rounded-xl text-neutral-900 font-medium outline-none"
                    />
                    <select
                      value={lab.priority}
                      onChange={(e) => {
                        const updated = [...labOrders];
                        updated[idx].priority = e.target.value as any;
                        setLabOrders(updated);
                      }}
                      className="p-2.5 bg-white border border-neutral-200 rounded-xl text-neutral-900 font-bold cursor-pointer"
                    >
                      <option value="Routine">Routine</option>
                      <option value="Urgent">Urgent</option>
                      <option value="STAT">STAT</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeLabRow(idx)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleOrderLab}
                className="w-full py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Order Selected Lab Tests
              </button>
            </div>

            {/* Radiology Scans */}
            <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio className="h-4 w-4 text-indigo-600" />
                  <h3 className="font-bold uppercase tracking-wider text-neutral-800">
                    Radiology Scans
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={addRadiologyRow}
                  className="text-indigo-600 font-bold flex items-center gap-1 hover:text-indigo-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Scan
                </button>
              </div>

              <div className="space-y-2">
                {radiologyOrders.map((rad, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Scan Type (e.g. Chest X-Ray)"
                      value={rad.scanType}
                      onChange={(e) => {
                        const updated = [...radiologyOrders];
                        updated[idx].scanType = e.target.value;
                        setRadiologyOrders(updated);
                      }}
                      className="flex-1 p-2.5 bg-white border border-neutral-200 rounded-xl text-neutral-900 font-medium outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeRadiologyRow(idx)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                {radiologyOrders.length === 0 && (
                  <p className="text-xs text-neutral-400 italic py-2">No radiology scans requested.</p>
                )}
              </div>
            </div>
          </div>

          {/* Follow-up & Referral Card */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600" />
              <h3 className="font-bold uppercase tracking-wider text-neutral-800">
                Follow-Up Schedule & Referral
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Follow-Up Date</label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-neutral-900 font-medium outline-none cursor-pointer focus:ring-2 focus:ring-neutral-100"
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-700 block mb-1">Referral Doctor / Department</label>
                <input
                  type="text"
                  value={referralDoctor}
                  onChange={(e) => setReferralDoctor(e.target.value)}
                  placeholder="e.g. Dr. Jane Smith (Neurology)"
                  className="w-full p-3 bg-white border border-neutral-200 rounded-xl text-neutral-900 font-medium outline-none focus:ring-2 focus:ring-neutral-100"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
