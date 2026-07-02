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
  X,
  Sparkles,
  ClipboardCheck,
  UserCheck,
  FileSpreadsheet
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';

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
  
  const [medications, setMedications] = useState<Medication[]>(initialMedications);
  const [activeTab, setActiveTab] = useState<'schedule' | 'ehr'>('schedule');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  
  // Modals / Alerts
  const [showLogModal, setShowLogModal] = useState(false);
  const [showAddMedModal, setShowAddMedModal] = useState(false);
  const [selectedMedDetail, setSelectedMedDetail] = useState<Medication | null>(null);
  
  // Custom Log Form State
  const [logForm, setLogForm] = useState({
    medicationId: '',
    nurseId: 'NUR-002',
    status: 'Administered' as 'Administered' | 'Missed',
    notes: ''
  });
  
  // Custom Prescription Form State
  const [prescriptionForm, setPrescriptionForm] = useState({
    patientId: 'P-1001',
    medicineName: '',
    dosage: '',
    frequency: 'Once Daily',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    doctorId: 'DOC-201',
    doctorName: 'Dr. Alexander Ross'
  });

  // Local state to track administration records
  const [admins, setAdmins] = useState<Record<string, { nurseId: string; nurseName: string; time: string; status: 'Administered' | 'Missed' }>>({});

  // Sync log actions from global useApp or local additions
  const enrichedMeds = nurseMeds.map(m => {
    const numericPart = m.id.replace(/\D/g, '');
    const medId = `MED-10${numericPart}`;
    const adminId = `ADM-400${numericPart}`;
    
    const medDef = medications.find(med => med.medication_id === medId) || {
      medication_id: medId,
      patient_id: m.patientId || 'P-1001',
      patient_name: m.patientName,
      doctor_id: 'DOC-201',
      doctor_name: 'Dr. Alexander Ross',
      medicine_name: m.medicine,
      dosage: m.dosage,
      frequency: 'Once Daily',
      start_date: '2026-06-25',
      end_date: '2026-07-10',
    };

    const localLog = admins[m.id];
    const isGiven = m.administered || localLog?.status === 'Administered';
    const isMissed = m.missed || localLog?.status === 'Missed';

    let adminTime = '—';
    if (isGiven) {
      adminTime = localLog?.time || '2026-07-01 08:30 AM';
    } else if (isMissed) {
      adminTime = '—';
    }

    return {
      id: m.id,
      patientName: m.patientName,
      room: m.room,
      scheduledTime: m.scheduledTime,
      medication_id: medDef.medication_id,
      patient_id: medDef.patient_id,
      doctor_id: medDef.doctor_id,
      doctor_name: medDef.doctor_name,
      medicine_name: medDef.medicine_name,
      dosage: medDef.dosage,
      frequency: medDef.frequency,
      start_date: medDef.start_date,
      end_date: medDef.end_date,
      
      admin_id: adminId,
      nurse_id: isGiven ? (localLog?.nurseId || 'NUR-002') : '—',
      nurse_name: isGiven ? (localLog?.nurseName || currentUser?.name || 'Nurse Clara Oswald') : '—',
      administered_time: adminTime,
      status: isGiven ? 'Administered' : (isMissed ? 'Missed' : 'Due') as 'Administered' | 'Due' | 'Missed'
    };
  });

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

  const handleMarkGiven = (id: string) => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + ' Today';
    setAdmins(prev => ({
      ...prev,
      [id]: {
        nurseId: 'NUR-002',
        nurseName: currentUser?.name || 'Nurse Clara Oswald',
        time: nowStr,
        status: 'Administered'
      }
    }));
    markMedicationGiven(id);
  };

  const handleMarkMissed = (id: string) => {
    setAdmins(prev => ({
      ...prev,
      [id]: {
        nurseId: 'NUR-002',
        nurseName: currentUser?.name || 'Nurse Clara Oswald',
        time: '—',
        status: 'Missed'
      }
    }));
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.medicationId) return;

    const matchedSchedule = enrichedMeds.find(m => m.medication_id === logForm.medicationId);
    const scheduleId = matchedSchedule?.id || `MED-${Date.now()}`;
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + ' Today';

    setAdmins(prev => ({
      ...prev,
      [scheduleId]: {
        nurseId: logForm.nurseId,
        nurseName: currentUser?.name || 'Nurse Clara Oswald',
        time: logForm.status === 'Administered' ? nowStr : '—',
        status: logForm.status
      }
    }));

    if (logForm.status === 'Administered' && matchedSchedule) {
      markMedicationGiven(matchedSchedule.id);
    }

    setShowLogModal(false);
    setLogForm({ medicationId: '', nurseId: 'NUR-002', status: 'Administered', notes: '' });
  };

  const handleAddMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionForm.medicineName || !prescriptionForm.dosage) return;

    const newMedId = `MED-10${medications.length + 1}`;
    const patName = patients.find(p => p.id === prescriptionForm.patientId)?.name || 'Unknown Patient';
    
    const newMed: Medication = {
      medication_id: newMedId,
      patient_id: prescriptionForm.patientId,
      patient_name: patName,
      doctor_id: prescriptionForm.doctorId,
      doctor_name: prescriptionForm.doctorName,
      medicine_name: prescriptionForm.medicineName,
      dosage: prescriptionForm.dosage,
      frequency: prescriptionForm.frequency,
      start_date: prescriptionForm.startDate,
      end_date: prescriptionForm.endDate
    };

    setMedications(prev => [...prev, newMed]);
    setShowAddMedModal(false);
    setPrescriptionForm({
      patientId: 'P-1001',
      medicineName: '',
      dosage: '',
      frequency: 'Once Daily',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      doctorId: 'DOC-201',
      doctorName: 'Dr. Alexander Ross'
    });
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
            View prescribed medicines, schedules, log administrations, and track missed doses (Medication & Medication_Admin logs)
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => setShowLogModal(true)}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm"
          >
            <ClipboardCheck size={14} className="mr-1.5" /> Log Administration
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddMedModal(true)}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
          >
            <Plus size={14} className="mr-1.5" /> Record EHR Prescription
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Prescriptions</p>
            <h3 className="text-2xl font-black text-slate-900">{medications.length}</h3>
            <p className="text-[9px] text-slate-400">Active in EHR database</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <FileSpreadsheet size={20} />
          </div>
        </div>

        <div className="p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Administered Today</p>
            <h3 className="text-2xl font-black text-emerald-600">{adminCount}</h3>
            <p className="text-[9px] text-slate-400">Logged in Medication_Admin</p>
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
            <p className="text-[9px] text-slate-400">Missed/delayed administration</p>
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
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'schedule'
              ? 'border-cyan-600 text-cyan-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Active Schedule & Administration Log (Medication_Admin)
        </button>
        <button
          onClick={() => { setActiveTab('ehr'); setSearch(''); }}
          className={`pb-3 px-1 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'ehr'
              ? 'border-cyan-600 text-cyan-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          EHR Prescriptions Database (Medication)
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={activeTab === 'schedule' ? "Search patient, medicine, IDs..." : "Search EHR records..."}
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
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border cursor-pointer ${
                  filter === opt
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Tables */}
      {activeTab === 'schedule' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Admin ID</th>
                <th className="py-3.5 px-4">Medication ID</th>
                <th className="py-3.5 px-4">Patient</th>
                <th className="py-3.5 px-4">Medicine & Dosage</th>
                <th className="py-3.5 px-4 text-center">Scheduled Time</th>
                <th className="py-3.5 px-4">Administered By</th>
                <th className="py-3.5 px-4">Administered Time</th>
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
                filteredSchedules.map(row => (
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
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        row.status === 'Administered'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : row.status === 'Missed'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {row.status === 'Due' ? (
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => handleMarkGiven(row.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xs transition-colors cursor-pointer"
                          >
                            Administer
                          </button>
                          <button
                            onClick={() => handleMarkMissed(row.id)}
                            className="border border-slate-200 hover:bg-slate-50 text-rose-600 text-[10px] font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer"
                          >
                            Miss
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">Logged</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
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
                <th className="py-3.5 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">No prescription records found in EHR.</td>
                </tr>
              ) : (
                filteredPrescriptions.map(row => (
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
                      <button
                        onClick={() => setSelectedMedDetail(row)}
                        className="text-cyan-600 hover:text-cyan-700 font-bold hover:underline cursor-pointer"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Log Administration Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="text-cyan-500" size={16} /> Log Medication Administration (Medication_Admin)
              </h3>
              <button onClick={() => setShowLogModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={16} />
              </button>
            </div>
            
            <form onSubmit={handleLogSubmit} className="p-5 space-y-4">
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
                    <option value="Administered">Administered</option>
                    <option value="Missed">Missed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Administration Notes</label>
                <textarea
                  placeholder="E.g., patient tolerated saline IV well, metoprolol administered with water..."
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  value={logForm.notes}
                  onChange={e => setLogForm({ ...logForm, notes: e.target.value })}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowLogModal(false)} className="text-xs font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Save Administration Log
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Prescription Modal */}
      {showAddMedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Pill className="text-cyan-500" size={16} /> Record EHR Prescription Details (Medication)
              </h3>
              <button onClick={() => setShowAddMedModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={16} />
              </button>
            </div>
            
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
                    <option value="Every 8 Hours">Every 8 Hours</option>
                    <option value="Continuous">Continuous</option>
                    <option value="As Needed (PRN)">As Needed (PRN)</option>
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

              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAddMedModal(false)} className="text-xs font-semibold">
                  Cancel
                </Button>
                <Button type="submit" className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Create EHR Medication
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prescription Details Drawer / Modal */}
      {selectedMedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <FileText className="text-cyan-500" size={16} /> Prescription Schema Record Detail
              </h3>
              <button onClick={() => setSelectedMedDetail(null)} className="text-slate-400 hover:text-slate-600">
                <X size={16} />
              </button>
            </div>
            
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

              <div className="pt-2 flex justify-end">
                <Button onClick={() => setSelectedMedDetail(null)} className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                  Close Details
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
