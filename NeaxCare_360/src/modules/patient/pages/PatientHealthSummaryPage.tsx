import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Pill, FlaskConical, FileText, Calendar, HeartPulse, Droplets, AlertTriangle } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, SkeletonCard } from '../components';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { patientCard, patientSectionHeader } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PatientHealthSummaryPage() {
  const { patient, records, prescriptions, labReports, appointments, selectedHospital, isLoading } = usePatientPortal();
  const navigate = useNavigate();

  const recentDiagnoses = useMemo(
    () => [...records].sort((a, b) => b.visitDate.localeCompare(a.visitDate)).slice(0, 5),
    [records]
  );
  const activeMeds = useMemo(
    () => [...prescriptions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    [prescriptions]
  );
  const pendingLabs = useMemo(
    () => labReports.filter((r) => r.status === 'Pending').length,
    [labReports]
  );

  // Deterministic demo vitals derived from patient id so each patient sees own stable values
  const vitals = useMemo(() => {
    const seed = patient.patientId.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
    return {
      bp: `${110 + (seed % 20)}/${70 + (seed % 15)} mmHg`,
      sugar: `${92 + (seed % 40)} mg/dL`,
      bmi: (21 + ((seed % 60) / 10)).toFixed(1),
      pulse: `${68 + (seed % 22)} bpm`,
    };
  }, [patient.patientId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-neutral-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    { title: 'Total Visits', value: records.length, hint: 'Recorded visits', icon: FileText, accent: 'bg-violet-50 text-violet-600 border-violet-100', to: '/patient/records' },
    { title: 'Active Prescriptions', value: prescriptions.length, hint: 'Medication plans', icon: Pill, accent: 'bg-emerald-50 text-emerald-600 border-emerald-100', to: '/patient/prescriptions' },
    { title: 'Lab Tests', value: labReports.length, hint: `${pendingLabs} pending`, icon: FlaskConical, accent: 'bg-amber-50 text-amber-600 border-amber-100', to: '/patient/lab-reports' },
    { title: 'Appointments', value: appointments.length, hint: 'Booked visits', icon: Calendar, accent: 'bg-blue-50 text-blue-600 border-blue-100', to: '/patient/appointments' },
  ];

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Health Summary"
        subtitle={`${patient.fullName} (${patient.uhid}) · ${selectedHospital?.name ?? 'Your Hospital'} — complete health snapshot`}
        action={<RefreshButton />}
      />

      {/* Patient snapshot */}
      <div className={`${patientCard} p-4 sm:p-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {patient.photoUrl ? (
            <img src={patient.photoUrl} alt={patient.fullName} className="h-16 w-16 rounded-2xl object-cover border border-neutral-200 shrink-0" />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-xl shrink-0">
              {patient.firstName?.[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold text-neutral-900 truncate">{patient.fullName}</p>
            <p className="text-xs text-neutral-500 font-mono">{patient.patientId} · UHID {patient.uhid} · {patient.relationship}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700">{patient.age} Years · {patient.gender}</span>
              <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-100 text-rose-700 inline-flex items-center gap-1"><Droplets size={11} />{patient.bloodGroup}</span>
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700">{patient.phone ? `+91 ${patient.phone}` : 'No phone'}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full sm:w-auto">
            {[
              ['Blood Pressure', vitals.bp],
              ['Blood Sugar', vitals.sugar],
              ['BMI', vitals.bmi],
              ['Pulse', vitals.pulse],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2 text-center min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">{k}</p>
                <p className="mt-0.5 text-sm font-extrabold text-neutral-900">{v}</p>
              </div>
            ))}
          </div>
        </div>
        {(patient.allergies || patient.chronicDiseases) && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3 flex gap-2">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">Allergies</p>
                <p className="mt-0.5 font-medium text-neutral-800">{patient.allergies || 'None recorded'}</p>
              </div>
            </div>
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 flex gap-2">
              <HeartPulse size={16} className="text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-700">Chronic Conditions</p>
                <p className="mt-0.5 font-medium text-neutral-800">{patient.chronicDiseases || 'None recorded'}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s) => (
          <button key={s.title} type="button" onClick={() => navigate(s.to)} className={`${patientCard} p-4 flex items-center gap-3 text-left hover:shadow-md transition-shadow`}>
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${s.accent}`}>
              <s.icon size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">{s.title}</p>
              <p className="text-xl font-extrabold text-neutral-900 leading-tight">{s.value}</p>
              <p className="text-[11px] text-neutral-500">{s.hint}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Recent diagnoses */}
        <div className={`${patientCard} overflow-hidden`}>
          <div className={`${patientSectionHeader} border-b border-neutral-200 bg-neutral-50/80 px-4 py-3`}>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <Activity size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-900">Recent Diagnoses</p>
                <p className="text-[11px] text-neutral-500">Latest {recentDiagnoses.length} visit{recentDiagnoses.length === 1 ? '' : 's'}</p>
              </div>
            </div>
            <button type="button" onClick={() => navigate('/patient/records')} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">View all</button>
          </div>
          {recentDiagnoses.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">No visit history for this patient yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {recentDiagnoses.map((r) => (
                <li key={r.id} className="px-4 py-3 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900 truncate">{r.diagnosis}</p>
                    <p className="text-[11px] text-neutral-500 break-words">{r.doctor} · {formatDate(r.visitDate)} · <span className="font-mono">{r.id}</span></p>
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-500 sm:shrink-0">{formatDate(r.visitDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Active medications */}
        <div className={`${patientCard} overflow-hidden`}>
          <div className={`${patientSectionHeader} border-b border-neutral-200 bg-neutral-50/80 px-4 py-3`}>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Pill size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-900">Current Medications</p>
                <p className="text-[11px] text-neutral-500">From latest prescriptions</p>
              </div>
            </div>
            <button type="button" onClick={() => navigate('/patient/prescriptions')} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">View all</button>
          </div>
          {activeMeds.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">No prescriptions for this patient yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {activeMeds.flatMap((rx) => rx.medicines.slice(0, 2).map((m, i) => (
                <li key={`${rx.id}-${i}`} className="px-4 py-3 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900 break-words">{m.medicine} <span className="font-medium text-neutral-500">· {m.dosage}</span></p>
                    <p className="text-[11px] text-neutral-500 break-words">{rx.doctor} · {rx.department} · {formatDate(rx.date)}</p>
                  </div>
                  <span className="text-[11px] font-mono text-neutral-500 sm:shrink-0 break-all">{rx.id}</span>
                </li>
              )))}
            </ul>
          )}
        </div>
      </div>
    </ResponsiveLayout>
  );
}
