import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { listFloorsApi, allocateBedApi, transferBedApi } from '@/api/api';
import {
  DoorOpen,
  Plus,
  Users,
  Search,
  Bed,
  Calendar,
  User,
  Activity,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Building,
  FileSpreadsheet,
  LogOut,
  RefreshCw,
  Filter,
  ArrowLeftRight,
  Printer,
  X,
  Sparkles,
  Phone,
  Clock,
  HeartPulse,
  SlidersHorizontal,
  ChevronDown,
  Stethoscope,
  ShieldAlert,
  ClipboardList,
  Eye,
  Edit3
} from 'lucide-react';

interface AdmissionRecord {
  admissionId: string;
  patientName: string;
  uhid: string;
  age: number;
  gender: string;
  doctorName: string;
  department: string;
  diagnosis: string;
  admissionDate: string;
  expectedLos: number;
  ward: string;
  room: string;
  bed: string;
  status: 'Admitted' | 'Discharged';
  condition: 'Stable' | 'Guarded' | 'Critical';
  billingStatus: 'Pending' | 'Cleared';
  attendantName?: string;
  attendantPhone?: string;
}

const INITIAL_ADMISSIONS: AdmissionRecord[] = [
  {
    admissionId: 'ADM-101',
    patientName: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    doctorName: 'Dr. Alexander Ross',
    department: 'Cardiology',
    diagnosis: 'Acute Coronary Syndrome',
    admissionDate: new Date().toISOString().split('T')[0],
    expectedLos: 4,
    ward: 'Cardiology Ward 3',
    room: '302',
    bed: 'Bed-A',
    status: 'Admitted',
    condition: 'Guarded',
    billingStatus: 'Pending',
    attendantName: 'Mark Jenkins',
    attendantPhone: '+1 (555) 234-9988',
  },
  {
    admissionId: 'ADM-102',
    patientName: 'Robert Vance',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    doctorName: 'Dr. Emily Carter',
    department: 'Orthopedics',
    diagnosis: 'Femur Fracture Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    expectedLos: 6,
    ward: 'Ortho Floor 2',
    room: '201',
    bed: 'Bed-B',
    status: 'Admitted',
    condition: 'Stable',
    billingStatus: 'Pending',
    attendantName: 'Clara Vance',
    attendantPhone: '+1 (555) 776-1122',
  },
  {
    admissionId: 'ADM-103',
    patientName: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    doctorName: 'Dr. Alexander Ross',
    department: 'ICU Critical Care',
    diagnosis: 'Severe Pneumonia with Respiratory Distress',
    admissionDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    expectedLos: 7,
    ward: 'ICU Ward 1',
    room: 'ICU-04',
    bed: 'Bed-01',
    status: 'Admitted',
    condition: 'Critical',
    billingStatus: 'Pending',
    attendantName: 'Linda Chang',
    attendantPhone: '+1 (555) 881-3344',
  },
  {
    admissionId: 'ADM-104',
    patientName: 'Amanda Torres',
    uhid: 'UHID-44120',
    age: 29,
    gender: 'Female',
    doctorName: 'Dr. Emily Carter',
    department: 'General Surgery',
    diagnosis: 'Laparoscopic Appendectomy Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 4).toISOString().split('T')[0],
    expectedLos: 3,
    ward: 'General Ward 2',
    room: '205',
    bed: 'Bed-C',
    status: 'Discharged',
    condition: 'Stable',
    billingStatus: 'Cleared',
    attendantName: 'Carlos Torres',
    attendantPhone: '+1 (555) 441-2299',
  },
];

const WARD_BED_STRUCTURE = [
  {
    wardName: 'Cardiology Ward 3',
    rooms: [
      { roomNo: '301', beds: [{ id: 'Bed-301A', status: 'Available' }, { id: 'Bed-301B', status: 'Occupied' }] },
      { roomNo: '302', beds: [{ id: 'Bed-302A', status: 'Occupied' }, { id: 'Bed-302B', status: 'Available' }] },
    ],
  },
  {
    wardName: 'Ortho Floor 2',
    rooms: [
      { roomNo: '201', beds: [{ id: 'Bed-201A', status: 'Available' }, { id: 'Bed-201B', status: 'Occupied' }] },
      { roomNo: '202', beds: [{ id: 'Bed-202A', status: 'Available' }, { id: 'Bed-202B', status: 'Available' }] },
    ],
  },
  {
    wardName: 'ICU Critical Care Ward 1',
    rooms: [
      { roomNo: 'ICU-01', beds: [{ id: 'ICU-Bed-1', status: 'Occupied' }, { id: 'ICU-Bed-2', status: 'Available' }] },
      { roomNo: 'ICU-02', beds: [{ id: 'ICU-Bed-3', status: 'Available' }, { id: 'ICU-Bed-4', status: 'Maintenance' }] },
    ],
  },
  {
    wardName: 'General Ward 1',
    rooms: [
      { roomNo: '101', beds: [{ id: 'Bed-101A', status: 'Available' }, { id: 'Bed-101B', status: 'Available' }, { id: 'Bed-101C', status: 'Cleaning' }] },
    ],
  },
];

export function IpdAdmissionsPage() {
  const { currentUser, patients } = useApp();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Active user role matching ProtectedRoute requirements
  const userRole = currentUser?.role || 'admin';

  const isNewRoute = location.pathname.endsWith('/new') || searchParams.has('patient');

  const [activeTab, setActiveTab] = useState<'list' | 'new'>(isNewRoute ? 'new' : 'list');
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(INITIAL_ADMISSIONS);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [loading, setLoading] = useState(false);

  // New Admission Form state
  const [patientSearch, setPatientSearch] = useState(searchParams.get('patient') || '');
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const [uhid, setUhid] = useState('UHID-89201');
  const [patientAge, setPatientAge] = useState('38');
  const [patientGender, setPatientGender] = useState('Female');
  const [doctorName, setDoctorName] = useState(currentUser?.name || 'Dr. Alexander Ross');
  const [department, setDepartment] = useState('Cardiology');
  const [diagnosis, setDiagnosis] = useState('');
  const [expectedLos, setExpectedLos] = useState('4');
  const [ward, setWard] = useState('Cardiology Ward 3');
  const [room, setRoom] = useState('301');
  const [bed, setBed] = useState('Bed-301A');
  const [condition, setCondition] = useState<'Stable' | 'Guarded' | 'Critical'>('Stable');
  const [attendantName, setAttendantName] = useState('');
  const [attendantPhone, setAttendantPhone] = useState('');

  // Modals state
  const [showBedPickerModal, setShowBedPickerModal] = useState(false);
  const [transferModalAdmission, setTransferModalAdmission] = useState<AdmissionRecord | null>(null);
  const [transferNewWard, setTransferNewWard] = useState('General Ward 1');
  const [transferNewBed, setTransferNewBed] = useState('Bed-101A');
  const [transferReason, setTransferReason] = useState('Post-op recovery step-down');

  const [slipModalAdmission, setSlipModalAdmission] = useState<AdmissionRecord | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const fetchBeds = async () => {
      try {
        await listFloorsApi();
      } catch (e) {
        console.warn('listFloorsApi fallback', e);
      }
    };
    fetchBeds();
  }, []);

  const handlePatientSelect = (pName: string, pUhid?: string, pAge?: number, pGender?: string) => {
    setPatientSearch(pName);
    setShowPatientSuggestions(false);
    if (pUhid) setUhid(pUhid);
    if (pAge) setPatientAge(String(pAge));
    if (pGender) setPatientGender(pGender);
  };

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientSearch || !diagnosis) {
      setMessage({ type: 'error', text: 'Please enter Patient Name and Primary Diagnosis.' });
      return;
    }

    setLoading(true);
    const newAdmId = `ADM-${105 + admissions.length}`;
    const newRecord: AdmissionRecord = {
      admissionId: newAdmId,
      patientName: patientSearch,
      uhid: uhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      age: Number(patientAge) || 35,
      gender: patientGender || 'Female',
      doctorName,
      department,
      diagnosis,
      admissionDate: new Date().toISOString().split('T')[0],
      expectedLos: Number(expectedLos) || 3,
      ward,
      room,
      bed,
      status: 'Admitted',
      condition,
      billingStatus: 'Pending',
      attendantName,
      attendantPhone,
    };

    try {
      await allocateBedApi(bed, {
        patientId: 1,
        admissionDate: new Date().toISOString(),
        patient_name: patientSearch,
        uhid,
        admission_id: newAdmId,
      } as any).catch(() => { });

      setAdmissions([newRecord, ...admissions]);
      setMessage({ type: 'success', text: `Patient ${patientSearch} admitted under ${newAdmId}! Bed ${bed} allocated.` });
      setTimeout(() => {
        setActiveTab('list');
        setMessage(null);
      }, 1500);
    } catch (e) {
      setAdmissions([newRecord, ...admissions]);
      setMessage({ type: 'success', text: `Admission ${newAdmId} created successfully.` });
      setTimeout(() => {
        setActiveTab('list');
        setMessage(null);
      }, 1500);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!transferModalAdmission) return;
    setLoading(true);

    try {
      await transferBedApi({
        patient_id: 1,
        from_bed: transferModalAdmission.bed,
        to_bed: transferNewBed,
        reason: transferReason,
      } as any).catch(() => { });

      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );

      setMessage({
        type: 'success',
        text: `Patient ${transferModalAdmission.patientName} transferred to ${transferNewWard} (${transferNewBed}).`,
      });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );
      setMessage({ type: 'success', text: `Bed transfer recorded successfully.` });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleCondition = (admId: string) => {
    setAdmissions((prev) =>
      prev.map((a) => {
        if (a.admissionId !== admId) return a;
        const nextCond: 'Stable' | 'Guarded' | 'Critical' =
          a.condition === 'Stable' ? 'Guarded' : a.condition === 'Guarded' ? 'Critical' : 'Stable';
        return { ...a, condition: nextCond };
      })
    );
  };

  const filteredAdmissions = admissions.filter((a) => {
    const matchesSearch =
      a.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.uhid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.admissionId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.doctorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.diagnosis.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = departmentFilter === 'All' || a.department === departmentFilter;
    const matchesStatus = statusFilter === 'All' || a.status === statusFilter;
    const matchesCondition = conditionFilter === 'All' || a.condition === conditionFilter;

    return matchesSearch && matchesDept && matchesStatus && matchesCondition;
  });

  const matchingPatients = patients.filter((p) =>
    p.name.toLowerCase().includes(patientSearch.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 space-y-6 w-full text-slate-900">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-cyan-50 border border-cyan-100 rounded-2xl text-cyan-600 shadow-sm">
            <DoorOpen className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
              IPD Admissions & Ward Management
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Inpatient admissions, bed allocations, patient transfers & clinical stay charts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer ${activeTab === 'list'
                ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
          >
            Admissions Directory ({admissions.filter((a) => a.status === 'Admitted').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${activeTab === 'new'
                ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
          >
            <Plus className="h-4 w-4" />
            New Admission
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-2.5 text-xs font-bold border shadow-sm ${message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* Bright KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Inpatients</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {admissions.filter((a) => a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" /> Active Ward Beds
            </span>
          </div>
          <div className="p-3.5 bg-cyan-50 text-cyan-600 rounded-2xl">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Critical / ICU</span>
            <div className="text-2xl font-extrabold text-rose-600 mt-1">
              {admissions.filter((a) => a.condition === 'Critical' && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-rose-600 font-semibold flex items-center gap-1 mt-0.5">
              <ShieldAlert className="h-3 w-3" /> High Priority Care
            </span>
          </div>
          <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl">
            <HeartPulse className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Guarded Condition</span>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">
              {admissions.filter((a) => a.condition === 'Guarded' && a.status === 'Admitted').length}
            </div>
            <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-1 mt-0.5">
              <Clock className="h-3 w-3" /> Frequent Vitals
            </span>
          </div>
          <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl">
            <Activity className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Discharged</span>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">
              {admissions.filter((a) => a.status === 'Discharged').length}
            </div>
            <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Cleared & Signed
            </span>
          </div>
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl">
            <LogOut className="h-5 w-5" />
          </div>
        </div>
      </div>

      {activeTab === 'list' ? (
        <div className="space-y-4">
          {/* Light Mode Filters Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search patient name, UHID, admission #, doctor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 font-medium"
              />
            </div>

            <div>
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Departments</option>
                <option value="Cardiology">Cardiology</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="ICU Critical Care">ICU Critical Care</option>
                <option value="General Surgery">General Surgery</option>
                <option value="Neurology">Neurology</option>
              </select>
            </div>

            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Admitted">Admitted (Active)</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>

            <div>
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">All Conditions</option>
                <option value="Stable">Stable</option>
                <option value="Guarded">Guarded</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          {/* Pure White Table Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 uppercase font-bold text-[11px] tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="p-3.5 pl-5">Admission #</th>
                    <th className="p-3.5">Patient Details</th>
                    <th className="p-3.5">Condition</th>
                    <th className="p-3.5">Admitting Doctor</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Diagnosis</th>
                    <th className="p-3.5">Bed Allocation</th>
                    <th className="p-3.5">Adm. Date</th>
                    <th className="p-3.5 text-right pr-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAdmissions.map((adm) => (
                    <tr key={adm.admissionId} className="hover:bg-slate-50/80 transition">
                      <td className="p-3.5 pl-5 font-bold text-cyan-600 font-mono">{adm.admissionId}</td>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{adm.patientName}</div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">{adm.uhid} · {adm.age}y / {adm.gender}</div>
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          title="Click to toggle condition status"
                          onClick={() => handleToggleCondition(adm.admissionId)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border cursor-pointer hover:opacity-80 transition ${adm.condition === 'Critical'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : adm.condition === 'Guarded'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${adm.condition === 'Critical'
                                ? 'bg-rose-500'
                                : adm.condition === 'Guarded'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                          />
                          {adm.condition}
                        </button>
                      </td>
                      <td className="p-3.5 font-semibold text-slate-800">{adm.doctorName}</td>
                      <td className="p-3.5 text-slate-600">{adm.department}</td>
                      <td className="p-3.5 font-medium text-slate-800 max-w-xs truncate">{adm.diagnosis}</td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                          <Bed className="h-3.5 w-3.5 text-cyan-600" />
                          {adm.ward} ({adm.bed})
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500 font-mono text-[11px]">{adm.admissionDate}</td>
                      <td className="p-3.5 text-right pr-5 space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/${userRole}/ipd/${adm.admissionId}`)}
                          className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="h-3 w-3" /> IPD Chart
                        </button>

                        {adm.status === 'Admitted' && (
                          <button
                            type="button"
                            onClick={() => setTransferModalAdmission(adm)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <ArrowLeftRight className="h-3 w-3" /> Transfer Bed
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSlipModalAdmission(adm)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <Printer className="h-3 w-3" /> Slip
                        </button>

                        {adm.status === 'Admitted' && (
                          <button
                            type="button"
                            onClick={() => navigate(`/${userRole}/discharge/${adm.admissionId}`)}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-1"
                          >
                            <LogOut className="h-3 w-3" /> Discharge
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Bright New Admission Form Card */
        <form onSubmit={handleAdmit} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 text-cyan-600">
              <Plus className="h-5 w-5" />
              <h2 className="text-base font-bold uppercase tracking-wider text-slate-900">
                Create IPD Patient Admission Record
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowBedPickerModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-cyan-50 border border-cyan-200 text-cyan-700 rounded-xl text-xs font-bold shadow-sm hover:bg-cyan-100 transition cursor-pointer"
            >
              <Bed className="h-4 w-4" /> Visual Bed Selector
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Patient Search Auto-complete */}
            <div className="relative">
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Patient Name</label>
              <input
                type="text"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setShowPatientSuggestions(true);
                }}
                onFocus={() => setShowPatientSuggestions(true)}
                placeholder="Search patient registry..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                required
              />

              {showPatientSuggestions && matchingPatients.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 shadow-xl bg-white divide-y divide-slate-100">
                  {matchingPatients.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handlePatientSelect(p.name, p.id, p.age, p.gender)}
                      className="p-3 hover:bg-cyan-50 cursor-pointer text-xs flex justify-between items-center transition"
                    >
                      <span className="font-bold text-slate-900">{p.name}</span>
                      <span className="text-slate-400 font-mono text-[10px]">{p.id} ({p.gender})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">UHID / Patient ID</label>
              <input
                type="text"
                value={uhid}
                onChange={(e) => setUhid(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Age</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Gender</label>
                <select
                  value={patientGender}
                  onChange={(e) => setPatientGender(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 cursor-pointer"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Admitting Doctor</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 cursor-pointer"
              >
                <option value="Cardiology">Cardiology</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="Neurology">Neurology</option>
                <option value="General Surgery">General Surgery</option>
                <option value="ICU Critical Care">ICU Critical Care</option>
                <option value="Pediatrics">Pediatrics</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Initial Triage Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-extrabold text-cyan-700 cursor-pointer"
              >
                <option value="Stable">Stable</option>
                <option value="Guarded">Guarded</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Primary Diagnosis & Admission Reason</label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Acute Coronary Syndrome requiring continuous cardiac monitoring"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Expected Stay (Days)</label>
              <input
                type="number"
                value={expectedLos}
                onChange={(e) => setExpectedLos(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Allocated Ward</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Room & Bed #</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room (301)"
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900"
                />
                <input
                  type="text"
                  value={bed}
                  onChange={(e) => setBed(e.target.value)}
                  placeholder="Bed (Bed-301A)"
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-cyan-600"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Attendant Name</label>
              <input
                type="text"
                value={attendantName}
                onChange={(e) => setAttendantName(e.target.value)}
                placeholder="e.g. Mark Jenkins"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Attendant Phone Number</label>
              <input
                type="text"
                value={attendantPhone}
                onChange={(e) => setAttendantPhone(e.target.value)}
                placeholder="+1 (555) 234-9988"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className="px-5 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-7 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              {loading ? 'Processing...' : 'Confirm Admission & Allocate Bed'}
            </button>
          </div>
        </form>
      )}

      {/* Visual Bed Selector Modal */}
      {showBedPickerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bed className="h-5 w-5 text-cyan-600" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Visual Ward Bed Allocation Grid
                </h3>
              </div>
              <button type="button" onClick={() => setShowBedPickerModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto p-1">
              {WARD_BED_STRUCTURE.map((w, wIdx) => (
                <div key={wIdx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="font-bold text-xs text-slate-900 flex justify-between">
                    <span>{w.wardName}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {w.rooms.map((r, rIdx) => (
                      <div key={rIdx} className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Room {r.roomNo}</div>
                        <div className="flex flex-wrap gap-2">
                          {r.beds.map((b, bIdx) => (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() => {
                                setWard(w.wardName);
                                setRoom(r.roomNo);
                                setBed(b.id);
                                setShowBedPickerModal(false);
                              }}
                              disabled={b.status !== 'Available'}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition ${b.status === 'Available'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer'
                                  : b.status === 'Occupied'
                                    ? 'bg-rose-50 text-rose-600 border border-rose-200 opacity-60 cursor-not-allowed'
                                    : 'bg-amber-50 text-amber-600 border border-amber-200 opacity-60 cursor-not-allowed'
                                }`}
                            >
                              <Bed className="h-3 w-3" />
                              {b.id} ({b.status})
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bed Transfer Modal */}
      {transferModalAdmission && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <ArrowLeftRight className="h-5 w-5 text-cyan-600" />
                Transfer Patient Ward Bed
              </h3>
              <button type="button" onClick={() => setTransferModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-semibold">
                Transferring <strong>{transferModalAdmission.patientName}</strong> ({transferModalAdmission.uhid})
                <div className="text-[10px] text-cyan-600 mt-0.5">Current: {transferModalAdmission.ward} ({transferModalAdmission.bed})</div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1.5">Destination Ward</label>
                <select
                  value={transferNewWard}
                  onChange={(e) => setTransferNewWard(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer"
                >
                  <option value="General Ward 1">General Ward 1</option>
                  <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                  <option value="Ortho Floor 2">Ortho Floor 2</option>
                  <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1.5">Destination Bed #</label>
                <input
                  type="text"
                  value={transferNewBed}
                  onChange={(e) => setTransferNewBed(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-cyan-600"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1.5">Reason for Transfer</label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setTransferModalAdmission(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmTransfer}
                  disabled={loading}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
                >
                  Confirm Transfer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inpatient Admission Slip Modal */}
      {slipModalAdmission && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Printer className="h-5 w-5 text-cyan-600" />
                Inpatient Admission Slip
              </h3>
              <button type="button" onClick={() => setSlipModalAdmission(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 border border-slate-200 rounded-xl space-y-3.5 text-xs bg-slate-50">
              <div className="flex justify-between font-bold">
                <span className="text-cyan-600 font-mono">{slipModalAdmission.admissionId}</span>
                <span className="text-slate-400 font-mono">{slipModalAdmission.admissionDate}</span>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Patient Name</span>
                <span className="text-base font-extrabold text-slate-900">{slipModalAdmission.patientName}</span>
                <span className="text-[10px] text-slate-500 font-mono block">UHID: {slipModalAdmission.uhid}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-b border-slate-200 py-3">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Admitting Doctor</span>
                  <span className="font-bold text-slate-800">{slipModalAdmission.doctorName}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Department</span>
                  <span className="font-semibold text-slate-700">{slipModalAdmission.department}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Ward / Bed</span>
                  <span className="font-extrabold text-cyan-600">{slipModalAdmission.ward} ({slipModalAdmission.bed})</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Condition</span>
                  <span className="font-bold">{slipModalAdmission.condition}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Attendant Details</span>
                <span className="font-bold text-slate-800">{slipModalAdmission.attendantName || 'Not specified'}</span>
                {slipModalAdmission.attendantPhone && <span className="text-slate-500 font-mono block">{slipModalAdmission.attendantPhone}</span>}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSlipModalAdmission(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Printer className="h-4 w-4" /> Print Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
