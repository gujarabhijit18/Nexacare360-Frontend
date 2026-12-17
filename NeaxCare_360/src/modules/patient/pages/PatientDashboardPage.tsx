import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Droplets,
  Eye,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  IndianRupee,
  Languages,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Phone,
  Pill,
  Receipt,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Sunrise,
  User,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import {
  clearApiCache,
  clearApiTokens,
  getApiAccessToken,
  getNotificationCategoryCountsApi,
  getPatientByIdApi,
  getPatientDashboardApi,
  hasApiAccessToken,
  listFamilyMembersApi,
} from '@/api/api';
import { getClearanceStatusApi } from '@/api/discharge.api';
import type { ClearanceStatus } from '@/types/discharge';
import type { NotificationCategoryCounts } from '@/types/notification';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ExpandableText } from '@/components/ui/expandable-text';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { toast } from '@/hooks/useToast';
import { EmptyDataState, QueryErrorState } from '@/shared/performance';
import { PatientPageHeader, SkeletonCard, StatusBadge } from '../components';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  asRecord,
  cleanText,
  decodeJwtPayload,
  downloadDischargeGatePassAsset,
  downloadLabReportAsset,
  downloadMedicalRecordAsset,
  downloadPatientDocumentAsset,
  downloadPrescriptionAsset,
  extractAssetErrorMessage,
  extractListItems,
  formatCurrencyINR,
  formatDisplayDate,
  formatDisplayDateTime,
  getInitials,
  normalizePatientStatusBadge,
  normalizeRoleToken,
  parseStrictNumericId,
  viewPatientDocumentAsset,
  type ApiRecord,
} from '../services/patientPortalApi';
import {
  patientCard,
  patientCardHover,
  patientDialogContent,
  patientSectionHeader,
} from '../styles';
import type {
  Appointment,
  LabReport,
  MedicalRecord,
  PatientProfile,
  Prescription,
} from '../types';

interface FamilyMemberSummary {
  id: string;
  fullName: string;
  relationship: string;
  phone: string;
  email: string;
}

interface BedHistoryEntry {
  id: string;
  ward: string;
  room: string;
  bed: string;
  admittedAt: string;
  releasedAt: string;
}

interface PatientExtraMetadata {
  createdAt: string;
  updatedAt: string;
  preferredLanguage: string;
  assignmentStatus: string;
  assignmentNotes: string;
  patientStatus: string;
  guardianRelationship: string;
  bedHistory: BedHistoryEntry[];
  fieldFallbacks: Partial<PatientProfile>;
}

interface LiveApiEnrichment {
  extraMeta: PatientExtraMetadata | null;
  familyMembers: FamilyMemberSummary[];
  dashboardExtra: {
    upcomingCount?: number;
    pendingLabCount?: number;
    summaryNote?: string;
    bedLabel?: string;
  } | null;
  notificationCounts: NotificationCategoryCounts | null;
  clearanceStatus: ClearanceStatus | null;
  syncedAt: string | null;
}

const INITIAL_ENRICHMENT: LiveApiEnrichment = {
  extraMeta: null,
  familyMembers: [],
  dashboardExtra: null,
  notificationCounts: null,
  clearanceStatus: null,
  syncedAt: null,
};

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-64 rounded-xl bg-slate-200 animate-pulse" />
          <div className="h-4 w-80 rounded-lg bg-slate-200/80 animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-28 rounded-xl bg-slate-200 animate-pulse" />
          <div className="h-10 w-36 rounded-xl bg-slate-200 animate-pulse" />
        </div>
      </div>

      <div className="h-12 w-full rounded-2xl bg-slate-200/70 animate-pulse" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${patientCard} p-5 lg:col-span-4 h-80 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 lg:col-span-8 h-80 animate-pulse bg-white`} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`${patientCard} p-5 h-64 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 h-64 animate-pulse bg-white`} />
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
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${iconClass}`}
        >
          <Icon size={24} />
        </div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>
      </div>
    </ResponsiveLayout>
  );
}

function PatientAvatar({
  photoUrl,
  fullName,
  sizeClass = 'h-16 w-16',
  textClass = 'text-xl',
}: {
  photoUrl?: string;
  fullName: string;
  sizeClass?: string;
  textClass?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = Boolean(photoUrl && failedUrl === photoUrl);

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={fullName}
        onError={() => setFailedUrl(photoUrl)}
        className={`${sizeClass} rounded-2xl object-cover border-2 border-white shadow-md shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white flex items-center justify-center font-extrabold ${textClass} shrink-0 shadow-md shadow-indigo-600/20`}
    >
      {getInitials(fullName)}
    </div>
  );
}

/**
 * PatientDashboardPage renders the authenticated patient's comprehensive live
 * clinical cockpit, combining verified PatientPortalContext data with direct
 * supplementary API enrichment for patient records, family care network,
 * inpatient clearance tracking, and actionable clinical documents.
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
    bills,
    documents,
    discharges,
    doctors,
    departments,
    familyCount,
    selectedHospital,
    availablePatientsForHospital,
    syncedAt,
    portalError,
    portalErrorKind,
    refreshPortalData,
    markNotificationRead,
    markAllNotificationsRead,
    selectPatient,
    logout,
  } = usePatientPortal();

  const [enrichment, setEnrichment] = useState<LiveApiEnrichment>(INITIAL_ENRICHMENT);
  const [manualSyncTick, setManualSyncTick] = useState(0);
  const [labFilter, setLabFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [recordTab, setRecordTab] = useState<'records' | 'discharges'>('records');
  const [copiedUhid, setCopiedUhid] = useState(false);
  const [markingNotifId, setMarkingNotifId] = useState<string | null>(null);
  const [markingAllNotifs, setMarkingAllNotifs] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  // Inspection dialog states
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);
  const [selectedLab, setSelectedLab] = useState<LabReport | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [familyModalOpen, setFamilyModalOpen] = useState(false);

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

  const patientNumericId = useMemo(
    () => parseStrictNumericId(patient.numericId ?? patient.patientId),
    [patient.numericId, patient.patientId]
  );

  const primaryDischargeId = useMemo(
    () => discharges.find((d) => d.numericId)?.numericId ?? null,
    [discharges]
  );

  const loadSupplementaryApis = useCallback(async () => {
    if (
      isLoading ||
      !isLoggedIn ||
      isGuest ||
      !hasValidToken ||
      isTokenRoleBlocked ||
      Boolean(portalError)
    ) {
      return;
    }

    const [dashRes, patientRes, familyRes, notifCountsRes, clearanceRes] =
      await Promise.allSettled([
        getPatientDashboardApi(),
        patientNumericId ? getPatientByIdApi(patientNumericId) : Promise.resolve(null),
        patientNumericId ? listFamilyMembersApi(patientNumericId) : Promise.resolve(null),
        getNotificationCategoryCountsApi(),
        primaryDischargeId ? getClearanceStatusApi(primaryDischargeId) : Promise.resolve(null),
      ]);

    const dashObj =
      dashRes.status === 'fulfilled'
        ? asRecord(asRecord(dashRes.value)?.data) ?? asRecord(dashRes.value)
        : null;

    const dashStatsObj = dashObj ? asRecord(dashObj.stats ?? dashObj.summary) : null;
    const dashAdmissionObj = dashObj
      ? asRecord(dashObj.active_admission ?? dashObj.bed_allocation)
      : null;

    let bedFromDash = '';
    if (dashAdmissionObj) {
      bedFromDash = [
        cleanText(dashAdmissionObj.floor_name),
        cleanText(dashAdmissionObj.room_name) ||
          (dashAdmissionObj.room_number ? `Room ${dashAdmissionObj.room_number}` : ''),
        cleanText(dashAdmissionObj.bed_name ?? dashAdmissionObj.bed_number),
      ]
        .filter(Boolean)
        .join(' · ');
    }

    const dashboardExtra = dashObj
      ? {
          upcomingCount: Array.isArray(dashObj.upcoming_appointments)
            ? dashObj.upcoming_appointments.length
            : undefined,
          pendingLabCount:
            typeof dashStatsObj?.pending_lab_reports === 'number'
              ? dashStatsObj.pending_lab_reports
              : undefined,
          summaryNote: cleanText(dashObj.summary_note ?? dashObj.clinical_summary),
          bedLabel: bedFromDash || undefined,
        }
      : null;

    let extraMeta: PatientExtraMetadata | null = null;
    if (patientRes.status === 'fulfilled' && patientRes.value) {
      const rawEnvelope = asRecord(patientRes.value);
      const rawPatient =
        asRecord(rawEnvelope?.data) ?? asRecord(rawEnvelope?.patient) ?? rawEnvelope;
      if (rawPatient && (rawPatient.id || rawPatient.patient_code || rawPatient.first_name)) {
        const rawWeight = Number(rawPatient.weight);
        const bedObj = asRecord(rawPatient.bed_allocation);
        const bedLabel =
          typeof rawPatient.bed_allocation === 'string'
            ? cleanText(rawPatient.bed_allocation)
            : bedObj
              ? [
                  cleanText(bedObj.floor_name),
                  cleanText(bedObj.room_name) ||
                    (bedObj.room_number ? `Room ${bedObj.room_number}` : ''),
                  cleanText(bedObj.bed_name),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : '';

        const rawBedHistory = Array.isArray(rawPatient.bed_history)
          ? rawPatient.bed_history
              .map(asRecord)
              .filter((b): b is ApiRecord => Boolean(b))
              .map((b, idx) => ({
                id: cleanText(b.id) || `bed-hist-${idx}`,
                ward: cleanText(b.ward_name ?? b.floor_name ?? b.department) || 'Ward',
                room: cleanText(b.room_name ?? b.room_number) || '—',
                bed: cleanText(b.bed_name ?? b.bed_number) || '—',
                admittedAt: cleanText(b.allocated_at ?? b.admitted_at ?? b.created_at),
                releasedAt: cleanText(b.released_at ?? b.discharged_at),
              }))
          : [];

        extraMeta = {
          createdAt: cleanText(rawPatient.created_at),
          updatedAt: cleanText(rawPatient.updated_at),
          preferredLanguage: cleanText(rawPatient.preferred_language),
          assignmentStatus: cleanText(rawPatient.assignment_status),
          assignmentNotes: cleanText(rawPatient.assignment_notes),
          patientStatus: cleanText(rawPatient.patient_status),
          guardianRelationship: cleanText(rawPatient.relationship_to_guardian),
          bedHistory: rawBedHistory,
          fieldFallbacks: {
            weight: Number.isFinite(rawWeight) && rawWeight > 0 ? `${rawWeight} kg` : '',
            allergies: cleanText(rawPatient.allergies),
            chronicDiseases: cleanText(rawPatient.chronic_disease ?? rawPatient.chronic_diseases),
            diagnosis: cleanText(rawPatient.diagnosis),
            medicalHistory: cleanText(rawPatient.medical_history),
            insuranceProvider: cleanText(rawPatient.insurance_provider),
            insuranceNumber: cleanText(rawPatient.insurance_number),
            emergencyContactName: cleanText(rawPatient.emergency_contact_name),
            emergencyContactRelationship: cleanText(rawPatient.emergency_contact_relationship),
            emergencyContactPhone: cleanText(
              rawPatient.emergency_contact_number ?? rawPatient.emergency_contact_phone
            ),
            pincode: cleanText(rawPatient.pincode),
            maritalStatus: cleanText(rawPatient.marital_status),
            dateOfBirth: cleanText(rawPatient.dob ?? rawPatient.date_of_birth),
            bedLabel,
          },
        };
      }
    }

    const familyMembers: FamilyMemberSummary[] =
      familyRes.status === 'fulfilled' && familyRes.value
        ? extractListItems(familyRes.value).map((m, idx) => ({
            id: cleanText(m.id) || `fam-${idx}`,
            fullName: cleanText(m.full_name ?? m.name) || 'Family Member',
            relationship: cleanText(m.relationship_type ?? m.relationship) || 'Dependent',
            phone: cleanText(m.phone),
            email: cleanText(m.email),
          }))
        : [];

    const notifEnvelope =
      notifCountsRes.status === 'fulfilled' ? asRecord(notifCountsRes.value) : null;
    const notifData = asRecord(notifEnvelope?.data) ?? notifEnvelope;
    const notificationCounts =
      notifData && typeof notifData.unread === 'number'
        ? (notifData as unknown as NotificationCategoryCounts)
        : null;

    const clearanceEnvelope =
      clearanceRes.status === 'fulfilled' ? asRecord(clearanceRes.value) : null;
    const clearanceData = asRecord(clearanceEnvelope?.data) ?? clearanceEnvelope;
    const clearanceStatus =
      clearanceData && typeof clearanceData.discharge_status === 'string'
        ? (clearanceData as unknown as ClearanceStatus)
        : null;

    setEnrichment({
      extraMeta,
      familyMembers,
      dashboardExtra,
      notificationCounts,
      clearanceStatus,
      syncedAt: new Date().toISOString(),
    });
  }, [
    isGuest,
    isLoading,
    isLoggedIn,
    isTokenRoleBlocked,
    hasValidToken,
    patientNumericId,
    portalError,
    primaryDischargeId,
  ]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadSupplementaryApis();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadSupplementaryApis, manualSyncTick]);

  const mergedPatient: PatientProfile = useMemo(() => {
    const fb = enrichment.extraMeta?.fieldFallbacks;
    if (!fb && !enrichment.dashboardExtra?.bedLabel) return patient;
    return {
      ...patient,
      weight: patient.weight || fb?.weight || '',
      allergies: patient.allergies || fb?.allergies || '',
      chronicDiseases: patient.chronicDiseases || fb?.chronicDiseases || '',
      diagnosis: patient.diagnosis || fb?.diagnosis || '',
      medicalHistory: patient.medicalHistory || fb?.medicalHistory || '',
      insuranceProvider: patient.insuranceProvider || fb?.insuranceProvider || '',
      insuranceNumber: patient.insuranceNumber || fb?.insuranceNumber || '',
      emergencyContactName: patient.emergencyContactName || fb?.emergencyContactName || '',
      emergencyContactRelationship:
        patient.emergencyContactRelationship || fb?.emergencyContactRelationship || '',
      emergencyContactPhone: patient.emergencyContactPhone || fb?.emergencyContactPhone || '',
      pincode: patient.pincode || fb?.pincode || '',
      maritalStatus:
        patient.maritalStatus && patient.maritalStatus !== '—'
          ? patient.maritalStatus
          : fb?.maritalStatus || '',
      dateOfBirth: patient.dateOfBirth || fb?.dateOfBirth || '',
      bedLabel: patient.bedLabel || fb?.bedLabel || enrichment.dashboardExtra?.bedLabel || '',
    };
  }, [enrichment.dashboardExtra?.bedLabel, enrichment.extraMeta, patient]);

  const handleManualRefresh = useCallback(async () => {
    await refreshPortalData();
    setManualSyncTick((n) => n + 1);
  }, [refreshPortalData]);

  const handleCopyUhid = useCallback(async (uhidText: string) => {
    if (!uhidText || uhidText === '—') return;
    try {
      await navigator.clipboard.writeText(uhidText);
      setCopiedUhid(true);
      toast.success(`Copied UHID ${uhidText}`);
      window.setTimeout(() => setCopiedUhid(false), 1800);
    } catch {
      toast.error('Clipboard access unavailable');
    }
  }, []);

  const handleMarkNotificationRead = useCallback(
    async (notifId: string) => {
      try {
        setMarkingNotifId(notifId);
        await markNotificationRead(notifId);
      } catch (err) {
        console.error('Failed to mark notification read:', err);
        toast.error('Unable to update notification');
      } finally {
        setMarkingNotifId(null);
      }
    },
    [markNotificationRead]
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      setMarkingAllNotifs(true);
      await markAllNotificationsRead();
    } finally {
      setMarkingAllNotifs(false);
    }
  }, [markAllNotificationsRead]);

  const handleSecureSignOut = useCallback(() => {
    clearApiTokens();
    clearApiCache();
    logout();
  }, [logout]);

  const runDownload = useCallback(
    async (key: string, action: () => Promise<void>, successMessage: string, fallbackError: string) => {
      try {
        setDownloadingKey(key);
        await action();
        toast.success(successMessage);
      } catch (err) {
        toast.error(extractAssetErrorMessage(err, fallbackError));
      } finally {
        setDownloadingKey(null);
      }
    },
    []
  );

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
    const settlementPercent =
      totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 100;
    return {
      totalBilled,
      totalPaid,
      outstandingDue: Math.max(0, totalBilled - totalPaid),
      totalBills: bills.length,
      pendingCount,
      settlementPercent,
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

  const completedAppointmentsCount = useMemo(
    () => appointments.filter((a) => a.status === 'Completed').length,
    [appointments]
  );

  const dailyMedicationSchedule = useMemo(() => {
    const activeRxs = prescriptions.filter(
      (rx) => !['cancelled', 'completed', 'expired'].includes((rx.status || '').toLowerCase())
    );
    const source = activeRxs.length > 0 ? activeRxs.slice(0, 3) : prescriptions.slice(0, 2);
    return source.flatMap((rx) =>
      rx.medicines.map((med, idx) => ({
        key: `${rx.id}-${med.medicine}-${idx}`,
        rxId: rx.id,
        doctor: rx.doctor,
        medicine: med.medicine,
        dosage: med.dosage,
        duration: med.duration,
        morning: med.morning,
        afternoon: med.afternoon,
        night: med.night,
        instructions: med.instructions || rx.instructions,
      }))
    );
  }, [prescriptions]);

  const totalMedicineCount = useMemo(
    () => prescriptions.reduce((sum, rx) => sum + rx.medicines.length, 0),
    [prescriptions]
  );

  const labStats = useMemo(() => {
    const pending = labReports.filter((l) => l.status !== 'Completed');
    const completed = labReports.filter((l) => l.status === 'Completed');
    return { pending, completed };
  }, [labReports]);

  const visibleLabs = useMemo(() => {
    if (labFilter === 'pending') return labStats.pending.slice(0, 5);
    if (labFilter === 'completed') return labStats.completed.slice(0, 5);
    return [...labStats.pending.slice(0, 2), ...labStats.completed.slice(0, 3)].slice(0, 5);
  }, [labFilter, labStats]);

  const activeDischarge = useMemo(
    () => discharges.find((d) => d.status === 'Under Treatment') ?? discharges[0] ?? null,
    [discharges]
  );

  const careTeamDoctors = useMemo(() => {
    const deptById = new Map(departments.map((d) => [d.id, d.name]));
    return doctors.slice(0, 3).map((d) => ({
      ...d,
      departmentName: deptById.get(d.departmentId) || d.specialization,
    }));
  }, [departments, doctors]);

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
            <Button
              variant="outline"
              onClick={() => navigate('/patient/select-patient', { replace: true })}
            >
              Select Your Profile
            </Button>
          )}
          <Button
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
            onClick={handleSecureSignOut}
          >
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

  const hasResolvedProfile = Boolean(
    mergedPatient.numericId || mergedPatient.fullName || authAccount?.fullName
  );
  if (!hasResolvedProfile) {
    return (
      <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
        <PatientPageHeader
          title="Health Dashboard"
          subtitle={`Signed in as ${authAccount?.fullName || 'Patient'}`}
          action={
            <>
              <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isRefreshing} />
              <Button
                variant="outline"
                className="border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                onClick={handleSecureSignOut}
              >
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

  const displayUhid =
    mergedPatient.uhid || (mergedPatient.numericId ? `PAT-${mergedPatient.numericId}` : '—');
  const firstName =
    mergedPatient.firstName || mergedPatient.fullName?.split(/\s+/)[0] || 'Patient';
  const locationText = [
    mergedPatient.address,
    mergedPatient.city,
    mergedPatient.state,
    mergedPatient.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  const nextAppointment = upcomingAppointments[0] ?? appointments[0] ?? null;
  const secondaryAppointments = upcomingAppointments.slice(1, 3);
  const recentRecords = records.slice(0, 4);
  const latestRecord = records[0] ?? null;
  const unreadNotifications = notifications.filter((n) => !n.read);
  const displayNotifications =
    unreadNotifications.length > 0
      ? unreadNotifications.slice(0, 4)
      : notifications.slice(0, 4);

  const kpiModules = [
    {
      title: 'Appointments',
      value: upcomingAppointments.length,
      subValue: `${appointments.length} total · ${completedAppointmentsCount} completed`,
      icon: Calendar,
      accent: 'bg-blue-50 text-blue-700 border-blue-200',
      barColor: 'bg-blue-600',
      percent:
        appointments.length > 0
          ? Math.round((completedAppointmentsCount / appointments.length) * 100)
          : 0,
      to: '/patient/appointments',
    },
    {
      title: 'Prescriptions',
      value: prescriptions.length,
      subValue:
        totalMedicineCount > 0
          ? `${totalMedicineCount} prescribed medicine${totalMedicineCount === 1 ? '' : 's'}`
          : 'Medication history',
      icon: Pill,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      barColor: 'bg-emerald-600',
      percent: prescriptions.length > 0 ? 100 : 0,
      to: '/patient/prescriptions',
    },
    {
      title: 'Lab Reports',
      value: labReports.length,
      subValue: `${labStats.completed.length} ready · ${labStats.pending.length} pending`,
      icon: FlaskConical,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
      barColor: 'bg-amber-500',
      percent:
        labReports.length > 0
          ? Math.round((labStats.completed.length / labReports.length) * 100)
          : 0,
      to: '/patient/lab-reports',
    },
    {
      title: 'Records & Vault',
      value: records.length + documents.length,
      subValue: `${records.length} clinical visits · ${documents.length} files`,
      icon: FileText,
      accent: 'bg-violet-50 text-violet-700 border-violet-200',
      barColor: 'bg-violet-600',
      percent: records.length + documents.length > 0 ? 100 : 0,
      to: '/patient/records',
    },
  ];

  const effectiveFamilyCount = Math.max(
    familyCount,
    enrichment.familyMembers.length,
    availablePatientsForHospital.length > 1 ? availablePatientsForHospital.length - 1 : 0
  );

  const lastSyncDisplay = enrichment.syncedAt || syncedAt;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      {/* Top Clinical Greeting Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between min-w-0"
      >
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-0.5 text-xs font-bold text-indigo-700">
              <Sparkles size={12} className="text-indigo-600" />
              Live Health Command Center
            </span>
            {selectedHospital?.name && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-indigo-100 px-3 py-0.5 text-xs font-semibold text-slate-700 shadow-xs">
                <Building2 size={12} className="text-indigo-600 shrink-0" />
                <span className="truncate max-w-[220px]">{selectedHospital.name}</span>
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight break-words [overflow-wrap:anywhere]">
            {getGreetingPrefix()}, {firstName}
          </h1>
          <p className="text-sm text-slate-600 font-medium break-words [overflow-wrap:anywhere]">
            Real-time patient chart, clinical history, active medications, lab reports, and hospital care timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isRefreshing} />
          {availablePatientsForHospital.length > 1 && (
            <Button
              type="button"
              variant="outline"
              className="border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 font-semibold text-xs rounded-xl shadow-xs h-10"
              onClick={() => navigate('/patient/select-patient')}
            >
              <RefreshCw size={14} /> Switch Profile
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="border-indigo-200 bg-white hover:bg-indigo-50 text-slate-800 font-semibold text-xs rounded-xl shadow-xs h-10"
            onClick={() => navigate('/patient/health-summary')}
          >
            <Activity size={14} /> Health Summary
          </Button>
          <Button
            type="button"
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm shadow-indigo-600/20 h-10"
            onClick={() => navigate('/patient/appointments')}
          >
            <CalendarPlus size={14} /> Book Visit
          </Button>
        </div>
      </motion.div>

      {/* Verified Telemetry & Multi-Profile Quick Strip */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-sky-50/70 px-4 sm:px-5 py-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 font-bold text-emerald-900">
              <ShieldCheck size={14} className="text-emerald-700 shrink-0" />
              Verified Patient Session
            </span>
            {(authAccount?.email || authAccount?.phone) && (
              <span className="text-slate-700 font-medium truncate">
                Account:{' '}
                <strong className="text-slate-900 font-bold">
                  {authAccount.email || `+91 ${authAccount.phone}`}
                </strong>
              </span>
            )}
            {enrichment.extraMeta?.createdAt && (
              <span className="text-slate-600 font-medium">
                · Registered {formatDisplayDate(enrichment.extraMeta.createdAt)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 shrink-0">
            <Clock size={13} className="text-indigo-600" />
            <span>Synced {lastSyncDisplay ? formatDisplayDateTime(lastSyncDisplay) : 'just now'}</span>
          </div>
        </div>

        {availablePatientsForHospital.length > 1 && (
          <div className="mt-2.5 pt-2.5 border-t border-emerald-200/60 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Users size={13} className="text-indigo-600" /> Linked Profiles:
            </span>
            {availablePatientsForHospital.map((lp) => {
              const isCurrent = lp.patientId === mergedPatient.patientId;
              return (
                <button
                  key={lp.patientId}
                  type="button"
                  onClick={() => {
                    if (!isCurrent) selectPatient(lp.patientId);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-indigo-200 hover:bg-indigo-50 hover:text-indigo-800'
                  }`}
                >
                  <span>{lp.patientName}</span>
                  {lp.relationship && (
                    <span className={isCurrent ? 'text-indigo-100' : 'text-slate-500'}>
                      ({lp.relationship})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Inpatient / Discharge Clearance Strip (when admitted or discharge exists) */}
      {(mergedPatient.bedLabel || activeDischarge) && (
        <section className={`${patientCard} p-4 sm:p-5 border-indigo-200 bg-gradient-to-r from-indigo-50/70 via-white to-cyan-50/60`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shrink-0 shadow-sm shadow-indigo-600/20">
                <BedDouble size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-extrabold text-slate-900">
                    {activeDischarge?.status === 'Under Treatment' || mergedPatient.bedLabel
                      ? 'Active Inpatient & Care Status'
                      : 'Latest Inpatient Discharge Summary'}
                  </p>
                  {activeDischarge && <StatusBadge status={activeDischarge.status} />}
                  {enrichment.extraMeta?.assignmentStatus && (
                    <span className="rounded-full bg-indigo-100 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                      {enrichment.extraMeta.assignmentStatus}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-slate-700 mt-1 break-words [overflow-wrap:anywhere]">
                  {mergedPatient.bedLabel ? `Ward / Bed: ${mergedPatient.bedLabel}` : ''}
                  {mergedPatient.bedLabel && activeDischarge ? ' · ' : ''}
                  {activeDischarge
                    ? `${activeDischarge.diagnosis} · ${activeDischarge.doctor} · ${activeDischarge.stayDays} day${activeDischarge.stayDays === 1 ? '' : 's'} stay (Admitted ${formatDisplayDate(activeDischarge.admissionDate)})`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {enrichment.clearanceStatus && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'Pharmacy', ok: enrichment.clearanceStatus.pharmacy_cleared },
                    { label: 'Billing', ok: enrichment.clearanceStatus.billing_cleared },
                    { label: 'Payment', ok: enrichment.clearanceStatus.payment_cleared },
                    { label: 'Doctor', ok: enrichment.clearanceStatus.doctor_approved },
                  ].map((step) => (
                    <span
                      key={step.label}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold border ${
                        step.ok
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {step.ok ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                      {step.label}
                    </span>
                  ))}
                </div>
              )}
              {activeDischarge?.numericId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={downloadingKey === `gate-${activeDischarge.id}`}
                  onClick={() =>
                    runDownload(
                      `gate-${activeDischarge.id}`,
                      () => downloadDischargeGatePassAsset(activeDischarge),
                      'Discharge gate pass downloaded',
                      'Gate pass PDF is not ready yet'
                    )
                  }
                  className="border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold"
                >
                  {downloadingKey === `gate-${activeDischarge.id}` ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  Gate Pass
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                onClick={() => navigate('/patient/discharge-summary')}
              >
                View Details <ChevronRight size={13} />
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Hero Bento Row: Digital Patient Health Passport (4) + Clinical Profile & Care Snapshot (8) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Digital Patient Health Passport */}
        <section className={`${patientCard} lg:col-span-4 flex flex-col justify-between overflow-hidden bg-white`}>
          <div>
            <div className="bg-gradient-to-br from-indigo-50 via-sky-50/70 to-white px-5 pt-5 pb-4 border-b border-indigo-100/80">
              <div className="flex items-start gap-3.5">
                <PatientAvatar
                  photoUrl={mergedPatient.photoUrl}
                  fullName={mergedPatient.fullName || 'Patient'}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={normalizePatientStatusBadge(mergedPatient.status)} />
                    {mergedPatient.conditionStatus && (
                      <span className="inline-flex rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                        {mergedPatient.conditionStatus}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-lg font-black text-slate-900 tracking-tight truncate">
                    {mergedPatient.fullName || 'Patient'}
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-mono text-slate-600">
                    <span>
                      UHID: <strong className="text-slate-900">{displayUhid}</strong>
                    </span>
                    {mergedPatient.numericId && <span>· #{mergedPatient.numericId}</span>}
                    <button
                      type="button"
                      onClick={() => handleCopyUhid(displayUhid)}
                      aria-label="Copy UHID"
                      title="Copy UHID"
                      className="inline-flex items-center justify-center h-6 w-6 rounded-lg border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                    >
                      {copiedUhid ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Core Demographic Tiles */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Age / Sex</p>
                  <p className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">
                    {mergedPatient.age > 0 ? `${mergedPatient.age}y` : '—'} ·{' '}
                    {mergedPatient.gender || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 border border-rose-200/80 p-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-rose-700 flex items-center gap-1">
                    <Droplets size={11} /> Blood
                  </p>
                  <p className="text-sm font-black text-rose-900 mt-0.5">
                    {mergedPatient.bloodGroup || '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 p-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                    {mergedPatient.weight ? 'Weight' : 'Relation'}
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">
                    {mergedPatient.weight || mergedPatient.relationship || 'Primary'}
                  </p>
                </div>
              </div>

              {/* Contact & Demographics */}
              <div className="space-y-2 text-xs text-slate-700">
                {mergedPatient.phone && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Phone size={13} className="text-indigo-600 shrink-0" />
                    <span className="truncate font-semibold text-slate-900">{mergedPatient.phone}</span>
                  </div>
                )}
                {mergedPatient.email && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail size={13} className="text-indigo-600 shrink-0" />
                    <span className="truncate font-medium text-slate-700">{mergedPatient.email}</span>
                  </div>
                )}
                {locationText && (
                  <div className="flex items-start gap-2 min-w-0">
                    <MapPin size={13} className="text-indigo-600 shrink-0 mt-0.5" />
                    <span className="break-words [overflow-wrap:anywhere] font-medium text-slate-700">
                      {locationText}
                    </span>
                  </div>
                )}
                {(mergedPatient.dateOfBirth || enrichment.extraMeta?.preferredLanguage) && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600">
                    {mergedPatient.dateOfBirth && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} className="text-indigo-600" />
                        DOB: {formatDisplayDate(mergedPatient.dateOfBirth)}
                      </span>
                    )}
                    {enrichment.extraMeta?.preferredLanguage && (
                      <span className="inline-flex items-center gap-1">
                        <Languages size={12} className="text-indigo-600" />
                        {enrichment.extraMeta.preferredLanguage}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Insurance & Emergency Summary */}
              <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-900 flex items-center gap-1.5">
                    <Shield size={13} className="text-cyan-700" /> Insurance & Emergency
                  </span>
                  {mergedPatient.insuranceNumber && (
                    <span className="rounded-full bg-white border border-cyan-200 px-2 py-0.5 text-xs font-mono font-bold text-cyan-900">
                      #{mergedPatient.insuranceNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-cyan-950 truncate">
                  {mergedPatient.insuranceProvider || 'Self-pay / No insurance recorded'}
                </p>
                <p className="text-xs font-medium text-cyan-900 truncate">
                  {mergedPatient.emergencyContactName || mergedPatient.emergencyContactPhone
                    ? `Emergency: ${mergedPatient.emergencyContactName || 'Contact'}${
                        mergedPatient.emergencyContactRelationship
                          ? ` (${mergedPatient.emergencyContactRelationship})`
                          : ''
                      }${mergedPatient.emergencyContactPhone ? ` · ${mergedPatient.emergencyContactPhone}` : ''}`
                    : 'Emergency contact not added yet'}
                </p>
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setFamilyModalOpen(true)}
              className="flex items-center gap-1.5 text-slate-700 hover:text-indigo-700 font-semibold min-w-0 cursor-pointer"
            >
              <Users size={14} className="text-indigo-600 shrink-0" />
              <span className="truncate">
                {effectiveFamilyCount > 0
                  ? `${effectiveFamilyCount} linked family member${effectiveFamilyCount === 1 ? '' : 's'}`
                  : 'Primary patient profile'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/patient/profile')}
              className="font-bold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer"
            >
              Full Profile →
            </button>
          </div>
        </section>

        {/* Clinical Profile & Care Snapshot */}
        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between space-y-5 bg-white`}>
          <div className="space-y-4">
            <div className={patientSectionHeader}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 shrink-0">
                  <Stethoscope size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 tracking-tight truncate">
                    Clinical Profile & Care Snapshot
                  </h3>
                  <p className="text-xs font-medium text-slate-500 truncate">
                    Verified EHR chart · {selectedHospital?.name || 'Registered Hospital'}
                    {enrichment.extraMeta?.updatedAt
                      ? ` · Updated ${formatDisplayDate(enrichment.extraMeta.updatedAt)}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {mergedPatient.relationship && (
                  <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                    {mergedPatient.relationship}
                  </span>
                )}
                {mergedPatient.maritalStatus && mergedPatient.maritalStatus !== '—' && (
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {mergedPatient.maritalStatus}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/patient/health-summary')}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer ml-1"
                >
                  Full Summary <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* 4 Clinical Alert & Profile Callouts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-700" /> Known Allergies
                </p>
                <div className="mt-2 text-sm font-bold text-amber-950">
                  <ExpandableText
                    text={mergedPatient.allergies || 'No known allergies on record'}
                    maxLength={85}
                    popoverTitle="Recorded Allergies"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <Activity size={14} className="text-indigo-700" /> Chronic Conditions
                </p>
                <div className="mt-2 text-sm font-bold text-indigo-950">
                  <ExpandableText
                    text={mergedPatient.chronicDiseases || 'None recorded'}
                    maxLength={85}
                    popoverTitle="Chronic Conditions"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                  <Stethoscope size={14} className="text-emerald-700" /> Primary Diagnosis & History
                </p>
                <div className="mt-2 text-sm font-bold text-emerald-950">
                  <ExpandableText
                    text={
                      mergedPatient.diagnosis ||
                      mergedPatient.medicalHistory ||
                      enrichment.dashboardExtra?.summaryNote ||
                      'Routine healthcare checkup'
                    }
                    maxLength={85}
                    popoverTitle="Diagnosis & Clinical History"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-violet-200 bg-violet-50/80 p-4 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-violet-900 flex items-center gap-1.5">
                  <Pill size={14} className="text-violet-700" /> Active Medications
                </p>
                <div className="mt-2 text-sm font-bold text-violet-950">
                  <ExpandableText
                    text={mergedPatient.currentMedications || 'No active medication regimen listed'}
                    maxLength={85}
                    popoverTitle="Current Medications"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Care Facility, Latest Visit & Family Care Network Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Building2 size={13} className="text-indigo-600 shrink-0" /> Registered Hospital
              </p>
              <p className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                {selectedHospital?.name || 'Registered Hospital'}
              </p>
              <p className="text-xs text-slate-600 truncate mt-0.5">
                {[selectedHospital?.city, selectedHospital?.state, selectedHospital?.speciality]
                  .filter(Boolean)
                  .join(' · ') || 'Multi Speciality Care'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FileText size={13} className="text-violet-600 shrink-0" /> Latest Clinical Visit
              </p>
              {latestRecord ? (
                <>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                    {latestRecord.diagnosis}
                  </p>
                  <p className="text-xs text-slate-600 truncate mt-0.5">
                    {latestRecord.doctor} · {formatDisplayDate(latestRecord.visitDate)}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1.5 text-sm font-bold text-slate-700">No visits logged yet</p>
                  <p className="text-xs text-slate-500 mt-0.5">Consultations appear here</p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFamilyModalOpen(true)}
              className="rounded-2xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 p-3.5 text-left transition-colors cursor-pointer min-w-0"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-800 flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5">
                  <Users size={13} className="text-indigo-600 shrink-0" /> Family Care Network
                </span>
                <ChevronRight size={13} className="text-indigo-600 shrink-0" />
              </p>
              <p className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                {enrichment.familyMembers.length > 0
                  ? enrichment.familyMembers.map((f) => f.fullName).slice(0, 2).join(', ')
                  : effectiveFamilyCount > 0
                    ? `${effectiveFamilyCount} linked profile${effectiveFamilyCount === 1 ? '' : 's'}`
                    : 'Primary Account'}
              </p>
              <p className="text-xs text-indigo-700 font-medium truncate mt-0.5">
                {enrichment.familyMembers.length > 0
                  ? `${enrichment.familyMembers.length} member${enrichment.familyMembers.length === 1 ? '' : 's'} · View details`
                  : 'View contacts & bed history'}
              </p>
            </button>
          </div>
        </section>
      </div>

      {/* KPI Module Summary Bento Strip */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {kpiModules.map(({ title, value, subValue, icon: Icon, accent, barColor, percent, to }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(to)}
            className={`p-5 text-left ${patientCardHover} border-indigo-100/90 cursor-pointer group bg-white flex flex-col justify-between gap-3`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wider font-bold text-slate-500 truncate">
                  {title}
                </p>
                <p className="mt-1.5 text-2xl font-black text-slate-900 tracking-tight">{value}</p>
                <p className="text-xs mt-1 text-slate-600 font-medium truncate">{subValue}</p>
              </div>
              <div
                className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${accent}`}
              >
                <Icon size={20} />
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${Math.max(percent, value > 0 ? 12 : 0)}%` }}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Next Appointment Spotlight + Care Team (7) & Billing + Document Vault (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between space-y-5 bg-white`}>
          <div className="space-y-4">
            <div className={patientSectionHeader}>
              <div className="flex items-center gap-2">
                <Calendar size={17} className="text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  {upcomingAppointments.length > 0
                    ? 'Next Scheduled Appointment'
                    : 'Latest Appointment & Care Team'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/patient/appointments')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
              >
                Manage all <ChevronRight size={14} />
              </button>
            </div>

            {!nextAppointment ? (
              <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-6 text-center">
                <p className="text-sm font-bold text-slate-900">No appointments scheduled</p>
                <p className="text-xs text-slate-600 mt-1">
                  Book an in-person or video consultation with your hospital care team anytime.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm"
                  onClick={() => navigate('/patient/appointments')}
                >
                  <CalendarPlus size={14} /> Schedule Visit
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/75 via-white to-sky-50/70 p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <PatientAvatar
                      photoUrl={nextAppointment.doctorPhoto}
                      fullName={nextAppointment.doctorName}
                      sizeClass="h-14 w-14"
                      textClass="text-lg"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={nextAppointment.status} />
                        <span className="text-xs font-mono font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                          #{nextAppointment.id}
                        </span>
                        {nextAppointment.tokenNumber && (
                          <span className="rounded-md bg-indigo-600 text-white px-2.5 py-0.5 text-xs font-bold shadow-xs">
                            Token #{nextAppointment.tokenNumber}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-2 text-lg font-extrabold text-slate-900 truncate">
                        {nextAppointment.doctorName}
                      </h4>
                      <p className="text-xs font-semibold text-indigo-700 flex items-center gap-1.5 mt-0.5">
                        {nextAppointment.consultationType === 'Video' ? (
                          <Video size={13} className="shrink-0" />
                        ) : (
                          <Stethoscope size={13} className="shrink-0" />
                        )}
                        <span>
                          {nextAppointment.department} · {nextAppointment.consultationType}
                        </span>
                        {typeof nextAppointment.fee === 'number' && nextAppointment.fee > 0 && (
                          <span className="text-slate-600">
                            · {formatCurrencyINR(nextAppointment.fee)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0 rounded-xl bg-white border border-indigo-100 px-3.5 py-2.5">
                    <p className="text-xs font-extrabold text-slate-900">
                      {formatDisplayDate(nextAppointment.date)}
                    </p>
                    <p className="text-xs text-indigo-700 font-bold mt-0.5 flex items-center sm:justify-end gap-1">
                      <Clock size={12} /> {nextAppointment.time}
                    </p>
                  </div>
                </div>

                {(nextAppointment.symptoms || nextAppointment.notes) && (
                  <div className="rounded-xl bg-white/90 border border-indigo-100 px-3.5 py-2.5 text-xs text-slate-700">
                    <span className="font-bold text-slate-900">Visit reason: </span>
                    {nextAppointment.symptoms || nextAppointment.notes}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-600 font-medium flex items-center gap-1.5 truncate">
                    <Building2 size={13} className="text-indigo-600 shrink-0" />
                    <span className="truncate">{nextAppointment.hospital}</span>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedAppt(nextAppointment)}
                    className="border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold"
                  >
                    <Eye size={13} /> Inspect Visit
                  </Button>
                </div>
              </div>
            )}

            {secondaryAppointments.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Upcoming Queue
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {secondaryAppointments.map((appt) => (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => setSelectedAppt(appt)}
                      className="rounded-xl border border-indigo-100 bg-slate-50/70 hover:bg-indigo-50/60 p-3 text-left transition-colors cursor-pointer min-w-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {appt.doctorName}
                        </span>
                        <StatusBadge status={appt.status} />
                      </div>
                      <p className="text-xs text-indigo-700 font-medium mt-1 truncate">
                        {appt.department}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        {formatDisplayDate(appt.date)} · {appt.time}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Hospital Care Team Directory Preview */}
          {careTeamDoctors.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <UserCheck size={13} className="text-indigo-600" /> Hospital Specialists
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/patient/appointments')}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  Book Doctor →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {careTeamDoctors.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 flex items-center gap-2.5 min-w-0"
                  >
                    <PatientAvatar
                      photoUrl={doc.photo}
                      fullName={doc.name}
                      sizeClass="h-9 w-9"
                      textClass="text-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{doc.name}</p>
                      <p className="text-xs text-slate-600 truncate">{doc.departmentName}</p>
                      {doc.fee > 0 && (
                        <p className="text-xs font-semibold text-indigo-700">
                          {formatCurrencyINR(doc.fee)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Billing Settlement & Health Document Vault */}
        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between space-y-4 bg-white`}>
          <div className="space-y-4">
            <div className={patientSectionHeader}>
              <div className="flex items-center gap-2">
                <Receipt size={17} className="text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Billing & Document Vault
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/patient/billing')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
              >
                All Invoices <ChevronRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Billed
                </p>
                <p className="mt-1 text-lg font-black text-slate-900">
                  {formatCurrencyINR(billingSummary.totalBilled)}
                </p>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  {billingSummary.totalBills} invoice{billingSummary.totalBills === 1 ? '' : 's'}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-3.5 ${
                  billingSummary.outstandingDue > 0
                    ? 'border-amber-200 bg-amber-50/80'
                    : 'border-emerald-200 bg-emerald-50/80'
                }`}
              >
                <p
                  className={`text-xs font-bold uppercase tracking-wider ${
                    billingSummary.outstandingDue > 0 ? 'text-amber-800' : 'text-emerald-800'
                  }`}
                >
                  Balance Due
                </p>
                <p className="mt-1 text-lg font-black text-slate-900">
                  {formatCurrencyINR(billingSummary.outstandingDue)}
                </p>
                <p className="text-xs text-slate-700 font-medium mt-0.5">
                  Paid: {formatCurrencyINR(billingSummary.totalPaid)}
                </p>
              </div>
            </div>

            {billingSummary.totalBills > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span className="flex items-center gap-1">
                    <IndianRupee size={12} className="text-emerald-600" /> Payment Settlement
                  </span>
                  <span className="font-bold text-slate-900">
                    {billingSummary.settlementPercent}% settled
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      billingSummary.outstandingDue > 0 ? 'bg-amber-500' : 'bg-emerald-600'
                    }`}
                    style={{ width: `${billingSummary.settlementPercent}%` }}
                  />
                </div>
              </div>
            )}

            {bills.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Invoices
                </p>
                <ul className="space-y-2">
                  {bills.slice(0, 2).map((bill) => (
                    <li
                      key={bill.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {bill.description}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {bill.id} · {formatDisplayDate(bill.date)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900">
                          {formatCurrencyINR(bill.amount)}
                        </span>
                        <StatusBadge status={bill.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Document Vault Quick Preview + Direct View/Download */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FolderOpen size={13} className="text-indigo-600" /> Health Vault ({documents.length})
              </p>
              <button
                type="button"
                onClick={() => navigate('/patient/documents')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Open Vault →
              </button>
            </div>

            {documents.length === 0 ? (
              <button
                type="button"
                onClick={() => navigate('/patient/documents')}
                className="w-full flex items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-slate-50/80 hover:bg-indigo-50/50 p-3.5 text-left transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0">
                    <FolderOpen size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">No documents uploaded yet</p>
                    <p className="text-xs text-slate-600 truncate">
                      Open Document Repository
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-400 shrink-0" />
              </button>
            ) : (
              <ul className="space-y-2">
                {documents.slice(0, 2).map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{doc.name}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {doc.category} · {doc.size} · {formatDisplayDate(doc.date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Preview ${doc.name}`}
                        title="Preview document"
                        disabled={downloadingKey === `doc-view-${doc.id}`}
                        onClick={() =>
                          runDownload(
                            `doc-view-${doc.id}`,
                            () => viewPatientDocumentAsset(mergedPatient.numericId, doc),
                            'Document preview opened',
                            'Preview unavailable for this document'
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Download ${doc.name}`}
                        title="Download document"
                        disabled={downloadingKey === `doc-dl-${doc.id}`}
                        onClick={() =>
                          runDownload(
                            `doc-dl-${doc.id}`,
                            () => downloadPatientDocumentAsset(mergedPatient.numericId, doc),
                            'Document downloaded',
                            'Unable to download document'
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                      >
                        {downloadingKey === `doc-dl-${doc.id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Download size={14} />
                        )}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* 4 Clinical Feed Bento Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Prescriptions & Daily Medication Schedule */}
        <section className={`${patientCard} p-5 sm:p-6 bg-white space-y-4`}>
          <div className={patientSectionHeader}>
            <div className="flex items-center gap-2">
              <Pill size={17} className="text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Prescriptions & Daily Regimen
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/prescriptions')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={14} />
            </button>
          </div>

          {dailyMedicationSchedule.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                Daily Medicine Schedule ({dailyMedicationSchedule.slice(0, 4).length} active)
              </p>
              <div className="space-y-2">
                {dailyMedicationSchedule.slice(0, 4).map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-emerald-100 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.medicine}{' '}
                        <span className="font-medium text-slate-600">({item.dosage})</span>
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.duration} · {item.doctor}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!item.morning && !item.afternoon && !item.night ? (
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          As directed
                        </span>
                      ) : (
                        <>
                          <span
                            title="Morning"
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold border ${
                              item.morning
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            <Sunrise size={11} /> M
                          </span>
                          <span
                            title="Afternoon"
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold border ${
                              item.afternoon
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            <Sun size={11} /> A
                          </span>
                          <span
                            title="Night"
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold border ${
                              item.night
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            <Moon size={11} /> N
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prescriptions.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No prescriptions recorded for your profile yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {prescriptions.slice(0, 3).map((rx) => (
                <li
                  key={rx.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{rx.doctor}</p>
                        <StatusBadge status={rx.status || 'Active'} />
                      </div>
                      <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                        {rx.department} · {formatDisplayDate(rx.date)}
                      </p>
                      {rx.medicines.length > 0 ? (
                        <p className="text-xs text-slate-700 font-medium mt-1.5 truncate">
                          {rx.medicines
                            .map(
                              (m) =>
                                `${m.medicine}${
                                  m.dosage && m.dosage !== 'As directed' ? ` (${m.dosage})` : ''
                                }`
                            )
                            .join(', ')}
                        </p>
                      ) : rx.instructions ? (
                        <p className="text-xs text-slate-600 mt-1.5 truncate">{rx.instructions}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Inspect prescription ${rx.id}`}
                        title="Inspect prescription"
                        onClick={() => setSelectedRx(rx)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        <Eye size={14} />
                      </button>
                      {rx.numericId && (
                        <button
                          type="button"
                          aria-label={`Download prescription ${rx.id}`}
                          title="Download Rx PDF"
                          disabled={downloadingKey === `rx-${rx.id}`}
                          onClick={() =>
                            runDownload(
                              `rx-${rx.id}`,
                              () => downloadPrescriptionAsset(rx),
                              'Prescription PDF downloaded',
                              'Unable to download prescription PDF'
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                        >
                          {downloadingKey === `rx-${rx.id}` ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Diagnostics & Lab Reports */}
        <section className={`${patientCard} p-5 sm:p-6 bg-white space-y-4`}>
          <div className={patientSectionHeader}>
            <div className="flex items-center gap-2">
              <FlaskConical size={17} className="text-amber-600" />
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Diagnostics & Lab Reports
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'all', label: `All (${labReports.length})` },
                    { id: 'pending', label: `Pending (${labStats.pending.length})` },
                    { id: 'completed', label: `Ready (${labStats.completed.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLabFilter(f.id)}
                    className={`rounded-lg px-2 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                      labFilter === f.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => navigate('/patient/lab-reports')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
              >
                All <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {visibleLabs.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {labReports.length === 0
                ? 'No lab orders or reports available yet.'
                : 'No lab items match the selected filter.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {visibleLabs.map((lab) => {
                const isPending = lab.status !== 'Completed';
                const canDownload = Boolean(lab.numericId || lab.reportPath);
                return (
                  <li
                    key={lab.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 ${
                      isPending
                        ? 'border-amber-200 bg-amber-50/60'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{lab.testName}</p>
                        <StatusBadge status={lab.status} />
                        {lab.priority && lab.priority.toLowerCase() !== 'normal' && (
                          <span className="rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-800">
                            {lab.priority}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">
                        <span className="font-mono text-slate-500">#{lab.id}</span> ·{' '}
                        {formatDisplayDate(lab.reportDate || lab.collectionDate)} · {lab.doctor}
                        {lab.resultSummary ? ` · ${lab.resultSummary}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Inspect lab ${lab.testName}`}
                        title="Inspect lab details"
                        onClick={() => setSelectedLab(lab)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        <Eye size={14} />
                      </button>
                      {canDownload && (
                        <button
                          type="button"
                          aria-label={`Download lab report ${lab.testName}`}
                          title="Download lab report PDF"
                          disabled={downloadingKey === `lab-${lab.id}`}
                          onClick={() =>
                            runDownload(
                              `lab-${lab.id}`,
                              () => downloadLabReportAsset(lab),
                              'Lab report downloaded',
                              'Lab report PDF is not available yet'
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                        >
                          {downloadingKey === `lab-${lab.id}` ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Medical Records & Inpatient Admissions */}
        <section className={`${patientCard} p-5 sm:p-6 bg-white space-y-4`}>
          <div className={patientSectionHeader}>
            <div className="flex items-center gap-2">
              <FileText size={17} className="text-violet-600" />
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Clinical Records & Admissions
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {discharges.length > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRecordTab('records')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                      recordTab === 'records'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50'
                    }`}
                  >
                    Visits ({records.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordTab('discharges')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                      recordTab === 'discharges'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50'
                    }`}
                  >
                    Inpatient ({discharges.length})
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  navigate(recordTab === 'discharges' ? '/patient/discharge-summary' : '/patient/records')
                }
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
              >
                View all <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {recordTab === 'discharges' && discharges.length > 0 ? (
            <ul className="space-y-3">
              {discharges.slice(0, 3).map((dis) => (
                <li
                  key={dis.id}
                  className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{dis.diagnosis}</p>
                      <StatusBadge status={dis.status} />
                    </div>
                    <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                      {dis.doctor} · {dis.department}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      Admitted {formatDisplayDate(dis.admissionDate)}
                      {dis.dischargeDate
                        ? ` · Discharged ${formatDisplayDate(dis.dischargeDate)}`
                        : ' · Currently admitted'}
                      {` · ${dis.stayDays}d`}
                    </p>
                    {dis.followUp && (
                      <p className="text-xs text-slate-700 mt-1 line-clamp-2">
                        Follow-up: {dis.followUp}
                      </p>
                    )}
                  </div>
                  {dis.numericId && (
                    <button
                      type="button"
                      aria-label={`Download gate pass ${dis.id}`}
                      title="Download Gate Pass"
                      disabled={downloadingKey === `dis-${dis.id}`}
                      onClick={() =>
                        runDownload(
                          `dis-${dis.id}`,
                          () => downloadDischargeGatePassAsset(dis),
                          'Discharge gate pass downloaded',
                          'Gate pass PDF unavailable'
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      {downloadingKey === `dis-${dis.id}` ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : recentRecords.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              No medical records recorded yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {recentRecords.map((rec) => (
                <li
                  key={rec.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{rec.diagnosis}</p>
                      <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                        {rec.doctor} · {rec.reportType || 'Medical Record'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {formatDisplayDate(rec.visitDate)}
                      </p>
                      {(rec.notes || rec.symptoms) && (
                        <p className="text-xs text-slate-700 mt-1.5 line-clamp-2">
                          {rec.notes || rec.symptoms}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Inspect medical record ${rec.id}`}
                        title="Inspect record"
                        onClick={() => setSelectedRecord(rec)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        <Eye size={14} />
                      </button>
                      {(rec.numericId || rec.filePath) && (
                        <button
                          type="button"
                          aria-label={`Download medical record ${rec.id}`}
                          title="Download record PDF"
                          disabled={downloadingKey === `rec-${rec.id}`}
                          onClick={() =>
                            runDownload(
                              `rec-${rec.id}`,
                              () => downloadMedicalRecordAsset(rec),
                              'Medical record downloaded',
                              'No downloadable PDF attached to this visit'
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
                        >
                          {downloadingKey === `rec-${rec.id}` ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Alerts & Smart Notifications */}
        <section className={`${patientCard} p-5 sm:p-6 bg-white space-y-4`}>
          <div className={patientSectionHeader}>
            <div className="flex items-center gap-2">
              <Bell size={17} className="text-rose-600" />
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Alerts & Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="h-5 min-w-5 px-2 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAllNotifs}
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCheck size={13} /> Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/patient/notifications')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5 cursor-pointer"
              >
                View all <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {enrichment.notificationCounts && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'Critical', val: enrichment.notificationCounts.critical, cls: 'bg-rose-50 text-rose-800 border-rose-200' },
                { label: 'Doctors', val: enrichment.notificationCounts.doctors, cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
                { label: 'Meds', val: enrichment.notificationCounts.medication, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                { label: 'Updates', val: enrichment.notificationCounts.updates, cls: 'bg-sky-50 text-sky-800 border-sky-200' },
              ]
                .filter((c) => c.val > 0)
                .map((c) => (
                  <span
                    key={c.label}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${c.cls}`}
                  >
                    {c.label}: {c.val}
                  </span>
                ))}
            </div>
          )}

          {displayNotifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              You&apos;re all caught up with your clinical alerts.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {displayNotifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    n.read
                      ? 'border-slate-200/80 bg-slate-50/70'
                      : 'border-rose-200 bg-rose-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-xs font-bold uppercase tracking-wider ${
                            n.read ? 'text-slate-600' : 'text-rose-700'
                          }`}
                        >
                          {n.category}
                        </span>
                        {n.date && (
                          <span className="text-xs text-slate-500">
                            · {formatDisplayDate(n.date)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{n.title}</p>
                      {n.description && (
                        <p className="text-xs text-slate-700 mt-1 line-clamp-2">{n.description}</p>
                      )}
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        disabled={markingNotifId === n.id}
                        onClick={() => handleMarkNotificationRead(n.id)}
                        title="Mark as read"
                        aria-label={`Mark notification ${n.title} as read`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      >
                        {markingNotifId === n.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Check size={14} />
                        )}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Explore Your Health Hub */}
      <section className={`${patientCard} p-5 sm:p-6 bg-white`}>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-bold text-slate-900">Explore Your Health Hub</h3>
          <span className="text-xs font-medium text-slate-500">Direct portal modules</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            {
              label: 'Appointments',
              count: appointments.length,
              icon: Calendar,
              to: '/patient/appointments',
              color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100/70',
            },
            {
              label: 'Health Summary',
              count: 0,
              icon: HeartPulse,
              to: '/patient/health-summary',
              color: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100/70',
            },
            {
              label: 'Prescriptions',
              count: prescriptions.length,
              icon: Pill,
              to: '/patient/prescriptions',
              color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70',
            },
            {
              label: 'Lab Reports',
              count: labReports.length,
              icon: FlaskConical,
              to: '/patient/lab-reports',
              color: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
            },
            {
              label: 'Records',
              count: records.length,
              icon: FileText,
              to: '/patient/records',
              color: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100/70',
            },
            {
              label: 'Documents',
              count: documents.length,
              icon: FolderOpen,
              to: '/patient/documents',
              color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100/70',
            },
            {
              label: 'Billing',
              count: bills.length,
              icon: Receipt,
              to: '/patient/billing',
              color: 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100/70',
            },
            {
              label: 'Discharge & Settings',
              count: discharges.length,
              icon: discharges.length > 0 ? ClipboardCheck : Settings,
              to: discharges.length > 0 ? '/patient/discharge-summary' : '/patient/settings',
              color: 'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100/70',
            },
          ].map(({ label, count, icon: Icon, to, color }) => (
            <button
              key={label}
              type="button"
              onClick={() => navigate(to)}
              className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border transition-all hover:shadow-xs cursor-pointer ${color}`}
            >
              <Icon size={20} />
              <span className="text-xs font-bold text-center leading-tight">{label}</span>
              {count > 0 && (
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Appointment Inspection Dialog */}
      <Dialog open={Boolean(selectedAppt)} onOpenChange={(open) => !open && setSelectedAppt(null)}>
        <DialogContent className={patientDialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="text-indigo-600" size={18} />
              Appointment Details
            </DialogTitle>
          </DialogHeader>
          {selectedAppt && (
            <div className="space-y-3 text-sm text-slate-700 mt-1">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500 font-semibold">Appointment ID</span>
                  <span className="font-mono font-bold text-slate-900">{selectedAppt.id}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500 font-semibold">Status</span>
                  <StatusBadge status={selectedAppt.status} />
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500 font-semibold">Doctor</span>
                  <span className="font-bold text-slate-900">{selectedAppt.doctorName}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500 font-semibold">Department</span>
                  <span className="font-semibold text-indigo-700">{selectedAppt.department}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500 font-semibold">Date & Time</span>
                  <span className="font-bold text-slate-900">
                    {formatDisplayDate(selectedAppt.date)} · {selectedAppt.time}
                  </span>
                </div>
                {selectedAppt.tokenNumber && (
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-500 font-semibold">Queue Token</span>
                    <span className="font-bold text-indigo-700">#{selectedAppt.tokenNumber}</span>
                  </div>
                )}
              </div>
              {selectedAppt.symptoms && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <p className="font-bold uppercase text-slate-500 mb-1">Symptoms</p>
                  <p className="text-slate-800">{selectedAppt.symptoms}</p>
                </div>
              )}
              {selectedAppt.notes && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <p className="font-bold uppercase text-slate-500 mb-1">Notes</p>
                  <p className="text-slate-800">{selectedAppt.notes}</p>
                </div>
              )}
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedAppt(null);
                    navigate('/patient/appointments');
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                >
                  Open Appointments Page
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Prescription Inspection Dialog */}
      <Dialog open={Boolean(selectedRx)} onOpenChange={(open) => !open && setSelectedRx(null)}>
        <DialogContent className={patientDialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Pill className="text-emerald-600" size={18} />
              Prescription {selectedRx?.id}
            </DialogTitle>
          </DialogHeader>
          {selectedRx && (
            <div className="space-y-3 text-xs text-slate-700 mt-1">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm">{selectedRx.doctor}</span>
                  <StatusBadge status={selectedRx.status || 'Active'} />
                </div>
                <p className="text-indigo-700 font-semibold">
                  {selectedRx.department} · {formatDisplayDate(selectedRx.date)}
                </p>
              </div>
              {selectedRx.medicines.length > 0 ? (
                <div className="space-y-2">
                  {selectedRx.medicines.map((m, idx) => (
                    <div
                      key={`${m.medicine}-${idx}`}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 text-sm">{m.medicine}</span>
                        <span className="font-semibold text-emerald-800">{m.dosage}</span>
                      </div>
                      <p className="text-slate-600">
                        Duration: {m.duration}
                        {m.frequency ? ` · ${m.frequency}` : ''}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        {m.morning && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                            Morning
                          </span>
                        )}
                        {m.afternoon && (
                          <span className="rounded bg-sky-100 px-2 py-0.5 font-bold text-sky-900">
                            Afternoon
                          </span>
                        )}
                        {m.night && (
                          <span className="rounded bg-indigo-100 px-2 py-0.5 font-bold text-indigo-900">
                            Night
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-600">No structured medicines attached.</p>
              )}
              {selectedRx.instructions && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="font-bold uppercase text-slate-500 mb-1">Instructions</p>
                  <p className="text-slate-800">{selectedRx.instructions}</p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                {selectedRx.numericId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      runDownload(
                        `rx-modal-${selectedRx.id}`,
                        () => downloadPrescriptionAsset(selectedRx),
                        'Prescription PDF downloaded',
                        'Unable to download prescription PDF'
                      )
                    }
                    className="border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold"
                  >
                    <Download size={13} /> Download PDF
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedRx(null);
                    navigate('/patient/prescriptions');
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                >
                  Open Prescriptions
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Lab Report Inspection Dialog */}
      <Dialog open={Boolean(selectedLab)} onOpenChange={(open) => !open && setSelectedLab(null)}>
        <DialogContent className={patientDialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FlaskConical className="text-amber-600" size={18} />
              {selectedLab?.testName}
            </DialogTitle>
          </DialogHeader>
          {selectedLab && (
            <div className="space-y-3 text-xs text-slate-700 mt-1">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Order / Report ID</span>
                  <span className="font-mono font-bold text-slate-900">{selectedLab.id}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Status</span>
                  <StatusBadge status={selectedLab.status} />
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Ordering Doctor</span>
                  <span className="font-bold text-slate-900">{selectedLab.doctor}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Collected</span>
                  <span className="font-semibold text-slate-900">
                    {formatDisplayDate(selectedLab.collectionDate)}
                  </span>
                </div>
                {selectedLab.reportDate && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-semibold">Reported</span>
                    <span className="font-semibold text-slate-900">
                      {formatDisplayDate(selectedLab.reportDate)}
                    </span>
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <p className="font-bold uppercase text-slate-500 mb-1">Summary / Findings</p>
                <p className="text-slate-800">{selectedLab.resultSummary}</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                {(selectedLab.numericId || selectedLab.reportPath) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      runDownload(
                        `lab-modal-${selectedLab.id}`,
                        () => downloadLabReportAsset(selectedLab),
                        'Lab report downloaded',
                        'Lab report PDF is unavailable'
                      )
                    }
                    className="border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold"
                  >
                    <Download size={13} /> Download PDF
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedLab(null);
                    navigate('/patient/lab-reports');
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                >
                  Open Lab Reports
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Medical Record Inspection Dialog */}
      <Dialog
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => !open && setSelectedRecord(null)}
      >
        <DialogContent className={patientDialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileText className="text-violet-600" size={18} />
              {selectedRecord?.diagnosis}
            </DialogTitle>
          </DialogHeader>
          {selectedRecord && (
            <div className="space-y-3 text-xs text-slate-700 mt-1">
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Record ID</span>
                  <span className="font-mono font-bold text-slate-900">{selectedRecord.id}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Visit Date</span>
                  <span className="font-bold text-slate-900">
                    {formatDisplayDate(selectedRecord.visitDate)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Physician</span>
                  <span className="font-bold text-slate-900">{selectedRecord.doctor}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Record Type</span>
                  <span className="font-semibold text-indigo-700">
                    {selectedRecord.reportType || 'Medical Record'}
                  </span>
                </div>
              </div>
              {selectedRecord.symptoms && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="font-bold uppercase text-slate-500 mb-1">Symptoms</p>
                  <p className="text-slate-800">{selectedRecord.symptoms}</p>
                </div>
              )}
              {(selectedRecord.notes || selectedRecord.treatment) && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="font-bold uppercase text-slate-500 mb-1">Clinical Notes</p>
                  <p className="text-slate-800">
                    {selectedRecord.notes || selectedRecord.treatment}
                  </p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                {(selectedRecord.numericId || selectedRecord.filePath) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      runDownload(
                        `rec-modal-${selectedRecord.id}`,
                        () => downloadMedicalRecordAsset(selectedRecord),
                        'Medical record downloaded',
                        'No attached PDF for this record'
                      )
                    }
                    className="border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold"
                  >
                    <Download size={13} /> Download PDF
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedRecord(null);
                    navigate('/patient/records');
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
                >
                  Open Medical Records
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Family & Bed History Dialog */}
      <Dialog open={familyModalOpen} onOpenChange={setFamilyModalOpen}>
        <DialogContent className={patientDialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="text-indigo-600" size={18} />
              Family Care Network & Bed History
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-xs text-slate-700 mt-1">
            <div>
              <p className="font-bold uppercase tracking-wider text-slate-500 mb-2">
                Linked Family Members ({enrichment.familyMembers.length})
              </p>
              {enrichment.familyMembers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-500">
                  No additional family members are linked to this patient profile yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {enrichment.familyMembers.map((fm) => (
                    <li
                      key={fm.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">{fm.fullName}</p>
                        <p className="text-indigo-700 font-semibold">{fm.relationship}</p>
                      </div>
                      <div className="text-right shrink-0">
                        {fm.phone && <p className="font-semibold text-slate-800">{fm.phone}</p>}
                        {fm.email && <p className="text-slate-500">{fm.email}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {enrichment.extraMeta?.bedHistory && enrichment.extraMeta.bedHistory.length > 0 && (
              <div>
                <p className="font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Hospital Bed / Ward History
                </p>
                <ul className="space-y-2">
                  {enrichment.extraMeta.bedHistory.map((bh) => (
                    <li
                      key={bh.id}
                      className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {bh.ward} · {bh.room} · {bh.bed}
                        </p>
                        <p className="text-slate-600">
                          Admitted: {bh.admittedAt ? formatDisplayDate(bh.admittedAt) : '—'}
                          {bh.releasedAt ? ` · Released: ${formatDisplayDate(bh.releasedAt)}` : ''}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              {availablePatientsForHospital.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setFamilyModalOpen(false);
                    navigate('/patient/select-patient');
                  }}
                  className="border-indigo-200 bg-white text-indigo-700 rounded-xl text-xs font-bold"
                >
                  Switch Active Profile
                </Button>
              )}
              <Button
                type="button"
                onClick={() => {
                  setFamilyModalOpen(false);
                  navigate('/patient/profile');
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
              >
                <User size={13} /> Manage Profile
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
