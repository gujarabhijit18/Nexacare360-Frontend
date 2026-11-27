import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Pill,
  FlaskConical,
  FileText,
  Calendar,
  HeartPulse,
  Droplets,
  AlertTriangle,
  ShieldCheck,
  Phone,
  User,
  Thermometer,
  Wind,
  ChevronRight,
  Clock,
  Stethoscope,
  Building2,
  CalendarPlus,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { getInitials } from '../services/patientPortalApi';
import { PatientPageHeader, SkeletonCard, StatusBadge } from '../components';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { patientCard, patientSectionHeader, patientCardHover } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PatientHealthSummaryPage() {
  const {
    patient,
    records,
    prescriptions,
    labReports,
    appointments,
    selectedHospital,
    latestVital,
    isLoading,
    isRefreshing,
    refreshPortalData,
  } = usePatientPortal();
  const navigate = useNavigate();

  const recentDiagnoses = useMemo(
    () => [...records].sort((a, b) => b.visitDate.localeCompare(a.visitDate)).slice(0, 5),
    [records]
  );
  const activeMeds = useMemo(
    () => [...prescriptions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    [prescriptions]
  );
  const pendingLabs = useMemo(
    () => labReports.filter((r) => r.status === 'Pending').length,
    [labReports]
  );

  const vitalCards = useMemo(
    () => [
      {
        label: 'Blood Pressure',
        value: latestVital?.bloodPressure || patient.bloodPressure || '—',
        icon: HeartPulse,
        color: 'text-rose-600 bg-rose-50 border-rose-100',
        hint: 'Target: <120/80',
      },
      {
        label: 'Pulse Rate',
        value: latestVital?.pulseRate || '—',
        icon: Activity,
        color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
        hint: 'Target: 60-100 bpm',
      },
      {
        label: 'Temperature',
        value: latestVital?.temperature || '—',
        icon: Thermometer,
        color: 'text-amber-600 bg-amber-50 border-amber-100',
        hint: 'Target: 98.6°F',
      },
      {
        label: 'SpO₂ / Weight',
        value: latestVital?.oxygenSaturation || patient.weight || '—',
        icon: Wind,
        color: 'text-cyan-600 bg-cyan-50 border-cyan-100',
        hint: 'Target: 95-100%',
      },
    ],
    [latestVital, patient.bloodPressure, patient.weight]
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-slate-200/80 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      title: 'Recorded Visits',
      value: records.length,
      hint: 'Complete clinical history',
      icon: FileText,
      accent: 'bg-violet-50 text-violet-600 border-violet-100/80',
      to: '/patient/records',
    },
    {
      title: 'Active Prescriptions',
      value: prescriptions.length,
      hint: 'Ongoing medications',
      icon: Pill,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100/80',
      to: '/patient/prescriptions',
    },
    {
      title: 'Lab Diagnostics',
      value: labReports.length,
      hint: `${pendingLabs} test${pendingLabs === 1 ? '' : 's'} pending`,
      icon: FlaskConical,
      accent: 'bg-amber-50 text-amber-600 border-amber-100/80',
      to: '/patient/lab-reports',
    },
    {
      title: 'Appointments',
      value: appointments.length,
      hint: 'Doctor consultations',
      icon: Calendar,
      accent: 'bg-blue-50 text-blue-600 border-blue-100/80',
      to: '/patient/appointments',
    },
  ];

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Health Summary & Clinical Snapshot"
        subtitle={`${patient.fullName} · UHID ${patient.uhid} · ${selectedHospital?.name ?? 'Registered Hospital'}`}
        badge="Live Medical Overview"
        action={
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              onClick={() => navigate('/patient/appointments')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20"
            >
              <CalendarPlus size={14} className="mr-1.5" />
              Book Appointment
            </Button>
          </div>
        }
      />

      {/* Patient Clinical Profile Hero Card */}
      <div className={`${patientCard} p-5 sm:p-6 bg-gradient-to-br from-white via-slate-50/40 to-indigo-50/20`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            {patient.photoUrl ? (
              <img
                src={patient.photoUrl}
                alt={patient.fullName}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
              />
            ) : (
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-500 text-white flex items-center justify-center font-extrabold text-xl sm:text-2xl shrink-0 shadow-md shadow-indigo-500/20">
                {getInitials(patient.fullName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                  {patient.fullName}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-700 uppercase tracking-wide inline-flex items-center gap-1">
                  <ShieldCheck size={12} />
                  Verified
                </span>
              </div>

              <p className="text-xs text-slate-500 font-mono">
                UHID: <span className="font-bold text-slate-700">{patient.uhid}</span>
                {patient.patientId && <span> · Code: {patient.patientId}</span>}
                {patient.relationship && (
                  <span className="text-indigo-600 font-semibold"> ({patient.relationship})</span>
                )}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200/60 text-slate-700">
                  {patient.age > 0 ? `${patient.age} Yrs` : 'Age: —'} · {patient.gender || '—'}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 inline-flex items-center gap-1">
                  <Droplets size={12} />
                  Blood: {patient.bloodGroup || '—'}
                </span>
                {patient.phone && (
                  <span className="px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 inline-flex items-center gap-1">
                    <Phone size={12} />
                    {patient.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Vitals Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full lg:w-auto">
            {vitalCards.map((v) => (
              <div
                key={v.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-3 text-center min-w-[100px] shadow-xs"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {v.label}
                  </span>
                  <div
                    className={`h-5 w-5 rounded-md flex items-center justify-center border text-[10px] ${v.color}`}
                  >
                    <v.icon size={11} />
                  </div>
                </div>
                <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 truncate">
                  {v.value}
                </p>
                <p className="text-[9px] text-slate-400 mt-0.5">{v.hint}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Clinical alerts / Allergies & Chronic conditions */}
        {(patient.allergies || patient.chronicDiseases || patient.diagnosis) && (
          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 flex gap-2.5">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Known Allergies
                </p>
                <p className="mt-1 font-semibold text-slate-800 break-words">
                  {patient.allergies || 'No known drug or food allergies'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-3.5 flex gap-2.5">
              <HeartPulse size={16} className="text-indigo-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">
                  Chronic Conditions
                </p>
                <p className="mt-1 font-semibold text-slate-800 break-words">
                  {patient.chronicDiseases || 'None recorded'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 flex gap-2.5">
              <Stethoscope size={16} className="text-emerald-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Primary Diagnosis
                </p>
                <p className="mt-1 font-semibold text-slate-800 break-words">
                  {patient.diagnosis || 'Routine healthcare checkup'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {stats.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => navigate(s.to)}
            className={`p-4 sm:p-5 flex items-center gap-3.5 text-left ${patientCardHover} cursor-pointer group`}
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl border shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${s.accent}`}
            >
              <s.icon size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                {s.title}
              </p>
              <p className="text-2xl font-black text-slate-900 leading-tight mt-0.5">{s.value}</p>
              <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{s.hint}</p>
            </div>
            <ChevronRight
              size={16}
              className="text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0"
            />
          </button>
        ))}
      </div>

      {/* Split view: Recent Diagnoses & Current Medications */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Recent Diagnoses */}
        <div className={`${patientCard} overflow-hidden shadow-xs border-slate-200/80`}>
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100">
                <Activity size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Recent Medical Visits</p>
                <p className="text-[11px] text-slate-400">
                  Latest {recentDiagnoses.length} recorded consultation{recentDiagnoses.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/records')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>

          {recentDiagnoses.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-400">
              No previous visit history recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentDiagnoses.map((r) => (
                <li
                  key={r.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{r.diagnosis}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Dr. {r.doctor} · <span className="font-mono text-slate-400">#{r.id}</span>
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg shrink-0 self-start sm:self-center">
                    {formatDate(r.visitDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Current Medications */}
        <div className={`${patientCard} overflow-hidden shadow-xs border-slate-200/80`}>
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <Pill size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Current Medications</p>
                <p className="text-[11px] text-slate-400">From active doctor prescriptions</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/prescriptions')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>

          {activeMeds.length === 0 ? (
            <p className="px-5 py-10 text-center text-xs text-slate-400">
              No prescriptions on file for this patient.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeMeds.flatMap((rx) =>
                rx.medicines.slice(0, 2).map((m, i) => (
                  <li
                    key={`${rx.id}-${i}`}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                        {m.medicine}
                        <span className="font-normal text-slate-500 text-xs">({m.dosage})</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {rx.doctor} · {rx.department} · {formatDate(rx.date)}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md shrink-0 self-start sm:self-center">
                      Rx #{rx.id}
                    </span>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      </div>
    </ResponsiveLayout>
  );
}
