import { useState, useEffect } from 'react';
import {
  Pill,
  AlertCircle,
  Clock,
  User,
  Calendar,
  Check,
  Search,
  Plus,
  FileText,
  ShieldAlert,
  Sparkles,
  ClipboardCheck,
  UserCheck,
  FileSpreadsheet,
  Eye,
  Trash2
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/Pagination';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import axios from 'axios';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const localApi = axios.create({
  baseURL: 'https://api-testing.nexacare360.com/api/v1',
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

localApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const handleLocalApiRequest = async (requestFn: () => Promise<any>) => {
  try {
    const response = await requestFn();
    return response.data;
  } catch (error: any) {
    const data = error.response?.data;
    throw data || { message: error.message || 'Something went wrong' };
  }
};

const listNursePrescriptionsApi = async (params = {}) =>
  handleLocalApiRequest(() => localApi.get('/nurses/prescriptions', { params }));

const createNursePrescriptionApi = async (payload: any) =>
  handleLocalApiRequest(() => localApi.post('/nurses/prescriptions', payload));

const deleteNursePrescriptionApi = async (id: number) =>
  handleLocalApiRequest(() => localApi.delete(`/nurses/prescriptions/${id}`));

const logNurseMedicationApi = async (prescriptionId: any, payload: any) =>
  handleLocalApiRequest(() => localApi.post(`/nurses/prescriptions/${prescriptionId}/logs`, payload));

const deleteNurseMedicationLogApi = async (prescriptionId: any, logId: any) =>
  handleLocalApiRequest(() => localApi.delete(`/nurses/prescriptions/${prescriptionId}/logs/${logId}`));

const listNurseMedicationSchedulesApi = async () =>
  handleLocalApiRequest(() => localApi.get('/nurses/medication-schedules'));

interface Medication {
  medication_id: string;
  patient_id: string;
  patient_name: string;
  doctor_id: string;
  doctor_name: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  start_date: string;
  end_date: string;
  meal_timing?: string;
  time_of_day?: string[];
  exact_times?: Record<string, string>;
  duration?: string;
  special_instructions?: string;
}

interface MedicationAdmin {
  admin_id: string;
  medication_id: string;
  nurse_id: string;
  nurse_name: string;
  administered_time: string;
  status: 'Administered' | 'Due' | 'Missed';
}

const initialMedications: Medication[] = [
  {
    medication_id: 'MED-101',
    patient_id: 'P-1001',
    patient_name: 'Eleanor Vance',
    doctor_id: 'DOC-201',
    doctor_name: 'Dr. Alexander Ross',
    medicine_name: 'Metoprolol',
    dosage: '25mg',
    frequency: 'Once Daily',
    start_date: '2026-06-25',
    end_date: '2026-07-10',
  },
  {
    medication_id: 'MED-102',
    patient_id: 'P-1001',
    patient_name: 'Eleanor Vance',
    doctor_id: 'DOC-201',
    doctor_name: 'Dr. Alexander Ross',
    medicine_name: 'Aspirin',
    dosage: '81mg',
    frequency: 'Twice Daily',
    start_date: '2026-06-20',
    end_date: '2026-07-20',
  },
  {
    medication_id: 'MED-103',
    patient_id: 'P-1002',
    patient_name: 'Arthur Dent',
    doctor_id: 'DOC-202',
    doctor_name: 'Dr. Sarah Vance',
    medicine_name: 'Saline IV',
    dosage: '500ml',
    frequency: 'Continuous',
    start_date: '2026-06-28',
    end_date: '2026-07-02',
  },
  {
    medication_id: 'MED-104',
    patient_id: 'P-1003',
    patient_name: 'Sarah Connor',
    doctor_id: 'DOC-201',
    doctor_name: 'Dr. Alexander Ross',
    medicine_name: 'Lisinopril',
    dosage: '10mg',
    frequency: 'Once Daily',
    start_date: '2026-06-15',
    end_date: '2026-07-15',
  },
  {
    medication_id: 'MED-105',
    patient_id: 'P-1004',
    patient_name: 'Peter Parker',
    doctor_id: 'DOC-203',
    doctor_name: 'Dr. Bruce Banner',
    medicine_name: 'Ibuprofen',
    dosage: '400mg',
    frequency: 'As Needed (PRN)',
    start_date: '2026-06-29',
    end_date: '2026-07-05',
  },
  {
    medication_id: 'MED-106',
    patient_id: 'P-1005',
    patient_name: 'Tony Stark',
    doctor_id: 'DOC-204',
    doctor_name: 'Dr. Stephen Strange',
    medicine_name: 'Heparin',
    dosage: '5000 units',
    frequency: 'Every 12 Hours',
    start_date: '2026-06-26',
    end_date: '2026-07-06',
  },
];

export function NurseMedicationsPage() {
  const { patients, nurseMeds, markMedicationGiven, currentUser } = useApp();

  const [medications, setMedications] = useState<any[]>([]);
  const [apiSchedules, setApiSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [activeTab, setActiveTab] = useState<'schedule' | 'ehr'>('schedule');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [schedulePage, setSchedulePage] = useState(1);
  const [prescriptionPage, setPrescriptionPage] = useState(1);
  const pageSize = 20;

  // Modals / Alerts
  const [showLogModal, setShowLogModal] = useState(false);
  const [showAddMedModal, setShowAddMedModal] = useState(false);
  const [selectedMedDetail, setSelectedMedDetail] = useState<any | null>(null);
  const [selectedLogDetail, setSelectedLogDetail] = useState<any | null>(null);

  // Custom Log Form State
  const [logForm, setLogForm] = useState({
    medicationId: '',
    nurseId: 'NUR-002',
    status: 'Administered' as 'Administered' | 'Missed',
    notes: ''
  });

  // Custom Prescription Form State
  const [prescriptionForm, setPrescriptionForm] = useState({
    patientId: '1',
    medicineName: '',
    dosage: '',
    frequency: 'Once Daily',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    doctorId: '1',
    doctorName: 'Dr. Alexander Ross',
    mealTiming: 'after_food',
    timeOfDay: [] as string[],
    times: {
      Morning: '08:00',
      Afternoon: '13:00',
      Evening: '17:00',
      Night: '20:00',
      Bedtime: '22:00',
    } as Record<string, string>,
    durationValue: '7',
    durationUnit: 'Days',
    specialInstructions: ''
  });

  const fetchPrescriptionsAndSchedules = async () => {
    setLoading(true);
    try {
      const prescResponse = await listNursePrescriptionsApi();
      if (prescResponse && prescResponse.data) {
        setMedications(prescResponse.data);
      }
      const schedResponse = await listNurseMedicationSchedulesApi();
      if (schedResponse && schedResponse.data) {
        setApiSchedules(schedResponse.data);
      }
    } catch (err) {
      console.error("Failed to load medication/prescription data from backend API:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptionsAndSchedules();
  }, []);

  useEffect(() => {
    if (patients.length > 0 && !prescriptionForm.patientId) {
      setPrescriptionForm(f => ({ ...f, patientId: patients[0].id }));
    }
  }, [patients]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const enrichedMeds = apiSchedules;

  const dueCount = enrichedMeds.filter(m => m.status === 'Due').length;
  const adminCount = enrichedMeds.filter(m => m.status === 'Administered').length;
  const missedCount = enrichedMeds.filter(m => m.status === 'Missed').length;

  // Filter schedules
  const filteredSchedules = enrichedMeds.filter(m => {
    const matchSearch =
      m.patientName.toLowerCase().includes(search.toLowerCase()) ||
      m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medication_id.toLowerCase().includes(search.toLowerCase()) ||
      m.admin_id.toLowerCase().includes(search.toLowerCase());

    const matchFilter = filter === 'All' || m.status === filter;
    return matchSearch && matchFilter;
  });

  // Filter EHR prescriptions
  const filteredPrescriptions = medications.filter(m => {
    const matchSearch =
      m.patient_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      m.medication_id.toLowerCase().includes(search.toLowerCase()) ||
      m.patient_id.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const scheduleTotalPages = Math.max(1, Math.ceil(filteredSchedules.length / pageSize));
  const prescriptionTotalPages = Math.max(1, Math.ceil(filteredPrescriptions.length / pageSize));

  const paginatedSchedules = filteredSchedules.slice(
    (schedulePage - 1) * pageSize,
    schedulePage * pageSize
  );
  const paginatedPrescriptions = filteredPrescriptions.slice(
    (prescriptionPage - 1) * pageSize,
    prescriptionPage * pageSize
  );

  useEffect(() => {
    setSchedulePage(1);
    setPrescriptionPage(1);
  }, [search, filter, activeTab]);

  useEffect(() => {
    if (schedulePage > scheduleTotalPages) {
      setSchedulePage(scheduleTotalPages);
    }
  }, [schedulePage, scheduleTotalPages]);

  useEffect(() => {
    if (prescriptionPage > prescriptionTotalPages) {
      setPrescriptionPage(prescriptionTotalPages);
    }
  }, [prescriptionPage, prescriptionTotalPages]);

  const handleMarkGiven = async (id: string) => {
    const sched = apiSchedules.find(s => s.id === id);
    if (!sched) return;
    try {
      await logNurseMedicationApi(sched.prescription_db_id, {
        status: "Administered",
        time_of_day_slot: sched.time_of_day_slot,
        notes: "Quick Administered"
      });
      setToast({ message: "Medication marked as given!", type: "success" });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to log medication:", err);
      setToast({ message: "Failed to mark medication as given.", type: "error" });
    }
  };

  const handleMarkMissed = async (id: string) => {
    const sched = apiSchedules.find(s => s.id === id);
    if (!sched) return;
    try {
      await logNurseMedicationApi(sched.prescription_db_id, {
        status: "Missed",
        time_of_day_slot: sched.time_of_day_slot,
        notes: "Marked as missed"
      });
      setToast({ message: "Medication marked as missed!", type: "success" });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to log medication:", err);
      setToast({ message: "Failed to mark medication as missed.", type: "error" });
    }
  };

  const handleDeleteLog = async (id: string) => {
    const sched = apiSchedules.find(s => s.id === id);
    if (!sched || !sched.log_id) return;
    try {
      await deleteNurseMedicationLogApi(sched.prescription_db_id, sched.log_id);
      setToast({ message: "Medication status reset successfully!", type: "success" });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to delete log:", err);
      setToast({ message: "Failed to reset status.", type: "error" });
    }
  };

  const handleDeletePrescription = async (id: number) => {
    try {
      await deleteNursePrescriptionApi(id);
      setToast({ message: "Prescription deleted successfully!", type: "success" });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to delete prescription:", err);
      setToast({ message: "Failed to delete prescription.", type: "error" });
    }
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.medicationId) return;

    const matchedPresc = medications.find(
      m => String(m.id) === String(logForm.medicationId) || m.medication_id === logForm.medicationId
    );
    if (!matchedPresc) return;

    try {
      await logNurseMedicationApi(matchedPresc.id, {
        status: logForm.status,
        time_of_day_slot: "Morning",
        notes: logForm.notes
      });
      setToast({ message: "Medication successfully logged!", type: "success" });
      setShowLogModal(false);
      setLogForm({ medicationId: '', nurseId: 'NUR-002', status: 'Administered', notes: '' });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to log medication:", err);
      setToast({ message: "Failed to log medication.", type: "error" });
    }
  };

  const getMedInstructionString = (med: any) => {
    const dosage = med.dosage || '';
    const freq = med.frequency || '';

    let mealStr = '';
    if (med.meal_timing) {
      const mapping: Record<string, string> = {
        before_food: 'before food',
        after_food: 'after food',
        with_food: 'with food',
        empty_stomach: 'on an empty stomach',
        anytime: 'anytime'
      };
      mealStr = mapping[med.meal_timing] || med.meal_timing.replace('_', ' ');
    }

    let timeStr = '';
    if (med.time_of_day && med.time_of_day.length > 0) {
      const list = med.time_of_day.map((t: string) => {
        const exactTime = med.exact_times?.[t];
        return exactTime ? `${t.toLowerCase()} (${exactTime})` : t.toLowerCase();
      });

      if (list.length === 1) {
        timeStr = `in the ${list[0]}`;
      } else if (list.length === 2) {
        timeStr = `in the ${list[0]} and ${list[1]}`;
      } else {
        timeStr = `in the ${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
      }
    }

    const durStr = med.duration ? ` for ${med.duration}` : '';
    const inst = `Take ${dosage} ${freq.toLowerCase()} ${mealStr} ${timeStr}${durStr}.`.replace(/\s+/g, ' ').trim();
    return (inst.charAt(0).toUpperCase() + inst.slice(1)).replace(/\.\./g, '.');
  };

  const handleAddMedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionForm.medicineName || !prescriptionForm.dosage) return;

    const exactTimesMap: Record<string, string> = {};
    prescriptionForm.timeOfDay.forEach(t => {
      const timeVal = prescriptionForm.times[t];
      if (timeVal) {
        const [hour, minute] = timeVal.split(':');
        const h = parseInt(hour, 10);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const formattedHour = h % 12 || 12;
        exactTimesMap[t] = `${formattedHour}:${minute} ${ampm}`;
      }
    });

    const payload = {
      patient_id: Number(prescriptionForm.patientId),
      doctor_id: Number(prescriptionForm.doctorId || 1),
      doctor_name: prescriptionForm.doctorName,
      medicine_name: prescriptionForm.medicineName,
      dosage: prescriptionForm.dosage,
      frequency: prescriptionForm.frequency,
      start_date: prescriptionForm.startDate,
      end_date: prescriptionForm.endDate,
      meal_timing: prescriptionForm.mealTiming,
      time_of_day: prescriptionForm.timeOfDay,
      times: exactTimesMap,
      duration_value: prescriptionForm.durationValue,
      duration_unit: prescriptionForm.durationUnit,
      special_instructions: prescriptionForm.specialInstructions
    };

    try {
      await createNursePrescriptionApi(payload);
      setToast({ message: "Prescription successfully recorded!", type: "success" });
      setShowAddMedModal(false);

      setPrescriptionForm({
        patientId: patients[0]?.id || '1',
        medicineName: '',
        dosage: '',
        frequency: 'Once Daily',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        doctorId: '1',
        doctorName: 'Dr. Alexander Ross',
        mealTiming: 'after_food',
        timeOfDay: [],
        times: {
          Morning: '08:00',
          Afternoon: '13:00',
          Evening: '17:00',
          Night: '20:00',
          Bedtime: '22:00',
        },
        durationValue: '7',
        durationUnit: 'Days',
        specialInstructions: ''
      });
      fetchPrescriptionsAndSchedules();
    } catch (err) {
      console.error("Failed to create prescription:", err);
      setToast({ message: "Failed to record prescription.", type: "error" });
    }
  };

  return (
    <div className="space-y-6 text-slate-800">

      {/* Header section with light theme capability */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Medication Management Station
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            View prescribed medicines, schedules, log given medications, and track missed doses (Medication & Medication Logs)
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => setShowLogModal(true)}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm"
          >
            <ClipboardCheck size={14} className="mr-1.5" /> Log Given Medication
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddMedModal(true)}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
          >
            <Plus size={14} className="mr-1.5" /> Record New Prescription
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Prescriptions</p>
            <h3 className="text-2xl font-black text-slate-900">{medications.length}</h3>
            <p className="text-[9px] text-slate-400">Active prescription records</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <FileSpreadsheet size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Given Today</p>
            <h3 className="text-2xl font-black text-emerald-600">{adminCount}</h3>
            <p className="text-[9px] text-slate-400">Logged in Medication Logs</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <UserCheck size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Pending / Due Doses</p>
            <h3 className="text-2xl font-black text-amber-600">{dueCount}</h3>
            <p className="text-[9px] text-slate-400">Awaiting nurse action</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Missed Doses</p>
            <h3 className="text-2xl font-black text-rose-600">{missedCount}</h3>
            <p className="text-[9px] text-slate-400">Missed/delayed doses</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
            <AlertCircle size={20} />
          </div>
        </div>
      </div>

      {/* Tabs switches */}
      <div className="flex border-b border-slate-200 gap-4">
        <button
          onClick={() => { setActiveTab('schedule'); setSearch(''); }}
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'schedule'
              ? 'border-cyan-600 text-cyan-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          Active Schedule & Medication Log
        </button>
        <button
          onClick={() => { setActiveTab('ehr'); setSearch(''); }}
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${activeTab === 'ehr'
              ? 'border-cyan-600 text-cyan-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          Prescriptions Database
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={activeTab === 'schedule' ? "Search patient, medicine, IDs..." : "Search prescriptions..."}
            className="pl-9 pr-4 py-2 w-full bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {activeTab === 'schedule' && (
          <div className="flex gap-1.5 w-full sm:w-auto overflow-x-auto">
            {['All', 'Due', 'Administered', 'Missed'].map(opt => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${filter === opt
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
              >
                {opt === 'Administered' ? 'Given' : opt}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Tables */}
      {activeTab === 'schedule' ? (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Log ID</th>
                  <th className="py-3.5 px-4">Medication ID</th>
                  <th className="py-3.5 px-4">Patient</th>
                  <th className="py-3.5 px-4">Medicine & Dosage</th>
                  <th className="py-3.5 px-4 text-center">Scheduled Time</th>
                  <th className="py-3.5 px-4">Given By</th>
                  <th className="py-3.5 px-4">Given Time</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredSchedules.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 italic">No scheduled medications found matching filters.</td>
                  </tr>
                ) : (
                  paginatedSchedules.map(row => (
                    <tr key={row.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500">{row.admin_id}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{row.medication_id}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{row.patientName}</div>
                        <div className="text-[10px] text-slate-400">{row.room} · ID: {row.patient_id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                          <Pill size={12} className="text-cyan-500" /> {row.medicine_name}
                        </div>
                        <div className="text-[10px] text-slate-400">Dosage: {row.dosage}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-medium font-mono">{row.scheduledTime}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {row.nurse_name !== '—' ? (
                          <div>
                            <span className="font-semibold text-slate-800">{row.nurse_name}</span>
                            <span className="block text-[9px] text-slate-400">Code: {row.nurse_id}</span>
                          </div>
                        ) : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{row.administered_time}</td>
                      <td className="py-3.5 px-4 text-center">
                        {row.status === 'Administered' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 border-emerald-200 text-emerald-700">
                            Given
                          </span>
                        ) : row.status === 'Missed' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-rose-50 border-rose-200 text-rose-700">
                            Missed
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {row.status === 'Administered' || row.status === 'Missed' ? (
                          <div className="flex gap-2 justify-end items-center">
                            <button
                              onClick={() => setSelectedLogDetail(row)}
                              title="View Log Details"
                              className="p-1 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteLog(row.id)}
                              title="Delete Log"
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => {
                                setLogForm({
                                  medicationId: row.medication_id,
                                  nurseId: 'NUR-002',
                                  status: 'Administered',
                                  notes: ''
                                });
                                setShowLogModal(true);
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xs transition-colors cursor-pointer"
                            >
                              Give
                            </button>
                            <button
                              onClick={() => handleMarkMissed(row.id)}
                              className="border border-slate-200 hover:bg-slate-50 text-rose-600 text-[10px] font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer"
                            >
                              Miss
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={schedulePage}
            totalPages={scheduleTotalPages}
            totalItems={filteredSchedules.length}
            pageSize={pageSize}
            onPageChange={setSchedulePage}
            className="border-slate-200"
          />
        </>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Medication ID</th>
                  <th className="py-3.5 px-4">Patient Name & ID</th>
                  <th className="py-3.5 px-4">Medicine & Dosage</th>
                  <th className="py-3.5 px-4">Frequency</th>
                  <th className="py-3.5 px-4">Start Date</th>
                  <th className="py-3.5 px-4">End Date</th>
                  <th className="py-3.5 px-4">Prescribed By (Doctor)</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredPrescriptions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400 italic">No prescription records found.</td>
                  </tr>
                ) : (
                  paginatedPrescriptions.map(row => (
                    <tr key={row.medication_id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{row.medication_id}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{row.patient_name}</div>
                        <div className="text-[10px] text-slate-400">ID: {row.patient_id}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                          <Pill size={12} className="text-cyan-500" /> {row.medicine_name}
                        </div>
                        <div className="text-[10px] text-slate-400">Dosage: {row.dosage}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">{row.frequency}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{row.start_date}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{row.end_date}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{row.doctor_name}</div>
                        <span className="text-[10px] text-slate-400">Code: {row.doctor_id}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex gap-2 justify-end items-center">
                          <button
                            onClick={() => setSelectedMedDetail(row)}
                            title="View Details"
                            className="p-1 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleDeletePrescription(row.id)}
                            title="Delete Prescription"
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={prescriptionPage}
            totalPages={prescriptionTotalPages}
            totalItems={filteredPrescriptions.length}
            pageSize={pageSize}
            onPageChange={setPrescriptionPage}
            className="border-slate-200"
          />
        </>
      )}

      {/* Log Administration Modal */}
      <Sheet open={showLogModal} onOpenChange={(val) => { if (!val) setShowLogModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm">
              <ClipboardCheck className="text-cyan-500" size={16} /> Log Medication Given
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleLogSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Select Patient Medication *</label>
                <select
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={logForm.medicationId}
                  onChange={e => setLogForm({ ...logForm, medicationId: e.target.value })}
                >
                  <option value="">-- Choose Active Prescription --</option>
                  {enrichedMeds.filter(m => m.status === 'Due').map(m => (
                    <option key={m.id} value={m.medication_id}>
                      {m.patientName} — {m.medicine_name} ({m.dosage})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Nurse ID / Code *</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={logForm.nurseId}
                    onChange={e => setLogForm({ ...logForm, nurseId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Status *</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={logForm.status}
                    onChange={e => setLogForm({ ...logForm, status: e.target.value as any })}
                  >
                    <option value="Administered">Given</option>
                    <option value="Missed">Missed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Given Medication Notes</label>
                <textarea
                  placeholder="E.g., patient tolerated saline IV well, metoprolol given with water..."
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={logForm.notes}
                  onChange={e => setLogForm({ ...logForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowLogModal(false)} className="text-xs font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Save Medication Log
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Record Prescription Modal */}
      <Sheet open={showAddMedModal} onOpenChange={(val) => { if (!val) setShowAddMedModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm">
              <Pill className="text-cyan-500" size={16} /> Record New Prescription Details
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleAddMedSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Select Patient *</label>
                  <select
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.patientId}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, patientId: e.target.value })}
                  >
                    {patients.filter(p => p.status !== 'Discharged').map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.room})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Prescribing Doctor *</label>
                  <input
                    type="text"
                    required
                    placeholder="Doctor Name"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.doctorName}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, doctorName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Medicine Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Amoxicillin"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.medicineName}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, medicineName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Dosage / Strength *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 500mg"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.dosage}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, dosage: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Frequency *</label>
                  <select
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.frequency}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, frequency: e.target.value })}
                  >
                    <option value="Once Daily">Once Daily</option>
                    <option value="Twice Daily">Twice Daily</option>
                    <option value="Three Times Daily">Three Times Daily</option>
                    <option value="Every 6 Hours">Every 6 Hours</option>
                    <option value="Every 8 Hours">Every 8 Hours</option>
                    <option value="Every 12 Hours">Every 12 Hours</option>
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="As Needed (PRN)">As Needed (PRN)</option>
                    <option value="Continuous">Continuous</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Start Date *</label>
                  <input
                    type="date"
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.startDate}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">End Date *</label>
                  <input
                    type="date"
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.endDate}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, endDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Medicine Instructions (Meal Timing & Time of Day) */}
              <div className="border-t border-slate-100 pt-3">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Medicine Instructions</h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Meal Timing *</label>
                    <select
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={prescriptionForm.mealTiming}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, mealTiming: e.target.value })}
                    >
                      <option value="before_food">Before Food</option>
                      <option value="after_food">After Food</option>
                      <option value="with_food">With Food</option>
                      <option value="empty_stomach">Empty Stomach</option>
                      <option value="anytime">Anytime</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Time of Day *</label>
                    <div className="space-y-1.5 bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs max-h-40 overflow-y-auto">
                      {['Morning', 'Afternoon', 'Evening', 'Night', 'Bedtime'].map(time => {
                        const isChecked = prescriptionForm.timeOfDay.includes(time);
                        return (
                          <ResponsiveLayout
                            className="min-h-full space-y-6 text-slate-800 p-4 md:p-6 flex flex-col gap-1"
                            fullWidth
                            padding="none"
                          >
                            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={e => {
                                  const updated = e.target.checked
                                    ? [...prescriptionForm.timeOfDay, time]
                                    : prescriptionForm.timeOfDay.filter(t => t !== time);
                                  setPrescriptionForm({ ...prescriptionForm, timeOfDay: updated });
                                }}
                                className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 h-3.5 w-3.5"
                              />
                              {time} {time === 'Morning' && '(Breakfast)'} {time === 'Afternoon' && '(Lunch)'} {time === 'Night' && '(Dinner)'}
                            </label>

                            {isChecked && (
                              <div className="pl-6 flex items-center gap-1.5">
                                <span className="text-[9px] text-slate-400 uppercase font-semibold">Time:</span>
                                <input
                                  type="time"
                                  value={prescriptionForm.times[time]}
                                  onChange={ev => {
                                    setPrescriptionForm({
                                      ...prescriptionForm,
                                      times: { ...prescriptionForm.times, [time]: ev.target.value }
                                    });
                                  }}
                                  className="bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-[10px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                                />
                              </div>
                            )}
                          </ResponsiveLayout>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Duration and Special Instructions */}
              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Duration (Optional)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g., 7"
                      className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={prescriptionForm.durationValue}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, durationValue: e.target.value })}
                    />
                    <select
                      className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={prescriptionForm.durationUnit}
                      onChange={e => setPrescriptionForm({ ...prescriptionForm, durationUnit: e.target.value })}
                    >
                      <option value="Days">Days</option>
                      <option value="Weeks">Weeks</option>
                      <option value="Months">Months</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Special Instructions</label>
                  <textarea
                    placeholder="e.g., Take with plenty of water."
                    rows={2}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={prescriptionForm.specialInstructions}
                    onChange={e => setPrescriptionForm({ ...prescriptionForm, specialInstructions: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowAddMedModal(false)} className="text-xs font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Save Prescription
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Prescription Details Drawer / Modal */}
      <Sheet open={!!selectedMedDetail} onOpenChange={(val) => { if (!val) setSelectedMedDetail(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FileText className="text-cyan-500" size={16} /> Prescription Schema Record Detail
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedMedDetail && (
              <div className="p-5 space-y-4">
                <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Medication ID (PK)</span>
                    <span className="font-mono font-bold text-slate-800">{selectedMedDetail.medication_id}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Patient ID (FK)</span>
                    <span className="font-mono font-semibold text-slate-800">{selectedMedDetail.patient_id}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Doctor ID (FK)</span>
                    <span className="font-mono font-semibold text-slate-800">{selectedMedDetail.doctor_id}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Medicine Name</span>
                    <span className="font-bold text-slate-900 text-sm">{selectedMedDetail.medicine_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Dosage</span>
                    <span className="font-bold text-slate-900 text-sm">{selectedMedDetail.dosage}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Frequency</span>
                    <span className="font-bold text-slate-900">{selectedMedDetail.frequency}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Prescribed By</span>
                    <span className="font-bold text-slate-900">{selectedMedDetail.doctor_name}</span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Start Date</span>
                    <span className="font-semibold text-slate-800 font-mono">{selectedMedDetail.start_date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">End Date</span>
                    <span className="font-semibold text-slate-800 font-mono">{selectedMedDetail.end_date}</span>
                  </div>
                </div>

                {/* Sig instructions view */}
                {(selectedMedDetail.meal_timing || selectedMedDetail.time_of_day) && (
                  <div className="border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-400 block mb-1">Sig / Doctor Instructions</span>
                    <p className="text-cyan-800 bg-cyan-50/50 p-2.5 rounded-xl border border-cyan-100/50 font-medium leading-relaxed">
                      {getMedInstructionString(selectedMedDetail)}
                    </p>
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Meal Timing</span>
                    <span className="font-semibold text-slate-800 capitalize">
                      {selectedMedDetail.meal_timing?.replace('_', ' ') || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Duration</span>
                    <span className="font-semibold text-slate-800">{selectedMedDetail.duration || '—'}</span>
                  </div>
                </div>

                {selectedMedDetail.special_instructions && (
                  <div className="border-t border-slate-100 pt-3 text-xs">
                    <span className="text-slate-400 block mb-1">Special Instructions</span>
                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 italic">
                      {selectedMedDetail.special_instructions}
                    </p>
                  </div>
                )}

                <div className="flex justify-end pt-4">
                  <Button onClick={() => setSelectedMedDetail(null)} className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                    Close Details
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Log Details Modal */}
      <Sheet open={!!selectedLogDetail} onOpenChange={(val) => { if (!val) setSelectedLogDetail(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FileText className="text-cyan-500" size={16} /> Medication Log Details
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedLogDetail && (
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Log ID</span>
                    <span className="font-mono font-bold text-slate-800">{selectedLogDetail.admin_id}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Medication ID</span>
                    <span className="font-mono font-semibold text-slate-800">{selectedLogDetail.medication_id}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Patient</span>
                    <span className="font-semibold text-slate-800">{selectedLogDetail.patientName}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Medicine Name</span>
                    <span className="font-bold text-slate-900 text-sm">{selectedLogDetail.medicine_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Dosage</span>
                    <span className="font-bold text-slate-900 text-sm">{selectedLogDetail.dosage}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Scheduled Time</span>
                    <span className="font-bold text-slate-900">{selectedLogDetail.scheduledTime}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Status</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${selectedLogDetail.status === 'Administered'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}>
                      {selectedLogDetail.status === 'Administered' ? 'Given' : 'Missed'}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Given By</span>
                    <span className="font-semibold text-slate-800">{selectedLogDetail.nurse_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Given Time</span>
                    <span className="font-semibold text-slate-800 font-mono">{selectedLogDetail.administered_time}</span>
                  </div>
                </div>

                {/* Show notes if any */}
                <div className="border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-400 block mb-1">Notes</span>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 italic">
                    {selectedLogDetail.notes || 'No notes recorded.'}
                  </p>
                </div>

                <div className="flex justify-end pt-4">
                  <Button onClick={() => setSelectedLogDetail(null)} className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                    Close Details
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {toast && (
        <div className={`fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${toast.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}>
          {toast.message}
        </div>
      )}

    </div>
  );
}
