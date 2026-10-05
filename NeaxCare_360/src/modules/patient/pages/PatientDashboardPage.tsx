import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Pill,
  FlaskConical,
  FileText,
  Bell,
  User,
  HeartPulse,
  Shield,
  Phone,
  AlertTriangle,
  ChevronRight,
  Droplets,
  CalendarPlus,
  Settings,
  Hospital,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, StatusBadge, SkeletonCard } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { patientCard, patientCardHover, patientSectionHeader } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function PatientDashboardPage() {
  const {
    patient,
    records,
    labReports,
    prescriptions,
    notifications,
    dashboardStats,
    unreadCount,
    isLoading,
    hospitals,
    hospitalsLinkedToPhone,
  } = usePatientPortal();
  const navigate = useNavigate();

  const latestPrescriptions = useMemo(
    () => [...prescriptions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    [prescriptions]
  );

  const pendingLabs = useMemo(
    () => labReports.filter((r) => r.status === 'Pending').slice(0, 3),
    [labReports]
  );

  const readyLabs = useMemo(
    () =>
      labReports
        .filter((r) => r.status === 'Completed')
        .sort((a, b) => (b.reportDate || b.collectionDate).localeCompare(a.reportDate || a.collectionDate))
        .slice(0, 3),
    [labReports]
  );

  const recentRecords = useMemo(
    () => [...records].sort((a, b) => b.visitDate.localeCompare(a.visitDate)).slice(0, 3),
    [records]
  );

  const unreadNotifications = useMemo(
    () =>
      notifications
        .filter((n) => !n.read)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 4),
    [notifications]
  );

  const healthStats = [
    {
      title: 'Active Prescriptions',
      value: dashboardStats.activePrescriptions,
      hint: 'Current medications',
      icon: Pill,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      to: '/patient/prescriptions',
    },
    {
      title: 'Pending Lab Reports',
      value: dashboardStats.pendingLabReports,
      hint: 'Awaiting results',
      icon: FlaskConical,
      accent: 'bg-amber-50 text-amber-600 border-amber-100',
      to: '/patient/lab-reports',
    },
    {
      title: 'Medical Records',
      value: dashboardStats.medicalRecords,
      hint: 'Visit history',
      icon: FileText,
      accent: 'bg-violet-50 text-violet-600 border-violet-100',
      to: '/patient/records',
    },
    {
      title: 'Unread Alerts',
      value: unreadCount,
      hint: 'Notifications',
      icon: Bell,
      accent: 'bg-rose-50 text-rose-600 border-rose-100',
      to: '/patient/notifications',
    },
  ];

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

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Health Dashboard"
        subtitle="Your personal health overview — records, medicines, labs & alerts"
        action={
          <>
            <RefreshButton />
            <Button
              variant="outline"
              className="border-neutral-200 bg-white"
              onClick={() => navigate('/patient/profile')}
            >
              <User size={14} /> Profile
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              onClick={() => navigate('/patient/appointments')}
            >
              <CalendarPlus size={14} /> Appointments
            </Button>
          </>
        }
      />

      {/* Patient identity + health snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${patientCard} p-5 lg:col-span-1`}>
          <div className="flex items-center gap-4">
            {patient.photoUrl ? (
              <img
                src={patient.photoUrl}
                alt={patient.fullName}
                className="h-16 w-16 rounded-2xl object-cover border border-neutral-200"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-lg">
                {patient.firstName[0]}
                {patient.lastName[0]}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">Welcome back</p>
              <h2 className="text-lg font-bold text-neutral-900 truncate">{patient.fullName}</h2>
              <p className="text-xs font-mono text-neutral-500 mt-0.5">{patient.patientId}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-neutral-50 border border-neutral-100 p-3">
              <p className="text-[10px] font-bold uppercase text-neutral-400">Age / Gender</p>
              <p className="font-semibold text-neutral-800 mt-1">
                {patient.age} yrs · {patient.gender}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-100 p-3">
              <p className="text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1">
                <Droplets size={10} /> Blood Group
              </p>
              <p className="font-bold text-rose-700 mt-1 text-base">{patient.bloodGroup}</p>
            </div>
          </div>
        </div>

        <div className={`${patientCard} p-5 lg:col-span-2`}>
          <div className="flex items-center gap-2 mb-4">
            <HeartPulse size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-neutral-900">Health Snapshot</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700 flex items-center gap-1">
                <AlertTriangle size={11} /> Allergies
              </p>
              <p className="text-sm font-semibold text-neutral-800 mt-1.5 break-words [overflow-wrap:anywhere]">{patient.allergies || 'None recorded'}</p>
            </div>
            <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700">Chronic Conditions</p>
              <p className="text-sm font-semibold text-neutral-800 mt-1.5 break-words [overflow-wrap:anywhere]">
                {patient.chronicDiseases || 'None recorded'}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 flex items-center gap-1">
                <Pill size={11} /> Current Medications
              </p>
              <p className="text-sm font-semibold text-neutral-800 mt-1.5 break-words [overflow-wrap:anywhere]">
                {patient.currentMedications || 'None recorded'}
              </p>
            </div>
            <div className="rounded-xl border border-cyan-100 bg-cyan-50/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-700 flex items-center gap-1">
                <Shield size={11} /> Insurance
              </p>
              <p className="text-sm font-semibold text-neutral-800 mt-1.5">
                {patient.insuranceProvider || '—'}
              </p>
              <p className="text-[11px] font-mono text-neutral-500 mt-0.5">{patient.insuranceNumber}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-neutral-600 break-words [overflow-wrap:anywhere]">
            <span className="flex items-start gap-1 min-w-0">
              <Phone size={12} className="text-neutral-400 shrink-0 mt-0.5" />
              <span>
                Emergency: {patient.emergencyContactName} ({patient.emergencyContactRelationship}) ·{' '}
                {patient.emergencyContactPhone}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Health module stats (not appointment stats) */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3">
        {healthStats.map(({ title, value, hint, icon: Icon, accent, to }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(to)}
            className={`p-5 text-left ${patientCardHover}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-neutral-500">{title}</p>
                <h3 className="mt-2 text-2xl font-bold text-neutral-900">{value}</h3>
                <p className="text-[11px] mt-1 text-neutral-500">{hint}</p>
              </div>
              <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}>
                <Icon size={18} />
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Prescriptions */}
        <section className={`${patientCard} p-5`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Pill size={16} className="text-emerald-600" />
              <h3 className="text-sm font-bold text-neutral-900">Latest Prescriptions</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/prescriptions')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={14} />
            </button>
          </div>
          {latestPrescriptions.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6 text-center">No prescriptions yet.</p>
          ) : (
            <ul className="space-y-3">
              {latestPrescriptions.map((rx) => (
                <li key={rx.id} className="rounded-xl border border-neutral-100 bg-neutral-50/80 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-900">{rx.doctor}</p>
                      <p className="text-xs text-indigo-600 mt-0.5">{rx.department}</p>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        {rx.date} · {rx.medicines.length} medicine{rx.medicines.length === 1 ? '' : 's'}
                      </p>
                      <p className="text-xs text-neutral-600 mt-1.5 truncate">
                        {rx.medicines.map((m) => m.medicine).join(', ')}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-400 shrink-0">{rx.id}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Lab reports */}
        <section className={`${patientCard} p-5`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FlaskConical size={16} className="text-amber-600" />
              <h3 className="text-sm font-bold text-neutral-900">Lab Reports</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/lab-reports')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={14} />
            </button>
          </div>
          {pendingLabs.length > 0 && (
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-amber-600 mb-2">Pending</p>
              <ul className="space-y-2">
                {pendingLabs.map((lab) => (
                  <li
                    key={lab.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-100 bg-amber-50/50 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">{lab.testName}</p>
                      <p className="text-[11px] text-neutral-500">{lab.collectionDate} · {lab.doctor}</p>
                    </div>
                    <StatusBadge status={lab.status} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-600 mb-2">Ready</p>
            {readyLabs.length === 0 ? (
              <p className="text-sm text-neutral-500 py-2">No completed reports yet.</p>
            ) : (
              <ul className="space-y-2">
                {readyLabs.map((lab) => (
                  <li
                    key={lab.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-neutral-100 bg-neutral-50/80 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">{lab.testName}</p>
                      <p className="text-[11px] text-neutral-500">
                        {lab.reportDate || lab.collectionDate} · {lab.resultSummary}
                      </p>
                    </div>
                    <StatusBadge status={lab.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Medical records */}
        <section className={`${patientCard} p-5`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-violet-600" />
              <h3 className="text-sm font-bold text-neutral-900">Recent Medical Records</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/records')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={14} />
            </button>
          </div>
          {recentRecords.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6 text-center">No records yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentRecords.map((rec) => (
                <li key={rec.id} className="rounded-xl border border-neutral-100 bg-neutral-50/80 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-neutral-900">{rec.diagnosis}</p>
                      <p className="text-xs text-indigo-600 mt-0.5">{rec.doctor}</p>
                      <p className="text-[11px] text-neutral-500 mt-1">{rec.visitDate}</p>
                      <p className="text-xs text-neutral-600 mt-1.5 line-clamp-2">{rec.treatment}</p>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-400 shrink-0">{rec.id}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Alerts */}
        <section className={`${patientCard} p-5`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-rose-600" />
              <h3 className="text-sm font-bold text-neutral-900">Unread Alerts</h3>
              {unreadCount > 0 && (
                <span className="h-5 min-w-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/notifications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5"
            >
              View all <ChevronRight size={14} />
            </button>
          </div>
          {unreadNotifications.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6 text-center">You&apos;re all caught up.</p>
          ) : (
            <ul className="space-y-3">
              {unreadNotifications.map((n) => (
                <li key={n.id} className="rounded-xl border border-rose-100 bg-rose-50/40 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-rose-600">{n.category}</p>
                      <p className="text-sm font-bold text-neutral-900 mt-0.5">{n.title}</p>
                      <p className="text-xs text-neutral-600 mt-1 line-clamp-2">{n.description}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Module shortcuts */}
      <section className={`${patientCard} p-5`}>
        <h3 className="text-sm font-bold text-neutral-900 mb-3">Explore Your Health Hub</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Prescriptions', icon: Pill, to: '/patient/prescriptions', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
            { label: 'Lab Reports', icon: FlaskConical, to: '/patient/lab-reports', color: 'bg-amber-50 text-amber-700 border-amber-100' },
            { label: 'Medical Records', icon: FileText, to: '/patient/records', color: 'bg-violet-50 text-violet-700 border-violet-100' },
            { label: 'Notifications', icon: Bell, to: '/patient/notifications', color: 'bg-rose-50 text-rose-700 border-rose-100' },
            { label: 'My Profile', icon: User, to: '/patient/profile', color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
            { label: 'Settings', icon: Settings, to: '/patient/settings', color: 'bg-neutral-50 text-neutral-700 border-neutral-200' },
          ].map(({ label, icon: Icon, to, color }) => (
            <button
              key={label}
              type="button"
              onClick={() => navigate(to)}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all hover:shadow-sm ${color}`}
            >
              <Icon size={20} />
              <span className="text-xs font-semibold text-center">{label}</span>
            </button>
          ))}
        </div>
      </section>
    </ResponsiveLayout>
  );
}
