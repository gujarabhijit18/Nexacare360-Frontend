import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Droplets,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Pill,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  User,
  Users,
  Wind,
} from 'lucide-react';
import {
  clearApiCache,
  clearApiTokens,
  getApiAccessToken,
  hasApiAccessToken,
} from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  EmptyDataState,
  InlineRefreshing,
  QueryErrorState,
} from '@/shared/performance';
import { PatientPageHeader, SkeletonCard, StatusBadge } from '../components';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  decodeJwtPayload,
  formatCurrencyINR,
  formatDisplayDate,
  formatDisplayDateTime,
  getInitials,
  normalizePatientStatusBadge,
  normalizeRoleToken,
} from '../services/patientPortalApi';
import { patientCard, patientCardHover, patientSectionHeader } from '../styles';
import type { PatientProfile, PatientVitalItem } from '../types';

function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-neutral-200 animate-pulse" />
          <div className="h-4 w-72 rounded bg-neutral-200/80 animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-28 rounded-xl bg-neutral-200 animate-pulse" />
          <div className="h-10 w-32 rounded-xl bg-neutral-200 animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${patientCard} p-5 lg:col-span-4 h-64 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 lg:col-span-8 h-64 animate-pulse bg-white`} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`${patientCard} p-5 h-60 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 h-60 animate-pulse bg-white`} />
      </div>
    </div>
  );
}

function SecurityBlockedCard({
  icon: Icon,
  iconClass,
  title,
  message,
  children,
}: {
  icon: typeof Lock;
  iconClass: string;
  title: string;
  message: string;
  children: React.ReactNode;
}) {
  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className={`${patientCard} p-8 text-center max-w-lg mx-auto my-8`}>
        <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${iconClass}`}>
          <Icon size={24} />
        </div>
        <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
        <p className="mt-2 text-sm text-neutral-600">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>
      </div>
    </ResponsiveLayout>
  );
}

function PatientIdentityCard({
  patient,
  familyCount,
  onOpenProfile,
}: {
  patient: PatientProfile;
  familyCount: number;
  onOpenProfile: () => void;
}) {
  const locationText = [patient.address, patient.city, patient.state].filter(Boolean).join(', ');
  const patientCode = patient.uhid || (patient.numericId ? `PAT-${patient.numericId}` : '—');

  return (
    <section className={`${patientCard} p-5 sm:p-6 lg:col-span-4 flex flex-col justify-between bg-white shadow-xs border-slate-200/90`}>
      <div>
        <div className="flex items-start gap-4">
          {patient.photoUrl ? (
            <img
              src={patient.photoUrl}
              alt={patient.fullName}
              className="h-16 w-16 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white flex items-center justify-center font-extrabold text-xl shrink-0 shadow-md shadow-indigo-600/20">
              {getInitials(patient.fullName)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={normalizePatientStatusBadge(patient.status)} />
              {patient.conditionStatus && (
                <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                  {patient.conditionStatus}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-black text-slate-900 tracking-tight truncate">{patient.fullName || 'Patient'}</h2>
            <p className="text-xs font-mono font-medium text-slate-600">
              UHID: <span className="text-slate-900 font-extrabold">{patientCode}</span>
              {patient.numericId ? ` · #${patient.numericId}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Age / Gender</p>
            <p className="font-bold text-slate-900 mt-1">
              {patient.age > 0 ? `${patient.age} yrs` : '—'} · {patient.gender || '—'}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1">
              <Droplets size={11} /> Blood Group
            </p>
            <p className="font-black text-rose-900 mt-1 text-base">{patient.bloodGroup || '—'}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-700">
          {patient.phone && (
            <div className="flex items-center gap-2 min-w-0">
              <Phone size={13} className="text-indigo-500 shrink-0" />
              <span className="truncate font-semibold text-slate-900">{patient.phone}</span>
            </div>
          )}
          {patient.email && (
            <div className="flex items-center gap-2 min-w-0">
              <Mail size={13} className="text-indigo-500 shrink-0" />
              <span className="truncate text-slate-700 font-medium">{patient.email}</span>
            </div>
          )}
          {locationText && (
            <div className="flex items-start gap-2 min-w-0">
              <MapPin size={13} className="text-indigo-500 shrink-0 mt-0.5" />
              <span className="break-words [overflow-wrap:anywhere] text-slate-700 font-medium">{locationText}</span>
            </div>
          )}
          {patient.bedLabel && (
            <div className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/90 px-3 py-2 text-[11px] font-bold text-indigo-900">
              Admitted Ward/Bed: {patient.bedLabel}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-slate-600 min-w-0">
          <Users size={13} className="text-indigo-600 shrink-0" />
          <span className="truncate font-medium">
            {familyCount
              ? `${familyCount} linked family member${familyCount === 1 ? '' : 's'}`
              : 'Primary patient profile'}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenProfile}
          className="font-bold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer text-xs"
        >
          View Full Profile →
        </button>
      </div>
    </section>
  );
}

function VitalsAndSnapshotCard({
  patient,
  latestVital,
}: {
  patient: PatientProfile;
  latestVital: PatientVitalItem | null;
}) {
  const bpDisplay =
    latestVital?.bloodPressure && latestVital.bloodPressure !== '—'
      ? latestVital.bloodPressure
      : patient.bloodPressure || '—';

  const vitalsTiles = [
    { label: 'Blood Pressure', value: bpDisplay, icon: HeartPulse, color: 'text-rose-600 bg-rose-50 border-rose-200/90' },
    { label: 'Pulse Rate', value: latestVital?.pulseRate || '—', icon: Activity, color: 'text-indigo-600 bg-indigo-50 border-indigo-200/90' },
    { label: 'Temperature', value: latestVital?.temperature || '—', icon: Thermometer, color: 'text-amber-600 bg-amber-50 border-amber-200/90' },
    {
      label: 'SpO₂ / Weight',
      value:
        latestVital?.oxygenSaturation && latestVital.oxygenSaturation !== '—'
          ? latestVital.oxygenSaturation
          : patient.weight || '—',
      icon: Wind,
      color: 'text-cyan-600 bg-cyan-50 border-cyan-200/90',
    },
  ];

  return (
    <section className={`${patientCard} p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between space-y-5 bg-white shadow-xs border-slate-200/90`}>
      <div>
        <div className={patientSectionHeader + ' mb-3'}>
          <div className="flex items-center gap-2">
            <HeartPulse size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Latest Vitals & Clinical Snapshot</h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-600">
            {latestVital?.recordedAt ? `Recorded ${formatDisplayDateTime(latestVital.recordedAt)}` : 'From verified EHR chart'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {vitalsTiles.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-3.5 min-w-0 shadow-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">{label}</span>
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg border shrink-0 ${color}`}>
                  <Icon size={12} />
                </span>
              </div>
              <p className="mt-2 text-sm sm:text-base font-black text-slate-950 truncate">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
            <AlertTriangle size={11} className="text-amber-700" /> Allergies
          </p>
          <p className="text-xs sm:text-sm font-bold text-amber-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.allergies || 'No known allergies on record'}
          </p>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1">
            <Activity size={11} className="text-indigo-700" /> Chronic Conditions
          </p>
          <p className="text-xs sm:text-sm font-bold text-indigo-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.chronicDiseases || 'None recorded'}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1">
            <Stethoscope size={11} className="text-emerald-700" /> Primary Diagnosis / History
          </p>
          <p className="text-xs sm:text-sm font-bold text-emerald-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.diagnosis || patient.medicalHistory || 'Routine healthcare checkup'}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-900 flex items-center gap-1">
            <Shield size={11} className="text-cyan-700" /> Insurance & Emergency
          </p>
          <p className="text-xs sm:text-sm font-bold text-cyan-950 mt-1.5 truncate">
            {patient.insuranceProvider || 'No insurance on file'}
          </p>
          <p className="text-[11px] font-mono font-medium text-cyan-950 mt-0.5 truncate">
            {patient.insuranceNumber
              ? `Policy: ${patient.insuranceNumber}`
              : patient.emergencyContactName || patient.emergencyContactPhone
                ? `Emergency: ${patient.emergencyContactName || 'Contact'} ${patient.emergencyContactPhone ? `· ${patient.emergencyContactPhone}` : ''}`
                : 'Emergency contact not set'}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * PatientDashboardPage renders the authenticated patient's live clinical overview
 * from the unified verified PatientPortalContext bundle.
 */
export function PatientDashboardPage() {
  const navigate = useNavigate();
  const {
    isLoggedIn,
    isGuest,
    isLoading,
    isRefreshing,
    authAccount,
    patient,
    appointments,
    prescriptions,
    labReports,
    records,
    notifications,
    unreadCount,
    latestVital,
    bills,
    documents,
    familyCount,
    selectedHospital,
    syncedAt,
    portalError,
    portalErrorKind,
    refreshPortalData,
    markNotificationRead,
    logout,
  } = usePatientPortal();

  const [markingNotifId, setMarkingNotifId] = useState<string | null>(null);

  const hasValidToken = hasApiAccessToken();
  const accessToken = hasValidToken ? getApiAccessToken() : '';
  const jwtPayload = useMemo(
    () => (accessToken ? decodeJwtPayload(accessToken) : null),
    [accessToken]
  );
  const jwtRole = normalizeRoleToken(
    jwtPayload?.role_name ?? jwtPayload?.role ?? jwtPayload?.user_type
  );
  const isTokenRoleBlocked = Boolean(jwtRole && jwtRole !== 'patient');

  useEffect(() => {
    if (isLoading) return;
    if (!isLoggedIn || isGuest || !hasValidToken) {
      clearApiTokens();
      navigate('/patient/login', { replace: true });
    }
  }, [isLoading, isLoggedIn, isGuest, hasValidToken, navigate]);

  const handleManualRefresh = useCallback(async () => {
    await refreshPortalData();
  }, [refreshPortalData]);

  const handleMarkNotificationRead = useCallback(
    async (notifId: string) => {
      try {
        setMarkingNotifId(notifId);
        await markNotificationRead(notifId);
      } catch (err) {
        console.error('Failed to mark notification read:', err);
      } finally {
        setMarkingNotifId(null);
      }
    },
    [markNotificationRead]
  );

  const handleSecureSignOut = useCallback(() => {
    clearApiTokens();
    clearApiCache();
    logout();
  }, [logout]);

  const billingSummary = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let pendingCount = 0;
    for (const bill of bills) {
      totalBilled += Number(bill.amount) || 0;
      totalPaid += Number(bill.paid) || 0;
      if (bill.status !== 'Paid' && bill.amount > bill.paid) {
        pendingCount += 1;
      }
    }
    return {
      totalBilled,
      totalPaid,
      outstandingDue: Math.max(0, totalBilled - totalPaid),
      totalBills: bills.length,
      pendingCount,
    };
  }, [bills]);

  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
        .sort(
          (a, b) =>
            (a.sortTimestamp || Number.MAX_SAFE_INTEGER) -
            (b.sortTimestamp || Number.MAX_SAFE_INTEGER)
        ),
    [appointments]
  );

  if (isLoading) return <DashboardLoadingSkeleton />;

  if (!isLoggedIn || isGuest || !hasValidToken) {
    return (
      <SecurityBlockedCard
        icon={Lock}
        iconClass="bg-indigo-50 text-indigo-600"
        title="Authentication Required"
        message="Please sign in with your verified patient credentials to view your live health dashboard."
      >
        <Button
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={() => navigate('/patient/login', { replace: true })}
        >
          Go to Patient Login
        </Button>
      </SecurityBlockedCard>
    );
  }

  if (isTokenRoleBlocked) {
    return (
      <SecurityBlockedCard
        icon={ShieldAlert}
        iconClass="bg-rose-50 text-rose-600"
        title="Access Restricted"
        message="This portal is restricted to verified patient accounts. Please sign out and sign in with your patient credentials."
      >
        <Button variant="destructive" onClick={handleSecureSignOut}>
          <LogOut size={15} /> Sign Out Securely
        </Button>
      </SecurityBlockedCard>
    );
  }

  if (portalError) {
    if (portalErrorKind) {
      const errorTitle =
        portalErrorKind === 'OWNERSHIP_MISMATCH'
          ? 'Patient Verification Failed'
          : portalErrorKind === 'FORBIDDEN_ROLE'
            ? 'Access Denied'
            : 'Session Expired';
      return (
        <SecurityBlockedCard
          icon={ShieldAlert}
          iconClass="bg-rose-50 text-rose-600"
          title={errorTitle}
          message={portalError}
        >
          {portalErrorKind === 'OWNERSHIP_MISMATCH' && (
            <Button variant="outline" onClick={() => navigate('/patient/select-patient', { replace: true })}>
              Select Your Profile
            </Button>
          )}
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleSecureSignOut}>
            <LogOut size={15} /> Sign In Again
          </Button>
        </SecurityBlockedCard>
      );
    }

    return (
      <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
        <PatientPageHeader
          title="Health Dashboard"
          subtitle="Live authenticated patient overview"
          action={<RefreshButton onRefresh={handleManualRefresh} isRefreshing={isRefreshing} />}
        />
        <QueryErrorState
          error={new Error(portalError)}
          message="Unable to load your health dashboard"
          onRetry={handleManualRefresh}
        />
      </ResponsiveLayout>
    );
  }

  const hasResolvedProfile = Boolean(patient.numericId || patient.fullName || authAccount?.fullName);
  if (!hasResolvedProfile) {
    return (
      <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
        <PatientPageHeader
          title="Health Dashboard"
          subtitle={`Signed in as ${authAccount?.fullName || 'Patient'}`}
          action={
            <>
              <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isRefreshing} />
              <Button variant="outline" className="border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold" onClick={handleSecureSignOut}>
                <LogOut size={14} /> Sign Out
              </Button>
            </>
          }
        />
        <EmptyDataState
          title="No Patient Chart Linked Yet"
          description={`Your account (${authAccount?.email || authAccount?.phone || 'verified user'}) is authenticated, but no hospital patient profile was returned by the server yet.`}
          actionLabel="Refresh Data"
          onAction={handleManualRefresh}
        />
      </ResponsiveLayout>
    );
  }

  const nextAppointment = upcomingAppointments[0] ?? appointments[0] ?? null;
  const latestPrescriptions = prescriptions.slice(0, 3);
  const pendingLabs = labReports.filter((l) => l.status !== 'Completed').slice(0, 3);
  const completedLabs = labReports.filter((l) => l.status === 'Completed').slice(0, 3);
  const recentRecords = records.slice(0, 3);
  const unreadNotifications = notifications.filter((n) => !n.read).slice(0, 4);
  const displayNotifications = unreadNotifications.length > 0 ? unreadNotifications : notifications.slice(0, 3);
  const latestDoc = documents[0];
  const displayUhid = patient.uhid || (patient.numericId ? `PAT-${patient.numericId}` : '—');

  const healthStats = [
    {
      title: 'Appointments',
      value: upcomingAppointments.length,
      hint: `${appointments.length} total scheduled`,
      icon: Calendar,
      accent: 'bg-blue-50 text-blue-600 border-blue-100',
      to: '/patient/appointments',
    },
    {
      title: 'Prescriptions',
      value: prescriptions.length,
      hint: prescriptions[0]?.date ? `Latest: ${formatDisplayDate(prescriptions[0].date)}` : 'Medication records',
      icon: Pill,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      to: '/patient/prescriptions',
    },
    {
      title: 'Lab Orders & Reports',
      value: labReports.length,
      hint: `${pendingLabs.length} pending · ${labReports.filter((l) => l.status === 'Completed').length} ready`,
      icon: FlaskConical,
      accent: 'bg-amber-50 text-amber-600 border-amber-100',
      to: '/patient/lab-reports',
    },
    {
      title: 'Medical Records',
      value: records.length,
      hint: `${documents.length} uploaded document${documents.length === 1 ? '' : 's'}`,
      icon: FileText,
      accent: 'bg-violet-50 text-violet-600 border-violet-100',
      to: '/patient/records',
    },
  ];

  return (
    <ResponsiveLayout className="relative space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <InlineRefreshing isRefreshing={isRefreshing && !isLoading} />

      <PatientPageHeader
        title="Health Dashboard"
        subtitle={`Live verified records for ${patient.fullName} · UHID ${displayUhid}`}
        action={
          <>
            <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isRefreshing} />
            <Button
              variant="outline"
              className="border-slate-300 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-semibold text-xs rounded-xl shadow-xs"
              onClick={() => navigate('/patient/profile')}
            >
              <User size={14} /> Profile
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm shadow-indigo-600/20"
              onClick={() => navigate('/patient/appointments')}
            >
              <CalendarPlus size={14} /> Appointments
            </Button>
          </>
        }
      />

      {/* Verified Session Security Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 sm:px-5 py-3 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 font-bold text-emerald-900">
            <ShieldCheck size={13} className="shrink-0 text-emerald-700" />
            Verified Patient Session
          </span>
          {selectedHospital?.name && (
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 truncate">
              <Building2 size={13} className="text-indigo-600 shrink-0" />
              {selectedHospital.name}
            </span>
          )}
          {(authAccount?.email || authAccount?.phone) && (
            <span className="text-slate-700 font-medium truncate">
              Account: <strong className="text-slate-900 font-bold">{authAccount.email || `+91 ${authAccount.phone}`}</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <Clock size={12} className="text-slate-500" />
          <span>Synced {syncedAt ? formatDisplayDateTime(syncedAt) : 'just now'}</span>
        </div>
      </div>

      {/* Patient Identity + Live Vitals & Clinical Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <PatientIdentityCard
          patient={patient}
          familyCount={familyCount}
          onOpenProfile={() => navigate('/patient/profile')}
        />
        <VitalsAndSnapshotCard patient={patient} latestVital={latestVital} />
      </div>

      {/* KPI Module Summary Row */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {healthStats.map(({ title, value, hint, icon: Icon, accent, to }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(to)}
            className={`p-5 text-left ${patientCardHover} cursor-pointer group bg-white border-slate-200/90`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500 truncate">{title}</p>
                <h3 className="mt-1.5 text-2xl font-black text-slate-900 tracking-tight">{value}</h3>
                <p className="text-[11px] mt-1 text-slate-600 font-medium truncate">{hint}</p>
              </div>
              <div className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${accent}`}>
                <Icon size={19} />
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Next Appointment Spotlight + Billing & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-7 border-slate-200/80`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                {upcomingAppointments.length > 0 ? 'Next Scheduled Appointment' : 'Latest Appointment'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/appointments')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              Manage all <ChevronRight size={13} />
            </button>
          </div>

          {!nextAppointment ? (
            <div className="rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/60 p-6 sm:p-8 text-center">
              <p className="text-sm font-bold text-slate-800">No appointments scheduled</p>
              <p className="text-xs text-slate-500 mt-1">
                You currently have no upcoming clinical appointments on record.
              </p>
              <Button
                size="sm"
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20"
                onClick={() => navigate('/patient/appointments')}
              >
                <CalendarPlus size={14} className="mr-1.5" /> Schedule Visit
              </Button>
            </div>
          ) : (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={nextAppointment.status} />
                    <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      #{nextAppointment.id}
                    </span>
                    {nextAppointment.tokenNumber && (
                      <span className="rounded-md bg-white border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700 shadow-xs">
                        Token #{nextAppointment.tokenNumber}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 text-base font-extrabold text-slate-900">{nextAppointment.doctorName}</h4>
                  <p className="text-xs font-semibold text-indigo-600">
                    {nextAppointment.department} · {nextAppointment.consultationType}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-bold text-slate-900">{formatDisplayDate(nextAppointment.date)}</p>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">{nextAppointment.time}</p>
                </div>
              </div>
              {(nextAppointment.symptoms || nextAppointment.notes) && (
                <p className="mt-3 text-xs text-slate-600 border-t border-indigo-100/70 pt-2.5 line-clamp-2 font-normal">
                  {nextAppointment.symptoms || nextAppointment.notes}
                </p>
              )}
            </div>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between space-y-4 border-slate-200/80`}>
          <div>
            <div className={patientSectionHeader + ' mb-4'}>
              <div className="flex items-center gap-2">
                <Receipt size={16} className="text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">Billing & Records</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/patient/billing')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
              >
                Invoices <ChevronRight size={13} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 shadow-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Billed</p>
                <p className="mt-1 text-base font-black text-slate-900">{formatCurrencyINR(billingSummary.totalBilled)}</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  {billingSummary.totalBills} invoice{billingSummary.totalBills === 1 ? '' : 's'}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-3.5 shadow-xs ${billingSummary.outstandingDue > 0 ? 'border-amber-200/90 bg-amber-50/70' : 'border-emerald-200/90 bg-emerald-50/70'
                  }`}
              >
                <p className={`text-[10px] font-bold uppercase tracking-wider ${billingSummary.outstandingDue > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>
                  Balance Due
                </p>
                <p className="mt-1 text-base font-black text-slate-900">{formatCurrencyINR(billingSummary.outstandingDue)}</p>
                <p className="text-[11px] text-slate-600 font-medium mt-0.5">Paid: {formatCurrencyINR(billingSummary.totalPaid)}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/patient/documents')}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 hover:bg-indigo-50/50 hover:border-indigo-300 p-3.5 text-left transition-all cursor-pointer shadow-xs group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0 group-hover:scale-105 transition-transform">
                <FolderOpen size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  Uploaded Documents ({documents.length})
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {latestDoc?.name ? `Latest: ${latestDoc.name}` : 'View & download medical records'}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" />
          </button>
        </section>
      </div>

      {/* 4 Clinical Feed Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Pill size={16} className="text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Active & Recent Prescriptions</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/prescriptions')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {latestPrescriptions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No prescriptions recorded for your profile yet.</p>
          ) : (
            <ul className="space-y-3">
              {latestPrescriptions.map((rx) => (
                <li key={rx.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{rx.doctor}</p>
                        <StatusBadge status={rx.status || 'Active'} />
                      </div>
                      <p className="text-xs text-indigo-600 font-medium mt-0.5">{rx.department}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {formatDisplayDate(rx.date)} · {rx.medicines.length} medicine{rx.medicines.length === 1 ? '' : 's'}
                      </p>
                      {rx.medicines.length > 0 ? (
                        <p className="text-xs text-slate-700 font-medium mt-1.5 truncate">
                          {rx.medicines
                            .map((m) => `${m.medicine}${m.dosage && m.dosage !== 'As directed' ? ` (${m.dosage})` : ''}`)
                            .join(', ')}
                        </p>
                      ) : rx.instructions ? (
                        <p className="text-xs text-slate-600 mt-1.5 truncate">{rx.instructions}</p>
                      ) : null}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 bg-white px-2 py-0.5 rounded-md border border-slate-100">{rx.id}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FlaskConical size={16} className="text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Diagnostics & Lab Reports</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/lab-reports')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {pendingLabs.length === 0 && completedLabs.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No lab orders or reports available yet.</p>
          ) : (
            <div className="space-y-4">
              {pendingLabs.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-2">In Progress / Pending</p>
                  <ul className="space-y-2">
                    {pendingLabs.map((lab) => (
                      <li key={lab.id} className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{lab.testName}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {formatDisplayDate(lab.reportDate || lab.collectionDate)} · {lab.doctor}
                          </p>
                        </div>
                        <StatusBadge status={lab.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-2">Completed Reports</p>
                {completedLabs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No completed reports yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {completedLabs.map((lab) => (
                      <li key={lab.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{lab.testName}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {formatDisplayDate(lab.reportDate || lab.collectionDate)} · {lab.resultSummary}
                          </p>
                        </div>
                        <StatusBadge status={lab.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-violet-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Medical Records</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/records')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {recentRecords.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No medical records recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentRecords.map((rec) => (
                <li key={rec.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{rec.diagnosis}</p>
                      <p className="text-xs text-indigo-600 font-medium mt-0.5">{rec.doctor}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {formatDisplayDate(rec.visitDate)} · {rec.reportType || 'Medical Record'}
                      </p>
                      {(rec.notes || rec.symptoms) && (
                        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{rec.notes || rec.symptoms}</p>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 bg-white px-2 py-0.5 rounded-md border border-slate-100">{rec.id}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-rose-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Alerts & Notifications</h3>
              {unreadCount > 0 && (
                <span className="h-5 min-w-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/notifications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {displayNotifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">You&apos;re all caught up with your clinical alerts.</p>
          ) : (
            <ul className="space-y-3">
              {displayNotifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${n.read ? 'border-slate-200/70 bg-slate-50/70' : 'border-rose-200/80 bg-rose-50/50'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${n.read ? 'text-slate-500' : 'text-rose-600'}`}>
                          {n.category}
                        </span>
                        {n.date && <span className="text-[10px] text-slate-400">· {formatDisplayDate(n.date)}</span>}
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{n.title}</p>
                      {n.description && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.description}</p>}
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        disabled={markingNotifId === n.id}
                        onClick={() => handleMarkNotificationRead(n.id)}
                        title="Mark as read"
                        aria-label={`Mark notification ${n.title} as read`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Check size={13} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Module Shortcuts */}
      <section className={`${patientCard} p-5`}>
        <h3 className="text-sm font-bold text-neutral-900 mb-3">Explore Your Health Hub</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Appointments', icon: Calendar, to: '/patient/appointments', color: 'bg-blue-50 text-blue-700 border-blue-100' },
            { label: 'Prescriptions', icon: Pill, to: '/patient/prescriptions', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
            { label: 'Lab Reports', icon: FlaskConical, to: '/patient/lab-reports', color: 'bg-amber-50 text-amber-700 border-amber-100' },
            { label: 'Medical Records', icon: FileText, to: '/patient/records', color: 'bg-violet-50 text-violet-700 border-violet-100' },
            { label: 'Discharge Info', icon: ClipboardCheck, to: '/patient/discharge-summary', color: 'bg-cyan-50 text-cyan-700 border-cyan-100' },
            { label: 'Settings', icon: Settings, to: '/patient/settings', color: 'bg-neutral-50 text-neutral-700 border-neutral-200' },
          ].map(({ label, icon: Icon, to, color }) => (
            <button
              key={label}
              type="button"
              onClick={() => navigate(to)}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all hover:shadow-sm cursor-pointer ${color}`}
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
