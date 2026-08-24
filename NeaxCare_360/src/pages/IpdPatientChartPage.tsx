import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import {
  FileSpreadsheet,
  User,
  Activity,
  Pill,
  Clock,
  Plus,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Stethoscope,
  LogOut,
  FileText,
  Send,
  HeartPulse,
  Thermometer,
  Wind,
  FlaskConical,
  Radio,
  Filter,
  Check,
  ClipboardList
} from 'lucide-react';

interface TimelineEvent {
  id: string;
  time: string;
  type: 'Note' | 'Vitals' | 'Medication' | 'Lab' | 'DoctorOrder';
  author: string;
  content: string;
}

interface MedicationSchedule {
  id: string;
  drugName: string;
  dosage: string;
  route: string;
  frequency: string;
  lastGiven: string;
  nextDue: string;
  status: 'Given' | 'Pending' | 'Due';
}

interface LabOrder {
  id: string;
  testName: string;
  category: 'Lab' | 'Radiology';
  orderedBy: string;
  orderedAt: string;
  status: 'Completed' | 'Pending Results' | 'Scheduled';
  resultSummary?: string;
}

const MOCK_PATIENTS_MAP: Record<string, {
  name: string;
  uhid: string;
  age: number;
  gender: string;
  doctor: string;
  dept: string;
  ward: string;
  bed: string;
  diagnosis: string;
  admissionDate: string;
}> = {
  'ADM-101': {
    name: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    doctor: 'Dr. Alexander Ross',
    dept: 'Cardiology',
    ward: 'Cardiology Ward 3',
    bed: 'Bed-A (Rm 302)',
    diagnosis: 'Acute Coronary Syndrome',
    admissionDate: new Date().toISOString().split('T')[0],
  },
  'ADM-102': {
    name: 'Robert Vance',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    doctor: 'Dr. Emily Carter',
    dept: 'Orthopedics',
    ward: 'Ortho Floor 2',
    bed: 'Bed-B (Rm 201)',
    diagnosis: 'Femur Fracture Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
  },
  'ADM-103': {
    name: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    doctor: 'Dr. Alexander Ross',
    dept: 'ICU Critical Care',
    ward: 'ICU Bed 04',
    bed: 'Bed-04 (Rm ICU-A)',
    diagnosis: 'Severe Pneumonia',
    admissionDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
  },
};

export function IpdPatientChartPage() {
  const { admissionId } = useParams<{ admissionId: string }>();
  const { currentUser, addVitalsReading } = useApp();
  const navigate = useNavigate();

  const userRole = currentUser?.role || 'admin';

  const currentPatient = useMemo(() => {
    const key = admissionId || 'ADM-101';
    return MOCK_PATIENTS_MAP[key] || {
      name: 'Inpatient Record',
      uhid: 'UHID-10001',
      age: 40,
      gender: 'General',
      doctor: 'Dr. Alexander Ross',
      dept: 'Internal Medicine',
      ward: 'General Ward 1',
      bed: 'Bed-101',
      diagnosis: 'General Inpatient Care',
      admissionDate: new Date().toISOString().split('T')[0],
    };
  }, [admissionId]);

  const [activeTab, setActiveTab] = useState<'timeline' | 'vitals' | 'mar' | 'labs' | 'notes' | 'orders'>('timeline');
  const [timelineFilter, setTimelineFilter] = useState<'All' | 'DoctorOrder' | 'Vitals' | 'Medication' | 'Note' | 'Lab'>('All');

  // Interactive Form Inputs
  const [newNoteSubjective, setNewNoteSubjective] = useState('');
  const [newNoteObjective, setNewNoteObjective] = useState('');
  const [newNoteAssessment, setNewNoteAssessment] = useState('');
  const [newNotePlan, setNewNotePlan] = useState('');

  const [newOrder, setNewOrder] = useState('');

  // Nurse Vitals State
  const [vitalTemp, setVitalTemp] = useState('98.6');
  const [vitalBp, setVitalBp] = useState('120/80');
  const [vitalHr, setVitalHr] = useState(72);
  const [vitalSpo2, setVitalSpo2] = useState(98);
  const [vitalRr, setVitalRr] = useState(18);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Lab Request State Modal
  const [showLabModal, setShowLabModal] = useState(false);
  const [newLabTestName, setNewLabTestName] = useState('Troponin I High-Sensitivity');
  const [newLabCategory, setNewLabCategory] = useState<'Lab' | 'Radiology'>('Lab');

  // Interactive Timeline Events
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([
    {
      id: 'EV-1',
      time: 'Today 09:30 AM',
      type: 'DoctorOrder',
      author: currentPatient.doctor,
      content: `Patient ${currentPatient.name} admitted for ${currentPatient.diagnosis}. Start IV Normal Saline 100ml/hr.`,
    },
    {
      id: 'EV-2',
      time: 'Today 10:00 AM',
      type: 'Vitals',
      author: 'Nurse Jessica',
      content: 'Vitals recorded: BP 122/82, HR 74 BPM, SpO2 98%, Temp 98.6°F, RR 18/min.',
    },
    {
      id: 'EV-3',
      time: 'Today 11:15 AM',
      type: 'Medication',
      author: 'Nurse Jessica',
      content: 'Administered Paracetamol 500mg IV as prescribed.',
    },
    {
      id: 'EV-4',
      time: 'Today 12:00 PM',
      type: 'Lab',
      author: 'Pathology Lab',
      content: 'Lab result verified: Cardiac & Metabolic Panel - Normal limits.',
    },
  ]);

  // Active Medications
  const [medications, setMedications] = useState<MedicationSchedule[]>([
    {
      id: 'MED-1',
      drugName: 'Aspirin (Ecosprin)',
      dosage: '75mg Oral',
      route: 'PO',
      frequency: 'Once Daily',
      lastGiven: 'Today 08:00 AM',
      nextDue: 'Tomorrow 08:00 AM',
      status: 'Given',
    },
    {
      id: 'MED-2',
      drugName: 'Atorvastatin',
      dosage: '40mg Oral',
      route: 'PO',
      frequency: 'Night (Bedtime)',
      lastGiven: 'Yesterday 10:00 PM',
      nextDue: 'Today 10:00 PM',
      status: 'Pending',
    },
    {
      id: 'MED-3',
      drugName: 'Enoxaparin (Clexane)',
      dosage: '0.6ml Subcutaneous',
      route: 'SC',
      frequency: 'BD (Twice Daily)',
      lastGiven: 'Today 09:00 AM',
      nextDue: 'Today 09:00 PM',
      status: 'Due',
    },
    {
      id: 'MED-4',
      drugName: 'Pantoprazole',
      dosage: '40mg IV',
      route: 'IV',
      frequency: 'Once Daily (Before Breakfast)',
      lastGiven: 'Today 07:30 AM',
      nextDue: 'Tomorrow 07:30 AM',
      status: 'Given',
    },
  ]);

  // Lab & Radiology Orders
  const [labOrders, setLabOrders] = useState<LabOrder[]>([
    {
      id: 'LAB-101',
      testName: 'High-Sensitivity Troponin I',
      category: 'Lab',
      orderedBy: currentPatient.doctor,
      orderedAt: 'Today 09:30 AM',
      status: 'Completed',
      resultSummary: '0.04 ng/mL (Within normal limit)',
    },
    {
      id: 'LAB-102',
      testName: '12-Lead ECG Tracking',
      category: 'Lab',
      orderedBy: currentPatient.doctor,
      orderedAt: 'Today 09:30 AM',
      status: 'Completed',
      resultSummary: 'Normal sinus rhythm, inverted T wave V4-V6',
    },
    {
      id: 'RAD-201',
      testName: 'Chest X-Ray PA View',
      category: 'Radiology',
      orderedBy: currentPatient.doctor,
      orderedAt: 'Today 10:30 AM',
      status: 'Pending Results',
    },
  ]);

  const handleAdministerMed = (medId: string) => {
    setMedications((prev) =>
      prev.map((m) => {
        if (m.id !== medId) return m;
        const nowStr = `Today ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        return { ...m, status: 'Given', lastGiven: nowStr };
      })
    );

    const targetMed = medications.find((m) => m.id === medId);
    if (targetMed) {
      const event: TimelineEvent = {
        id: `EV-${Date.now()}`,
        time: 'Just now',
        type: 'Medication',
        author: currentUser?.name || 'Staff Nurse',
        content: `Administered dose of ${targetMed.drugName} (${targetMed.dosage}).`,
      };
      setTimelineEvents([event, ...timelineEvents]);
      setMessage({ type: 'success', text: `Dose administered: ${targetMed.drugName}` });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  const handleCreateLabOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabTestName.trim()) return;

    const newLab: LabOrder = {
      id: `${newLabCategory === 'Lab' ? 'LAB' : 'RAD'}-${Math.floor(100 + Math.random() * 900)}`,
      testName: newLabTestName.trim(),
      category: newLabCategory,
      orderedBy: currentUser?.name || currentPatient.doctor,
      orderedAt: 'Just now',
      status: 'Scheduled',
    };

    const event: TimelineEvent = {
      id: `EV-${Date.now()}`,
      time: 'Just now',
      type: 'Lab',
      author: currentUser?.name || currentPatient.doctor,
      content: `[NEW ${newLabCategory.toUpperCase()} REQUISITION] Ordered ${newLabTestName.trim()}.`,
    };

    setLabOrders([newLab, ...labOrders]);
    setTimelineEvents([event, ...timelineEvents]);
    setShowLabModal(false);
    setNewLabTestName('');
    setMessage({ type: 'success', text: `${newLabCategory} order placed successfully!` });
    setTimeout(() => setMessage(null), 2500);
  };

  const handleAddSOAPNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteSubjective && !newNoteAssessment) return;

    const contentText = `[SOAP NOTE]\nS: ${newNoteSubjective || 'N/A'}\nO: ${newNoteObjective || 'N/A'}\nA: ${newNoteAssessment || 'N/A'}\nP: ${newNotePlan || 'N/A'}`;

    const event: TimelineEvent = {
      id: `EV-${Date.now()}`,
      time: 'Just now',
      type: 'Note',
      author: currentUser?.name || 'Attending Physician',
      content: contentText,
    };

    setTimelineEvents([event, ...timelineEvents]);
    setNewNoteSubjective('');
    setNewNoteObjective('');
    setNewNoteAssessment('');
    setNewNotePlan('');
    setMessage({ type: 'success', text: 'SOAP progress note recorded in chart.' });
    setTimeout(() => setMessage(null), 2500);
  };

  const handleAddOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrder.trim()) return;

    const event: TimelineEvent = {
      id: `EV-${Date.now()}`,
      time: 'Just now',
      type: 'DoctorOrder',
      author: currentUser?.name || currentPatient.doctor,
      content: `[NEW DOCTOR ORDER] ${newOrder.trim()}`,
    };

    setTimelineEvents([event, ...timelineEvents]);
    setNewOrder('');
    setMessage({ type: 'success', text: 'Doctor order recorded and broadcasted to Nursing station.' });
    setTimeout(() => setMessage(null), 2500);
  };

  const handleRecordVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (addVitalsReading) {
        await addVitalsReading('P-101', {
          timestamp: new Date().toLocaleTimeString(),
          heartRate: Number(vitalHr),
          bloodPressure: vitalBp,
          temperature: Number(vitalTemp),
          oxygenLevel: Number(vitalSpo2),
        } as any);
      }

      const event: TimelineEvent = {
        id: `EV-${Date.now()}`,
        time: 'Just now',
        type: 'Vitals',
        author: currentUser?.name || 'Staff Nurse',
        content: `Vitals recorded: BP ${vitalBp}, HR ${vitalHr} BPM, SpO2 ${vitalSpo2}%, Temp ${vitalTemp}°F, RR ${vitalRr}/min.`,
      };

      setTimelineEvents([event, ...timelineEvents]);
      setMessage({ type: 'success', text: 'Vitals recorded successfully.' });
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      setMessage({ type: 'error', text: 'Failed to record vitals.' });
      setTimeout(() => setMessage(null), 2500);
    }
  };

  const filteredTimeline = timelineEvents.filter((ev) =>
    timelineFilter === 'All' ? true : ev.type === timelineFilter
  );

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-slate-900">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => navigate(`/${userRole}/admissions`)}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
            title="Back to Admissions Directory"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-6 w-6 text-cyan-600" />
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                IPD Patient Treatment Chart
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Admission ID: <span className="font-bold text-cyan-600 font-mono">{admissionId || 'ADM-101'}</span> — Inpatient Clinical Stay History, MAR & Orders
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLabModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <FlaskConical className="h-4 w-4 text-cyan-600" />
            + Lab / Radiology
          </button>

          <button
            type="button"
            onClick={() => navigate(`/${userRole}/discharge/${admissionId || 'ADM-101'}`)}
            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Initiate Discharge Workflow
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-xs font-bold border shadow-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* Patient Care Header Summary Card */}
      <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-xs divide-x divide-slate-100">
          <div className="pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Patient Name</span>
            <span className="font-extrabold text-sm text-cyan-600">{currentPatient.name}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">{currentPatient.age}y / {currentPatient.gender}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">UHID / Patient ID</span>
            <span className="font-bold font-mono text-slate-800">{currentPatient.uhid}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Location / Ward</span>
            <span className="font-bold text-slate-900">{currentPatient.ward}</span>
            <span className="text-[10px] text-cyan-600 font-bold block mt-0.5">{currentPatient.bed}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Admitting Doctor</span>
            <span className="font-bold text-slate-800">{currentPatient.doctor}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">{currentPatient.dept}</span>
          </div>
          <div className="pl-3 pr-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Admission Date</span>
            <span className="font-semibold text-slate-700 font-mono">{currentPatient.admissionDate}</span>
          </div>
          <div className="pl-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Primary Diagnosis</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 mt-0.5">
              {currentPatient.diagnosis}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs Bar */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('timeline')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'timeline'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Clinical Timeline ({timelineEvents.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('vitals')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'vitals'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Vitals Monitoring
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mar')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'mar'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Medication Admin Record (MAR)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('labs')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'labs'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Lab & Radiology Orders ({labOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'notes'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Progress Notes (SOAP)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2.5 rounded-xl transition cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Doctor Orders
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'timeline' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Interactive Clinical Treatment Timeline
            </h3>

            {/* Timeline Filter */}
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={timelineFilter}
                onChange={(e) => setTimelineFilter(e.target.value as any)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="All">All Event Types</option>
                <option value="DoctorOrder">Doctor Orders</option>
                <option value="Vitals">Vitals Readings</option>
                <option value="Medication">Medications</option>
                <option value="Lab">Lab & Radiology</option>
                <option value="Note">Clinical Notes</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredTimeline.map((ev) => (
              <div
                key={ev.id}
                className={`p-4 rounded-xl border flex items-start gap-3.5 transition shadow-sm ${
                  ev.type === 'DoctorOrder'
                    ? 'bg-cyan-50/60 border-cyan-200'
                    : ev.type === 'Vitals'
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : ev.type === 'Medication'
                    ? 'bg-amber-50/60 border-amber-200'
                    : ev.type === 'Lab'
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    ev.type === 'DoctorOrder'
                      ? 'bg-cyan-100 text-cyan-700'
                      : ev.type === 'Vitals'
                      ? 'bg-emerald-100 text-emerald-700'
                      : ev.type === 'Medication'
                      ? 'bg-amber-100 text-amber-700'
                      : ev.type === 'Lab'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {ev.type === 'DoctorOrder' ? (
                    <Stethoscope className="h-4 w-4" />
                  ) : ev.type === 'Vitals' ? (
                    <Activity className="h-4 w-4" />
                  ) : ev.type === 'Medication' ? (
                    <Pill className="h-4 w-4" />
                  ) : ev.type === 'Lab' ? (
                    <FlaskConical className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                </div>

                <div className="flex-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-sm">{ev.author}</span>
                    <span className="text-[10px] font-bold text-slate-500 font-mono">{ev.time}</span>
                  </div>
                  <p className="mt-1 text-slate-800 font-medium leading-relaxed whitespace-pre-line">{ev.content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'vitals' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Record Vitals Form */}
          <form onSubmit={handleRecordVitals} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Activity className="h-4 w-4" />
              Record Patient Vital Signs
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Temperature (°F)</label>
                <div className="relative">
                  <Thermometer className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={vitalTemp}
                    onChange={(e) => setVitalTemp(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Blood Pressure</label>
                <div className="relative">
                  <Activity className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={vitalBp}
                    onChange={(e) => setVitalBp(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Heart Rate (BPM)</label>
                <div className="relative">
                  <HeartPulse className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="number"
                    value={vitalHr}
                    onChange={(e) => setVitalHr(Number(e.target.value))}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">SpO2 (%)</label>
                <div className="relative">
                  <Wind className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="number"
                    value={vitalSpo2}
                    onChange={(e) => setVitalSpo2(Number(e.target.value))}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Resp. Rate (/min)</label>
                <input
                  type="number"
                  value={vitalRr}
                  onChange={(e) => setVitalRr(Number(e.target.value))}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              Save Vitals Reading
            </button>
          </form>

          {/* Vitals Summary Stat Cards */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 border-b border-slate-100 pb-3">
              Current Vital Statistics
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">Temperature</span>
                <span className="text-2xl font-extrabold text-amber-800 mt-1 block">{vitalTemp}°F</span>
                <span className="text-[10px] text-amber-600 font-semibold mt-0.5 block">Normal Range (97-99°F)</span>
              </div>

              <div className="p-4 rounded-xl border border-cyan-200 bg-cyan-50/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 block">Blood Pressure</span>
                <span className="text-2xl font-extrabold text-cyan-800 mt-1 block">{vitalBp}</span>
                <span className="text-[10px] text-cyan-600 font-semibold mt-0.5 block">Target &lt; 120/80 mmHg</span>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">Heart Rate</span>
                <span className="text-2xl font-extrabold text-emerald-800 mt-1 block">{vitalHr} BPM</span>
                <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 block">Resting Normal</span>
              </div>

              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">Oxygen SpO2</span>
                <span className="text-2xl font-extrabold text-blue-800 mt-1 block">{vitalSpo2}%</span>
                <span className="text-[10px] text-blue-600 font-semibold mt-0.5 block">Optimal Saturation</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'mar' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2">
              <Pill className="h-4 w-4" />
              Inpatient Medication Administration Record (MAR)
            </h3>
            <span className="text-[11px] font-bold text-slate-500 font-mono">
              Active Prescriptions: {medications.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 uppercase font-bold text-[10px] tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="p-3 pl-4">Drug & Dosage</th>
                  <th className="p-3">Route</th>
                  <th className="p-3">Frequency</th>
                  <th className="p-3">Last Administered</th>
                  <th className="p-3">Next Due</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medications.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3 pl-4">
                      <div className="font-extrabold text-slate-900">{m.drugName}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{m.dosage}</div>
                    </td>
                    <td className="p-3">
                      <span className="font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-200">
                        {m.route}
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">{m.frequency}</td>
                    <td className="p-3 text-slate-600 font-mono text-[11px]">{m.lastGiven}</td>
                    <td className="p-3 text-slate-600 font-mono text-[11px]">{m.nextDue}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          m.status === 'Given'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : m.status === 'Due'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${m.status === 'Given' ? 'bg-emerald-500' : m.status === 'Due' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                        {m.status}
                      </span>
                    </td>
                    <td className="p-3 text-right pr-4">
                      <button
                        type="button"
                        onClick={() => handleAdministerMed(m.id)}
                        disabled={m.status === 'Given'}
                        className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                      >
                        <Check className="h-3 w-3" />
                        {m.status === 'Given' ? 'Recorded' : 'Administer Dose'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'labs' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 flex items-center gap-2">
              <FlaskConical className="h-4 w-4" />
              Inpatient Laboratory & Radiology Requisitions
            </h3>
            <button
              type="button"
              onClick={() => setShowLabModal(true)}
              className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Request Investigation
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {labOrders.map((l) => (
              <div key={l.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                <div className="flex justify-between items-start">
                  <span className="font-mono text-[10px] font-bold text-cyan-600">{l.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                      l.status === 'Completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : l.status === 'Pending Results'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                  >
                    {l.status}
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-xs">{l.testName}</div>
                <div className="text-[10px] text-slate-500 font-medium">
                  Category: <strong>{l.category}</strong> · Ordered by {l.orderedBy} ({l.orderedAt})
                </div>
                {l.resultSummary && (
                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-800 mt-2">
                    Result: {l.resultSummary}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 border-b border-slate-100 pb-3">
            Add SOAP Daily Clinical Progress Note
          </h3>
          <form onSubmit={handleAddSOAPNote} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">S — Subjective (Patient Symptoms)</label>
                <textarea
                  rows={2}
                  value={newNoteSubjective}
                  onChange={(e) => setNewNoteSubjective(e.target.value)}
                  placeholder="Patient reports mild chest discomfort on exertion..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">O — Objective (Bedside & Lab Findings)</label>
                <textarea
                  rows={2}
                  value={newNoteObjective}
                  onChange={(e) => setNewNoteObjective(e.target.value)}
                  placeholder="Vitals stable, chest clear to auscultation, Troponin I 0.04..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">A — Assessment (Clinical Impression)</label>
                <textarea
                  rows={2}
                  value={newNoteAssessment}
                  onChange={(e) => setNewNoteAssessment(e.target.value)}
                  placeholder="Improving Acute Coronary Syndrome post-thrombolysis..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">P — Plan (Care & Interventions)</label>
                <textarea
                  rows={2}
                  value={newNotePlan}
                  onChange={(e) => setNewNotePlan(e.target.value)}
                  placeholder="Continue antiplatelet therapy, monitor vitals Q4H..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" /> Save SOAP Clinical Note
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 border-b border-slate-100 pb-3">
            Issue Attending Doctor Orders
          </h3>
          <form onSubmit={handleAddOrder} className="space-y-3">
            <textarea
              rows={4}
              value={newOrder}
              onChange={(e) => setNewOrder(e.target.value)}
              placeholder="e.g. Continue IV antibiotics, order cardiac enzyme panel at 6 PM, keep patient on low-sodium diet..."
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <Stethoscope className="h-3.5 w-3.5" /> Broadcast Doctor Order
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lab Requisition Modal */}
      {showLabModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <FlaskConical className="h-5 w-5 text-cyan-600" />
                Request Lab / Radiology Investigation
              </h3>
              <button type="button" onClick={() => setShowLabModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateLabOrder} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1.5">Category</label>
                <select
                  value={newLabCategory}
                  onChange={(e) => setNewLabCategory(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer"
                >
                  <option value="Lab">Pathology / Laboratory</option>
                  <option value="Radiology">Radiology & Imaging</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1.5">Test / Investigation Name</label>
                <input
                  type="text"
                  value={newLabTestName}
                  onChange={(e) => setNewLabTestName(e.target.value)}
                  placeholder="e.g. Complete Blood Count (CBC) or Chest X-Ray"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLabModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold shadow-md transition cursor-pointer"
                >
                  Submit Requisition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
