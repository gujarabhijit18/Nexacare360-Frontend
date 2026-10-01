import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { useApp } from '@/context/AppContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  Flame,
  Plus,
  Search,
  User,
  Clock,
  Ambulance,
  AlertTriangle,
  CheckCircle2,
  Stethoscope,
  DoorOpen,
  Activity,
  UserPlus,
  HeartPulse,
  ShieldAlert,
  Printer,
  ArrowRight,
  Filter,
  RefreshCw,
  X,
  Bed,
  FileText,
  Eye,
  Sparkles,
  Phone,
  Zap,
  Grid,
  List,
  ChevronRight,
  Trash2,
  Edit3
} from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface EdVitals {
  bpSystolic: number;
  bpDiastolic: number;
  heartRate: number;
  spo2: number;
  temperature: number; // in °F
  respRate: number;
  painScore: number; // 0-10
  gcs: number; // 3-15
}

export interface EdPatient {
  id: string;
  name: string;
  uhid: string;
  age: number;
  gender: string;
  arrivalTime: string;
  arrivalTimestamp: number;
  arrivalMode: 'Ambulance' | 'Walk-in' | 'Transfer' | 'Medevac';
  chiefComplaint: string;
  esiLevel: 1 | 2 | 3 | 4 | 5;
  assignedDoctor: string;
  assignedNurse: string;
  status: 'ARRIVED' | 'TRIAGED' | 'IN_TREATMENT' | 'STABILIZED' | 'ADMITTED' | 'DISCHARGED';
  assignedBay: string;
  vitals: EdVitals;
  traumaProtocol?: 'None' | 'Code Blue' | 'STEMI Alert' | 'Stroke Code' | 'Trauma Stat';
  notes?: string;
  attendantPhone?: string;
}

const ESI_MAP: Record<number, { label: string; badgeBg: string; badgeText: string; border: string }> = {
  1: {
    label: 'ESI 1: Resuscitation (Immediate)',
    badgeBg: 'bg-rose-50 border-rose-200 text-rose-700',
    badgeText: 'text-rose-700',
    border: 'border-rose-300',
  },
  2: {
    label: 'ESI 2: Emergent (<15 mins)',
    badgeBg: 'bg-orange-50 border-orange-200 text-orange-700',
    badgeText: 'text-orange-700',
    border: 'border-orange-300',
  },
  3: {
    label: 'ESI 3: Urgent (<30 mins)',
    badgeBg: 'bg-amber-50 border-amber-200 text-amber-700',
    badgeText: 'text-amber-700',
    border: 'border-amber-300',
  },
  4: {
    label: 'ESI 4: Less Urgent (<60 mins)',
    badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    badgeText: 'text-emerald-700',
    border: 'border-emerald-300',
  },
  5: {
    label: 'ESI 5: Non-Urgent (Routine)',
    badgeBg: 'bg-blue-50 border-blue-200 text-blue-700',
    badgeText: 'text-blue-700',
    border: 'border-blue-300',
  },
};

const INITIAL_ED_QUEUE: EdPatient[] = [
  {
    id: 'ED-101',
    name: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    arrivalTime: '10:05 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 45,
    arrivalMode: 'Ambulance',
    chiefComplaint: 'Severe retrosternal chest pain radiating to left arm with diaphoresis',
    esiLevel: 1,
    assignedDoctor: 'Dr. Alexander Ross',
    assignedNurse: 'Nurse Jessica',
    status: 'IN_TREATMENT',
    assignedBay: 'Resus Bay 1',
    traumaProtocol: 'STEMI Alert',
    vitals: {
      bpSystolic: 85,
      bpDiastolic: 50,
      heartRate: 128,
      spo2: 91,
      temperature: 98.6,
      respRate: 28,
      painScore: 10,
      gcs: 14,
    },
    notes: 'ECG shows ST elevation in V1-V4. Cath lab notified. Oxygen 4L on board.',
    attendantPhone: '+1 (555) 881-3344',
  },
  {
    id: 'ED-102',
    name: 'Amanda Torres',
    uhid: 'UHID-44120',
    age: 29,
    gender: 'Female',
    arrivalTime: '10:20 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 30,
    arrivalMode: 'Walk-in',
    chiefComplaint: 'Acute right lower quadrant abdominal pain with fever & nausea',
    esiLevel: 2,
    assignedDoctor: 'Dr. Emily Carter',
    assignedNurse: 'Nurse Mark',
    status: 'TRIAGED',
    assignedBay: 'ED Bay 3',
    traumaProtocol: 'None',
    vitals: {
      bpSystolic: 118,
      bpDiastolic: 74,
      heartRate: 96,
      spo2: 98,
      temperature: 101.2,
      respRate: 18,
      painScore: 8,
      gcs: 15,
    },
    notes: 'Positive McBurney sign. STAT Abdominal Ultrasound and CBC ordered.',
    attendantPhone: '+1 (555) 441-2299',
  },
  {
    id: 'ED-103',
    name: 'Robert Sterling',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    arrivalTime: '10:35 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 15,
    arrivalMode: 'Ambulance',
    chiefComplaint: 'Motor vehicle collision polytrauma, head injury with transient LOC',
    esiLevel: 1,
    assignedDoctor: 'Dr. Alexander Ross',
    assignedNurse: 'Nurse Sarah',
    status: 'IN_TREATMENT',
    assignedBay: 'Resus Bay 2',
    traumaProtocol: 'Trauma Stat',
    vitals: {
      bpSystolic: 90,
      bpDiastolic: 60,
      heartRate: 135,
      spo2: 89,
      temperature: 97.8,
      respRate: 30,
      painScore: 9,
      gcs: 9,
    },
    notes: 'C-spine immobilized. Intubated in field. Trauma surgeon at bedside.',
    attendantPhone: '+1 (555) 776-1122',
  },
  {
    id: 'ED-104',
    name: 'Sophia Patel',
    uhid: 'UHID-66102',
    age: 62,
    gender: 'Female',
    arrivalTime: '10:40 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 10,
    arrivalMode: 'Ambulance',
    chiefComplaint: 'Acute left-sided facial droop and right arm hemiparesis (Onset 40 mins)',
    esiLevel: 2,
    assignedDoctor: 'Dr. Emily Carter',
    assignedNurse: 'Nurse Mark',
    status: 'IN_TREATMENT',
    assignedBay: 'ED Bay 4',
    traumaProtocol: 'Stroke Code',
    vitals: {
      bpSystolic: 165,
      bpDiastolic: 95,
      heartRate: 82,
      spo2: 97,
      temperature: 98.6,
      respRate: 18,
      painScore: 0,
      gcs: 14,
    },
    notes: 'FAST positive. Rushed for STAT non-contrast Head CT.',
    attendantPhone: '+1 (555) 321-9988',
  },
  {
    id: 'ED-105',
    name: 'Eleanor Vance',
    uhid: 'UHID-33910',
    age: 71,
    gender: 'Female',
    arrivalTime: '10:48 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 5,
    arrivalMode: 'Walk-in',
    chiefComplaint: 'Exacerbation of COPD, dyspnea on exertion with wheezing',
    esiLevel: 3,
    assignedDoctor: 'Dr. Alexander Ross',
    assignedNurse: 'Nurse Jessica',
    status: 'ARRIVED',
    assignedBay: 'ED Bay 5',
    traumaProtocol: 'None',
    vitals: {
      bpSystolic: 138,
      bpDiastolic: 86,
      heartRate: 88,
      spo2: 93,
      temperature: 99.1,
      respRate: 22,
      painScore: 3,
      gcs: 15,
    },
    notes: 'Nebulizer therapy with Albuterol/Ipratropium initiated in triage.',
    attendantPhone: '+1 (555) 901-4433',
  },
  {
    id: 'ED-106',
    name: 'David Miller',
    uhid: 'UHID-11209',
    age: 33,
    gender: 'Male',
    arrivalTime: '10:52 AM',
    arrivalTimestamp: Date.now() - 1000 * 60 * 2,
    arrivalMode: 'Walk-in',
    chiefComplaint: 'Deep 4cm forearm laceration from broken glass, pressure dressing applied',
    esiLevel: 4,
    assignedDoctor: 'Dr. Emily Carter',
    assignedNurse: 'Nurse Sarah',
    status: 'TRIAGED',
    assignedBay: 'ED Bay 7',
    traumaProtocol: 'None',
    vitals: {
      bpSystolic: 122,
      bpDiastolic: 78,
      heartRate: 74,
      spo2: 99,
      temperature: 98.4,
      respRate: 16,
      painScore: 4,
      gcs: 15,
    },
    notes: 'Controlled bleeding. Tetanus toxoid booster administered.',
    attendantPhone: '+1 (555) 887-2211',
  },
];

const ED_BAYS = [
  'Resus Bay 1',
  'Resus Bay 2',
  'ED Bay 3',
  'ED Bay 4',
  'ED Bay 5',
  'ED Bay 6',
  'ED Bay 7',
  'ED Bay 8',
];

export function EmergencyTriagePage() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const userRole = currentUser?.role || 'reception';

  // Load from Local Storage if present
  const [queue, setQueue] = useState<EdPatient[]>(() => {
    try {
      const saved = localStorage.getItem('nexacare_ed_triage_queue');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved ED queue', e);
    }
    return INITIAL_ED_QUEUE;
  });

  useEffect(() => {
    try {
      localStorage.setItem('nexacare_ed_triage_queue', JSON.stringify(queue));
    } catch (e) {
      console.warn('Failed to save ED queue', e);
    }
  }, [queue]);

  // View state & Filters
  const [activeView, setActiveView] = useState<'queue' | 'bays'>('queue');
  const [esiFilter, setEsiFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [arrivalFilter, setArrivalFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showRegModal, setShowRegModal] = useState(false);
  const [selectedPatientForVitals, setSelectedPatientForVitals] = useState<EdPatient | null>(null);
  const [selectedPatientForSlip, setSelectedPatientForSlip] = useState<EdPatient | null>(null);

  useOverlayScrollLockAny(
    showRegModal,
    !!selectedPatientForVitals,
    !!selectedPatientForSlip,
  );

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fast Reg Form State
  const [name, setName] = useState('');
  const [age, setAge] = useState('35');
  const [gender, setGender] = useState('Male');
  const [attendantPhone, setAttendantPhone] = useState('');
  const [attendantEmail, setAttendantEmail] = useState('');
  const [arrivalMode, setArrivalMode] = useState<'Ambulance' | 'Walk-in' | 'Transfer' | 'Medevac'>('Walk-in');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [esiLevel, setEsiLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [doctor, setDoctor] = useState('Dr. Alexander Ross');
  const [nurse, setNurse] = useState('Nurse Jessica');
  const [assignedBay, setAssignedBay] = useState('ED Bay 3');
  const [traumaProtocol, setTraumaProtocol] = useState<'None' | 'Code Blue' | 'STEMI Alert' | 'Stroke Code' | 'Trauma Stat'>('None');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Initial Vitals for Intake
  const [bpSystolic, setBpSystolic] = useState(120);
  const [bpDiastolic, setBpDiastolic] = useState(80);
  const [heartRate, setHeartRate] = useState(82);
  const [spo2, setSpo2] = useState(98);
  const [temperature, setTemperature] = useState(98.6);
  const [respRate, setRespRate] = useState(18);
  const [painScore, setPainScore] = useState(4);
  const [gcs, setGcs] = useState(15);
  const [intakeNotes, setIntakeNotes] = useState('');

  // Vitals Edit Modal State
  const [editBpSystolic, setEditBpSystolic] = useState(120);
  const [editBpDiastolic, setEditBpDiastolic] = useState(80);
  const [editHeartRate, setEditHeartRate] = useState(80);
  const [editSpo2, setEditSpo2] = useState(98);
  const [editTemp, setEditTemp] = useState(98.6);
  const [editPainScore, setEditPainScore] = useState(4);
  const [editGcs, setEditGcs] = useState(15);
  const [editNotes, setEditNotes] = useState('');
  const [editBay, setEditBay] = useState('');
  const [editStatus, setEditStatus] = useState<EdPatient['status']>('IN_TREATMENT');

  const handleOpenVitalsModal = (p: EdPatient) => {
    setSelectedPatientForVitals(p);
    setEditBpSystolic(p.vitals.bpSystolic);
    setEditBpDiastolic(p.vitals.bpDiastolic);
    setEditHeartRate(p.vitals.heartRate);
    setEditSpo2(p.vitals.spo2);
    setEditTemp(p.vitals.temperature);
    setEditPainScore(p.vitals.painScore);
    setEditGcs(p.vitals.gcs);
    setEditNotes(p.notes || '');
    setEditBay(p.assignedBay);
    setEditStatus(p.status);
  };

  const handleSaveVitals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForVitals) return;

    setQueue((prev) =>
      prev.map((p) =>
        p.id === selectedPatientForVitals.id
          ? {
            ...p,
            assignedBay: editBay,
            status: editStatus,
            notes: editNotes,
            vitals: {
              ...p.vitals,
              bpSystolic: Number(editBpSystolic) || p.vitals.bpSystolic,
              bpDiastolic: Number(editBpDiastolic) || p.vitals.bpDiastolic,
              heartRate: Number(editHeartRate) || p.vitals.heartRate,
              spo2: Number(editSpo2) || p.vitals.spo2,
              temperature: Number(editTemp) || p.vitals.temperature,
              painScore: Number(editPainScore) || p.vitals.painScore,
              gcs: Number(editGcs) || p.vitals.gcs,
            },
          }
          : p
      )
    );

    setMessage({
      type: 'success',
      text: `Vitals & ED Chart updated for ${selectedPatientForVitals.name} (${selectedPatientForVitals.id})!`,
    });
    setSelectedPatientForVitals(null);
    setTimeout(() => setMessage(null), 3000);
  };

  const validateForm = () => {
    const errs: Record<string, string> = {};

    if (!name.trim()) {
      errs.name = 'Patient full name is required';
    } else if (name.trim().length < 2) {
      errs.name = 'Name must be at least 2 letters';
    }

    if (!age || isNaN(Number(age)) || Number(age) < 0 || Number(age) > 120) {
      errs.age = 'Enter a valid age (0 - 120)';
    }

    if (!attendantPhone.trim()) {
      errs.attendantPhone = 'Patient phone number is required';
    } else {
      const phoneClean = attendantPhone.trim().replace(/\D/g, '');
      if (phoneClean.length !== 10 || !/^[6-9]\d{9}$/.test(phoneClean)) {
        errs.attendantPhone = 'Phone number must be exactly 10 digits starting with 6, 7, 8, or 9';
      }
    }

    if (attendantEmail.trim()) {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(attendantEmail.trim())) {
        errs.attendantEmail = 'Please enter a valid email address (e.g. name@example.com)';
      }
    }

    if (!chiefComplaint.trim()) {
      errs.chiefComplaint = 'Chief complaint / reason for visit is required';
    } else if (chiefComplaint.trim().length < 3) {
      errs.chiefComplaint = 'Description must be at least 3 letters';
    }

    if (bpSystolic < 40 || bpSystolic > 300) {
      errs.bpSystolic = '40-300 mmHg';
    }

    if (bpDiastolic < 20 || bpDiastolic > 200) {
      errs.bpDiastolic = '20-200 mmHg';
    }

    if (heartRate < 20 || heartRate > 250) {
      errs.heartRate = '20-250 bpm';
    }

    if (spo2 < 50 || spo2 > 100) {
      errs.spo2 = '50-100%';
    }

    if (painScore < 0 || painScore > 10) {
      errs.painScore = '0-10';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFastRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const newPatient: EdPatient = {
      id: `ED-${107 + queue.length}`,
      name,
      uhid: `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      age: Number(age) || 30,
      gender,
      arrivalTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      arrivalTimestamp: Date.now(),
      arrivalMode,
      chiefComplaint,
      esiLevel,
      assignedDoctor: doctor,
      assignedNurse: nurse,
      status: esiLevel === 1 ? 'IN_TREATMENT' : 'TRIAGED',
      assignedBay,
      traumaProtocol,
      attendantPhone,
      notes: intakeNotes,
      vitals: {
        bpSystolic: Number(bpSystolic) || 120,
        bpDiastolic: Number(bpDiastolic) || 80,
        heartRate: Number(heartRate) || 80,
        spo2: Number(spo2) || 98,
        temperature: Number(temperature) || 98.6,
        respRate: Number(respRate) || 18,
        painScore: Number(painScore) || 0,
        gcs: Number(gcs) || 15,
      },
    };

    setQueue([newPatient, ...queue]);
    setShowRegModal(false);
    setName('');
    setAttendantPhone('');
    setAttendantEmail('');
    setChiefComplaint('');
    setIntakeNotes('');
    setFormErrors({});

    setMessage({
      type: 'success',
      text: `Emergency Patient ${name} registered & triaged as ESI ${esiLevel}! Allocated to ${assignedBay}.`,
    });
    setTimeout(() => setMessage(null), 3500);
  };

  const handleUpdateStatus = (id: string, newStatus: EdPatient['status']) => {
    setQueue((prev) => prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p)));
    const pt = queue.find((p) => p.id === id);
    if (pt) {
      setMessage({ type: 'success', text: `${pt.name} ED status updated to ${newStatus}.` });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  const handleDeletePatient = (id: string, ptName: string) => {
    if (window.confirm(`Remove ${ptName} (${id}) from Emergency Triage Queue?`)) {
      setQueue((prev) => prev.filter((p) => p.id !== id));
      setMessage({ type: 'success', text: `Patient ${ptName} removed from ED Queue.` });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  // Filtered Queue
  const filteredQueue = queue.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.chiefComplaint.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.assignedDoctor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.assignedBay.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesEsi = esiFilter === 0 || p.esiLevel === esiFilter;
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    const matchesArrival = arrivalFilter === 'All' || p.arrivalMode === arrivalFilter;

    return matchesSearch && matchesEsi && matchesStatus && matchesArrival;
  });

  // Calculate Metrics
  const totalActiveInEd = queue.filter((p) => p.status !== 'DISCHARGED' && p.status !== 'ADMITTED').length;
  const criticalEsiCount = queue.filter((p) => (p.esiLevel === 1 || p.esiLevel === 2) && p.status !== 'DISCHARGED').length;
  const resusOccupancy = queue.filter((p) => p.assignedBay.includes('Resus') && p.status !== 'DISCHARGED').length;
  const ambulanceArrivals = queue.filter((p) => p.arrivalMode === 'Ambulance').length;

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-neutral-900">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-neutral-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-2xl text-rose-600 shadow-sm">
            <Flame className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <PageHeader title="Emergency Department (ED) Triage" />
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-rose-100 text-rose-700 border border-rose-200">
                Level 1 Trauma Center
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-1 font-medium">
              Real-time ESI 1-5 patient intake, trauma resuscitation scoring, bed bay monitoring & fast IPD transfer
            </p>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowRegModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Fast Emergency Intake
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-2.5 text-xs font-bold border shadow-sm ${message.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{message.text}</span>
          </div>
          <button type="button" onClick={() => setMessage(null)} className="text-neutral-400 hover:text-neutral-600 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ED KPI Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Active In ED Queue</span>
            <div className="text-2xl font-extrabold text-rose-600 mt-1">
              {totalActiveInEd}
            </div>
            <span className="text-[10px] text-neutral-500 font-semibold flex items-center gap-1 mt-0.5">
              <Clock className="h-3 w-3 text-rose-500" /> Avg Wait: ~12 Mins
            </span>
          </div>
          <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl">
            <Flame className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Critical (ESI 1 & 2)</span>
            <div className="text-2xl font-extrabold text-orange-600 mt-1">
              {criticalEsiCount}
            </div>
            <span className="text-[10px] text-orange-600 font-semibold flex items-center gap-1 mt-0.5">
              <ShieldAlert className="h-3 w-3" /> Immediate Response
            </span>
          </div>
          <div className="p-3.5 bg-orange-50 text-orange-600 rounded-2xl">
            <HeartPulse className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Resus Bays Occupied</span>
            <div className="text-2xl font-extrabold text-cyan-600 mt-1">
              {resusOccupancy} / 2
            </div>
            <span className="text-[10px] text-cyan-600 font-semibold flex items-center gap-1 mt-0.5">
              <Bed className="h-3 w-3" /> Red Trauma Zone
            </span>
          </div>
          <div className="p-3.5 bg-cyan-50 text-cyan-600 rounded-2xl">
            <Activity className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Ambulance Inbound</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              {ambulanceArrivals}
            </div>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <Ambulance className="h-3 w-3" /> EMS Direct Intake
            </span>
          </div>
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
            <Ambulance className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* ESI Severity Filter Tabs & View Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEsiFilter(0)}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer ${esiFilter === 0
              ? 'bg-rose-600 text-white shadow-rose-600/20'
              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
          >
            All Patients ({queue.length})
          </button>
          {[1, 2, 3, 4, 5].map((lvl) => {
            const count = queue.filter((p) => p.esiLevel === lvl).length;
            const config = ESI_MAP[lvl];
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setEsiFilter(lvl)}
                className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer flex items-center gap-1.5 ${esiFilter === lvl
                  ? 'bg-neutral-900 text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
              >
                <span>ESI {lvl}</span>
                <span className="px-1.5 py-0.2 bg-black/10 rounded-full text-[10px] font-bold">{count}</span>
              </button>
            );
          })}
        </div>

        {/* View Toggle */}
        <div className="bg-neutral-100 p-1 rounded-xl flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveView('queue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${activeView === 'queue'
              ? 'bg-white text-neutral-900 shadow-sm'
              : 'text-neutral-600 hover:text-neutral-900'
              }`}
          >
            <List className="h-4 w-4" /> Triage Queue
          </button>
          <button
            type="button"
            onClick={() => setActiveView('bays')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${activeView === 'bays'
              ? 'bg-white text-neutral-900 shadow-sm'
              : 'text-neutral-600 hover:text-neutral-900'
              }`}
          >
            <Grid className="h-4 w-4" /> ED Bay Layout
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
          <input
            type="text"
            placeholder="Search patient name, UHID, complaint, doctor, bay..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-medium"
          />
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 cursor-pointer"
          >
            <option value="All">All ED Statuses</option>
            <option value="ARRIVED">ARRIVED</option>
            <option value="TRIAGED">TRIAGED</option>
            <option value="IN_TREATMENT">IN_TREATMENT</option>
            <option value="STABILIZED">STABILIZED</option>
            <option value="ADMITTED">ADMITTED</option>
            <option value="DISCHARGED">DISCHARGED</option>
          </select>
        </div>

        <div>
          <select
            value={arrivalFilter}
            onChange={(e) => setArrivalFilter(e.target.value)}
            className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 cursor-pointer"
          >
            <option value="All">All Arrival Modes</option>
            <option value="Ambulance">Ambulance (EMS)</option>
            <option value="Walk-in">Walk-in</option>
            <option value="Transfer">Inter-Hospital Transfer</option>
            <option value="Medevac">Medevac / Helicopter</option>
          </select>
        </div>
      </div>

      {activeView === 'queue' ? (
        /* Pure White Table Card */
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-auto text-left text-xs border-collapse">
              <thead className="bg-neutral-50 uppercase font-bold text-[11px] tracking-wider text-neutral-500 border-b border-neutral-200">
                <tr>
                  <th className="p-3.5 pl-5">ESI Priority</th>
                  <th className="p-3.5">Patient Details</th>
                  <th className="p-3.5">Arrival Info</th>
                  <th className="p-3.5">Chief Complaint & Protocol</th>
                  <th className="p-3.5">Live Vitals & Score</th>
                  <th className="p-3.5">Assigned Bay & Team</th>
                  <th className="p-3.5">ED Status</th>
                  <th className="p-3.5 text-right pr-5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredQueue.map((p) => {
                  const esi = ESI_MAP[p.esiLevel];
                  return (
                    <tr key={p.id} className="hover:bg-neutral-50/80 transition">
                      <td className="p-3.5 pl-5">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${esi.badgeBg}`}>
                          ESI Level {p.esiLevel}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <div className="font-bold text-neutral-900">{p.name}</div>
                        <div className="text-[10px] text-neutral-500 font-mono mt-0.5">
                          {p.uhid} · {p.age}y / {p.gender}
                        </div>
                        {p.attendantPhone && (
                          <div className="text-[10px] text-neutral-400 flex items-center gap-1 mt-0.5">
                            <Phone className="h-2.5 w-2.5" /> {p.attendantPhone}
                          </div>
                        )}
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center gap-1 font-bold text-neutral-800">
                          <Clock className="h-3.5 w-3.5 text-neutral-400" /> {p.arrivalTime}
                        </div>
                        <div className="text-[10px] font-semibold text-rose-600 flex items-center gap-1 mt-0.5">
                          {p.arrivalMode === 'Ambulance' && <Ambulance className="h-3 w-3" />}
                          {p.arrivalMode}
                        </div>
                      </td>

                      <td className="p-3.5 max-w-xs">
                        <div className="font-medium text-neutral-800 leading-snug truncate" title={p.chiefComplaint}>
                          {p.chiefComplaint}
                        </div>
                        {p.traumaProtocol && p.traumaProtocol !== 'None' && (
                          <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-rose-100 text-rose-700 border border-rose-200">
                            <Zap className="h-2.5 w-2.5 text-rose-600" /> {p.traumaProtocol}
                          </span>
                        )}
                      </td>

                      {/* Vitals Summary Card */}
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => handleOpenVitalsModal(p)}
                          className="p-2 bg-neutral-50 border border-neutral-200 hover:bg-neutral-100 rounded-xl text-left cursor-pointer transition w-full"
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold text-neutral-700">
                            <span>BP: {p.vitals.bpSystolic}/{p.vitals.bpDiastolic}</span>
                            <span className={p.vitals.spo2 < 92 ? 'text-rose-600 font-extrabold' : 'text-emerald-600'}>
                              SpO2: {p.vitals.spo2}%
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[9px] text-neutral-500 mt-1">
                            <span>HR: {p.vitals.heartRate} bpm</span>
                            <span>Temp: {p.vitals.temperature}°F</span>
                          </div>
                        </button>
                      </td>

                      <td className="p-3.5">
                        <div className="font-bold text-cyan-700 flex items-center gap-1">
                          <Bed className="h-3.5 w-3.5 text-cyan-600" /> {p.assignedBay}
                        </div>
                        <div className="text-[10px] font-semibold text-neutral-800 mt-0.5">
                          {p.assignedDoctor}
                        </div>
                        <div className="text-[9px] text-neutral-500">{p.assignedNurse}</div>
                      </td>

                      <td className="p-3.5">
                        <select
                          value={p.status}
                          onChange={(e) => handleUpdateStatus(p.id, e.target.value as EdPatient['status'])}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border cursor-pointer ${p.status === 'IN_TREATMENT'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : p.status === 'STABILIZED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : p.status === 'ADMITTED'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                        >
                          <option value="ARRIVED">ARRIVED</option>
                          <option value="TRIAGED">TRIAGED</option>
                          <option value="IN_TREATMENT">IN_TREATMENT</option>
                          <option value="STABILIZED">STABILIZED</option>
                          <option value="ADMITTED">ADMITTED</option>
                          <option value="DISCHARGED">DISCHARGED</option>
                        </select>
                      </td>

                      <td className="p-3.5 text-right pr-5 space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenVitalsModal(p)}
                          title="Update Vitals & Triage Chart"
                          className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedPatientForSlip(p)}
                          title="Print Triage Wristband / Tag"
                          className="p-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate(`/${userRole}/admissions/new?patient=${encodeURIComponent(p.name)}`)}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                        >
                          Admit IPD
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeletePatient(p.id, p.name)}
                          className="p-1.5 text-neutral-400 hover:text-rose-600 transition cursor-pointer inline-flex items-center"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Visual ED Bay Layout / Resuscitation Room Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ED_BAYS.map((bayName) => {
            const currentOccupant = queue.find((p) => p.assignedBay === bayName && p.status !== 'DISCHARGED' && p.status !== 'ADMITTED');
            const isResusBay = bayName.includes('Resus');

            return (
              <div
                key={bayName}
                className={`p-5 rounded-2xl border bg-white shadow-sm transition relative space-y-3 ${currentOccupant
                  ? isResusBay
                    ? 'border-rose-300'
                    : 'border-cyan-300'
                  : 'border-neutral-200'
                  }`}
              >
                {/* Bay Header */}
                <div className="flex items-center justify-between border-b pb-2.5 border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Bed className={`h-4 w-4 ${isResusBay ? 'text-rose-600' : 'text-cyan-600'}`} />
                    <span className="font-bold text-xs uppercase tracking-wider text-neutral-900">{bayName}</span>
                  </div>
                  {isResusBay && (
                    <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-[9px] font-extrabold rounded uppercase border border-rose-200">
                      CRITICAL RESUS
                    </span>
                  )}
                </div>

                {/* Bay Content */}
                {currentOccupant ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border ${ESI_MAP[currentOccupant.esiLevel].badgeBg}`}>
                        ESI Level {currentOccupant.esiLevel}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-neutral-500">{currentOccupant.id}</span>
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-neutral-900">{currentOccupant.name}</h4>
                      <p className="text-[10px] text-neutral-500 font-medium">{currentOccupant.age}y / {currentOccupant.gender} · {currentOccupant.uhid}</p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-neutral-800">
                        <span>BP: {currentOccupant.vitals.bpSystolic}/{currentOccupant.vitals.bpDiastolic}</span>
                        <span className={currentOccupant.vitals.spo2 < 92 ? 'text-rose-600 font-extrabold' : 'text-emerald-600'}>
                          SpO2: {currentOccupant.vitals.spo2}%
                        </span>
                      </div>
                      <div className="flex justify-between text-[9px] text-neutral-500">
                        <span>HR: {currentOccupant.vitals.heartRate} bpm</span>
                        <span>Pain: {currentOccupant.vitals.painScore}/10</span>
                      </div>
                    </div>

                    <div className="text-[10px] text-neutral-600 line-clamp-2 italic">
                      "{currentOccupant.chiefComplaint}"
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-2 border-t border-neutral-100">
                      <button
                        type="button"
                        onClick={() => handleOpenVitalsModal(currentOccupant)}
                        className="px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-[10px] font-bold transition cursor-pointer"
                      >
                        Chart Vitals
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/${userRole}/admissions/new?patient=${encodeURIComponent(currentOccupant.name)}`)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[10px] font-bold transition cursor-pointer"
                      >
                        Admit IPD
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-2">
                    <div className="text-neutral-400 text-xs font-bold uppercase tracking-wider">
                      BAY VACANT
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignedBay(bayName);
                        setShowRegModal(true);
                      }}
                      className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-[10px] font-bold transition cursor-pointer"
                    >
                      + Assign Patient
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fast Registration & Intake Modal */}
      {showRegModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-6 space-y-5 shadow-2xl text-neutral-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-50 border border-rose-100 text-rose-600 rounded-xl">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-tight text-neutral-900">
                    Emergency Patient Intake Form
                  </h2>
                  <p className="text-[11px] text-neutral-500 font-medium">Quick patient triage & bed bay allocation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRegModal(false);
                  setFormErrors({});
                }}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFastRegister} noValidate className="space-y-4 text-xs">
              {/* Patient Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Patient Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
                    }}
                    placeholder="e.g. John Doe or Unknown Patient #1"
                    className={`w-full p-2.5 bg-neutral-50 border rounded-xl font-medium text-neutral-900 outline-none transition ${formErrors.name ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                      }`}
                  />
                  {formErrors.name && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> {formErrors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-neutral-700 block mb-1">
                      Age (Years) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => {
                        setAge(e.target.value);
                        if (formErrors.age) setFormErrors({ ...formErrors, age: '' });
                      }}
                      placeholder="e.g. 35"
                      className={`w-full p-2.5 bg-neutral-50 border rounded-xl font-medium text-neutral-900 outline-none transition ${formErrors.age ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                        }`}
                    />
                    {formErrors.age && (
                      <p className="text-[10px] font-medium text-rose-600 mt-1">
                        {formErrors.age}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-700 block mb-1">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 cursor-pointer font-medium"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Contact Info (Phone & Email) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Patient Phone Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={attendantPhone}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setAttendantPhone(val);
                      if (formErrors.attendantPhone) setFormErrors({ ...formErrors, attendantPhone: '' });
                    }}
                    placeholder="e.g. 9876543210"
                    className={`w-full p-2.5 bg-neutral-50 border rounded-xl text-neutral-900 outline-none transition ${formErrors.attendantPhone ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                      }`}
                  />
                  {formErrors.attendantPhone && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> {formErrors.attendantPhone}
                    </p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Patient Email Address
                  </label>
                  <input
                    type="email"
                    value={attendantEmail}
                    onChange={(e) => {
                      setAttendantEmail(e.target.value);
                      if (formErrors.attendantEmail) setFormErrors({ ...formErrors, attendantEmail: '' });
                    }}
                    placeholder="e.g. family@example.com"
                    className={`w-full p-2.5 bg-neutral-50 border rounded-xl text-neutral-900 outline-none transition ${formErrors.attendantEmail ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                      }`}
                  />
                  {formErrors.attendantEmail && (
                    <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> {formErrors.attendantEmail}
                    </p>
                  )}
                </div>
              </div>

              {/* Triage Priority & Bay Allocation */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">How Patient Arrived</label>
                  <select
                    value={arrivalMode}
                    onChange={(e) => setArrivalMode(e.target.value as any)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900 font-medium cursor-pointer"
                  >
                    <option value="Walk-in">Walk-in</option>
                    <option value="Ambulance">Ambulance (EMS)</option>
                    <option value="Transfer">Inter-Hospital Transfer</option>
                    <option value="Medevac">Medevac / Helicopter</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">
                    Triage Urgency (ESI Level) <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={esiLevel}
                    onChange={(e) => setEsiLevel(Number(e.target.value) as any)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-rose-700 cursor-pointer"
                  >
                    <option value={1}>ESI 1: Emergency (Immediate Life Threat)</option>
                    <option value={2}>ESI 2: Urgent (High Risk / Severe Pain)</option>
                    <option value={3}>ESI 3: Priority (Needs Tests / IVs)</option>
                    <option value={4}>ESI 4: Less Urgent (1 Test or X-Ray)</option>
                    <option value={5}>ESI 5: Non-Urgent (Routine Clinic Visit)</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-700 block mb-1">Assigned Bed Bay</label>
                  <select
                    value={assignedBay}
                    onChange={(e) => setAssignedBay(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-cyan-700 cursor-pointer"
                  >
                    {ED_BAYS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Triage Vital Signs Baseline */}
              <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-rose-600" /> Patient Vital Signs
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-500 block mb-0.5">BP (Systolic / Diastolic)</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={bpSystolic}
                        onChange={(e) => setBpSystolic(Number(e.target.value))}
                        className={`w-full p-2 bg-white border rounded-lg text-center font-bold text-neutral-900 outline-none ${formErrors.bpSystolic ? 'border-rose-400' : 'border-neutral-200'
                          }`}
                        placeholder="120"
                      />
                      <input
                        type="number"
                        value={bpDiastolic}
                        onChange={(e) => setBpDiastolic(Number(e.target.value))}
                        className={`w-full p-2 bg-white border rounded-lg text-center font-bold text-neutral-900 outline-none ${formErrors.bpDiastolic ? 'border-rose-400' : 'border-neutral-200'
                          }`}
                        placeholder="80"
                      />
                    </div>
                    {(formErrors.bpSystolic || formErrors.bpDiastolic) && (
                      <p className="text-[9px] text-rose-600 mt-0.5 text-center">Invalid BP</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-500 block mb-0.5">Heart Rate (bpm)</label>
                    <input
                      type="number"
                      value={heartRate}
                      onChange={(e) => setHeartRate(Number(e.target.value))}
                      className={`w-full p-2 bg-white border rounded-lg text-center font-bold text-neutral-900 outline-none ${formErrors.heartRate ? 'border-rose-400' : 'border-neutral-200'
                        }`}
                      placeholder="82"
                    />
                    {formErrors.heartRate && (
                      <p className="text-[9px] text-rose-600 mt-0.5 text-center">{formErrors.heartRate}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-500 block mb-0.5">SpO2 Oxygen (%)</label>
                    <input
                      type="number"
                      value={spo2}
                      onChange={(e) => setSpo2(Number(e.target.value))}
                      className={`w-full p-2 bg-white border rounded-lg text-center font-bold text-neutral-900 outline-none ${formErrors.spo2 ? 'border-rose-400' : 'border-neutral-200'
                        }`}
                      placeholder="98"
                    />
                    {formErrors.spo2 && (
                      <p className="text-[9px] text-rose-600 mt-0.5 text-center">{formErrors.spo2}</p>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-500 block mb-0.5">Pain Scale (0-10)</label>
                    <input
                      type="number"
                      value={painScore}
                      min={0}
                      max={10}
                      onChange={(e) => setPainScore(Number(e.target.value))}
                      className={`w-full p-2 bg-white border rounded-lg text-center font-bold text-neutral-900 outline-none ${formErrors.painScore ? 'border-rose-400' : 'border-neutral-200'
                        }`}
                      placeholder="4"
                    />
                    {formErrors.painScore && (
                      <p className="text-[9px] text-rose-600 mt-0.5 text-center">{formErrors.painScore}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Chief Complaint & Symptoms */}
              <div>
                <label className="font-semibold text-neutral-700 block mb-1">
                  Reason for Visit / Symptoms <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={chiefComplaint}
                  onChange={(e) => {
                    setChiefComplaint(e.target.value);
                    if (formErrors.chiefComplaint) setFormErrors({ ...formErrors, chiefComplaint: '' });
                  }}
                  placeholder="Describe main emergency complaint, symptoms, or injury..."
                  className={`w-full p-2.5 bg-neutral-50 border rounded-xl text-neutral-900 outline-none transition ${formErrors.chiefComplaint ? 'border-rose-400 focus:ring-2 focus:ring-rose-200' : 'border-neutral-200 focus:border-neutral-400'
                    }`}
                />
                {formErrors.chiefComplaint && (
                  <p className="text-[11px] font-medium text-rose-600 mt-1 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> {formErrors.chiefComplaint}
                  </p>
                )}
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowRegModal(false);
                    setFormErrors({});
                  }}
                  className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
                >
                  <UserPlus className="h-4 w-4" />
                  Save & Intake Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Vitals & ED Chart Modal */}
      {selectedPatientForVitals && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-neutral-200 bg-white p-6 space-y-4 shadow-2xl text-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-rose-600" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
                  ED Triage Chart: {selectedPatientForVitals.name} ({selectedPatientForVitals.id})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatientForVitals(null)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVitals} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">Assigned ED Bay</label>
                  <select
                    value={editBay}
                    onChange={(e) => setEditBay(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-cyan-700 cursor-pointer"
                  >
                    {ED_BAYS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">Current ED Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-rose-600 cursor-pointer"
                  >
                    <option value="ARRIVED">ARRIVED</option>
                    <option value="TRIAGED">TRIAGED</option>
                    <option value="IN_TREATMENT">IN_TREATMENT</option>
                    <option value="STABILIZED">STABILIZED</option>
                    <option value="ADMITTED">ADMITTED</option>
                    <option value="DISCHARGED">DISCHARGED</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">BP Systolic</label>
                  <input
                    type="number"
                    value={editBpSystolic}
                    onChange={(e) => setEditBpSystolic(Number(e.target.value))}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">BP Diastolic</label>
                  <input
                    type="number"
                    value={editBpDiastolic}
                    onChange={(e) => setEditBpDiastolic(Number(e.target.value))}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">Heart Rate (bpm)</label>
                  <input
                    type="number"
                    value={editHeartRate}
                    onChange={(e) => setEditHeartRate(Number(e.target.value))}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">SpO2 (%)</label>
                  <input
                    type="number"
                    value={editSpo2}
                    onChange={(e) => setEditSpo2(Number(e.target.value))}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-600 block mb-1">Clinical Triage & Trauma Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Enter bedside observations, trauma response details, lab orders..."
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setSelectedPatientForVitals(null)}
                  className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  Save Triage Chart
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Emergency Triage Wristband / Tag Slip Modal */}
      {selectedPatientForSlip && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-neutral-900 rounded-2xl p-6 shadow-2xl space-y-4 border border-neutral-200">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-100">
              <div className="flex items-center gap-2 text-rose-600 font-bold">
                <Flame className="h-5 w-5" />
                <span className="text-sm uppercase tracking-wider">Emergency Intake Tag</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatientForSlip(null)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Printable Area */}
            <div className="p-4 border-2 border-dashed border-rose-300 rounded-xl space-y-3 bg-rose-50/50">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-rose-600 block">NEXACARE 360 TRAUMA CENTER</span>
                  <h3 className="text-base font-bold text-neutral-900">{selectedPatientForSlip.name}</h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded text-xs font-bold border uppercase ${ESI_MAP[selectedPatientForSlip.esiLevel].badgeBg}`}>
                  ESI {selectedPatientForSlip.esiLevel}
                </span>
              </div>

              <div className="grid grid-cols-2 text-xs font-mono gap-1 border-t border-b py-2 border-neutral-200">
                <div><span className="text-neutral-500">ED ID:</span> {selectedPatientForSlip.id}</div>
                <div><span className="text-neutral-500">UHID:</span> {selectedPatientForSlip.uhid}</div>
                <div><span className="text-neutral-500">Age/Gen:</span> {selectedPatientForSlip.age}y / {selectedPatientForSlip.gender}</div>
                <div><span className="text-neutral-500">Arrival:</span> {selectedPatientForSlip.arrivalTime}</div>
              </div>

              <div className="text-xs space-y-1">
                <div><span className="font-semibold text-neutral-600">Bay Assignment:</span> <span className="font-bold text-rose-600">{selectedPatientForSlip.assignedBay}</span></div>
                <div><span className="font-semibold text-neutral-600">Chief Complaint:</span> {selectedPatientForSlip.chiefComplaint}</div>
                <div><span className="font-semibold text-neutral-600">Admitting Doctor:</span> {selectedPatientForSlip.assignedDoctor}</div>
              </div>

              <div className="pt-2 border-t border-neutral-200 flex justify-between items-center text-[10px] font-mono text-neutral-500">
                <span>Vitals: BP {selectedPatientForSlip.vitals.bpSystolic}/{selectedPatientForSlip.vitals.bpDiastolic} · SpO2 {selectedPatientForSlip.vitals.spo2}%</span>
                <span>[BARCODE]</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedPatientForSlip(null)}
                className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="h-4 w-4" /> Print Tag
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
