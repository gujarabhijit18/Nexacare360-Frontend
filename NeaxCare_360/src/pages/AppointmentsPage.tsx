import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { normalizeAppLanguage } from '@/i18n';
import { useApp } from '../context/AppContext';
import { StatCard } from '@/components/cards/StatCard';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Calendar,
  Clock,
  User,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  Filter,
  Loader2,
  UserCheck,
  LogOut,
  LogIn,
  Hospital,
  Bed,
  Flag,
  Stethoscope,
  CalendarDays,
  CalendarCheck,
  CalendarClock,
  Hourglass,
  CheckCircle2,
  Activity,
  XCircle,
  Download,
  ChevronDown,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  Appointment,
  AppointmentBedAllocation,
  mapApiAppointmentToFrontend,
  formatStatusLabel,
  buildAppointmentNameLookups,
  enrichAppointmentsWithNames,
  isScheduledApiAppointment,
  isWaitingApiAppointment,
  isPendingApiAppointment,
  isConfirmedApiAppointment,
  isCompletedApiAppointment,
  isCheckedOutApiAppointment,
  isAdmittedApiAppointment,
  isCancelledApiAppointment,
  isCheckedInApiAppointment,
  isInProgressApiAppointment,
  normalizeBedAllocation,
  hasActiveBedAllocation,
} from '../data/appointments';
import { demoDoctors } from '@/data/doctors';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Pagination } from '@/components/ui/Pagination';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { BookAppointmentModal } from '@/components/appointments/BookAppointmentModal';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { StatusMessagePopup } from '@/components/ui/StatusMessagePopup';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { showApiError } from '@/utils/showApiError';
import {
  listAppointmentsApi,
  createAppointmentApi,
  updateAppointmentApi,
  deleteAppointmentApi,
  confirmAppointmentApi,
  cancelAppointmentApi,
  rescheduleAppointmentApi,
  getTodayAppointmentsApi,
  downloadTodayAppointmentsApi,
  getUpcomingAppointmentsApi,
  getCalendarAppointmentsApi,
  checkOutAppointmentApi,
  checkInAppointmentApi,
  completeQueueTokenApi,
  recommendAppointmentAdmissionApi,
  getAppointmentByIdApi,
  listPatientsApi,
  listDoctorsApi,
  getPatientByIdApi,
  getDoctorByIdApi,
  getDoctorScheduleApi,
  listDepartmentsApi,
  clearApiCache,
  listFloorsApi,
} from '../api/api';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';
import { OfflineCachedDataNotice } from '@/components/common/OfflineCachedDataNotice';
import {
  createTempAppointmentId,
  deleteOfflineAppointment,
  enqueueOfflineMutation,
  getOfflineMetadata,
  readOfflineAppointments,
  readOfflineDoctors,
  readOfflinePatients,
  saveOfflineAppointments,
  saveOfflineDoctors,
  saveOfflineDoctorSchedule,
  saveOfflinePatients,
  readOfflineDoctorSchedule,
} from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import {
  DEFAULT_OFFLINE_SLOTS,
  expandDoctorScheduleToSlots,
  filterFreeAppointmentSlots,
  isAppointmentSlotTaken,
} from '@/components/appointments/appointmentSlotUtils';


const APPOINTMENT_STATUS_I18N_KEY: Record<string, string> = {
  All: 'status.all',
  Scheduled: 'status.scheduled',
  Completed: 'status.completed',
  Cancelled: 'status.cancelled',
  Pending: 'status.pending',
  Confirmed: 'status.confirmed',
  'In Progress': 'status.inProgress',
  'Checked-In': 'status.checkedIn',
  'Checked-Out': 'status.checkedOut',
  Admitted: 'status.admitted',
  Waiting: 'status.waiting',
};

function translateAppointmentStatus(status: string, t: TFunction): string {
  const key = APPOINTMENT_STATUS_I18N_KEY[status];
  return key ? t(key) : status;
}

const normalizeAdmissionStatusFilter = (status: unknown): string =>
  String(status ?? '').toLowerCase().replace(/[_-]+/g, ' ').trim();

const WARD_OPTION_I18N_KEY: Record<string, string> = {
  'General Ward': 'appointmentManagement.wards.generalWard',
  ICU: 'appointmentManagement.wards.icu',
  'Emergency Ward': 'appointmentManagement.wards.emergencyWard',
  'Private Ward': 'appointmentManagement.wards.privateWard',
};

function translateWardLabel(ward: string, t: TFunction): string {
  const key = WARD_OPTION_I18N_KEY[ward];
  return key ? t(key) : ward;
}

function formatLocalDateYmd(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isAppointmentDateInPast(appointmentDate: string, appointmentTime?: string): boolean {
  const datePart = (appointmentDate || '').split('T')[0];
  if (!datePart) return false;

  const todayStr = formatLocalDateYmd(new Date());
  if (datePart < todayStr) return true;
  if (datePart > todayStr) return false;

  if (!appointmentTime?.trim()) return false;

  let hours = 0;
  let minutes = 0;
  const twelveHour = appointmentTime.trim().match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (twelveHour) {
    hours = parseInt(twelveHour[1], 10);
    minutes = parseInt(twelveHour[2], 10);
    const ampm = twelveHour[3].toUpperCase();
    if (ampm === 'PM' && hours !== 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
  } else {
    const twentyFour = appointmentTime.trim().match(/^(\d{1,2}):(\d{2})/);
    if (!twentyFour) return false;
    hours = parseInt(twentyFour[1], 10);
    minutes = parseInt(twentyFour[2], 10);
  }

  const slot = new Date();
  slot.setHours(hours, minutes, 0, 0);
  return slot.getTime() < Date.now();
}

function resolveAppointmentNotesUpdateErrorMessage(err: unknown, t: TFunction): string {
  const raw =
    (typeof err === 'object' && err !== null && 'message' in err && typeof (err as { message?: string }).message === 'string'
      ? (err as { message: string }).message
      : '') ||
    (typeof err === 'string' ? err : '') ||
    t('appointmentManagement.toasts.updateFailed');

  const lower = raw.toLowerCase();
  if (
    lower.includes('past date') ||
    lower.includes('past appointment') ||
    (lower.includes('reschedule') && lower.includes('past')) ||
    (lower.includes('book') && lower.includes('past'))
  ) {
    return t('appointmentManagement.toasts.cannotUpdateNotesPast');
  }
  return raw;
}

type MetricCardFilter =
  | 'all'
  | 'today'
  | 'scheduled'
  | 'pending'
  | 'confirmed'
  | 'in-progress'
  | 'checked-in'
  | 'completed'
  | 'checked-out'
  | 'cancelled'
  | 'admitted'
  | 'waiting';

const METRIC_LIST_SUFFIX_KEY: Record<MetricCardFilter, string> = {
  all: 'all',
  today: 'today',
  scheduled: 'scheduled',
  pending: 'pending',
  confirmed: 'confirmed',
  'in-progress': 'inProgress',
  'checked-in': 'checkedIn',
  completed: 'completed',
  'checked-out': 'checkedOut',
  cancelled: 'cancelled',
  admitted: 'admitted',
  waiting: 'waiting',
};

function unwrapDoctorPage(res: any) {
  const data = res?.data ?? res;
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  return {
    items,
    pages: Number(data?.pages) || 1,
    size: Number(data?.size) || 1000,
  };
}

async function fetchAllDoctorsFromListApi(): Promise<any[]> {
  const firstPage = unwrapDoctorPage(await listDoctorsApi({ page: 1, size: 1000 }));
  let items = [...firstPage.items];

  if (firstPage.pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: firstPage.pages - 1 }, (_, index) =>
        listDoctorsApi({ page: index + 2, size: firstPage.size })
      )
    );
    items = [...items, ...rest.flatMap((res) => unwrapDoctorPage(res).items)];
  }

  const seen = new Set<string>();
  return items.filter((doc) => {
    const id = String(doc?.id ?? '');
    if (!id || seen.has(id) || doc.is_deleted) return false;
    seen.add(id);
    return true;
  });
}

export const AppointmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, activeRole, refreshAppointments, patients: contextPatients, appointments: contextAppointments } = useApp();
  const canConfirmVisit = ['admin', 'doctor', 'receptionist', 'reception', 'staff'].includes(
    (currentUser?.role || activeRole || '').toLowerCase()
  );
  const canRecommendAdmission = ['admin', 'doctor', 'receptionist', 'reception', 'staff'].includes(
    (currentUser?.role || activeRole || '').toLowerCase()
  );
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);
  const workflowStatusOverridesRef = useRef<Record<string, Appointment['status']>>({});
  const applyWorkflowStatusOverride = useCallback((appointment: Appointment): Appointment => {
    const status = workflowStatusOverridesRef.current[String(appointment.id)];
    return status ? { ...appointment, status } : appointment;
  }, []);
  const setWorkflowAppointmentStatus = (
    appointmentId: string,
    status: Appointment['status'],
    response?: unknown
  ) => {
    const getRecord = (value: unknown): Record<string, unknown> =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : {};
    const responseRecord = getRecord(response);
    const responseData = getRecord(responseRecord.data);
    const nestedResponseData = getRecord(responseData.data);
    const statusRecords = [
      responseRecord,
      responseData,
      nestedResponseData,
    ];
    const appointmentStatus = statusRecords
      .map((record) => record.appointment_status ?? record.appointmentStatus)
      .find((value) => value != null && String(value).trim() !== '');
    const tokenStatus = statusRecords
      .map((record) =>
        record.token_status ??
        record.tokenStatus ??
        record.queue_status ??
        record.queueStatus
      )
      .find((value) => value != null && String(value).trim() !== '');
    const statusUpdates: Partial<Appointment> = {
      ...(appointmentStatus != null
        ? { appointmentStatus: formatStatusLabel(appointmentStatus) }
        : {}),
      ...(tokenStatus != null
        ? {
            tokenStatus: formatStatusLabel(tokenStatus),
            queueStatus: String(tokenStatus),
          }
        : {}),
    };
    workflowStatusOverridesRef.current = {
      ...workflowStatusOverridesRef.current,
      [String(appointmentId)]: status,
    };
    setSelectedApptDetails((current) =>
      current && String(current.id) === String(appointmentId)
        ? { ...current, status, ...statusUpdates }
        : current
    );
    setAppointmentsList((prev) =>
      prev.map((appointment) =>
        String(appointment.id) === String(appointmentId)
          ? { ...appointment, status, ...statusUpdates }
          : appointment
      )
    );
  };
  const [offlineCacheNotice, setOfflineCacheNotice] = useState<{ lastSyncedAt: number | null } | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'Completed' | 'Cancelled'>('All');
  const [metricCardFilter, setMetricCardFilter] = useState<MetricCardFilter | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBookModal, setShowBookModal] = useState(false);
  const [highlightedApptId, setHighlightedApptId] = useState<string | null>(null);
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const dateLocale = useMemo(() => {
    const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
    if (lang === 'hi') return 'hi-IN';
    if (lang === 'mr') return 'mr-IN';
    return 'en-US';
  }, [i18n.language, i18n.resolvedLanguage]);
  const weekdaysShort = useMemo(
    () => t('appointmentManagement.calendar.weekdaysShort', { returnObjects: true }) as string[],
    [t, i18n.language]
  );
  const weekdaysMonth = useMemo(
    () => t('appointmentManagement.calendar.weekdaysMonth', { returnObjects: true }) as string[],
    [t, i18n.language]
  );
  const translateStatus = useCallback((status: string) => translateAppointmentStatus(status, t), [t]);
  const formatVisitCategoryLabel = useCallback(
    (appt: Appointment) => {
      const appointmentType = String(appt.appointmentType || appt.type || '')
        .trim()
        .toUpperCase()
        .replace(/[_-]+/g, ' ');

      if (appointmentType.includes('EMERGENCY') || appointmentType === 'ER' || appointmentType === 'ED') {
        return t('appointmentManagement.detail.emergency', 'Emergency');
      }
      if (appointmentType.includes('IPD') || appointmentType.includes('INPATIENT')) {
        return t('appointmentManagement.detail.ipd');
      }
      if (appointmentType.includes('OPD') || appointmentType.includes('OUTPATIENT')) {
        return t('appointmentManagement.detail.opd');
      }

      const typeToken = `${appt.admissionStatus || ''}`.toUpperCase();
      const isIpd =
        appt.admissionRecommended ||
        appt.status === 'Admitted' ||
        hasActiveBedAllocation(appt.bedAllocation) ||
        typeToken.includes('IPD') ||
        typeToken.includes('INPATIENT') ||
        typeToken.includes('SURGERY') ||
        typeToken.includes('ADMIT');
      return isIpd
        ? t('appointmentManagement.detail.ipd')
        : t('appointmentManagement.detail.opd');
    },
    [t]
  );
  const [loading, setLoading] = useState(false);
  const [workflowAction, setWorkflowAction] = useState<
    'confirm' | 'check-in' | 'check-out' | 'complete' | 'admit' | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  // Pagination State (for List view)
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Lists for dropdown options — single bulk fetch on mount (no per-ID hydration)
  const [dbPatients, setDbPatients] = useState<any[]>([]);
  const [dbDoctors, setDbDoctors] = useState<any[]>([]);
  const lookupDataLoadedRef = useRef(false);

  const loggedInDoctorId = useMemo(() => {
    const isDoc = (currentUser?.role || '').toLowerCase() === 'doctor' || (currentUser as any)?.role_name?.toLowerCase() === 'doctor';
    if (!currentUser || !isDoc) return null;

    if ((currentUser as any).doctor_id) return String((currentUser as any).doctor_id);
    if ((currentUser as any).doctorId) return String((currentUser as any).doctorId);

    const match = dbDoctors.find(
      (d) =>
        (d.email || '').toLowerCase() === (currentUser.email || '').toLowerCase() ||
        `${d.first_name} ${d.last_name}`.toLowerCase() === (currentUser.name || '').toLowerCase()
    );
    if (match) return String(match.id);

    if (currentUser.id && !isNaN(Number(currentUser.id))) {
      return String(currentUser.id);
    }
    return null;
  }, [currentUser, dbDoctors]);

  const isDocItemMatch = useCallback((item: any) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const docId = String(item.doctor_id || item.doctorId || (item.doctor ? item.doctor.id : '') || '');
    if (loggedInDoctorId && docId === loggedInDoctorId) return true;

    const docObj = dbDoctors.find((d) => String(d.id) === docId);
    if (docObj && (docObj.email || '').toLowerCase() === (currentUser.email || '').toLowerCase()) {
      return true;
    }

    const docName = String(
      item.doctorName ||
      item.doctor_name ||
      (item.doctor ? `${item.doctor.first_name} ${item.doctor.last_name}` : '') ||
      ''
    ).toLowerCase();
    const curName = (currentUser.name || '').toLowerCase();
    if (
      docName &&
      (docName.includes(curName) || curName.includes(docName.replace('dr.', '').trim()))
    ) {
      return true;
    }

    return false;
  }, [currentUser, dbDoctors, loggedInDoctorId]);

  // Selection states
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [selectedDateForPopup, setSelectedDateForPopup] = useState<Date | null>(null);
  const [selectedApptDetails, setSelectedApptDetails] = useState<Appointment | null>(null);
  const [bedAllocationChecking, setBedAllocationChecking] = useState(false);

  const resolveCachedBedAllocation = useCallback((patientId?: string): AppointmentBedAllocation | null => {
    if (!patientId) return null;
    const patient =
      dbPatients.find((p) => String(p.id) === String(patientId)) ||
      contextPatients?.find(
        (p: any) => String(p.id) === String(patientId) || String(p.dbId) === String(patientId)
      );
    if (!patient) return null;
    const bed = normalizeBedAllocation(
      (patient as any).bed_allocation ?? (patient as any).bedAllocation ?? (patient as any).current_bed
    );
    return hasActiveBedAllocation(bed) ? bed : null;
  }, [dbPatients, contextPatients]);

  const enrichAppointmentWithBed = useCallback((appt: Appointment): Appointment => {
    const fromAppointment = normalizeBedAllocation(appt.bedAllocation);
    const bedAllocation = hasActiveBedAllocation(fromAppointment)
      ? fromAppointment
      : resolveCachedBedAllocation(appt.patientId);
    return { ...appt, bedAllocation };
  }, [resolveCachedBedAllocation]);

  const appointmentNeedsBedLookup = useCallback((appt: Appointment): boolean => {
    const type = String(appt.appointmentType || appt.type || '').toUpperCase();
    const requiresAdmission = appt.admissionRecommended || type === 'IPD' || type === 'EMERGENCY';
    return requiresAdmission && !hasActiveBedAllocation(enrichAppointmentWithBed(appt).bedAllocation);
  }, [enrichAppointmentWithBed]);

  const resolveAppointmentBedAllocation = useCallback(async (detailed: Appointment): Promise<AppointmentBedAllocation | null> => {
    let bedAllocation = normalizeBedAllocation(detailed.bedAllocation);
    if (hasActiveBedAllocation(bedAllocation)) return bedAllocation;

    if (!detailed.patientId) return null;

    try {
      const patientRes: any = await getPatientByIdApi(detailed.patientId);
      const patient = patientRes?.data ?? patientRes?.patient ?? patientRes;
      bedAllocation = normalizeBedAllocation(
        patient?.bed_allocation ?? patient?.bedAllocation ?? patient?.current_bed
      );
      if (hasActiveBedAllocation(bedAllocation)) return bedAllocation;
    } catch (err) {
      console.warn('Failed to load patient bed allocation:', err);
    }

    try {
      const floorsRes: any = await listFloorsApi();
      const floors = Array.isArray(floorsRes?.data) ? floorsRes.data : floorsRes?.data?.items || floorsRes?.items || floorsRes || [];
      for (const floor of Array.isArray(floors) ? floors : []) {
        for (const room of floor.rooms || []) {
          const bed = (room.beds || []).find((candidate: any) => {
            const patientId = candidate.patient_id ?? candidate.patient?.id ?? candidate.patient?.patient_id;
            const patientName = candidate.patient_name || candidate.patient?.name || candidate.patient?.full_name;
            const samePatient = String(patientId || '') === String(detailed.patientId) ||
              (patientName && String(patientName).trim().toLowerCase() === detailed.patientName.trim().toLowerCase());
            return samePatient && String(candidate.status || '').toLowerCase() === 'occupied';
          });
          if (bed) {
            return normalizeBedAllocation({
              bed_id: bed.id,
              bed_name: bed.name,
              bed_type: bed.type,
              room_id: room.id,
              room_number: room.number,
              room_name: room.name,
              floor_id: floor.id,
              floor_number: floor.number,
              floor_name: floor.name,
              allocation_time: bed.allocation_time,
              admission_date: bed.admission_date,
            });
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load bed allocation inventory:', err);
    }

    return null;
  }, []);

  const loadAppointmentDetails = useCallback(async (appt: Appointment) => {
    const initial = applyWorkflowStatusOverride(enrichAppointmentWithBed(appt));
    setSelectedApptDetails(initial);
    setSelectedDateForPopup(null);

    try {
      const rawId = (appt as any).numericId || appt.id;
      let detailed = initial;
      if (rawId) {
        const res: any = await getAppointmentByIdApi(rawId);
        if (res?.data || res?.appointment || res?.id) {
          const item = res?.data ?? res?.appointment ?? res;
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          detailed = applyWorkflowStatusOverride(
            mapApiAppointmentToFrontend(item, lookups, { preserveScheduledStatus: true })
          );
          // Keep the list's Waiting status when API still reports pending and
          // the date heuristic would otherwise mark the visit completed.
          if (
            initial.status === 'Waiting' &&
            detailed.status !== 'Cancelled' &&
            detailed.status !== 'Checked-Out' &&
            detailed.status !== 'Admitted' &&
            !isCompletedApiAppointment(item)
          ) {
            detailed = {
              ...detailed,
              status: 'Waiting',
              queueStatus: detailed.queueStatus || initial.queueStatus || 'WAITING',
            };
          }
          if (
            (!detailed.doctorName || detailed.doctorName.startsWith('Doctor #') || detailed.doctorName === 'Doctor Not Assigned') &&
            initial.doctorName &&
            !initial.doctorName.startsWith('Doctor #') &&
            initial.doctorName !== 'Doctor Not Assigned'
          ) {
            detailed.doctorName = initial.doctorName;
            detailed.specialty = initial.specialty || detailed.specialty;
          }
          detailed = enrichAppointmentWithBed(detailed);

          setSelectedApptDetails((current) =>
            current && String(current.id) === String(appt.id) ? detailed : current
          );
        }
      }

      if (appointmentNeedsBedLookup(detailed)) {
        setBedAllocationChecking(true);
        const bedAllocation = await resolveAppointmentBedAllocation(detailed);
        setSelectedApptDetails((current) =>
          current && String(current.id) === String(appt.id)
            ? { ...detailed, bedAllocation }
            : current
        );

        if (bedAllocation && detailed.patientId) {
          setDbPatients((prev) =>
            prev.map((patient) =>
              String(patient.id) === String(detailed.patientId)
                ? { ...patient, bed_allocation: bedAllocation }
                : patient
            )
          );
        }
      }
    } catch (err) {
      console.warn('Failed to fetch updated appointment details:', err);
    } finally {
      setBedAllocationChecking(false);
    }
  }, [dbPatients, dbDoctors, enrichAppointmentWithBed, appointmentNeedsBedLookup, resolveAppointmentBedAllocation, applyWorkflowStatusOverride]);

  const handleOpenAppointmentDetails = (appt: Appointment) => {
    void loadAppointmentDetails(appt);
  };

  // Form State for Booking
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [time, setTime] = useState('11:00 AM');
  const [type, setType] = useState<Appointment['type']>('Consultation');
  const [room, setRoom] = useState('Room 102');
  const [notes, setNotes] = useState('');

  // Reschedule / Cancel / Update form states
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleDoctorId, setRescheduleDoctorId] = useState('');
  const [rescheduleAvailableSlots, setRescheduleAvailableSlots] = useState<string[]>([]);
  const [rescheduleSlotStatus, setRescheduleSlotStatus] = useState<
    'idle' | 'available' | 'not_available' | 'fully_booked'
  >('idle');
  const [rescheduleLoadingSlots, setRescheduleLoadingSlots] = useState(false);
  const [rescheduleUsingProvisionalSlots, setRescheduleUsingProvisionalSlots] = useState(false);
  const rescheduleAppointmentsRef = useRef<Appointment[]>([]);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateNotes, setUpdateNotes] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [apptIdToDelete, setApptIdToDelete] = useState<string | null>(null);

  const [showAdmissionModal, setShowAdmissionModal] = useState(false);
  const [admissionForm, setAdmissionForm] = useState({
    diagnosis: '',
    admissionReason: '',
    expectedLos: '',
    recommendedWard: '',
    notes: '',
  });

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    title?: string;
    subtitle?: string;
    autoDismiss?: boolean;
  } | null>(null);
  const [downloadingTodayFormat, setDownloadingTodayFormat] = useState<'excel' | 'pdf' | null>(null);

  const showStatus = (
    text: string,
    type: 'success' | 'error' | 'info' = 'success',
    options?: { autoDismiss?: boolean; title?: string; subtitle?: string }
  ) => {
    setStatusMessage({
      type,
      text,
      title: options?.title,
      subtitle: options?.subtitle,
      autoDismiss: options?.autoDismiss ?? type === 'success',
    });
  };

  const getMutationError = (err: any, fallback: string): string => {
    const detail = err?.response?.data?.detail ?? err?.detail ?? err?.message;
    if (Array.isArray(detail)) {
      const message = detail.map((item: any) => item?.msg).filter(Boolean).join(' ');
      if (message) return message;
    }
    if (typeof detail === 'string' && detail.trim()) return detail;
    return fallback;
  };

  // Today / Upcoming / Total / Status Counts (10 Metrics)
  const [todayCount, setTodayCount] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [totalAppointmentsCount, setTotalAppointmentsCount] = useState(0);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [cancelledCount, setCancelledCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [inProgressCount, setInProgressCount] = useState(0);
  const [checkedInCount, setCheckedInCount] = useState(0);
  const [checkedOutCount, setCheckedOutCount] = useState(0);
  const [admittedCount, setAdmittedCount] = useState(0);
  const [waitingCount, setWaitingCount] = useState(0);

  // Active Advanced Filter States
  const [isAdvancedFilterActive, setIsAdvancedFilterActive] = useState(false);
  const [advPatientId, setAdvPatientId] = useState<string>('');
  const [advDoctorId, setAdvDoctorId] = useState<string>('');
  const [advDepartmentId, setAdvDepartmentId] = useState<string>('');
  const [advStatus, setAdvStatus] = useState<string>('');
  const [advAdmissionStatus, setAdvAdmissionStatus] = useState<string>('');
  const [advAppointmentDate, setAdvAppointmentDate] = useState<string>('');
  const [advDepartments, setAdvDepartments] = useState<any[]>([]);

  // Temporary Form States inside the Modal
  const [showAdvancedFilterModal, setShowAdvancedFilterModal] = useState(false);
  const [tempPatientId, setTempPatientId] = useState<string>('');
  const [tempDoctorId, setTempDoctorId] = useState<string>('');
  const [tempDepartmentId, setTempDepartmentId] = useState<string>('');
  const [tempStatus, setTempStatus] = useState<string>('');
  const [tempAdmissionStatus, setTempAdmissionStatus] = useState<string>('');
  const [tempAppointmentDate, setTempAppointmentDate] = useState<string>('');
  const [tempStartDate, setTempStartDate] = useState('');
  const [tempEndDate, setTempEndDate] = useState('');

  // Helper to get start of week (Monday) from a given date
  const getStartOfWeek = (date: Date): Date => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is Sunday
    return new Date(d.setDate(diff));
  };

  // Calendar Views Layout States
  const [viewType, setViewType] = useState<'day' | 'week' | 'month' | 'list'>('day');
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => getStartOfWeek(new Date()));
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Date range (merged into Advanced Filter)
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Helper to format date in YYYY-MM-DD
  const formatDateString = (date: Date): string => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const getViewDateRange = useCallback(
    (mode: typeof viewType): { start_date: string; end_date: string } | null => {
      if (mode === 'day') {
        const d = formatDateString(selectedDate);
        return { start_date: d, end_date: d };
      }
      if (mode === 'week') {
        const start = formatDateString(currentWeekStart);
        const endDate = new Date(currentWeekStart);
        endDate.setDate(endDate.getDate() + 6);
        return { start_date: start, end_date: formatDateString(endDate) };
      }
      if (mode === 'month') {
        const year = currentMonthDate.getFullYear();
        const month = currentMonthDate.getMonth();
        return {
          start_date: formatDateString(new Date(year, month, 1)),
          end_date: formatDateString(new Date(year, month + 1, 0)),
        };
      }
      return null;
    },
    [selectedDate, currentWeekStart, currentMonthDate]
  );

  const matchesRawMetricStatus = useCallback((item: any, filter: MetricCardFilter): boolean => {
    const apptDate = String(item.appointment_date || item.date || '').split('T')[0];
    const todayStr = formatDateString(new Date());

    switch (filter) {
      case 'today':
        return apptDate === todayStr;
      case 'pending':
        return isPendingApiAppointment(item);
      case 'confirmed':
        return isConfirmedApiAppointment(item);
      case 'in-progress':
        return isInProgressApiAppointment(item);
      case 'checked-in':
        return isCheckedInApiAppointment(item);
      case 'checked-out':
        return isCheckedOutApiAppointment(item);
      case 'completed':
        return isCompletedApiAppointment(item);
      case 'cancelled':
        return isCancelledApiAppointment(item);
      case 'scheduled':
        return isScheduledApiAppointment(item);
      case 'admitted':
        return isAdmittedApiAppointment(item);
      case 'waiting':
        return isWaitingApiAppointment(item);
      default:
        return true;
    }
  }, []);

  const matchesMetricCardFilter = useCallback((appt: Appointment, filter: MetricCardFilter | null): boolean => {
    if (!filter || filter === 'all') return true;
    const todayStr = formatDateString(new Date());
    switch (filter) {
      case 'today':
        return appt.date === todayStr;
      case 'scheduled':
        return appt.status === 'Scheduled' || appt.status === 'Confirmed';
      case 'pending': {
        const rawStatus = (appt.status as any);
        const q = String((appt as any).queueStatus || '');
        if (rawStatus === 'Completed' || rawStatus === 'Checked-Out' || rawStatus === 'Cancelled') return false;
        if (q.toUpperCase() === 'COMPLETED' || Boolean((appt as any).checkOutTime)) return false;
        return rawStatus === 'Scheduled' || rawStatus === 'Pending' || rawStatus === 'Confirmed';
      }
      case 'confirmed':
        return appt.status === 'Confirmed';
      case 'in-progress':
        return appt.status === 'In-Progress';
      case 'checked-in':
        return appt.status === 'Checked-In';
      case 'completed':
        return appt.status === 'Completed';
      case 'checked-out':
        return appt.status === 'Checked-Out';
      case 'cancelled':
        return appt.status === 'Cancelled';
      case 'admitted': {
        const admissionRaw = String(appt.admissionStatus || '').toLowerCase().replace(/_/g, ' ').trim();
        return admissionRaw === 'admitted';
      }
      case 'waiting': {
        const queueRaw = String((appt as any).queueStatus || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
        return (
          appt.status === 'Waiting' ||
          queueRaw === 'waiting' ||
          queueRaw === 'queued' ||
          queueRaw === 'in queue'
        );
      }
      default:
        return true;
    }
  }, []);

  const handleMetricCardClick = (filter: MetricCardFilter) => {
    if (filter === 'all') {
      if (metricCardFilter === null && viewType === 'list') return;
      setMetricCardFilter(null);
      setStatusFilter('All');
      setViewType('list');
      setPage(1);
      setSearch('');
      return;
    }
    if (metricCardFilter === filter && viewType === 'list') {
      setMetricCardFilter(null);
      setStatusFilter('All');
      return;
    }
    setMetricCardFilter(filter);
    setStatusFilter('All');
    setViewType('list');
    setPage(1);
    setSearch('');
  };

  // Helper to parse slot time (e.g. "09:00 AM" -> 9, "22:00" -> 22)
  const parseAppointmentHour = (timeStr: string): number => {
    if (!timeStr) return 8;
    const matchAmpm = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (matchAmpm) {
      let hr = parseInt(matchAmpm[1], 10);
      const isPm = matchAmpm[3].toUpperCase() === 'PM';
      if (isPm && hr !== 12) hr += 12;
      if (!isPm && hr === 12) hr = 0;
      return hr;
    }
    const match24 = timeStr.match(/(\d+):(\d+)/);
    if (match24) {
      return parseInt(match24[1], 10);
    }
    return 8;
  };

  // Helper to convert time string into minutes from midnight for absolute sorting
  const parseTimeToMinutes = (timeStr: string): number => {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return 0;
    let hr = parseInt(match[1]);
    const min = parseInt(match[2]);
    const isPm = match[3].toUpperCase() === 'PM';
    if (isPm && hr !== 12) hr += 12;
    if (!isPm && hr === 12) hr = 0;
    return hr * 60 + min;
  };

  const normalizeRescheduleSlot = (timeStr: string): string => {
    if (!timeStr) return '';
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
    if (!match) return '';
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const modifier = match[4];
    if (modifier) {
      if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
      if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
    }
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  const convertRescheduleSlotTo12h = (timeStr: string): string => {
    if (!timeStr || typeof timeStr !== 'string') return '';
    const parts = timeStr.split(':');
    if (parts.length < 2) return '';
    let hours = parseInt(parts[0], 10);
    const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
    if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
    const modifier = hours >= 12 ? 'PM' : 'AM';
    if (hours > 12) hours -= 12;
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${modifier}`;
  };

  const formatRescheduleDoctorLabel = (d: any): string => {
    const name = `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim();
    return d.specialization ? `${name} (${d.specialization})` : name;
  };

  // Generate Week Days (Monday to Sunday)
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  // Generate Month Grid Days (Monday start)
  const getMonthDays = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const startOffset = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // start Monday

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const grid: { date: Date; currentMonth: boolean }[] = [];

    // Trailing prev month
    for (let i = startOffset; i > 0; i--) {
      grid.push({
        date: new Date(year, month - 1, daysInPrevMonth - i + 1),
        currentMonth: false
      });
    }

    // Current month
    for (let i = 1; i <= daysInMonth; i++) {
      grid.push({
        date: new Date(year, month, i),
        currentMonth: true
      });
    }

    // Leading next month
    const remaining = grid.length <= 35 ? 35 - grid.length : 42 - grid.length;
    for (let i = 1; i <= remaining; i++) {
      grid.push({
        date: new Date(year, month + 1, i),
        currentMonth: false
      });
    }

    return grid;
  };



  const loadDropdownData = useCallback(async () => {
    if (isBrowserOffline()) {
      const [cachedPatients, cachedDoctors] = await Promise.all([
        readOfflinePatients(),
        readOfflineDoctors(),
      ]);
      if (cachedPatients.length) {
        setDbPatients(cachedPatients);
        setSelectedPatientId(String(cachedPatients[0].id));
      }
      if (cachedDoctors.length) {
        setDbDoctors(cachedDoctors);
        setSelectedDoctorId(String(cachedDoctors[0].id));
      }
      return;
    }
    try {
      const [patientsRes, allDoctors, departmentsRes] = await Promise.all([
        listPatientsApi({ page: 1, size: 1000 }),
        fetchAllDoctorsFromListApi(),
        listDepartmentsApi({ page: 1, size: 1000 }),
      ]);

      if (patientsRes?.success && patientsRes?.data?.items) {
        setDbPatients(patientsRes.data.items);
        if (patientsRes.data.items.length > 0) {
          setSelectedPatientId(String(patientsRes.data.items[0].id));
          void saveOfflinePatients(patientsRes.data.items);
        }
      }

      if (allDoctors.length > 0) {
        setDbDoctors(allDoctors);
        setSelectedDoctorId(String(allDoctors[0].id));
        void saveOfflineDoctors(allDoctors as Record<string, unknown>[]);
      }

      if (departmentsRes?.success && (departmentsRes?.data?.items || (departmentsRes as any)?.items)) {
        const depts = departmentsRes.data?.items || (departmentsRes as any).items || [];
        setAdvDepartments(depts);
      }
    } catch (err) {
      console.error('Failed to load patients/doctors/departments for dropdowns:', err);
      lookupDataLoadedRef.current = false;
    }
  }, []);

  // Load patients, doctors, and departments once on mount (bulk fetch — avoids N+1 per-ID API calls)
  useEffect(() => {
    if (lookupDataLoadedRef.current) return;
    lookupDataLoadedRef.current = true;
    loadDropdownData();
  }, [loadDropdownData]);

  // Sync temp advanced filter values when the modal opens
  useEffect(() => {
    if (showAdvancedFilterModal) {
      setTempPatientId(advPatientId);
      setTempDoctorId(advDoctorId);
      setTempDepartmentId(advDepartmentId);
      setTempStatus(advStatus);
      setTempAdmissionStatus(advAdmissionStatus);
      setTempAppointmentDate(advAppointmentDate);
      setTempStartDate(customStartDate);
      setTempEndDate(customEndDate);
    }
  }, [showAdvancedFilterModal, advPatientId, advDoctorId, advDepartmentId, advStatus, advAdmissionStatus, advAppointmentDate, customStartDate, customEndDate]);

  // Track failed lookup IDs to avoid infinite retry loops
  const failedPatientIdsRef = useRef(new Set<string>());
  const failedDoctorIdsRef = useRef(new Set<string>());

  // Fetch missing patient/doctor records referenced by appointments
  useEffect(() => {
    if (appointmentsList.length === 0) return;

    const hydrateMissingLookups = async () => {
      const missingPatientIds = [
        ...new Set(
          appointmentsList
            .filter(
              (appt) =>
                appt.patientId &&
                String(appt.patientId) !== 'undefined' &&
                String(appt.patientId) !== 'null' &&
                (!appt.patientName || appt.patientName === 'Unknown Patient' || appt.patientName.startsWith('Patient #')) &&
                !dbPatients.some((p) => String(p.id) === String(appt.patientId)) &&
                !failedPatientIdsRef.current.has(String(appt.patientId))
            )
            .map((appt) => String(appt.patientId))
        ),
      ];

      const missingDoctorIds = [
        ...new Set(
          appointmentsList
            .filter(
              (appt) =>
                appt.doctorId &&
                String(appt.doctorId) !== 'undefined' &&
                (!appt.doctorName || appt.doctorName === 'Unknown Doctor' || appt.doctorName.startsWith('Doctor #')) &&
                !dbDoctors.some((d) => String(d.id) === String(appt.doctorId)) &&
                !failedDoctorIdsRef.current.has(String(appt.doctorId))
            )
            .map((appt) => String(appt.doctorId))
        ),
      ];

      if (missingPatientIds.length === 0 && missingDoctorIds.length === 0) return;

      const [patientResults, doctorResults] = await Promise.all([
        Promise.allSettled(missingPatientIds.map((id) => getPatientByIdApi(id))),
        Promise.allSettled(missingDoctorIds.map((id) => getDoctorByIdApi(id))),
      ]);

      patientResults.forEach((res, i) => {
        if (res.status === 'rejected' || (res.status === 'fulfilled' && !res.value?.data)) {
          failedPatientIdsRef.current.add(missingPatientIds[i]);
        }
      });
      doctorResults.forEach((res, i) => {
        if (res.status === 'rejected' || (res.status === 'fulfilled' && !res.value?.data)) {
          failedDoctorIdsRef.current.add(missingDoctorIds[i]);
        }
      });

      const newPatients = patientResults
        .filter((res): res is PromiseFulfilledResult<any> => res.status === 'fulfilled')
        .map((res) => res.value?.data)
        .filter(Boolean);

      const newDoctors = doctorResults
        .filter((res): res is PromiseFulfilledResult<any> => res.status === 'fulfilled')
        .map((res) => res.value?.data)
        .filter(Boolean);

      if (newPatients.length > 0) {
        setDbPatients((prev) => {
          const existing = new Set(prev.map((p) => String(p.id)));
          return [...prev, ...newPatients.filter((p) => !existing.has(String(p.id)))];
        });
      }
      if (newDoctors.length > 0) {
        setDbDoctors((prev) => {
          const existing = new Set(prev.map((d) => String(d.id)));
          return [...prev, ...newDoctors.filter((d) => !existing.has(String(d.id)))];
        });
      }
    };

    hydrateMissingLookups();
  }, [appointmentsList, dbPatients, dbDoctors]);

  // Fetch appointments data based on current page / view Type / dates
  const fetchAppointmentsData = async () => {
    setError(null);
    const matchesSelectedAdmissionStatus = (appointment: Appointment) =>
      !advAdmissionStatus ||
      normalizeAdmissionStatusFilter(appointment.admissionStatus) ===
        normalizeAdmissionStatusFilter(advAdmissionStatus);

    const presentFromCache = async (): Promise<boolean> => {
      const cached = await readOfflineAppointments();
      const meta = await getOfflineMetadata('appointments');
      if (!cached.length) {
        setOfflineCacheNotice(null);
        setAppointmentsList([]);
        setTotalItems(0);
        setTotalPages(1);
        setError('No cached appointment records are available offline. Connect to the network to load appointments.');
        return false;
      }
      setOfflineCacheNotice({ lastSyncedAt: meta?.lastSyncedAt ?? null });
      setAppointmentsList(cached.map(applyWorkflowStatusOverride));
      setTotalItems(cached.length);
      setTotalPages(Math.max(1, Math.ceil(cached.length / pageSize)));
      const [cachedPatients, cachedDoctors] = await Promise.all([
        readOfflinePatients(),
        readOfflineDoctors(),
      ]);
      if (cachedPatients.length) setDbPatients(cachedPatients);
      if (cachedDoctors.length) setDbDoctors(cachedDoctors);
      return true;
    };

    if (isBrowserOffline()) {
      await presentFromCache();
      setLoading(false);
      return;
    }

    try {
      let fetched: Appointment[] = [];
      const preserveDashboardCounts = metricCardFilter !== null;
      const syncDashboardCounts = (data: any) => {
        if (!preserveDashboardCounts) applyApiCounts(data);
      };

      const apiStatusMap: Record<string, 'completed' | 'cancelled'> = {
        Completed: 'completed',
        Cancelled: 'cancelled',
      };

      const mapScheduledAppointments = (items: any[], lookups: ReturnType<typeof buildAppointmentNameLookups>) =>
        items
          .filter((item: any) =>
            !isCancelledApiAppointment(item) &&
            !isCompletedApiAppointment(item) &&
            !isCheckedOutApiAppointment(item)
          )
          .map((item: any) => mapApiAppointmentToFrontend(item, lookups, { preserveScheduledStatus: true }))
          .sort((a, b) => {
            const byDate = b.date.localeCompare(a.date);
            return byDate !== 0 ? byDate : a.time.localeCompare(b.time);
          });

      const getAppointmentRowKey = (item: any): string => {
        const id = item.id ?? item.appointment_id ?? '';
        const date = String(item.appointment_date || item.date || '').split('T')[0];
        const time = String(item.appointment_time || item.time || '');
        const patientId = item.patient_id ?? item.patientId ?? '';
        const doctorId = item.doctor_id ?? item.doctorId ?? '';
        return [id, date, time, patientId, doctorId].join('|');
      };

      const fetchAllAppointmentItems = async (
        payload: Record<string, any>,
        options?: { pageSize?: number }
      ) => {
        const fetchSize = options?.pageSize ?? 500;
        const seenRowKeys = new Set<string>();
        const allItems: any[] = [];
        let lastData: any = null;
        let currentPage = 1;
        let reportedTotal = 0;

        while (currentPage <= 50) {
          const res = await listAppointmentsApi({ ...payload, page: currentPage, size: fetchSize });
          if (!res?.success || !res?.data) {
            return { items: allItems, meta: lastData, success: allItems.length > 0 };
          }

          lastData = res.data;
          const batch = Array.isArray(res.data.items)
            ? res.data.items
            : (Array.isArray(res.data) ? res.data : []);

          const uniqueBefore = allItems.length;
          for (const item of batch) {
            const rowKey = getAppointmentRowKey(item);
            if (seenRowKeys.has(rowKey)) continue;
            seenRowKeys.add(rowKey);
            allItems.push(item);
          }

          const pageTotal = Number(res.data.total);
          if (Number.isFinite(pageTotal) && pageTotal > 0) {
            reportedTotal = pageTotal;
          } else if (!payload.status) {
            const allTotal = Number(res.data.total_appointments);
            if (Number.isFinite(allTotal) && allTotal > 0) reportedTotal = allTotal;
          }

          const reportedPages = Number(res.data.pages);
          const serverSize = Number(res.data.size) || batch.length;

          if (batch.length === 0) break;
          if (allItems.length === uniqueBefore) break;
          if (Number.isFinite(reportedPages) && reportedPages > 0 && currentPage >= reportedPages) break;
          if (reportedTotal > 0 && allItems.length >= reportedTotal) break;
          if (
            !(Number.isFinite(reportedPages) && reportedPages > 0) &&
            !(reportedTotal > 0) &&
            batch.length < (serverSize || fetchSize)
          ) {
            break;
          }

          currentPage += 1;
        }

        return { items: allItems, meta: lastData, success: Boolean(lastData) };
      };

      const fetchScheduledAppointments = async (payload: Record<string, any>) => {
        const seenRowKeys = new Set<string>();
        const mergedRaw: any[] = [];
        let meta: any = null;
        let success = false;

        for (const status of ['scheduled', 'pending', 'confirmed']) {
          const result = await fetchAllAppointmentItems({ ...payload, status });
          if (result.success) success = true;
          if (result.meta) meta = result.meta;
          for (const item of result.items) {
            const rowKey = getAppointmentRowKey(item);
            if (seenRowKeys.has(rowKey)) continue;
            seenRowKeys.add(rowKey);
            mergedRaw.push(item);
          }
        }

        if (!success && mergedRaw.length === 0) {
          setError('Failed to fetch scheduled appointments.');
          return [];
        }

        syncDashboardCounts(meta);
        const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
        let scheduledItems = mapScheduledAppointments(mergedRaw, lookups);

        const mergeScheduledItems = (extraItems: Appointment[]) => {
          const seenIds = new Set(scheduledItems.map((a) => String(a.id)));
          for (const item of extraItems) {
            const id = String(item.id);
            if (id && seenIds.has(id)) continue;
            scheduledItems.push(item);
            if (id) seenIds.add(id);
          }
          scheduledItems.sort((a, b) => {
            const byDate = b.date.localeCompare(a.date);
            return byDate !== 0 ? byDate : a.time.localeCompare(b.time);
          });
        };

        const targetScheduledTotal = meta.total_scheduled ?? scheduledItems.length;
        if (scheduledItems.length < targetScheduledTotal) {
          for (const status of ['pending', 'confirmed', 'scheduled']) {
            const supplement = await fetchAllAppointmentItems({ ...payload, status });
            mergeScheduledItems(mapScheduledAppointments(supplement.items, lookups));
            if (scheduledItems.length >= targetScheduledTotal) break;
          }
        }

        try {
          const rawLocal = localStorage.getItem('nexacare_local_appointments_v1');
          if (rawLocal) {
            const localAppts = JSON.parse(rawLocal);
            if (Array.isArray(localAppts)) {
              mergeScheduledItems(
                localAppts
                  .filter(isScheduledApiAppointment)
                  .map((loc: any) => mapApiAppointmentToFrontend(loc, lookups, { preserveScheduledStatus: true }))
                  .filter(matchesSelectedAdmissionStatus)
              );
            }
          }
        } catch { }

        const resolvedTotal = scheduledItems.length;
        setTotalItems(resolvedTotal);
        setTotalPages(Math.max(1, Math.ceil(resolvedTotal / pageSize)));
        if (!preserveDashboardCounts) {
          setScheduledCount(
            typeof meta.total_scheduled === 'number' && resolvedTotal >= meta.total_scheduled
              ? meta.total_scheduled
              : resolvedTotal
          );
        }
        return scheduledItems;
      };

      if (isAdvancedFilterActive) {
        const payload: any = {};
        if (advPatientId) payload.patient_id = parseInt(advPatientId, 10);
        if (advDoctorId) payload.doctor_id = parseInt(advDoctorId, 10);
        if (advDepartmentId) payload.department_id = parseInt(advDepartmentId, 10);
        if (advAdmissionStatus) payload.admission_status = advAdmissionStatus;
        if (advAppointmentDate) payload.appointment_date = advAppointmentDate;
        if (customStartDate) payload.start_date = customStartDate;
        if (customEndDate) payload.end_date = customEndDate;
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          payload.doctor_id = loggedInDoctorId;
        }

        if (advStatus === 'Scheduled') {
          fetched = await fetchScheduledAppointments(payload);
        } else {
          const res = await listAppointmentsApi({
            ...payload,
            page,
            size: pageSize,
            ...(advStatus ? { status: apiStatusMap[advStatus as keyof typeof apiStatusMap] || advStatus.toLowerCase() } : {}),
          });
          if (res?.success && res?.data) {
            syncDashboardCounts(res.data);
            const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
            const items = res.data.items || [];
            fetched = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
            const resolvedTotal = res.data.total || items.length;
            setTotalItems(resolvedTotal);
            setTotalPages(res.data.pages || Math.max(1, Math.ceil(resolvedTotal / pageSize)));
          } else {
            setError(res?.message || 'Failed to fetch appointments.');
          }
        }
      } else if (metricCardFilter) {
        const payload: any = {};
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          payload.doctor_id = loggedInDoctorId;
        }

        const metricStatusQueries: Partial<Record<MetricCardFilter, string[]>> = {
          scheduled: ['scheduled', 'pending', 'confirmed'],
          pending: ['pending', 'scheduled'],
          confirmed: ['confirmed'],
          completed: ['completed'],
          'checked-out': ['checked-out', 'checked_out', 'checkout'],
          admitted: ['admitted'],
          waiting: ['waiting', 'queued', 'in_queue', 'in-queue', 'pending', 'scheduled'],
          cancelled: ['cancelled'],
          'checked-in': ['checked-in', 'checked_in', 'checkin'],
          'in-progress': ['in_progress', 'in-progress'],
        };
        const metricForcedStatus: Partial<Record<MetricCardFilter, Appointment['status']>> = {
          pending: 'Scheduled',
          confirmed: 'Confirmed',
          completed: 'Completed',
          'checked-out': 'Checked-Out',
          admitted: 'Admitted',
          waiting: 'Waiting',
          cancelled: 'Cancelled',
          'checked-in': 'Checked-In',
          'in-progress': 'In-Progress',
        };

        clearApiCache('/appointments');

        const queries = metricStatusQueries[metricCardFilter] || [];
        const seenRowKeys = new Set<string>();
        const mergedItems: any[] = [];
        const trustedApiRowKeys = new Set<string>();
        let meta: any = null;
        let success = false;

        const addItems = (items: any[], trusted = false) => {
          for (const item of items) {
            const rowKey = getAppointmentRowKey(item);
            if (seenRowKeys.has(rowKey)) {
              if (trusted) trustedApiRowKeys.add(rowKey);
              continue;
            }
            seenRowKeys.add(rowKey);
            if (trusted) trustedApiRowKeys.add(rowKey);
            mergedItems.push(item);
          }
        };

        if (metricCardFilter === 'today' || queries.length === 0) {
          const result = await fetchAllAppointmentItems(payload);
          success = result.success;
          meta = result.meta;
          addItems(result.items);
        } else {
          for (const status of queries) {
            const result = await fetchAllAppointmentItems({ ...payload, status });
            if (result.success) success = true;
            if (result.meta) meta = result.meta;
            addItems(
              result.items,
              metricCardFilter === 'scheduled' ||
                (metricCardFilter === 'waiting' &&
                  (status === 'waiting' || status === 'queued' || status === 'in_queue' || status === 'in-queue'))
            );
          }
          // Waiting/checked-out can live on queue_status while appointment_status stays pending.
          if (metricCardFilter === 'waiting' || metricCardFilter === 'checked-out') {
            const live = await fetchAllAppointmentItems(payload);
            if (live.success) success = true;
            if (live.meta) meta = live.meta || meta;
            addItems(
              live.items.filter((item) => matchesRawMetricStatus(item, metricCardFilter)),
              metricCardFilter === 'waiting'
            );
          }
        }

        if (success && (meta || mergedItems.length > 0)) {
          syncDashboardCounts(meta);
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          const matchedItems = mergedItems.filter((item) => {
            const rowKey = getAppointmentRowKey(item);
            if (trustedApiRowKeys.has(rowKey)) return true;
            return matchesRawMetricStatus(item, metricCardFilter);
          });
          if (metricCardFilter === 'waiting') {
            const targetWaiting = Number(meta?.waiting);
            if (Number.isFinite(targetWaiting) && targetWaiting > matchedItems.length) {
              const matchedKeys = new Set(matchedItems.map((item) => getAppointmentRowKey(item)));
              for (const item of mergedItems) {
                if (matchedItems.length >= targetWaiting) break;
                const rowKey = getAppointmentRowKey(item);
                if (matchedKeys.has(rowKey)) continue;
                if (
                  isCancelledApiAppointment(item) ||
                  isCompletedApiAppointment(item) ||
                  isCheckedOutApiAppointment(item) ||
                  isCheckedInApiAppointment(item) ||
                  isInProgressApiAppointment(item) ||
                  isAdmittedApiAppointment(item)
                ) {
                  continue;
                }
                matchedKeys.add(rowKey);
                matchedItems.push(item);
              }
            }
          }
          const forcedStatus = metricForcedStatus[metricCardFilter];
          fetched = matchedItems.map((item: any) => {
            const mapped = mapApiAppointmentToFrontend(item, lookups, { preserveScheduledStatus: true });
            if (!forcedStatus || mapped.status === forcedStatus) return mapped;
            return {
              ...mapped,
              status: forcedStatus,
              ...(metricCardFilter === 'admitted'
                ? { admissionStatus: mapped.admissionStatus || 'Admitted' }
                : {}),
            };
          });
          const resolvedTotal = fetched.length;
          setTotalItems(resolvedTotal);
          setTotalPages(Math.max(1, Math.ceil(resolvedTotal / pageSize)));
        } else {
          fetched = [];
          setTotalItems(0);
          setTotalPages(1);
        }
      } else if (statusFilter === 'Scheduled') {
        const payload: any = {};
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          payload.doctor_id = loggedInDoctorId;
        }
        fetched = await fetchScheduledAppointments(payload);
      } else if (statusFilter === 'Completed' || statusFilter === 'Cancelled') {
        const payload: any = {
          page,
          size: pageSize,
          status: apiStatusMap[statusFilter],
        };
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          payload.doctor_id = loggedInDoctorId;
        }
        const res = await listAppointmentsApi(payload);
        if (res?.success && res?.data) {
          syncDashboardCounts(res.data);
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          const items = Array.isArray(res.data.items) ? res.data.items : (Array.isArray(res.data) ? res.data : []);
          fetched = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
          const resolvedTotal = res.data.total || items.length;
          setTotalItems(resolvedTotal);
          setTotalPages(res.data.pages || Math.max(1, Math.ceil(resolvedTotal / pageSize)));
        } else {
          setError(res?.message || `Failed to fetch ${statusFilter.toLowerCase()} appointments.`);
        }
      } else {
        const payload: any = {};
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          payload.doctor_id = loggedInDoctorId;
        }

        const shouldLoadFullHistory =
          statusFilter === 'All' && !metricCardFilter && !isAdvancedFilterActive;

        if (shouldLoadFullHistory && viewType === 'list') {
          const pagedPayload: any = {
            ...payload,
            page,
            size: pageSize,
          };
          if (search.trim()) {
            pagedPayload.search = search.trim();
          }
          const res = await listAppointmentsApi(pagedPayload);
          if (res?.success && res?.data) {
            syncDashboardCounts(res.data);
            const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
            const items = Array.isArray(res.data.items) ? res.data.items : [];
            fetched = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
            const resolvedTotal =
              typeof res.data.total === 'number' ? res.data.total : items.length;
            setTotalItems(resolvedTotal);
            setTotalPages(
              res.data.pages ?? Math.max(1, Math.ceil(resolvedTotal / pageSize))
            );
          } else {
            setError(res?.message || 'Failed to fetch appointments.');
          }
        } else if (shouldLoadFullHistory) {
          const range = getViewDateRange(viewType);
          if (range) {
            payload.start_date = range.start_date;
            payload.end_date = range.end_date;
          }

          const { items, meta, success } = await fetchAllAppointmentItems(payload, {
            pageSize: 100,
          });
          if (success || items.length > 0) {
            syncDashboardCounts(meta);
            const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
            fetched = items
              .map((item: any) => mapApiAppointmentToFrontend(item, lookups))
              .sort((a, b) => {
                const byDate = b.date.localeCompare(a.date);
                return byDate !== 0 ? byDate : a.time.localeCompare(b.time);
              });
            const resolvedTotal = fetched.length;
            setTotalItems(resolvedTotal);
            setTotalPages(Math.max(1, Math.ceil(resolvedTotal / pageSize)));
          } else {
            setError('Failed to fetch appointments.');
          }
        } else {
          const pagedPayload: any = {
            ...payload,
            page: viewType === 'month' ? 1 : page,
            size: viewType === 'month' ? 500 : pageSize,
          };
          const res = await listAppointmentsApi(pagedPayload);
          if (res?.success && res?.data) {
            syncDashboardCounts(res.data);
            const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
            const items = Array.isArray(res.data.items) ? res.data.items : (Array.isArray(res.data) ? res.data : []);
            fetched = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
            setTotalItems(res.data.total || items.length);
            setTotalPages(res.data.pages || 1);
          } else {
            setError(res?.message || 'Failed to fetch appointments.');
          }
        }
      }

      // Merge local appointments from localStorage if present so all created bookings immediately display
      if (!metricCardFilter) {
        try {
          const rawLocal = localStorage.getItem('nexacare_local_appointments_v1');
          if (rawLocal) {
            const localAppts = JSON.parse(rawLocal);
            if (Array.isArray(localAppts) && localAppts.length > 0) {
              const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
              const mappedLocal = localAppts
                .map((item: any) => mapApiAppointmentToFrontend(item, lookups))
                .filter(matchesSelectedAdmissionStatus);
              const seenIds = new Set(fetched.map((a) => String(a.id)));
              for (const loc of mappedLocal) {
                if (!seenIds.has(String(loc.id))) {
                  fetched.push(loc);
                }
              }
            }
          }
        } catch { }
      }

      setOfflineCacheNotice(null);
      const appointmentsWithWorkflowStatus = fetched.map(applyWorkflowStatusOverride);
      setAppointmentsList(appointmentsWithWorkflowStatus);
      if (appointmentsWithWorkflowStatus.length > 0) {
        void saveOfflineAppointments(appointmentsWithWorkflowStatus);
      }
    } catch (err: any) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        const ok = await presentFromCache();
        if (!ok) {
          setError('No cached appointment records are available offline. Connect to the network to load appointments.');
        }
      } else {
        setOfflineCacheNotice(null);
        setError(err?.message || 'An error occurred while fetching appointments.');
      }
    } finally {
      setLoading(false);
    }
  };

  const tallyAppointmentMetrics = useCallback((targetItems: any[]) => {
    const todayStr = formatDateString(new Date());
    let s = 0, c = 0, cn = 0, td = 0, p = 0, cf = 0, ip = 0, ci = 0, co = 0, a = 0, w = 0;

    for (const item of targetItems) {
      const apptDate = String(item.appointment_date || item.date || '').split('T')[0];
      if (apptDate === todayStr) td++;

      if (isCancelledApiAppointment(item)) {
        cn++;
      } else if (isCheckedOutApiAppointment(item)) {
        co++;
      } else if (isCompletedApiAppointment(item)) {
        c++;
      } else if (isAdmittedApiAppointment(item)) {
        a++;
      } else if (isInProgressApiAppointment(item)) {
        ip++;
      } else if (isCheckedInApiAppointment(item)) {
        ci++;
      } else if (isWaitingApiAppointment(item)) {
        w++;
      } else if (isConfirmedApiAppointment(item)) {
        cf++;
        p++;
        s++;
      } else if (isPendingApiAppointment(item) || isScheduledApiAppointment(item)) {
        p++;
        s++;
      } else {
        s++;
      }
    }

    return { s, c, cn, td, p, cf, ip, ci, co, a, w };
  }, []);

  const mergeMetricCount = (apiVal: unknown, computedVal: number) =>
    typeof apiVal === 'number' ? Math.max(apiVal, computedVal) : computedVal;

  const mergeCheckedOutCount = (apiVal: unknown, computedVal: number) =>
    typeof apiVal === 'number' && apiVal > 0 ? apiVal : computedVal;

  // Helper to sync dashboard card counts from get appointment API response summary fields (all 10 metrics)
  const applyApiCounts = useCallback((data: any) => {
    if (!data) return;
    const items = Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [];
    const res = items.length > 0
      ? tallyAppointmentMetrics(items)
      : { s: 0, c: 0, cn: 0, td: 0, p: 0, cf: 0, ip: 0, ci: 0, co: 0, a: 0, w: 0 };

    if (items.length > 0) {
      setTotalAppointmentsCount(mergeMetricCount(data.total_appointments ?? data.total, items.length));
      setTodayCount(mergeMetricCount(data.today_appointments, res.td));
      setScheduledCount(mergeMetricCount(data.total_scheduled, res.s));
      setCompletedCount(mergeMetricCount(data.completed, res.c));
      setCancelledCount(mergeMetricCount(data.cancelled, res.cn));
      setPendingCount(mergeMetricCount(data.pending, res.p));
      setConfirmedCount(mergeMetricCount(data.confirmed, res.cf));
      setInProgressCount(mergeMetricCount(data.in_progress, res.ip));
      setCheckedInCount(mergeMetricCount(data.checked_in, res.ci));
      setCheckedOutCount(mergeCheckedOutCount(data.checked_out, res.co));
      setAdmittedCount(mergeMetricCount(data.admitted, res.a));
      setWaitingCount(mergeMetricCount(data.waiting, res.w));
      return;
    }

    if (typeof data.total_appointments === 'number') {
      setTotalAppointmentsCount(data.total_appointments);
    } else if (typeof data.total === 'number') {
      setTotalAppointmentsCount(data.total);
    }
    if (typeof data.today_appointments === 'number') setTodayCount(data.today_appointments);
    if (typeof data.total_scheduled === 'number') setScheduledCount(data.total_scheduled);
    if (typeof data.completed === 'number') setCompletedCount(data.completed);
    if (typeof data.cancelled === 'number') setCancelledCount(data.cancelled);
    if (typeof data.pending === 'number') setPendingCount(data.pending);
    if (typeof data.confirmed === 'number') setConfirmedCount(data.confirmed);
    if (typeof data.in_progress === 'number') setInProgressCount(data.in_progress);
    if (typeof data.checked_in === 'number') setCheckedInCount(data.checked_in);
    if (typeof data.checked_out === 'number') setCheckedOutCount(data.checked_out);
    if (typeof data.admitted === 'number') setAdmittedCount(data.admitted);
    if (typeof data.waiting === 'number') setWaitingCount(data.waiting);
  }, [tallyAppointmentMetrics]);

  // Fetch stats dashboard counts
  const fetchCounts = useCallback(async () => {
    try {
      if (isBrowserOffline()) {
        const cached = await readOfflineAppointments();
        if (cached.length === 0) return;
        const isDoctor = (currentUser?.role || '').toLowerCase() === 'doctor';
        const scoped = isDoctor ? cached.filter((item: any) => isDocItemMatch(item)) : cached;
        const res = tallyAppointmentMetrics(scoped);
        setTotalAppointmentsCount(scoped.length);
        setTodayCount(res.td);
        setScheduledCount(res.s);
        setCompletedCount(res.c);
        setCancelledCount(res.cn);
        setPendingCount(res.p);
        setConfirmedCount(res.cf);
        setInProgressCount(res.ip);
        setCheckedInCount(res.ci);
        setCheckedOutCount(res.co);
        setAdmittedCount(res.a);
        setWaitingCount(res.w);
        return;
      }

      const isDoctor = (currentUser?.role || '').toLowerCase() === 'doctor';
      const countPayload: any = { page: 1, size: 500 };
      if (isDoctor && loggedInDoctorId) {
        countPayload.doctor_id = loggedInDoctorId;
      }

      clearApiCache('/appointments');
      // Fetch appointments API response which includes top-level summary metrics
      const allRes = await listAppointmentsApi(countPayload);
      let items: any[] = [];
      let d: any = null;

      if (allRes?.success && allRes?.data) {
        d = allRes.data as any;
        if (Array.isArray(d.items)) {
          items = [...d.items];
        } else if (Array.isArray(d)) {
          items = [...d];
        }
        if (items.length > 0 && !isBrowserOffline()) {
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          void saveOfflineAppointments(items.map((item: any) => mapApiAppointmentToFrontend(item, lookups)));
        }
      }

      // Include local appointments from localStorage if present
      let localAppts: any[] = [];
      try {
        const rawLocal = localStorage.getItem('nexacare_local_appointments_v1');
        if (rawLocal) localAppts = JSON.parse(rawLocal);
      } catch { }

      const seenIds = new Set(items.map((it: any) => String(it.id)));
      for (const loc of localAppts) {
        if (!seenIds.has(String(loc.id))) {
          items.push(loc);
        }
      }

      if (isDoctor) {
        // For Doctor role: calculate counts exclusively for this doctor
        const docItems = items.filter((item: any) => isDocItemMatch(item));
        const res = tallyAppointmentMetrics(docItems);
        setTotalAppointmentsCount(docItems.length);
        setTodayCount(res.td);
        setScheduledCount(res.s);
        setCompletedCount(res.c);
        setCancelledCount(res.cn);
        setPendingCount(res.p);
        setConfirmedCount(res.cf);
        setInProgressCount(res.ip);
        setCheckedInCount(res.ci);
        setCheckedOutCount(res.co);
        setAdmittedCount(res.a);
        setWaitingCount(res.w);
      } else {
        const res = tallyAppointmentMetrics(items);
        setTotalAppointmentsCount(mergeMetricCount(d?.total_appointments ?? d?.total, items.length));
        setTodayCount(mergeMetricCount(d?.today_appointments, res.td));
        setScheduledCount(mergeMetricCount(d?.total_scheduled, res.s));
        setCompletedCount(mergeMetricCount(d?.completed, res.c));
        setCancelledCount(mergeMetricCount(d?.cancelled, res.cn));
        setPendingCount(mergeMetricCount(d?.pending, res.p));
        setConfirmedCount(mergeMetricCount(d?.confirmed, res.cf));
        setInProgressCount(mergeMetricCount(d?.in_progress, res.ip));
        setCheckedInCount(mergeMetricCount(d?.checked_in, res.ci));
        setCheckedOutCount(mergeCheckedOutCount(d?.checked_out, res.co));
        setAdmittedCount(mergeMetricCount(d?.admitted, res.a));
        setWaitingCount(mergeMetricCount(d?.waiting, res.w));
      }

      const upPayload: any = { limit: isDoctor ? 100 : 20 };
      if (isDoctor && loggedInDoctorId) {
        upPayload.doctor_id = loggedInDoctorId;
      }
      const upcomingRes = await getUpcomingAppointmentsApi(upPayload);
      if (upcomingRes?.success && upcomingRes?.data) {
        const filtered = upcomingRes.data.filter((item: any) => isDocItemMatch(item));
        setUpcomingCount(filtered.length);
      }
    } catch (err) {
      console.error('Failed to fetch counts:', err);
    }
  }, [applyApiCounts, currentUser?.role, loggedInDoctorId, isDocItemMatch, tallyAppointmentMetrics]);

  const [isRefreshing, setIsRefreshing] = useState(false);

  // In-place refresh handler (refreshes data without full browser/sidebar reload)
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.allSettled([
        fetchAppointmentsData(),
        fetchCounts(),
        loadDropdownData(),
      ]);
      if (typeof refreshAppointments === 'function') {
        refreshAppointments();
      }
    } catch (err) {
      console.error('Failed to refresh appointments:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, loadDropdownData, refreshAppointments]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const stateObj = (location.state as any) || {};
    const view = stateObj.viewType || stateObj.view || searchParams.get('view') || searchParams.get('viewType');
    const filter = searchParams.get('filter');
    const statusParam = stateObj.statusFilter || stateObj.status || searchParams.get('status') || searchParams.get('statusFilter');
    const metricParam = stateObj.metricCardFilter || stateObj.metric;

    if (view && typeof view === 'string') {
      const v = view.toLowerCase().trim();
      if (v === 'list') {
        setViewType('list');
        setMetricCardFilter(null);
        setIsAdvancedFilterActive(false);
        setAdvAppointmentDate('');
        setPage(1);
      } else if (v === 'day' || v === 'daily') {
        setViewType('day');
      } else if (v === 'week') {
        setViewType('week');
      } else if (v === 'month') {
        setViewType('month');
      }
    }

    if (statusParam && typeof statusParam === 'string') {
      const s = statusParam.trim();
      const valid: ('All' | 'Scheduled' | 'Completed' | 'Cancelled')[] = ['All', 'Scheduled', 'Completed', 'Cancelled'];
      const match = valid.find((val) => val.toLowerCase() === s.toLowerCase());
      if (match) {
        setStatusFilter(match);
      }
    }

    if (metricParam && typeof metricParam === 'string') {
      const m = metricParam.toLowerCase().trim() as MetricCardFilter;
      const validMetrics: MetricCardFilter[] = [
        'all', 'today', 'scheduled', 'pending', 'confirmed', 'in-progress',
        'checked-in', 'completed', 'checked-out', 'cancelled', 'admitted', 'waiting'
      ];
      if (validMetrics.includes(m)) {
        if (m === 'all') {
          setMetricCardFilter(null);
          setStatusFilter('All');
        } else {
          setMetricCardFilter(m);
        }
      }
    }

    if (filter === 'today') {
      const todayStr = formatDateString(new Date());
      setAdvAppointmentDate(todayStr);
      setTempAppointmentDate(todayStr);
      setIsAdvancedFilterActive(true);
      setSelectedDate(new Date());
      setPage(1);
    }
  }, [location.search, location.state]);

  useEffect(() => {
    const returnApptId = sessionStorage.getItem('nexacare_return_appointment');
    if (!returnApptId || appointmentsList.length === 0) return;

    sessionStorage.removeItem('nexacare_return_appointment');
    void loadDropdownData();
    const existing = appointmentsList.find(
      (appt) => appt.id === returnApptId || String((appt as any).numericId || '') === returnApptId
    );
    void loadAppointmentDetails(existing || {
      id: returnApptId,
      patientId: '',
      patientName: '',
      doctorName: '',
      specialty: '',
      date: '',
      time: '',
      status: 'Completed',
      type: 'IPD',
      room: '',
      notes: '',
    });
  }, [appointmentsList, loadAppointmentDetails, loadDropdownData]);

  // Keep currentMonthDate in sync with selectedDate when in list view
  useEffect(() => {
    if (viewType === 'list') {
      const yearStr = selectedDate.getFullYear();
      const monthStr = selectedDate.getMonth();
      if (currentMonthDate.getFullYear() !== yearStr || currentMonthDate.getMonth() !== monthStr) {
        setCurrentMonthDate(new Date(yearStr, monthStr, 1));
      }
    }
  }, [selectedDate, viewType, currentMonthDate]);

  const usesScheduledClientPagination =
    statusFilter === 'Scheduled' || (isAdvancedFilterActive && advStatus === 'Scheduled');
  const usesClientListPagination =
    metricCardFilter !== null || usesScheduledClientPagination;
  const listUsesServerPagination =
    viewType === 'list' &&
    statusFilter === 'All' &&
    !metricCardFilter &&
    !isAdvancedFilterActive &&
    !offlineCacheNotice;

  useEffect(() => {
    fetchAppointmentsData();
  }, [
    viewType,
    selectedDate,
    usesClientListPagination ? 'client-list-page' : page,
    listUsesServerPagination ? search : '',
    pageSize,
    currentWeekStart,
    currentMonthDate,
    loggedInDoctorId,
    customStartDate,
    customEndDate,
    isAdvancedFilterActive,
    advPatientId,
    advDoctorId,
    advDepartmentId,
    advStatus,
    advAdmissionStatus,
    advAppointmentDate,
    statusFilter,
    metricCardFilter
  ]);

  useEffect(() => {
    fetchCounts();
  }, [
    loggedInDoctorId,
    currentUser?.role,
  ]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search, metricCardFilter]);

  const triggerClearOrUpdateFilter = (type: string, value: string) => {
    const checkPatient = type === 'patient' ? value : advPatientId;
    const checkDoctor = type === 'doctor' ? value : advDoctorId;
    const checkDept = type === 'department' ? value : advDepartmentId;
    const checkStatus = type === 'status' ? value : advStatus;
    const checkAdmissionStatus = type === 'admission' ? value : advAdmissionStatus;
    const checkDate = type === 'date' ? value : advAppointmentDate;
    const checkStart = type === 'start' ? value : customStartDate;
    const checkEnd = type === 'end' ? value : customEndDate;

    if (!checkPatient && !checkDoctor && !checkDept && !checkStatus && !checkAdmissionStatus && !checkDate && !checkStart && !checkEnd) {
      setIsAdvancedFilterActive(false);
      setPage(1);
    } else {
      setPage(1);
    }
  };

  const clearAllAdvancedFilters = () => {
    setAdvPatientId('');
    setAdvDoctorId('');
    setAdvDepartmentId('');
    setAdvStatus('');
    setAdvAdmissionStatus('');
    setAdvAppointmentDate('');
    setCustomStartDate('');
    setCustomEndDate('');
    setIsAdvancedFilterActive(false);
    setPage(1);
  };

  // Operations handlers
  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !selectedDoctorId || !time) return;

    try {
      setLoading(true);
      let formattedTime = time.trim();
      const match = formattedTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let hr = parseInt(match[1], 10);
        const min = match[2];
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hr !== 12) hr += 12;
        if (ampm === 'AM' && hr === 12) hr = 0;
        formattedTime = `${String(hr).padStart(2, '0')}:${min}:00`;
      } else if (!formattedTime.includes(':')) {
        formattedTime = "11:00:00";
      } else if (formattedTime.split(':').length === 2) {
        formattedTime = `${formattedTime}:00`;
      }

      const payload = {
        patient_id: parseInt(selectedPatientId, 10),
        doctor_id: parseInt(selectedDoctorId, 10),
        appointment_date: formatDateString(selectedDate),
        appointment_time: formattedTime,
      };

      const bookOffline = async () => {
        const doctor = dbDoctors.find((d) => String(d.id) === String(selectedDoctorId));
        const doctorName = doctor
          ? `Dr. ${doctor.first_name || ''} ${doctor.last_name || ''}`.trim()
          : '';
        if (
          isAppointmentSlotTaken(appointmentsList, {
            doctorId: selectedDoctorId,
            date: payload.appointment_date,
            slot: formattedTime,
            doctorName,
          })
        ) {
          showStatus(t('bookAppointment.errors.slotBooked'), 'error');
          return;
        }
        const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
        const localId = createTempAppointmentId();
        const local = mapApiAppointmentToFrontend(
          {
            id: localId,
            patient_id: payload.patient_id,
            doctor_id: payload.doctor_id,
            appointment_date: payload.appointment_date,
            appointment_time: payload.appointment_time,
            status: 'scheduled',
            notes,
          },
          lookups,
          { preserveScheduledStatus: true }
        );
        await saveOfflineAppointments([local]);
        await enqueueOfflineMutation({
          entity: 'appointments',
          action: 'create',
          apiKind: 'create',
          localId,
          payload,
        });
        showStatus('Saved on this device. It will sync when you are back online.', 'success');
        setShowAddModal(false);
        setTime('11:00 AM');
        setNotes('');
        await fetchAppointmentsData();
      };

      if (isBrowserOffline()) {
        await bookOffline();
        return;
      }

      const res = await createAppointmentApi(payload);
      if (res?.success) {
        showStatus(res.message || t('appointmentManagement.toasts.booked'), 'success');
        setShowAddModal(false);
        setTime('11:00 AM');
        setNotes('');
        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || t('appointmentManagement.toasts.bookFailed'), 'error');
      }
    } catch (err: any) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        try {
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          const localId = createTempAppointmentId();
          const formattedTimeFallback = time.trim();
          const payload = {
            patient_id: parseInt(selectedPatientId, 10),
            doctor_id: parseInt(selectedDoctorId, 10),
            appointment_date: formatDateString(selectedDate),
            appointment_time: formattedTimeFallback,
          };
          await saveOfflineAppointments([
            mapApiAppointmentToFrontend(
              {
                id: localId,
                ...payload,
                status: 'scheduled',
                notes,
              },
              lookups,
              { preserveScheduledStatus: true }
            ),
          ]);
          await enqueueOfflineMutation({
            entity: 'appointments',
            action: 'create',
            apiKind: 'create',
            localId,
            payload,
          });
          showStatus('Saved on this device. It will sync when you are back online.', 'success');
          setShowAddModal(false);
          await fetchAppointmentsData();
          return;
        } catch {
          showStatus(err?.message || t('appointmentManagement.toasts.bookFailed'), 'error');
        }
      } else {
        showStatus(err?.message || t('appointmentManagement.toasts.bookFailed'), 'error');
      }
    } finally {
      setLoading(false);
    }
  };
  const getAppointmentStepIndex = (statusStr: string): number => {
    const status = (statusStr || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
    if (status === 'completed' || status === 'complete' || status === 'done' || status === 'finished') return 4;
    if (status === 'checked out' || status === 'checkout') return 3;
    if (status === 'checked in' || status === 'checkin' || status === 'in progress' || status === 'in consultation') return 2;
    if (status === 'confirmed' || status === 'confirm') return 1;
    return 0;
  };

  const unwrapAppointmentRecord = (res: any): any | null => {
    if (!res || typeof res !== 'object') return null;
    const candidates = [
      res.data?.data,
      res.data?.appointment,
      res.data?.item,
      res.appointment,
      res.data,
      res,
    ];
    for (const candidate of candidates) {
      if (
        candidate &&
        typeof candidate === 'object' &&
        !Array.isArray(candidate) &&
        (candidate.id != null ||
          candidate.appointment_id != null ||
          candidate.appointment_status ||
          candidate.status)
      ) {
        return candidate;
      }
    }
    return null;
  };

  const refreshWorkflowAppointment = async (
    appointmentId: string,
    sourceRes?: any,
    fallbackStatus?: Appointment['status']
  ) => {
    clearApiCache('/appointments');
    const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
    const appliedState: { current: Appointment | null } = { current: null };

    const applyWorkflowItem = async (raw: any, nextFallback?: Appointment['status']) => {
      if (!raw) return;
      const mergedRaw = {
        ...raw,
        id: raw.id ?? raw.appointment_id ?? appointmentId,
        appointment_status: raw.appointment_status || raw.status || nextFallback,
      };
      const detailed = mapApiAppointmentToFrontend(mergedRaw, lookups, { preserveScheduledStatus: true });
      const nextStatus =
        nextFallback && getAppointmentStepIndex(detailed.status) === 0
          ? nextFallback
          : detailed.status;
      const next = { ...detailed, status: nextStatus };
      let bedAllocation = next.bedAllocation;
      try {
        bedAllocation = await resolveAppointmentBedAllocation(next);
      } catch {
        // Keep current allocation if lookup fails; status still needs to advance.
      }
      const withBed = { ...next, bedAllocation: bedAllocation ?? next.bedAllocation };
      appliedState.current = withBed;
      setSelectedApptDetails((current) => {
        if (!current) return withBed;
        const sameRecord =
          String(current.id) === String(appointmentId) ||
          String(current.id) === String(withBed.id);
        return sameRecord ? { ...current, ...withBed } : current;
      });
      setAppointmentsList((prev) =>
        prev.map((a) =>
          String(a.id) === String(withBed.id) || String(a.id) === String(appointmentId)
            ? { ...a, ...withBed }
            : a
        )
      );
    };

    const fromSource = unwrapAppointmentRecord(sourceRes);
    if (fromSource) {
      await applyWorkflowItem(fromSource, fallbackStatus);
    }

    try {
      const response: any = await getAppointmentByIdApi(appointmentId);
      const item = unwrapAppointmentRecord(response);
      if (item) {
        await applyWorkflowItem(item, fallbackStatus);
      }
    } catch (err) {
      console.warn('Failed to refresh appointment after workflow action:', err);
    }

    await Promise.all([fetchAppointmentsData(), fetchCounts()]);

    const applied = appliedState.current;
    if (applied) {
      setSelectedApptDetails((current) => {
        if (!current) return applied;
        const sameRecord =
          String(current.id) === String(appointmentId) ||
          String(current.id) === String(applied.id);
        return sameRecord ? { ...current, ...applied, status: applied.status } : current;
      });
      setAppointmentsList((prev) =>
        prev.map((a) =>
          String(a.id) === String(applied.id) || String(a.id) === String(appointmentId)
            ? { ...a, status: applied.status }
            : a
        )
      );
    }
  };

  const handleConfirmVisit = async (apptId: string) => {
    if (workflowAction) return;
    setWorkflowAction('confirm');
    try {
      const apptIdNum = parseInt(String(apptId).replace(/^[^\d]+/, ''), 10);
      const res = await confirmAppointmentApi({ appointment_id: apptIdNum });
      if (!res?.success) throw new Error(res?.message || 'Unable to confirm appointment.');
      showStatus(t('appointmentManagement.toasts.confirmed'), 'success');
      setSelectedApptDetails((current) =>
        current && String(current.id) === String(apptId)
          ? { ...current, status: 'Confirmed' }
          : current
      );
      setAppointmentsList((prev) =>
        prev.map((a) => (String(a.id) === String(apptId) ? { ...a, status: 'Confirmed' } : a))
      );
      await refreshWorkflowAppointment(apptId, res, 'Confirmed');
    } catch (err: any) {
      showStatus(getMutationError(err, t('appointmentManagement.toasts.confirmFailed')), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleCheckInVisit = async (apptId: string) => {
    if (workflowAction) return;
    try {
      setWorkflowAction('check-in');
      const cleanId = String(apptId).replace(/^[^\d]+/, '');
      const apptIdNum = parseInt(cleanId, 10) || parseInt(apptId, 10);
      const targetId = isNaN(apptIdNum) ? apptId : apptIdNum;
      let res;
      try {
        res = await checkInAppointmentApi(targetId);
      } catch (err) {
        console.warn(`checkInAppointmentApi failed, falling back to updateAppointmentApi:`, err);
        res = await updateAppointmentApi(targetId, {
          appointment_status: 'Checked-In'
        } as any);
      }
      if (!res?.success) throw new Error(res?.message || 'Unable to check in appointment.');
      showStatus(t('appointmentManagement.toasts.checkedIn'), 'success');
      await refreshWorkflowAppointment(apptId);
    } catch (err: any) {
      showStatus(getMutationError(err, t('appointmentManagement.toasts.checkInFailed')), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleCheckOutVisit = async (apptId: string) => {
    if (workflowAction) return;
    setWorkflowAction('check-out');
    try {
      const cleanId = String(apptId).replace(/^[^\d]+/, '');
      const apptIdNum = parseInt(cleanId, 10) || parseInt(apptId, 10);
      const targetId = isNaN(apptIdNum) ? apptId : apptIdNum;
      const res = await checkOutAppointmentApi(targetId);
      if (!res?.success) throw new Error(res?.message || 'Unable to check out appointment.');
      setWorkflowAppointmentStatus(apptId, 'Checked-Out');
      showStatus(t('appointmentManagement.toasts.checkedOut'), 'success');
    } catch (err: any) {
      showStatus(getMutationError(err, t('appointmentManagement.toasts.checkOutFailed')), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleCompleteVisit = async (apptId: string) => {
    if (workflowAction) return;
    setWorkflowAction('complete');
    try {
      const cleanId = String(apptId).replace(/^[^\d]+/, '');
      const apptIdNum = parseInt(cleanId, 10) || parseInt(apptId, 10);
      const targetId = isNaN(apptIdNum) ? apptId : apptIdNum;
      const res = await completeQueueTokenApi(targetId);
      if (!res?.success) throw new Error(res?.message || 'Unable to complete queue token.');
      setWorkflowAppointmentStatus(apptId, 'Completed', res);
      showStatus(t('appointmentManagement.toasts.queueCompleted'), 'success');
    } catch (err: any) {
      showStatus(getMutationError(err, t('appointmentManagement.toasts.queueCompleteFailed')), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleRecommendAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails || workflowAction) return;
    const expectedLos = Number(admissionForm.expectedLos);
    if (!admissionForm.diagnosis.trim() || !admissionForm.admissionReason.trim() || !Number.isFinite(expectedLos) || expectedLos <= 0 || !admissionForm.recommendedWard) {
      showStatus(t('appointmentManagement.toasts.admissionFieldsRequired'), 'error');
      return;
    }
    setWorkflowAction('admit');
    try {
      const res = await recommendAppointmentAdmissionApi(parseInt(selectedApptDetails.id, 10), {
        diagnosis: admissionForm.diagnosis.trim(),
        admission_reason: admissionForm.admissionReason.trim(),
        expected_los: expectedLos,
        recommended_ward: admissionForm.recommendedWard,
        notes: admissionForm.notes.trim() || undefined,
      });
      if (!res?.success) throw new Error(res?.message || 'Unable to recommend admission.');
      setShowAdmissionModal(false);
      showStatus(t('appointmentManagement.toasts.admissionRecommended'), 'success');
      await refreshWorkflowAppointment(selectedApptDetails.id);
    } catch (err: any) {
      showStatus(getMutationError(err, t('appointmentManagement.toasts.admissionFailed')), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (!cancelReason.trim()) {
      showStatus(t('appointmentManagement.toasts.cancelReasonRequired'), 'error');
      return;
    }
    const apptId = selectedApptDetails.id;
    try {
      setLoading(true);
      const res = await cancelAppointmentApi({
        appointment_id: parseInt(apptId, 10),
        reason: cancelReason.trim(),
      });
      if (res?.success) {
        showStatus(t('appointmentManagement.toasts.cancelled'), 'success');
        setSelectedApptDetails(null);
        setShowCancelModal(false);
        setCancelReason('');

        try {
          const rawTokens = localStorage.getItem('reception_queue_tokens_v2');
          if (rawTokens) {
            const tokens: any[] = JSON.parse(rawTokens);
            const updated = tokens.map((t: any) =>
              t.appointmentId === apptId || t.tokenId === `TK-${apptId}` || String(t.appointmentId) === String(apptId)
                ? { ...t, status: 'Cancelled' }
                : t
            );
            localStorage.setItem('reception_queue_tokens_v2', JSON.stringify(updated));
          }
        } catch (e) {
          console.warn('Failed to sync queue token status on cancellation:', e);
        }

        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || t('appointmentManagement.toasts.cancelFailed'), 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || t('appointmentManagement.toasts.cancelFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (!rescheduleDate || !rescheduleTime || !rescheduleDoctorId) {
      showStatus(t('appointmentManagement.toasts.rescheduleFieldsRequired'), 'error');
      return;
    }
    const todayStr = new Date().toISOString().split('T')[0];
    if (rescheduleDate < todayStr) {
      showStatus(t('appointmentManagement.toasts.rescheduleFutureOnly'), 'error');
      return;
    }
    const apptId = selectedApptDetails.id;
    try {
      setLoading(true);
      let formattedTime = rescheduleTime.trim();
      const match = formattedTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let hr = parseInt(match[1], 10);
        const min = match[2];
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hr !== 12) hr += 12;
        if (ampm === 'AM' && hr === 12) hr = 0;
        formattedTime = `${String(hr).padStart(2, '0')}:${min}:00`;
      } else if (!formattedTime.includes(':')) {
        formattedTime = "11:00:00";
      } else if (formattedTime.split(':').length === 2) {
        formattedTime = `${formattedTime}:00`;
      }

      // Check Doctor Availability
      const doctorIdStr = String(rescheduleDoctorId || selectedApptDetails.doctorId || '');
      const doctorFromDb = dbDoctors.find((d) => String(d.id) === doctorIdStr);
      if (doctorFromDb?.availability_status === 'on_leave') {
        showStatus(t('appointmentManagement.toasts.doctorOnLeave'), 'error');
        setLoading(false);
        return;
      }

      const doctorName = doctorFromDb
        ? `Dr. ${doctorFromDb.first_name || ''} ${doctorFromDb.last_name || ''}`.trim()
        : selectedApptDetails.doctorName;

      const normalizedInputTime = normalizeRescheduleSlot(rescheduleTime);
      const allAppointments = contextAppointments || appointmentsList || [];
      const isAlreadyBooked = allAppointments.some((appt) => {
        if (String(appt.id) === String(apptId)) return false;
        const sameDoctor =
          String(appt.doctorId) === doctorIdStr ||
          (doctorName && appt.doctorName.toLowerCase().includes(doctorName.toLowerCase().replace('dr.', '').trim()));
        return (
          sameDoctor &&
          appt.date === rescheduleDate &&
          normalizeRescheduleSlot(appt.time) === normalizedInputTime &&
          appt.status !== 'Cancelled'
        );
      });

      if (isAlreadyBooked) {
        showStatus(t('appointmentManagement.toasts.doctorUnavailable'), 'error');
        setLoading(false);
        return;
      }

      const reschedulePayload: any = {
        appointment_id: parseInt(apptId, 10),
        appointment_date: rescheduleDate,
        appointment_time: formattedTime,
        notes: rescheduleNotes,
      };
      if (rescheduleDoctorId) {
        reschedulePayload.doctor_id = parseInt(rescheduleDoctorId, 10);
      }

      if (isBrowserOffline()) {
        await saveOfflineAppointments([
          {
            ...selectedApptDetails,
            date: rescheduleDate,
            time: rescheduleTime,
            doctorId: doctorIdStr || selectedApptDetails.doctorId,
            doctorName: doctorName || selectedApptDetails.doctorName,
            notes: rescheduleNotes || selectedApptDetails.notes,
          },
        ]);
        await enqueueOfflineMutation({
          entity: 'appointments',
          action: 'update',
          apiKind: 'reschedule',
          localId: apptId,
          payload: reschedulePayload,
        });
        showStatus('Saved on this device. It will sync when you are back online.', 'success');
        setSelectedApptDetails(null);
        setShowRescheduleModal(false);
        setRescheduleDate('');
        setRescheduleTime('');
        setRescheduleNotes('');
        setRescheduleDoctorId('');
        await fetchAppointmentsData();
        return;
      }

      const res = await rescheduleAppointmentApi(reschedulePayload);
      if (res?.success) {
        // If doctor was updated, ensure doctor_id is synced via update API if needed
        if (rescheduleDoctorId && String(rescheduleDoctorId) !== String(selectedApptDetails.doctorId)) {
          try {
            await updateAppointmentApi(parseInt(apptId, 10), {
              doctor_id: parseInt(rescheduleDoctorId, 10),
              appointment_date: rescheduleDate,
              appointment_time: formattedTime,
              notes: rescheduleNotes,
            });
          } catch (err) {
            console.warn('Failed to update doctor ID on appointment:', err);
          }
        }

        showStatus(t('appointmentManagement.toasts.rescheduled'), 'success');

        setSelectedApptDetails(null);
        setShowRescheduleModal(false);
        setRescheduleDate('');
        setRescheduleTime('');
        setRescheduleNotes('');
        setRescheduleDoctorId('');
        setRescheduleAvailableSlots([]);
        setRescheduleSlotStatus('idle');
        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || t('appointmentManagement.toasts.rescheduleFailed'), 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || t('appointmentManagement.toasts.rescheduleFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (selectedApptDetails.status === 'Cancelled') {
      showStatus(t('appointmentManagement.toasts.cannotUpdateCancelled'), 'error');
      setShowUpdateModal(false);
      return;
    }

    const trimmedNotes = updateNotes.trim();
    if (!trimmedNotes) {
      showStatus(t('appointmentManagement.toasts.updateNotesRequired'), 'error');
      return;
    }

    const isPastAppointment = isAppointmentDateInPast(
      selectedApptDetails.date,
      selectedApptDetails.time
    );
    if (isPastAppointment) {
      showStatus(t('appointmentManagement.toasts.cannotUpdateNotesPast'), 'error', {
        subtitle: t('appointmentManagement.toasts.updateNotesPastBlockedSubtitle'),
        autoDismiss: false,
      });
      setShowUpdateModal(false);
      return;
    }

    const apptId = selectedApptDetails.id;

    try {
      setLoading(true);
      if (isBrowserOffline()) {
        const current = appointmentsList.find((a) => String(a.id) === String(apptId));
        if (current) {
          await saveOfflineAppointments([{ ...current, notes: trimmedNotes }]);
        }
        await enqueueOfflineMutation({
          entity: 'appointments',
          action: 'update',
          apiKind: 'update',
          localId: apptId,
          payload: { notes: trimmedNotes },
        });
        showStatus('Saved on this device. It will sync when you are back online.', 'success');
        setSelectedApptDetails(null);
        setShowUpdateModal(false);
        setUpdateNotes('');
        await fetchAppointmentsData();
        return;
      }
      const res = await updateAppointmentApi(parseInt(apptId, 10), { notes: trimmedNotes });
      if (res?.success) {
        showStatus(t('appointmentManagement.toasts.updated'), 'success');
        setSelectedApptDetails(null);
        setShowUpdateModal(false);
        setUpdateNotes('');
        fetchAppointmentsData();
        refreshAppointments();
      } else {
        const apiMessage = res?.message || t('appointmentManagement.toasts.updateFailed');
        showStatus(resolveAppointmentNotesUpdateErrorMessage({ message: apiMessage }, t), 'error');
      }
    } catch (err: unknown) {
      showStatus(resolveAppointmentNotesUpdateErrorMessage(err, t), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (apptId: string) => {
    try {
      setLoading(true);
      if (isBrowserOffline()) {
        await deleteOfflineAppointment(apptId);
        await enqueueOfflineMutation({
          entity: 'appointments',
          action: 'delete',
          apiKind: 'delete',
          localId: apptId,
        });
        showStatus('Removed on this device. It will sync when you are back online.', 'success');
        setSelectedApptDetails(null);
        await fetchAppointmentsData();
        return;
      }
      const res = await deleteAppointmentApi(parseInt(apptId, 10));
      if (res?.success) {
        showStatus(t('appointmentManagement.toasts.deleted'), 'success');
        setSelectedApptDetails(null);
        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || t('appointmentManagement.toasts.deleteFailed'), 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || t('appointmentManagement.toasts.deleteFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const nameLookups = useMemo(
    () => buildAppointmentNameLookups(dbPatients, dbDoctors),
    [dbPatients, dbDoctors]
  );

  const enrichedAppointments = useMemo(() => {
    const enriched = enrichAppointmentsWithNames(appointmentsList, nameLookups);
    return enriched.map((appt) => {
      let resolvedPatientName = appt.patientName;

      if (!resolvedPatientName || resolvedPatientName === 'Unknown Patient' || resolvedPatientName.startsWith('Patient #')) {
        // 1. Try to find the patient in contextPatients by id
        const pid = String(appt.patientId || '');
        if (pid && pid !== 'undefined' && pid !== 'null') {
          const ctxPat = contextPatients?.find((p: any) => String(p.id) === pid || String(p.dbId) === pid);
          if (ctxPat && ctxPat.name) {
            resolvedPatientName = ctxPat.name;
          }
        }
      }

      if (!resolvedPatientName || resolvedPatientName === 'Unknown Patient' || resolvedPatientName.startsWith('Patient #')) {
        // 2. Try to find matching appointment in contextAppointments by date, time, and doctor name
        const cleanTime = (t: string) => (t || '').toLowerCase().replace(/\s+/g, '').replace(/:00$/, '');
        const apptTime = cleanTime(appt.time);
        const apptDate = appt.date;

        const matchedCtxAppt = contextAppointments?.find((a: any) => {
          const dateMatch = a.date === apptDate;
          const timeMatch = cleanTime(a.time) === apptTime;
          const docMatch = (a.doctorName || '').toLowerCase().includes((appt.doctorName || '').toLowerCase()) ||
            (appt.doctorName || '').toLowerCase().includes((a.doctorName || '').toLowerCase());
          return dateMatch && timeMatch && docMatch;
        });

        if (matchedCtxAppt && matchedCtxAppt.patientName && matchedCtxAppt.patientName !== 'Unknown Patient') {
          resolvedPatientName = matchedCtxAppt.patientName;
        }
      }

      let resolvedDoctorName = appt.doctorName;
      let resolvedSpecialty = appt.specialty;

      const isGenericDoctor =
        !resolvedDoctorName ||
        resolvedDoctorName === 'Unknown Doctor' ||
        resolvedDoctorName.startsWith('Doctor #') ||
        resolvedDoctorName === 'Doctor Not Assigned' ||
        resolvedDoctorName === 'Dr. ' ||
        /^(Dr\.\s*)?\d+$/.test(resolvedDoctorName.trim());

      if (isGenericDoctor) {
        const docId = String(appt.doctorId || '').trim();
        const cleanDocDigits = docId.replace(/\D/g, '');

        const foundDoc = (dbDoctors || []).find((d: any) => {
          if (!d) return false;
          const dId = String(d.id ?? '').trim();
          const dDoctorId = String(d.doctor_id ?? '').trim();
          const dUserId = String(d.user_id ?? '').trim();
          const dUserSubId = String(d.user?.id ?? '').trim();
          return (
            (docId && (dId === docId || dDoctorId === docId || dUserId === docId || dUserSubId === docId)) ||
            (cleanDocDigits && (dId.replace(/\D/g, '') === cleanDocDigits || dDoctorId.replace(/\D/g, '') === cleanDocDigits || dUserId.replace(/\D/g, '') === cleanDocDigits || dUserSubId.replace(/\D/g, '') === cleanDocDigits))
          );
        }) || (demoDoctors || []).find((d: any) => {
          const dId = String(d.id).trim();
          return (
            dId === docId ||
            (cleanDocDigits && (dId.replace(/\D/g, '') === cleanDocDigits || dId === `doc-${cleanDocDigits}` || dId === `D-${cleanDocDigits}`))
          );
        });

        if (foundDoc) {
          const u = (foundDoc as any).user || {};
          const fName = (foundDoc as any).first_name || (foundDoc as any).firstName || u.first_name || u.firstName || '';
          const lName = (foundDoc as any).last_name || (foundDoc as any).lastName || u.last_name || u.lastName || '';
          const nameParts = `${fName} ${lName}`.trim() || (foundDoc as any).name || (foundDoc as any).full_name || u.name || u.full_name;
          if (nameParts) {
            resolvedDoctorName = nameParts.toLowerCase().startsWith('dr.') ? nameParts : `Dr. ${nameParts}`;
          }
          if ((foundDoc as any).specialization || (foundDoc as any).specialty) {
            resolvedSpecialty = (foundDoc as any).specialization || (foundDoc as any).specialty;
          }
        }
      }

      return {
        ...appt,
        patientName: resolvedPatientName,
        doctorName: resolvedDoctorName,
        specialty: resolvedSpecialty || appt.specialty,
      };
    });
  }, [appointmentsList, nameLookups, contextPatients, contextAppointments, dbDoctors]);

  // Keep open details panel in sync when patient/doctor names are resolved
  useEffect(() => {
    if (!selectedApptDetails) return;
    const updated = enrichedAppointments.find((a) => a.id === selectedApptDetails.id);
    if (
      updated &&
      (updated.patientName !== selectedApptDetails.patientName ||
        updated.doctorName !== selectedApptDetails.doctorName)
    ) {
      setSelectedApptDetails(updated);
    }
  }, [enrichedAppointments, selectedApptDetails]);

  useEffect(() => {
    rescheduleAppointmentsRef.current =
      enrichedAppointments.length > 0
        ? enrichedAppointments
        : (contextAppointments?.length ? contextAppointments : appointmentsList);
  }, [enrichedAppointments, contextAppointments, appointmentsList]);

  const fetchRescheduleSlots = useCallback(async () => {
    if (!rescheduleDoctorId || !rescheduleDate) {
      setRescheduleSlotStatus('idle');
      setRescheduleAvailableSlots([]);
      setRescheduleUsingProvisionalSlots(false);
      return;
    }

    const doctorFromDb = dbDoctors.find((d) => String(d.id) === String(rescheduleDoctorId));
    if (doctorFromDb?.availability_status === 'on_leave') {
      setRescheduleSlotStatus('not_available');
      setRescheduleAvailableSlots([]);
      setRescheduleUsingProvisionalSlots(false);
      return;
    }

    setRescheduleLoadingSlots(true);
    setRescheduleSlotStatus('idle');
    setRescheduleAvailableSlots([]);
    setRescheduleUsingProvisionalSlots(false);

    const doctorName = doctorFromDb
      ? `Dr. ${doctorFromDb.first_name || ''} ${doctorFromDb.last_name || ''}`.trim()
      : '';
    const todayStr = formatDateString(new Date());
    const currentApptId = selectedApptDetails?.id;

    const applyRescheduleSlots = (rawSlots: string[], provisional: boolean) => {
      const filteredSlots = filterFreeAppointmentSlots(rawSlots, rescheduleAppointmentsRef.current, {
        doctorId: String(rescheduleDoctorId),
        date: rescheduleDate,
        doctorName,
        ignoreAppointmentId: currentApptId,
        todayStr,
      });
      setRescheduleUsingProvisionalSlots(provisional && filteredSlots.length > 0);
      if (filteredSlots.length === 0) {
        setRescheduleSlotStatus('fully_booked');
        setRescheduleAvailableSlots([]);
      } else {
        setRescheduleSlotStatus('available');
        setRescheduleAvailableSlots(filteredSlots);
      }
    };

    try {
      if (!isBrowserOffline()) {
        const scheduleRes = await getDoctorScheduleApi(rescheduleDoctorId);
        const slotsData = Array.isArray(scheduleRes?.data) ? scheduleRes.data : [];
        if (slotsData.length > 0) {
          void saveOfflineDoctorSchedule(rescheduleDoctorId, slotsData);
        }
        let rawSlots = expandDoctorScheduleToSlots(slotsData, rescheduleDate);
        if (rawSlots.length === 0) {
          rawSlots = [...DEFAULT_OFFLINE_SLOTS];
        }
        applyRescheduleSlots(rawSlots, false);
        return;
      }

      const cached = await readOfflineDoctorSchedule(rescheduleDoctorId);
      if (cached && cached.length > 0) {
        const rawSlots = expandDoctorScheduleToSlots(cached, rescheduleDate);
        if (rawSlots.length > 0) {
          applyRescheduleSlots(rawSlots, false);
          return;
        }
      }
      applyRescheduleSlots([...DEFAULT_OFFLINE_SLOTS], true);
    } catch (e) {
      console.warn('Error fetching slots:', e);
      if (isNetworkFailureError(e) || isBrowserOffline()) {
        const cached = await readOfflineDoctorSchedule(rescheduleDoctorId);
        const rawSlots = cached?.length
          ? expandDoctorScheduleToSlots(cached, rescheduleDate)
          : [...DEFAULT_OFFLINE_SLOTS];
        applyRescheduleSlots(rawSlots, !cached?.length);
        return;
      }
      setRescheduleSlotStatus('not_available');
      setRescheduleAvailableSlots([]);
    } finally {
      setRescheduleLoadingSlots(false);
    }
  }, [rescheduleDoctorId, rescheduleDate, dbDoctors, selectedApptDetails?.id]);

  const fetchRescheduleSlotsRef = useRef(fetchRescheduleSlots);
  fetchRescheduleSlotsRef.current = fetchRescheduleSlots;

  useEffect(() => {
    if (!showRescheduleModal) return;
    setRescheduleTime('');
    fetchRescheduleSlotsRef.current();
  }, [showRescheduleModal, rescheduleDoctorId, rescheduleDate]);

  // Lock body scroll when any modal/popup is open
  useOverlayScrollLockAny(
    showAddModal,
    showBookModal,
    showRescheduleModal,
    showCancelModal,
    showUpdateModal,
    showDeleteModal,
    showAdvancedFilterModal,
    !!selectedApptDetails,
    !!selectedDateForPopup,
  );

  const filteredAppts = useMemo(() => {
    return enrichedAppointments.filter(a => {
      if (!isDocItemMatch(a)) return false;

      const matchesSearch =
        listUsesServerPagination ||
        viewType !== 'list' ||
        !search.trim() ||
        a.patientName.toLowerCase().includes(search.toLowerCase()) ||
        a.doctorName.toLowerCase().includes(search.toLowerCase()) ||
        a.specialty.toLowerCase().includes(search.toLowerCase()) ||
        a.id.toLowerCase().includes(search.toLowerCase()) ||
        a.type.toLowerCase().includes(search.toLowerCase()) ||
        a.status.toLowerCase().includes(search.toLowerCase()) ||
        a.room.toLowerCase().includes(search.toLowerCase());
      const matchesFilter =
        statusFilter === 'All' ||
        statusFilter === 'Scheduled' ||
        a.status === statusFilter;
      const matchesMetric = metricCardFilter
        ? true
        : matchesMetricCardFilter(a, metricCardFilter);

      return matchesSearch && matchesFilter && matchesMetric;
    });
  }, [enrichedAppointments, search, statusFilter, metricCardFilter, matchesMetricCardFilter, viewType, listUsesServerPagination, loggedInDoctorId, dbDoctors, currentUser]);

  const listAppts = useMemo(() => {
    if (isAdvancedFilterActive || statusFilter !== 'All' || viewType === 'list') {
      return filteredAppts;
    }
    const cellDateStr = formatDateString(selectedDate);
    return filteredAppts.filter((appt) => appt.date === cellDateStr);
  }, [filteredAppts, selectedDate, isAdvancedFilterActive, statusFilter, viewType]);

  const usesClientPagination = useMemo(() => {
    if (listUsesServerPagination) {
      return false;
    }
    return (
      Boolean(search.trim()) ||
      statusFilter === 'Scheduled' ||
      metricCardFilter !== null ||
      (isAdvancedFilterActive && advStatus === 'Scheduled')
    );
  }, [search, statusFilter, metricCardFilter, isAdvancedFilterActive, advStatus, listUsesServerPagination]);

  const paginatedListAppts = useMemo(() => {
    if (!usesClientPagination) {
      return listAppts;
    }
    const safePage = Math.max(1, Math.min(page, Math.ceil(listAppts.length / pageSize) || 1));
    const start = (safePage - 1) * pageSize;
    return listAppts.slice(start, start + pageSize);
  }, [listAppts, page, pageSize, usesClientPagination]);

  const displayTotalItems = useMemo(() => {
    if (search.trim() && !listUsesServerPagination) {
      return listAppts.length;
    }
    if (metricCardFilter) {
      return listAppts.length;
    }
    if (statusFilter === 'Scheduled') {
      return listAppts.length;
    }
    if (statusFilter === 'Completed' || statusFilter === 'Cancelled') {
      return totalItems || listAppts.length;
    }
    if (isAdvancedFilterActive) {
      return totalItems;
    }
    if (viewType === 'list') {
      return listUsesServerPagination ? (totalItems || listAppts.length) : listAppts.length;
    }
    return currentUser?.role === 'doctor' ? listAppts.length : (totalItems || appointmentsList.length);
  }, [search, metricCardFilter, statusFilter, isAdvancedFilterActive, viewType, listUsesServerPagination, totalItems, listAppts.length, currentUser?.role, appointmentsList.length]);

  const displayTotalPages = useMemo(() => {
    if (search.trim() && !listUsesServerPagination) {
      return Math.max(1, Math.ceil(listAppts.length / pageSize));
    }
    if (metricCardFilter) {
      return Math.max(1, Math.ceil(listAppts.length / pageSize));
    }
    if (statusFilter === 'Scheduled') {
      return Math.max(1, Math.ceil(listAppts.length / pageSize));
    }
    if (statusFilter === 'Completed' || statusFilter === 'Cancelled') {
      return totalPages || Math.max(1, Math.ceil((totalItems || listAppts.length) / pageSize));
    }
    if (isAdvancedFilterActive) {
      return totalPages;
    }
    if (viewType === 'list') {
      return listUsesServerPagination
        ? (totalPages || Math.max(1, Math.ceil((totalItems || listAppts.length) / pageSize)))
        : (totalPages || Math.max(1, Math.ceil(listAppts.length / pageSize)));
    }
    return currentUser?.role === 'doctor' ? 1 : totalPages;
  }, [search, metricCardFilter, statusFilter, isAdvancedFilterActive, viewType, listUsesServerPagination, totalPages, totalItems, listAppts.length, pageSize, currentUser?.role]);

  const hours = useMemo(() => {
    const baseHours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
    const slotHours = new Set<number>(baseHours);

    const isApptInCurrentView = (apptDateStr: string): boolean => {
      if (viewType === 'day') {
        return apptDateStr === formatDateString(selectedDate);
      }
      if (viewType === 'week') {
        return weekDays.some((day) => formatDateString(day) === apptDateStr);
      }
      if (viewType === 'month') {
        const year = currentMonthDate.getFullYear();
        const month = currentMonthDate.getMonth();
        const monthStart = formatDateString(new Date(year, month, 1));
        const monthEnd = formatDateString(new Date(year, month + 1, 0));
        return apptDateStr >= monthStart && apptDateStr <= monthEnd;
      }
      return true;
    };

    filteredAppts.forEach((appt) => {
      if (isApptInCurrentView(appt.date)) {
        slotHours.add(parseAppointmentHour(appt.time));
      }
    });

    const sorted = Array.from(slotHours).sort((a, b) => a - b);
    const minHour = Math.min(8, sorted[0] ?? 8);
    const maxHour = Math.max(22, sorted[sorted.length - 1] ?? 22);
    const range: number[] = [];
    for (let h = minHour; h <= maxHour; h++) range.push(h);
    return range.length > 0 ? range : baseHours;
  }, [filteredAppts, weekDays, viewType, selectedDate, currentMonthDate]);

  const formatHourLabel = useCallback(
    (h: number): string => {
      if (h === 0) return t('appointmentManagement.calendar.hourMidnight');
      if (h === 12) return t('appointmentManagement.calendar.hourNoon');
      if (h > 12) return t('appointmentManagement.calendar.hourPm', { hour: h - 12 });
      return t('appointmentManagement.calendar.hourAm', { hour: h });
    },
    [t]
  );

  const reportInfo = useMemo(() => {
    if (!selectedApptDetails) return null;

    if (selectedApptDetails.notes) {
      const match = selectedApptDetails.notes.match(/\s*-\s*Attached Report:\s*(.*?)\s*\((.*?)\)/i);
      if (match) {
        const fileName = match[1].trim();
        let fileUrl = match[2].trim();
        if (fileUrl.startsWith('/')) {
          fileUrl = `https://api-testing.nexacare360.com/${fileUrl}`;
        }
        const cleanNotes = selectedApptDetails.notes.replace(match[0], '').trim();
        return { fileName, fileUrl, cleanNotes };
      }
    }

    if (selectedApptDetails.document && selectedApptDetails.document.file_url) {
      let fileUrl = selectedApptDetails.document.file_url;
      if (fileUrl.startsWith('/')) {
        fileUrl = `https://api-testing.nexacare360.com/${fileUrl}`;
      }
      return {
        fileName: selectedApptDetails.document.file_name || t('appointmentManagement.detail.clinicalReport'),
        fileUrl,
        cleanNotes: selectedApptDetails.notes
      };
    }

    return null;
  }, [selectedApptDetails, t]);

  const selectedAppointmentType = String(selectedApptDetails?.appointmentType || selectedApptDetails?.type || '').toUpperCase();
  const isDirectAdmissionType = selectedAppointmentType === 'IPD' || selectedAppointmentType === 'EMERGENCY';
  const isOutpatientAppointment = !isDirectAdmissionType;
  const selectedRequiresAdmission = Boolean(
    selectedApptDetails?.admissionRecommended || isDirectAdmissionType
  );
  const activeBedAllocation = hasActiveBedAllocation(selectedApptDetails?.bedAllocation)
    ? selectedApptDetails?.bedAllocation
    : null;
  const showAdmissionBedCard = Boolean(
    selectedApptDetails &&
    selectedApptDetails.status !== 'Cancelled' &&
    getAppointmentStepIndex(selectedApptDetails.status) >= 4 &&
    selectedRequiresAdmission
  );

  const handleDownloadTodayAppointments = useCallback(async (format: 'excel' | 'pdf') => {
    if (downloadingTodayFormat) return;
    setDownloadingTodayFormat(format);
    try {
      const statusMap: Record<string, string> = {
        Scheduled: 'scheduled',
        Pending: 'pending',
        Confirmed: 'confirmed',
        Completed: 'completed',
        Cancelled: 'cancelled',
        Waiting: 'waiting',
        'Checked-In': 'checked-in',
        'Checked-Out': 'checked-out',
        'In Progress': 'in_progress',
        'In-Progress': 'in_progress',
        Admitted: 'admitted',
      };
      const metricStatusMap: Partial<Record<MetricCardFilter, string>> = {
        scheduled: 'scheduled',
        pending: 'pending',
        confirmed: 'confirmed',
        completed: 'completed',
        cancelled: 'cancelled',
        waiting: 'waiting',
        'checked-in': 'checked-in',
        'checked-out': 'checked-out',
        'in-progress': 'in_progress',
        admitted: 'admitted',
      };

      const params: {
        format: 'excel' | 'pdf';
        doctor_id?: number;
        department_id?: number;
        patient_id?: number;
        status?: string;
        admission_status?: string;
      } = { format };

      const doctorId = (currentUser?.role === 'doctor' && loggedInDoctorId)
        ? Number(loggedInDoctorId)
        : (advDoctorId ? parseInt(advDoctorId, 10) : NaN);
      if (Number.isFinite(doctorId) && doctorId > 0) params.doctor_id = doctorId;

      const departmentId = advDepartmentId ? parseInt(advDepartmentId, 10) : NaN;
      if (Number.isFinite(departmentId) && departmentId > 0) params.department_id = departmentId;

      const patientId = advPatientId ? parseInt(advPatientId, 10) : NaN;
      if (Number.isFinite(patientId) && patientId > 0) params.patient_id = patientId;

      if (advStatus) {
        params.status = statusMap[advStatus] || advStatus.toLowerCase();
      } else if (statusFilter !== 'All') {
        params.status = statusMap[statusFilter] || statusFilter.toLowerCase();
      } else if (metricCardFilter && metricCardFilter !== 'all' && metricCardFilter !== 'today') {
        params.status = metricStatusMap[metricCardFilter];
      }

      if (advAdmissionStatus) {
        params.admission_status = advAdmissionStatus;
      } else if (metricCardFilter === 'admitted' || advStatus === 'Admitted') {
        params.admission_status = 'admitted';
      }

      const { blob, filename } = await downloadTodayAppointmentsApi(params);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fallbackName = format === 'pdf' ? 'todays_appointments.pdf' : 'todays_appointments.xlsx';
      const hasExpectedExt = format === 'pdf' ? filename?.endsWith('.pdf') : filename?.endsWith('.xlsx');
      link.download = hasExpectedExt ? filename : fallbackName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(t('appointmentManagement.toasts.todayDownloadSuccess', "Today's appointments downloaded successfully."));
    } catch (err) {
      showApiError(err, t('appointmentManagement.toasts.todayDownloadFailed', "Failed to download today's appointments."));
    } finally {
      setDownloadingTodayFormat(null);
    }
  }, [
    downloadingTodayFormat,
    currentUser?.role,
    loggedInDoctorId,
    advDoctorId,
    advDepartmentId,
    advPatientId,
    advStatus,
    advAdmissionStatus,
    statusFilter,
    metricCardFilter,
    toast,
    t,
  ]);

  return (
    <ResponsiveLayout className="space-y-3 text-left relative font-sans" fullWidth padding="none" noOverflow>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <PageHeader title={t('appointmentManagement.title')} />
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-start md:justify-end">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={isRefreshing || loading}
            text={t('common.refresh')}
            refreshingText={t('common.refreshing')}
            title={t('common.refresh')}
          />
          <button
            onClick={() => setShowAdvancedFilterModal(true)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border transition-all font-bold text-xs shadow-sm cursor-pointer whitespace-nowrap ${isAdvancedFilterActive
              ? 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-300 text-indigo-700 dark:text-indigo-300'
              : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-200'
              }`}
          >
            <Filter size={12} />
            {t('appointmentManagement.advancedFilter')}
            {isAdvancedFilterActive && (
              <span className="ml-1 h-2 w-2 rounded-full bg-indigo-600" />
            )}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={Boolean(downloadingTodayFormat)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:hover:bg-white/5 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 shadow-sm cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {downloadingTodayFormat ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {t('appointmentManagement.download')}
                <ChevronDown size={12} className="text-neutral-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                disabled={Boolean(downloadingTodayFormat)}
                onSelect={() => { void handleDownloadTodayAppointments('excel'); }}
                className="flex items-center gap-2.5 text-xs font-medium"
              >
                <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                {t('appointmentManagement.downloadExcel')}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={Boolean(downloadingTodayFormat)}
                onSelect={() => { void handleDownloadTodayAppointments('pdf'); }}
                className="flex items-center gap-2.5 text-xs font-medium"
              >
                <FileText size={15} className="text-rose-600 dark:text-rose-400" />
                {t('appointmentManagement.downloadPdf')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            onClick={() => navigate(`/${activeRole}/confirm-visit-list`)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Check size={12} />
            {t('appointmentManagement.confirmVisitList')}
          </button>
          <button
            onClick={() => setShowBookModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
            {t('appointmentManagement.bookAppointment')}
          </button>
          {/* <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} />
            Book Slot
          </button> */}
        </div>
      </div>

      {/* 12 Appointment Stats Cards - Clickable filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
        {([
          { filter: 'all' as MetricCardFilter, label: t('appointmentManagement.metrics.totalAppts'), count: totalAppointmentsCount, icon: CalendarDays, color: 'indigo' as const, activeClasses: 'ring-2 ring-indigo-500/50 border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/5 dark:bg-indigo-900/20' },
          { filter: 'today' as MetricCardFilter, label: t('appointmentManagement.metrics.todayAppts'), count: todayCount, icon: CalendarCheck, color: 'cyan' as const, activeClasses: 'ring-2 ring-cyan-500/50 border-cyan-500 bg-cyan-50/50 dark:bg-cyan-900/20' },
          { filter: 'scheduled' as MetricCardFilter, label: t('status.scheduled'), count: scheduledCount, icon: CalendarClock, color: 'blue' as const, activeClasses: 'ring-2 ring-blue-500/50 border-blue-500 bg-blue-50/50 dark:bg-blue-900/20' },
          { filter: 'pending' as MetricCardFilter, label: t('status.pending'), count: pendingCount, icon: Hourglass, color: 'purple' as const, activeClasses: 'ring-2 ring-purple-500/50 border-purple-500 bg-purple-50/50 dark:bg-purple-900/20' },
          { filter: 'confirmed' as MetricCardFilter, label: t('status.confirmed'), count: confirmedCount, icon: CheckCircle2, color: 'teal' as const, activeClasses: 'ring-2 ring-teal-500/50 border-teal-500 bg-teal-50/50 dark:bg-teal-900/20' },
          { filter: 'waiting' as MetricCardFilter, label: t('status.waiting', 'Waiting'), count: waitingCount, icon: Hourglass, color: 'amber' as const, activeClasses: 'ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50 dark:bg-amber-900/20' },
          { filter: 'in-progress' as MetricCardFilter, label: t('status.inProgress'), count: inProgressCount, icon: Activity, color: 'cyan' as const, activeClasses: 'ring-2 ring-cyan-500/50 border-cyan-500 bg-cyan-50/50 dark:bg-cyan-900/20' },
          { filter: 'checked-in' as MetricCardFilter, label: t('status.checkedIn'), count: checkedInCount, icon: LogIn, color: 'amber' as const, activeClasses: 'ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50 dark:bg-amber-900/20' },
          { filter: 'admitted' as MetricCardFilter, label: t('status.admitted', 'Admitted'), count: admittedCount, icon: Bed, color: 'rose' as const, activeClasses: 'ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20' },
          { filter: 'completed' as MetricCardFilter, label: t('status.completed'), count: completedCount, icon: CheckCircle2, color: 'emerald' as const, activeClasses: 'ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20' },
          { filter: 'checked-out' as MetricCardFilter, label: t('status.checkedOut'), count: checkedOutCount, icon: LogOut, color: 'emerald' as const, activeClasses: 'ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20' },
          { filter: 'cancelled' as MetricCardFilter, label: t('status.cancelled'), count: cancelledCount, icon: XCircle, color: 'rose' as const, activeClasses: 'ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20' },
        ]).map(({ filter, label, count, icon: Icon, color, activeClasses }) => {
          const isActive = filter === 'all' ? metricCardFilter === null && viewType === 'list' : metricCardFilter === filter;
          return (
            <StatCard
              key={filter}
              title={label}
              value={count}
              icon={Icon}
              color={color}
              className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${isActive ? activeClasses : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => handleMetricCardClick(filter)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleMetricCardClick(filter);
                }
              }}
            />
          );
        })}
      </div>

      {/* View Switcher Controls - Clean Light Theme */}
      <div className="flex flex-row flex-wrap items-center gap-2 xl:gap-3 p-2.5 border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 shadow-sm rounded-2xl overflow-x-auto min-w-0">

        {/* Navigation for Date Ranges — hidden while advanced filter is active or list view */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          {isAdvancedFilterActive ? (
            <h3 className="text-sm font-black font-heading text-neutral-800 dark:text-white">
              {t('appointmentManagement.views.allTimeData')}
            </h3>
          ) : viewType === 'list' ? (
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-xs font-black font-heading text-neutral-800 dark:text-white whitespace-nowrap hidden sm:block">
                {t('appointmentManagement.views.allAppointmentsList')}
              </h3>
              {/* Search Box shown ONLY when List view is selected */}
              <div className="relative min-w-[160px] sm:min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" size={15} />
                <input
                  type="text"
                  placeholder={t('appointmentManagement.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-neutral-200 dark:border-white/10 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100/80 transition-all text-neutral-800 dark:text-white placeholder-neutral-400 shadow-xs"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:text-neutral-300 p-0.5 cursor-pointer"
                    title={t('appointmentManagement.clearSearch')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex gap-0.5 shrink-0">
                <button
                  onClick={() => {
                    if (viewType === 'day') {
                      const d = new Date(selectedDate);
                      d.setDate(d.getDate() - 1);
                      setSelectedDate(d);
                    } else if (viewType === 'week') {
                      const d = new Date(currentWeekStart);
                      d.setDate(d.getDate() - 7);
                      setCurrentWeekStart(d);
                    } else if (viewType === 'month') {
                      const d = new Date(currentMonthDate);
                      d.setMonth(d.getMonth() - 1);
                      setCurrentMonthDate(d);
                    } else if (viewType === 'list') {
                      const d = new Date(selectedDate);
                      d.setDate(d.getDate() - 1);
                      setSelectedDate(d);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>

                <button
                  onClick={() => {
                    const now = new Date();
                    setSelectedDate(now);
                    if (viewType === 'week') {
                      setCurrentWeekStart(getStartOfWeek(now));
                    } else if (viewType === 'month') {
                      setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                    }
                  }}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-black whitespace-nowrap transition-all cursor-pointer ${formatDateString(selectedDate) === formatDateString(new Date())
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-400/30'
                    : 'border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-neutral-200 font-bold'
                    }`}
                >
                  {t('common.today')}
                </button>

                <button
                  onClick={() => {
                    if (viewType === 'day') {
                      const d = new Date(selectedDate);
                      d.setDate(d.getDate() + 1);
                      setSelectedDate(d);
                    } else if (viewType === 'week') {
                      const d = new Date(currentWeekStart);
                      d.setDate(d.getDate() + 7);
                      setCurrentWeekStart(d);
                    } else if (viewType === 'month') {
                      const d = new Date(currentMonthDate);
                      d.setMonth(d.getMonth() + 1);
                      setCurrentMonthDate(d);
                    } else if (viewType === 'list') {
                      const d = new Date(selectedDate);
                      d.setDate(d.getDate() + 1);
                      setSelectedDate(d);
                    }
                  }}
                  className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              <h3 className="text-xs font-black font-heading text-neutral-800 dark:text-white flex items-center gap-1.5 whitespace-nowrap">
                {viewType === 'day' ? (
                  <>
                    <span>{selectedDate.toLocaleDateString(dateLocale, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    {formatDateString(selectedDate) === formatDateString(new Date()) && (
                      <span className="bg-indigo-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs">
                        {t('common.today')}
                      </span>
                    )}
                  </>
                ) : viewType === 'week' ? (
                  <>
                    {currentWeekStart.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                    <span className="text-neutral-400 mx-2">→</span>
                    {(() => {
                      const end = new Date(currentWeekStart);
                      end.setDate(end.getDate() + 6);
                      return end.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' });
                    })()}
                  </>
                ) : (
                  currentMonthDate.toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' })
                )}
              </h3>
            </>
          )}
        </div>

        {/* Categories Indicators */}
        <div className="hidden md:flex items-center gap-2 lg:gap-3 shrink-0 text-[9px] lg:text-[10px] font-bold text-neutral-400 uppercase tracking-wider whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            <span>{t('appointmentManagement.legend.scheduled')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>{t('appointmentManagement.legend.completed')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>{t('appointmentManagement.legend.cancelled')}</span>
          </div>
        </div>

        {/* Status Filter & View Selection Controls */}
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 ml-auto shrink-0">
          {/* Status Filter Pill Tabs */}
          <div className="flex gap-0.5 p-0.5 rounded-xl border bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 shadow-xs shrink-0">
            {(['All', 'Scheduled', 'Completed', 'Cancelled'] as const).map((tab) => {
              const isActive = statusFilter === tab;
              return (
                <button
                  key={tab}
                  onClick={() => {
                    setStatusFilter(tab);
                    setMetricCardFilter(null);
                    setPage(1);
                  }}
                  className={`px-2 lg:px-2.5 py-1 rounded-lg text-[11px] lg:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer
                    ${isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-xs'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 dark:bg-slate-800'}`}
                >
                  {translateStatus(tab)}
                </button>
              );
            })}
          </div>

          {/* View Selection Buttons (Daily / Week / Month / List) */}
          <div className="flex gap-0.5 p-0.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 shrink-0">
            {([
              { id: 'day', label: t('appointmentManagement.views.daily') },
              { id: 'week', label: t('appointmentManagement.views.week') },
              { id: 'month', label: t('appointmentManagement.views.month') },
              { id: 'list', label: t('appointmentManagement.views.list') }
            ] as const).map((v) => {
              const isActive = viewType === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setViewType(v.id)}
                  className={`px-2 lg:px-2.5 py-1 rounded-lg text-[11px] lg:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer
                    ${isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-sm'
                      : 'text-neutral-400 hover:text-neutral-900'}`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isAdvancedFilterActive && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-indigo-50/50 dark:bg-indigo-500/5 border border-indigo-100 dark:border-indigo-500/20 rounded-2xl">
          <span className="text-[10px] uppercase font-bold text-indigo-500 tracking-wider">{t('appointmentManagement.activeFilters.label')}</span>
          {advPatientId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.patient')}: {dbPatients.find(p => String(p.id) === advPatientId) ? `${dbPatients.find(p => String(p.id) === advPatientId).first_name} ${dbPatients.find(p => String(p.id) === advPatientId).last_name}` : t('appointmentManagement.activeFilters.patientFallback', { id: advPatientId })}
              <button onClick={() => { setAdvPatientId(''); triggerClearOrUpdateFilter('patient', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advDoctorId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.doctor')}: Dr. {dbDoctors.find(d => String(d.id) === advDoctorId) ? `${dbDoctors.find(d => String(d.id) === advDoctorId).first_name} ${dbDoctors.find(d => String(d.id) === advDoctorId).last_name}` : t('appointmentManagement.activeFilters.doctorFallback', { id: advDoctorId })}
              <button onClick={() => { setAdvDoctorId(''); triggerClearOrUpdateFilter('doctor', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advDepartmentId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.dept')}: {advDepartments.find(d => String(d.department_id) === advDepartmentId)?.department_name || t('appointmentManagement.activeFilters.deptFallback', { id: advDepartmentId })}
              <button onClick={() => { setAdvDepartmentId(''); triggerClearOrUpdateFilter('department', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advStatus && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.status')}: {translateStatus(advStatus)}
              <button onClick={() => { setAdvStatus(''); triggerClearOrUpdateFilter('status', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advAdmissionStatus && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.admissionStatus')}: {t(`appointmentManagement.admissionStatuses.${advAdmissionStatus}`)}
              <button onClick={() => { setAdvAdmissionStatus(''); triggerClearOrUpdateFilter('admission', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advAppointmentDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.date')}: {advAppointmentDate}
              <button onClick={() => { setAdvAppointmentDate(''); triggerClearOrUpdateFilter('date', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {customStartDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.from')}: {customStartDate}
              <button onClick={() => { setCustomStartDate(''); triggerClearOrUpdateFilter('start', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {customEndDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-[#0b0f19]/80 border border-indigo-150 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {t('appointmentManagement.activeFilters.to')}: {customEndDate}
              <button onClick={() => { setCustomEndDate(''); triggerClearOrUpdateFilter('end', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          <button
            onClick={clearAllAdvancedFilters}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-700 ml-auto cursor-pointer"
          >
            {t('appointmentManagement.activeFilters.clearAll')}
          </button>
        </div>
      )}

      {offlineCacheNotice && (
        <OfflineCachedDataNotice
          entityLabel="appointments"
          lastSyncedAt={offlineCacheNotice.lastSyncedAt}
        />
      )}

      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-250 text-rose-800 dark:text-rose-400 rounded-2xl text-xs font-bold">
          ⚠️ {error}
        </div>
      )}

      {!loading && error?.toLowerCase().includes('no cached appointment') && appointmentsList.length === 0 && (
        <EmptyDataState
          title="No cached appointments"
          description="Appointment records have not been saved on this device yet. Connect to the network while signed in to store them for offline use. Demo data is not shown."
        />
      )}

      {/* Daily Calendar View - Single Day Hourly Schedule */}
      {viewType === 'day' && (
        <div className="border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 rounded-2xl p-4 overflow-x-auto shadow-sm">
          <div className="min-w-[600px]">
            {/* Grid Header */}
            <div className="grid grid-cols-[100px_1fr] gap-2 border-b border-neutral-100 pb-3 mb-2">
              <div className="text-center font-black text-xs text-black dark:text-white uppercase py-3 flex items-center justify-center font-mono">
                {t('common.hour')}
              </div>
              {(() => {
                const isToday = formatDateString(selectedDate) === formatDateString(new Date());
                return (
                  <div
                    className={`text-center py-2.5 px-3 flex flex-col items-center border rounded-xl relative transition-all ${isToday
                      ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-500/10 ring-2 ring-indigo-400/40 shadow-sm'
                      : 'border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5'
                      }`}
                  >
                    {isToday && (
                      <span className="bg-indigo-600 text-white text-[9.5px] font-black uppercase px-3 py-0.5 rounded-full shadow-xs mb-1">
                        {t('common.today')}
                      </span>
                    )}
                    <span className="text-xs uppercase font-black text-black dark:text-white tracking-wider">
                      {selectedDate.toLocaleDateString(dateLocale, { weekday: 'long' })}
                    </span>
                    <span className="text-sm font-black text-black dark:text-white mt-0.5">
                      {selectedDate.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Grid Rows */}
            <div className="divide-y divide-neutral-150 border-t border-neutral-100">
              {hours.map((hour) => {
                const dayStr = formatDateString(selectedDate);
                const cellAppts = filteredAppts.filter((appt) => {
                  return appt.date === dayStr && parseAppointmentHour(appt.time) === hour;
                });

                return (
                  <div key={hour} className="grid grid-cols-[100px_1fr] gap-0 min-h-[90px] items-stretch">
                    {/* Hour column */}
                    <div className="text-right pr-4 py-3 border-r border-neutral-200 dark:border-white/10 flex items-start justify-end bg-neutral-50/20">
                      <span className="font-mono text-xs font-black text-black dark:text-white uppercase">
                        {formatHourLabel(hour)}
                      </span>
                    </div>

                    {/* Appointments container for this hour */}
                    <div className="p-2 border-b border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:hover:bg-white/5 transition-all flex flex-wrap gap-2 items-start min-h-[90px]">
                      {cellAppts.length === 0 ? (
                        <span className="text-[10px] text-neutral-300 italic py-2 pl-2">{t('appointmentManagement.calendar.noAppointments')}</span>
                      ) : (
                        cellAppts.map((appt) => {
                          const isSurgery = appt.type === 'Surgery';
                          const isLab = appt.type === 'Lab Test';
                          const isEmergency = appt.type === 'Emergency';
                          const isFollowUp = appt.type === 'Follow-up';
                          const isCancelled = appt.status === 'Cancelled';
                          const isCompletedOrCheckedOut = appt.status === 'Completed' || appt.status === 'Checked-Out';
                          const isCheckedIn = appt.status === 'Checked-In';

                          return (
                            <div
                              key={appt.id}
                              onClick={() => handleOpenAppointmentDetails(appt)}
                              className={`rounded-xl p-3 text-left cursor-pointer transition-all border shadow-sm flex-1 min-w-[240px] max-w-[360px] hover:shadow-md ${highlightedApptId === appt.id ? 'ring-2 ring-indigo-500 shadow-md' : ''
                                } ${isCancelled
                                  ? 'bg-rose-50/40 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-neutral-400 line-through decoration-rose-300'
                                  : isCompletedOrCheckedOut
                                    ? 'bg-emerald-50/90 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/20 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 shadow-sm font-semibold'
                                    : isCheckedIn
                                      ? 'bg-amber-50/90 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/20 text-amber-950 dark:text-amber-100 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 shadow-sm font-semibold'
                                      : isSurgery
                                        ? 'bg-rose-50/80 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-900 dark:text-rose-100 hover:bg-rose-100/60 dark:hover:bg-rose-500/20'
                                        : isLab
                                          ? 'bg-purple-50/80 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20 text-purple-900 dark:text-purple-100 hover:bg-purple-100/60 dark:hover:bg-purple-500/20'
                                          : isEmergency
                                            ? 'bg-red-50/80 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-900 dark:text-red-100 hover:bg-red-100/60 dark:hover:bg-red-500/20'
                                            : isFollowUp
                                              ? 'bg-amber-50/80 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-900 dark:text-amber-100 hover:bg-amber-100/60 dark:hover:bg-amber-500/20'
                                              : 'bg-indigo-50/80 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-900 dark:text-indigo-100 hover:bg-indigo-100/60'
                                }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div className="h-5 w-5 rounded-full bg-neutral-200/60 flex items-center justify-center shrink-0">
                                    <User size={12} className="text-neutral-600 dark:text-neutral-300 opacity-80" />
                                  </div>
                                  <span className="font-extrabold text-xs text-neutral-900 truncate block">{appt.patientName}</span>
                                </div>
                                <span className="text-[10px] font-mono font-bold bg-white dark:bg-white/10 px-2 py-0.5 rounded border border-black/5 dark:border-white/5 text-neutral-700 dark:text-neutral-200 shrink-0">
                                  {appt.time}
                                </span>
                              </div>
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/[0.04] text-[10px]">
                                <span className="font-semibold text-neutral-600 dark:text-neutral-300 truncate">{appt.doctorName} ({appt.specialty})</span>
                                <span className="px-2 py-0.5 rounded bg-white dark:bg-white/10 font-bold border border-black/5 dark:border-white/5 text-[9px] text-neutral-800 dark:text-white shrink-0">
                                  {formatVisitCategoryLabel(appt)}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Week Calendar View - Clean Light Clinical UI */}
      {viewType === 'week' && (
        <div className="border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 rounded-2xl p-4 overflow-x-auto shadow-sm">
          <div className="min-w-[900px]">
            {/* Grid Header */}
            <div className="grid grid-cols-8 gap-2 border-b border-neutral-100 pb-3 mb-2">
              <div className="text-center font-black text-xs text-black dark:text-white uppercase py-3 flex items-center justify-center font-mono">
                {t('common.hour')}
              </div>
              {weekDays.map((day, idx) => {
                const isToday = formatDateString(day) === formatDateString(new Date());
                const isSelected = formatDateString(day) === formatDateString(selectedDate);
                const dayLabel = weekdaysShort[day.getDay()] ?? '';
                const monthLabel = day.toLocaleDateString(dateLocale, { month: 'short' });

                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedDate(day)}
                    className={`text-center py-2 px-1 flex flex-col items-center border rounded-xl cursor-pointer transition-all relative ${isToday && isSelected
                      ? 'border-indigo-600 bg-indigo-100/90 text-black dark:text-white shadow-md ring-2 ring-indigo-500'
                      : isToday
                        ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 text-black dark:text-white ring-2 ring-indigo-300'
                        : isSelected
                          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-500/5 text-black dark:text-white ring-2 ring-indigo-500/20'
                          : 'border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-800 dark:text-white'
                      }`}
                  >
                    {isToday && (
                      <span className="text-[8.5px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider mb-0.5 bg-white dark:bg-[#0b0f19]/80 text-black dark:text-white border border-indigo-200 dark:border-indigo-500/30 shadow-xs">
                        {t('common.today')}
                      </span>
                    )}
                    <span className="text-[9px] uppercase font-black text-black dark:text-white tracking-wider">
                      {dayLabel}
                    </span>
                    <span className="text-xs font-black text-black dark:text-white mt-0.5">
                      {monthLabel} {day.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Grid Rows */}
            <div className="divide-y divide-neutral-150 border-t border-neutral-100">
              {hours.map((hour) => (
                <div key={hour} className="grid grid-cols-8 gap-0 min-h-[95px] items-stretch">
                  {/* Hour column */}
                  <div className="text-right pr-4 py-3 border-r border-neutral-200 dark:border-white/10 flex items-start justify-end bg-neutral-50/20">
                    <span className="font-mono text-xs font-black text-black dark:text-white uppercase">
                      {formatHourLabel(hour)}
                    </span>
                  </div>

                  {/* Day cells */}
                  {weekDays.map((day, idx) => {
                    const dayStr = formatDateString(day);
                    const cellAppts = filteredAppts.filter((appt) => {
                      return appt.date === dayStr && parseAppointmentHour(appt.time) === hour;
                    });
                    const isSelected = formatDateString(day) === formatDateString(selectedDate);

                    return (
                      <div
                        key={idx}
                        className={`p-1.5 border-r border-b border-neutral-200 dark:border-white/10 transition-all relative flex flex-col gap-1 min-h-[95px] items-stretch ${isSelected ? 'bg-indigo-50/10' : 'bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:hover:bg-white/5'
                          }`}
                      >
                        {cellAppts.map((appt) => {
                          const isSurgery = appt.type === 'Surgery';
                          const isLab = appt.type === 'Lab Test';
                          const isEmergency = appt.type === 'Emergency';
                          const isFollowUp = appt.type === 'Follow-up';
                          const isCancelled = appt.status === 'Cancelled';
                          const isCompletedOrCheckedOut = appt.status === 'Completed' || appt.status === 'Checked-Out';
                          const isCheckedIn = appt.status === 'Checked-In';

                          return (
                            <div
                              key={appt.id}
                              onClick={() => handleOpenAppointmentDetails(appt)}
                              className={`rounded-xl p-2 text-left cursor-pointer transition-all border shadow-sm group relative flex flex-col justify-between h-full hover:shadow-md ${highlightedApptId === appt.id ? 'ring-2 ring-indigo-500 shadow-md' : ''} ${isCancelled
                                ? 'bg-rose-50/40 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-neutral-400 line-through decoration-rose-300 hover:bg-rose-50/70'
                                : isCompletedOrCheckedOut
                                  ? 'bg-emerald-50/90 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/20 text-emerald-950 dark:text-emerald-100 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20 hover:border-emerald-400 shadow-sm font-semibold'
                                  : isCheckedIn
                                    ? 'bg-amber-50/90 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/20 text-amber-950 dark:text-amber-100 hover:bg-amber-100/80 dark:hover:bg-amber-500/20 hover:border-amber-400 shadow-sm font-semibold'
                                    : isSurgery
                                      ? 'bg-rose-50/80 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-900 dark:text-rose-100 hover:bg-rose-100/60 dark:hover:bg-rose-500/20 hover:border-rose-350'
                                      : isLab
                                        ? 'bg-purple-50/80 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20 text-purple-900 dark:text-purple-100 hover:bg-purple-100/60 dark:hover:bg-purple-500/20 hover:border-purple-350'
                                        : isEmergency
                                          ? 'bg-red-50/80 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-900 dark:text-red-100 hover:bg-red-100/60 dark:hover:bg-red-500/20 hover:border-red-350'
                                          : isFollowUp
                                            ? 'bg-amber-50/80 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-900 dark:text-amber-100 hover:bg-amber-100/60 dark:hover:bg-amber-500/20 hover:border-amber-350'
                                            : 'bg-indigo-50/80 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-900 dark:text-indigo-100 hover:bg-indigo-100/60 hover:border-indigo-350'
                                }`}
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-4 w-4 rounded-full bg-neutral-200/50 flex items-center justify-center shrink-0">
                                    <User size={10} className="text-neutral-600 dark:text-neutral-300 opacity-80" />
                                  </div>
                                  <span className="font-extrabold text-[9px] truncate block leading-tight">{appt.patientName}</span>
                                </div>
                                <span className="text-[8px] font-mono text-neutral-500 dark:text-neutral-400 block truncate font-bold">{appt.time}</span>
                              </div>
                              <div className="flex items-center justify-between mt-1 pt-1 border-t border-black/[0.03]">
                                <span className="text-[7.5px] uppercase tracking-wider font-semibold text-neutral-500 dark:text-neutral-400 truncate">{appt.doctorName}</span>
                                <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${isCompletedOrCheckedOut ? 'bg-emerald-500' :
                                  isCheckedIn ? 'bg-amber-500' :
                                    isCancelled ? 'bg-rose-500' : 'bg-indigo-500'
                                  }`} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Month Calendar View - Clean Bordered Individual Cards & Light UI */}
      {viewType === 'month' && (
        <div className="border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 rounded-2xl p-5 shadow-sm">
          <div className="grid grid-cols-7 gap-2 border-b border-neutral-100 pb-3 mb-3">
            {weekdaysMonth.map((day) => (
              <div key={day} className="text-center font-extrabold text-[10px] text-neutral-400 uppercase py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2 bg-transparent">
            {getMonthDays(currentMonthDate).map((cell, idx) => {
              const cellDateStr = formatDateString(cell.date);
              const cellAppts = filteredAppts.filter((appt) => appt.date === cellDateStr);
              const isToday = cellDateStr === formatDateString(new Date());
              const isSelected = cellDateStr === formatDateString(selectedDate);
              const dayName = weekdaysShort[cell.date.getDay()] ?? '';
              const monthRelation = cell.date.toLocaleDateString(dateLocale, { month: 'short' });

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDate(cell.date);
                    const cellDateStr = formatDateString(cell.date);
                    const cellAppts = filteredAppts.filter((appt) => appt.date === cellDateStr);
                    if (cellAppts.length === 0) {
                      showStatus(t('appointmentManagement.toasts.noApptsOnDate'), 'info', {
                        autoDismiss: false,
                        title: t('appointmentManagement.toasts.noticeTitle'),
                        subtitle: t('appointmentManagement.toasts.noApptsSubtitle'),
                      });
                    } else {
                      setSelectedDateForPopup(cell.date);
                    }
                  }}
                  className={`min-h-[105px] p-3 bg-white dark:bg-[#0b0f19]/80 border rounded-xl flex flex-col justify-between transition-all hover:bg-neutral-50 dark:hover:bg-white/5 hover:border-indigo-400 hover:shadow-md cursor-pointer ${!cell.currentMonth ? 'opacity-40' : ''
                    } ${isSelected
                      ? 'border-indigo-500 ring-2 ring-indigo-500/10 bg-indigo-50/20'
                      : 'border-neutral-200 dark:border-white/10'
                    }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[9px] uppercase font-extrabold text-neutral-400 tracking-wider">
                      {dayName}
                    </span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${isToday
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-neutral-800 dark:text-white'
                      }`}>
                      {monthRelation} {cell.date.getDate()}
                    </span>
                  </div>

                  <div className="flex-1 flex flex-col gap-1 overflow-y-auto max-h-[60px] mt-1">
                    {cellAppts.slice(0, 3).map((appt) => {
                      const isCancelled = appt.status === 'Cancelled';
                      const isCompletedOrCheckedOut = appt.status === 'Completed' || appt.status === 'Checked-Out';
                      const isCheckedIn = appt.status === 'Checked-In';
                      return (
                        <div
                          key={appt.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAppointmentDetails(appt);
                          }}
                          className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border truncate ${highlightedApptId === appt.id ? 'ring-2 ring-indigo-500' : ''} ${isCancelled
                            ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-neutral-400 line-through decoration-rose-300'
                            : isCompletedOrCheckedOut
                              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 text-emerald-900 font-extrabold'
                              : isCheckedIn
                                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 text-amber-900 font-extrabold'
                                : appt.type === 'Surgery'
                                  ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-900'
                                  : appt.type === 'Lab Test'
                                    ? 'bg-purple-50 border-purple-200 text-purple-900'
                                    : appt.type === 'Follow-up'
                                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-900'
                                      : 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-900 dark:text-indigo-100'
                            }`}
                        >
                          {appt.time} - {appt.patientName}
                        </div>
                      );
                    })}
                    {cellAppts.length > 3 && (
                      <span className="text-[7.5px] text-indigo-600 dark:text-indigo-400 font-bold block text-center mt-0.5 bg-indigo-50 dark:bg-indigo-500/10 rounded py-0.5">
                        {t('appointmentManagement.calendar.moreCount', { count: cellAppts.length - 3 })}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List (Table) View */}
      {viewType === 'list' && (
        <div className="p-4 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 shadow-sm">
          {metricCardFilter && listAppts.length > 0 && (
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-neutral-100">
              <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                {listAppts.length === 1
                  ? t('appointmentManagement.list.showingCount', {
                    count: listAppts.length,
                    suffix: '',
                    defaultValue: 'Showing {{count}} appointment',
                  }).replace(/\s+/g, ' ').trim()
                  : t('appointmentManagement.list.showingCountPlural', {
                    count: listAppts.length,
                    suffix: '',
                    defaultValue: 'Showing {{count}} appointments',
                  }).replace(/\s+/g, ' ').trim()}
              </p>
              {displayTotalPages > 1 && (
                <p className="text-[10px] font-semibold text-neutral-400">
                  {t('appointmentManagement.list.showingPage', { page, total: displayTotalPages })}
                </p>
              )}
            </div>
          )}
          {listAppts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-neutral-500 dark:text-neutral-400">
              <Calendar size={48} className="text-neutral-300 mb-2" />
              <p className="text-sm font-bold">
                {search.trim()
                  ? t('appointmentManagement.list.noMatch', { query: search })
                  : t('appointmentManagement.list.noRecords')}
              </p>
              <p className="text-xs text-neutral-400">
                {search.trim()
                  ? t('appointmentManagement.list.noMatchHint')
                  : t('appointmentManagement.list.noRecordsHint')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-600 dark:text-neutral-300">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-400 text-[10px] uppercase font-bold">
                    <th className="py-2.5 px-3">{t('appointmentManagement.table.srNo')}</th>
                    <th className="py-2.5 px-3">{t('appointmentManagement.table.patientName')}</th>
                    <th className="py-2.5 px-3">{t('appointmentManagement.table.physician')}</th>
                    <th className="py-2.5 px-3">{t('appointmentManagement.table.timing')}</th>
                    <th className="py-2.5 px-3">{t('appointmentManagement.table.consultCategory')}</th>
                    <th className="py-2.5 px-3">{t('common.status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('appointmentManagement.table.triageActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {paginatedListAppts.map((appt, index) => (
                    <tr key={appt.id} className={`transition-colors ${highlightedApptId === appt.id ? 'bg-indigo-50/40 dark:bg-indigo-500/5 ring-2 ring-inset ring-indigo-500' : ''}`}>
                      <td className="py-3 px-3 font-semibold text-neutral-500 dark:text-neutral-400">{(page - 1) * pageSize + index + 1}</td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-bold text-neutral-900 block"><ExpandableText text={appt.patientName} maxLength={22} /></span>
                          {appt.symptoms && (
                            <span className="text-[10px] text-rose-500 block mt-0.5 max-w-[200px]" title={appt.symptoms}>
                              <ExpandableText text={appt.symptoms} maxLength={20} />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-bold text-neutral-800 dark:text-white"><ExpandableText text={appt.doctorName} maxLength={22} /></span>
                          <span className="text-[9px] text-indigo-500 block font-semibold"><ExpandableText text={appt.specialty} maxLength={20} /></span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-mono font-semibold block text-neutral-800 dark:text-white">{appt.time}</span>
                          <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-mono">{appt.date}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-semibold text-[10px]">
                          {formatVisitCategoryLabel(appt)}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border
                          ${(appt.status === 'Completed' || appt.status === 'Checked-Out') ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700' :
                            appt.status === 'Waiting' ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700' :
                              appt.status === 'Admitted' ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700' :
                                appt.status === 'Confirmed' ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20 text-sky-700' :
                                  appt.status === 'Checked-In' ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700' :
                                    appt.status === 'Cancelled' ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700' :
                                      'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'}`}>
                          {translateStatus(appt.status)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleOpenAppointmentDetails(appt)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-600 dark:text-neutral-300 font-bold transition-colors text-[10px] cursor-pointer"
                        >
                          {t('appointmentManagement.viewDetails')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!loading && displayTotalPages > 1 && (
                <Pagination
                  page={page}
                  totalPages={displayTotalPages}
                  totalItems={displayTotalItems}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  className="mt-0 border-t border-neutral-100 bg-transparent"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Selected Date Appointments Popup Modal */}
      <AnimatePresence>
        {selectedDateForPopup && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDateForPopup(null)}
              className="fixed inset-0 bg-neutral-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-fit max-h-[85vh] bg-white dark:bg-[#0b0f19]/80 border border-neutral-200 dark:border-white/10 rounded-2xl p-6 z-55 shadow-2xl flex flex-col gap-4 text-neutral-800 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider">
                    {t('appointmentManagement.dayPopup.badge')}
                  </span>
                  <h4 className="text-sm font-black text-neutral-900 mt-0.5">
                    {selectedDateForPopup.toLocaleDateString(dateLocale, {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </h4>
                </div>
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 dark:bg-slate-800 text-neutral-400 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 max-h-[350px]">
                {(() => {
                  const dateStr = formatDateString(selectedDateForPopup);
                  const cellAppts = filteredAppts.filter((appt) => appt.date === dateStr);
                  const sortedAppts = [...cellAppts].sort(
                    (a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)
                  );

                  if (sortedAppts.length === 0) {
                    return (
                      <ResponsiveLayout
                        className="min-h-full space-y-6 text-neutral-800 dark:text-white p-4 md:p-6 flex flex-col items-center justify-center py-10 px-4 text-center"
                        fullWidth
                        padding="none"
                      >
                        <div className="h-12 w-12 rounded-full bg-neutral-50 dark:bg-white/5 border border-neutral-150 flex items-center justify-center text-neutral-400 mb-3">
                          <Calendar size={20} />
                        </div>
                        <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200">{t('appointmentManagement.dayPopup.emptyTitle')}</p>
                        <p className="text-[10px] text-neutral-400 mt-1">{t('appointmentManagement.dayPopup.emptySubtitle')}</p>
                      </ResponsiveLayout>
                    );
                  }

                  return sortedAppts.map((appt) => {
                    const isCompletedOrCheckedOut = appt.status === 'Completed' || appt.status === 'Checked-Out';
                    const isCheckedIn = appt.status === 'Checked-In';
                    return (
                      <div
                        key={appt.id}
                        onClick={() => handleOpenAppointmentDetails(appt)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all hover:shadow-md flex items-center justify-between gap-3 ${isCompletedOrCheckedOut
                          ? 'bg-emerald-50/70 border-emerald-200 dark:border-emerald-500/20 hover:bg-emerald-50 dark:bg-emerald-500/10'
                          : isCheckedIn
                            ? 'bg-amber-50/70 border-amber-200 dark:border-amber-500/20 hover:bg-amber-50 dark:bg-amber-500/10'
                            : 'bg-white dark:bg-[#0b0f19]/80 border-indigo-100 dark:border-indigo-500/20 hover:bg-indigo-50/20'
                          }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[9px] font-bold font-mono text-neutral-600 dark:text-neutral-300 bg-white dark:bg-white/10 border border-neutral-200 dark:border-white/10 px-1.5 py-0.5 rounded">
                              {appt.time}
                            </span>
                            <span className={`text-[9px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full border ${isCompletedOrCheckedOut ? 'bg-emerald-100 border-emerald-300 text-emerald-800 dark:text-emerald-400' :
                              isCheckedIn ? 'bg-amber-100 border-amber-300 text-amber-800 dark:text-amber-400' :
                                appt.status === 'Cancelled' ? 'bg-rose-100 border-rose-300 text-rose-800 dark:text-rose-400' :
                                  'bg-indigo-100 border-indigo-300 text-indigo-800'
                              }`}>
                              {translateStatus(appt.status)}
                            </span>
                          </div>
                          <h5 className="text-xs font-black text-neutral-800 dark:text-white truncate">{appt.patientName}</h5>
                          {appt.symptoms && (
                            <p className="text-[10px] text-rose-500 truncate mt-0.5" title={appt.symptoms}>
                              🤒 {appt.symptoms}
                            </p>
                          )}
                          <p className="text-[10px] text-neutral-400 truncate mt-0.5">
                            {appt.doctorName}
                          </p>
                        </div>
                        <ChevronRight size={14} className="text-neutral-400 shrink-0" />
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="flex gap-2 border-t border-neutral-100 pt-3">
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="flex-1 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 font-bold text-xs cursor-pointer transition-colors"
                >
                  {t('common.close')}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Appointment Detail Popup Modal */}
      <AnimatePresence>
        {selectedApptDetails && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedApptDetails(null)}
              className="fixed inset-0 bg-neutral-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="fixed left-1/2 top-1/2 z-55 flex w-[92%] max-w-[390px] max-h-[min(90vh,calc(100dvh-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 text-neutral-800 dark:text-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <User size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-neutral-950">{selectedApptDetails.patientName}</h4>
                      {selectedApptDetails.date === formatDateString(new Date()) && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-extrabold bg-emerald-500 text-white animate-pulse">
                          ⚡ {t('appointmentManagement.detail.todayBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[8.5px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full border ${selectedApptDetails.appointmentStatus === 'Completed' ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700' :
                    selectedApptDetails.appointmentStatus === 'Confirmed' ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20 text-sky-700' :
                      selectedApptDetails.appointmentStatus === 'Cancelled' ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700' :
                        'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'}`}>
                    {selectedApptDetails.appointmentStatus
                      ? translateStatus(selectedApptDetails.appointmentStatus)
                      : t('appointmentManagement.detail.notAvailable')}
                  </span>
                  <button
                    onClick={() => setSelectedApptDetails(null)}
                    className="p-1 rounded hover:bg-neutral-100 dark:bg-slate-800 cursor-pointer"
                  >
                    <X size={14} className="text-neutral-400" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                <DetailViewBody showClose={false}>
                  <DetailViewGrid>
                    <DetailViewField
                      label={t('appointmentManagement.detail.visitType')}
                      value={formatVisitCategoryLabel(selectedApptDetails)}
                    />
                    <DetailViewField label={t('appointmentManagement.detail.physician')} value={selectedApptDetails.doctorName} />
                    <DetailViewField
                      label={t('common.date')}
                      value={
                        selectedApptDetails.date
                          ? (() => {
                            const [year, month, day] = selectedApptDetails.date.split('-').map(Number);
                            return new Date(year, month - 1, day).toLocaleDateString(dateLocale, {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            });
                          })()
                          : t('appointmentManagement.detail.notAvailable')
                      }
                    />
                    <DetailViewField label={t('appointmentManagement.detail.timing')} value={selectedApptDetails.time} variant="mono" />
                    <DetailViewField
                      label={t('appointmentManagement.detail.appointmentStatus')}
                      value={
                        selectedApptDetails.appointmentStatus
                          ? translateStatus(selectedApptDetails.appointmentStatus)
                          : t('appointmentManagement.detail.notAvailable')
                      }
                      variant={selectedApptDetails.appointmentStatus ? 'badge' : 'default'}
                      badgeActive={
                        selectedApptDetails.appointmentStatus !== 'Cancelled'
                      }
                    />
                    <DetailViewField
                      label={t('appointmentManagement.detail.tokenStatus')}
                      value={
                        selectedApptDetails.tokenStatus
                          ? translateStatus(selectedApptDetails.tokenStatus)
                          : t('appointmentManagement.detail.notAvailable')
                      }
                      variant={selectedApptDetails.tokenStatus ? 'badge' : 'default'}
                      badgeActive={selectedApptDetails.tokenStatus !== 'Cancelled'}
                    />
                  </DetailViewGrid>

                  {/* Backend-driven appointment journey */}
                  <div className="p-3.5 bg-neutral-50/80 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] uppercase tracking-wider font-extrabold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.detail.journeyTitle')}</span>
                      <span className="text-[9px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                        {translateStatus(selectedApptDetails.status)}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { label: t('appointmentManagement.detail.stepConfirmed'), icon: Check, index: 0 },
                        { label: t('appointmentManagement.detail.stepCheckIn'), icon: LogIn, index: 1 },
                        { label: t('appointmentManagement.detail.stepCheckOut'), icon: LogOut, index: 2 },
                        { label: t('appointmentManagement.detail.stepComplete'), icon: Flag, index: 3 },
                      ].map(({ label, icon: Icon, index }) => {
                        const current = getAppointmentStepIndex(selectedApptDetails.status);
                        const completed = current > index;
                        const active = current === index;
                        return (
                          <div key={label} className="relative flex flex-col items-center gap-1 text-center">
                            <div className={`h-8 w-8 rounded-full border flex items-center justify-center ${completed ? 'bg-emerald-600 border-emerald-600 text-white' : active ? 'bg-indigo-600 border-indigo-600 text-white ring-2 ring-indigo-200' : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-300 dark:border-white/20 text-neutral-400'}`}>
                              {completed ? <Check size={13} /> : <Icon size={13} />}
                            </div>
                            <span className={`text-[8px] font-bold ${active ? 'text-indigo-700 dark:text-indigo-300' : completed ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-500 dark:text-neutral-400'}`}>{label}</span>
                          </div>
                        );
                      })}
                    </div>
                    {(selectedApptDetails.queueStatus || selectedApptDetails.queueToken) && (
                      <div className="flex flex-wrap gap-2 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 border-t border-neutral-200 dark:border-white/10 pt-2">
                        <span>{t('appointmentManagement.detail.queue')}: {selectedApptDetails.queueStatus || t('appointmentManagement.detail.queuePending')}</span>
                        {selectedApptDetails.queueToken && <span>{t('appointmentManagement.detail.token')}: {selectedApptDetails.queueToken}</span>}
                      </div>
                    )}
                  </div>

                  {/* Legacy visual retained for layout compatibility but superseded by the backend-driven journey above. */}
                  <div className="hidden p-3.5 bg-neutral-50/80 border border-neutral-200 dark:border-white/10 rounded-xl space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] uppercase tracking-wider font-extrabold text-neutral-500 dark:text-neutral-400 block">
                        Appointment Lifecycle Flow
                      </span>
                      <span className="text-[9px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                        {selectedApptDetails.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between relative mt-2 px-2">
                      <div className="absolute top-[14px] left-[12%] right-[12%] h-[2px] bg-neutral-200 z-0" />
                      <div
                        className="absolute top-[14px] left-[12%] h-[2px] bg-gradient-to-r from-indigo-500 via-amber-500 to-emerald-500 transition-all duration-500 z-0"
                        style={{
                          width: `${Math.min(76, (getAppointmentStepIndex(selectedApptDetails.status) / 3) * 76)}%`
                        }}
                      />

                      {/* Step 1: Confirmed */}
                      <div className="flex flex-col items-center z-10">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) > 0
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                          : getAppointmentStepIndex(selectedApptDetails.status) === 0
                            ? 'bg-indigo-600 border-indigo-600 text-white ring-2 ring-indigo-200 shadow-sm animate-pulse'
                            : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-300 dark:border-white/20 text-neutral-400'
                          }`}>
                          {getAppointmentStepIndex(selectedApptDetails.status) > 0 ? <Check size={12} /> : '1'}
                        </div>
                        <span className="text-[8px] font-extrabold mt-1 text-neutral-600 dark:text-neutral-300">Confirmed</span>
                      </div>

                      {/* Step 2: Checked-In */}
                      <div className="flex flex-col items-center z-10">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) > 1
                          ? 'bg-amber-500 border-amber-500 text-white shadow-sm'
                          : getAppointmentStepIndex(selectedApptDetails.status) === 1
                            ? 'bg-amber-500 border-amber-500 text-white ring-2 ring-amber-200 shadow-sm animate-pulse'
                            : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-300 dark:border-white/20 text-neutral-400'
                          }`}>
                          {getAppointmentStepIndex(selectedApptDetails.status) > 1 ? <Check size={12} /> : '2'}
                        </div>
                        <span className="text-[8px] font-extrabold mt-1 text-neutral-600 dark:text-neutral-300">Checked-In</span>
                      </div>

                      {/* Step 3: Completed */}
                      <div className="flex flex-col items-center z-10">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) > 2
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                          : getAppointmentStepIndex(selectedApptDetails.status) === 2
                            ? 'bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-200 shadow-sm animate-pulse'
                            : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-300 dark:border-white/20 text-neutral-400'
                          }`}>
                          {getAppointmentStepIndex(selectedApptDetails.status) > 2 ? <Check size={12} /> : '3'}
                        </div>
                        <span className="text-[8px] font-extrabold mt-1 text-neutral-600 dark:text-neutral-300">Completed</span>
                      </div>

                      {/* Step 4: Checked-Out */}
                      <div className="flex flex-col items-center z-10">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) === 3
                          ? 'bg-teal-600 border-teal-600 text-white ring-2 ring-teal-200 shadow-sm'
                          : 'bg-white dark:bg-[#0b0f19]/80 border-neutral-300 dark:border-white/20 text-neutral-400'
                          }`}>
                          {getAppointmentStepIndex(selectedApptDetails.status) === 3 ? <Check size={12} /> : '4'}
                        </div>
                        <span className="text-[8px] font-extrabold mt-1 text-neutral-600 dark:text-neutral-300">Checked-Out</span>
                      </div>
                    </div>
                  </div>

                  {selectedApptDetails.symptoms && (
                    <div className="p-3 rounded-xl border bg-rose-50/20 border-rose-100">
                      <span className="text-[9px] uppercase font-bold text-rose-500 block mb-1">{t('appointmentManagement.detail.symptoms')}</span>
                      <p className="text-[10px] leading-relaxed font-sans text-neutral-700 dark:text-neutral-200 break-words">
                        {selectedApptDetails.symptoms}
                      </p>
                    </div>
                  )}

                  {showAdmissionBedCard && (
                    <div className="w-full rounded-xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-gray-50/10 p-3 text-left">
                      <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 text-xs font-black">
                        {activeBedAllocation ? <Bed size={14} /> : selectedAppointmentType === 'EMERGENCY' ? <AlertTriangle size={14} /> : <Hospital size={14} />}
                        {activeBedAllocation ? t('appointmentManagement.detail.bedAllocated') : selectedAppointmentType === 'EMERGENCY' ? t('appointmentManagement.detail.emergencyAdmission') : t('appointmentManagement.detail.admissionRequired')}
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-2 text-[10px] text-amber-900 dark:text-amber-100">
                        <span>{t('appointmentManagement.detail.admissionLabel')}: {selectedApptDetails.admissionNumber || t('status.pending')}</span>
                        <span>{t('appointmentManagement.detail.wardLabel')}: {selectedApptDetails.recommendedWard ? translateWardLabel(selectedApptDetails.recommendedWard, t) : t('appointmentManagement.detail.notAssigned')}</span>
                        <span>{t('appointmentManagement.detail.expectedLos')}: {selectedApptDetails.expectedLos ?? '—'} {t('appointmentManagement.detail.days')}</span>
                        <span>{t('common.status')}: {activeBedAllocation ? t('appointmentManagement.detail.bedAssigned') : selectedApptDetails.admissionStatus || t('appointmentManagement.detail.recommended')}</span>
                      </div>
                      {activeBedAllocation ? (
                        <div className="mt-3 rounded-lg border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-gray-500/10 p-2.5 text-[10px] text-white-900 dark:text-white-400">
                          <div className="font-black">
                            {activeBedAllocation.bed_name || t('appointmentManagement.detail.assignedBed')}
                            {activeBedAllocation.bed_type ? ` (${activeBedAllocation.bed_type})` : ''}
                          </div>
                          <div className="mt-1">
                            {t('appointmentManagement.detail.room')}: {activeBedAllocation.room_number || activeBedAllocation.room_name || '—'} · {t('appointmentManagement.detail.floor')}: {activeBedAllocation.floor_name || activeBedAllocation.floor_number || '—'}
                          </div>
                          {activeBedAllocation.allocation_time && (
                            <div className="mt-1">{t('appointmentManagement.detail.allocated')}: {new Date(activeBedAllocation.allocation_time).toLocaleString(dateLocale)}</div>
                          )}
                        </div>
                      ) : bedAllocationChecking ? (
                        <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-500/20 bg-white dark:bg-amber-500/10 px-2.5 py-2 text-[10px] font-semibold text-amber-800 dark:text-amber-400">
                          {t('appointmentManagement.detail.checkingBedStatus')}
                        </div>
                      ) : canConfirmVisit && String(selectedApptDetails.admissionStatus).toLowerCase() !== 'discharged' ? (
                        <button
                          onClick={() => {
                            if (selectedApptDetails.patientId) {
                              sessionStorage.setItem('nexacare_pending_bed_patient', selectedApptDetails.patientId);
                            }
                            sessionStorage.setItem('nexacare_pending_bed_appointment', selectedApptDetails.id);
                            setSelectedApptDetails(null);
                            navigate('../bed-allocation');
                          }}
                          className="mt-3 w-full py-2 rounded-lg bg-amber-700 text-white text-[10px] font-bold flex items-center justify-center gap-1.5"
                        >
                          <Bed size={13} /> {t('appointmentManagement.detail.goToBedAllocation')}
                        </button>
                      ) : null}
                    </div>
                  )}

                  {(() => {
                    let rawNotes = reportInfo ? reportInfo.cleanNotes : (selectedApptDetails.notes || '');
                    const aiBookingRegex = /Booked via AI Voice Agent[^\n|]*(?:\|[^\n|]*)?/gi;
                    let cleaned = rawNotes.replace(aiBookingRegex, '').trim();
                    cleaned = cleaned.replace(/^[-|:,\s]+/, '').replace(/^(?:Case Notes|Notes)?\s*[:|-]\s*/i, '').trim();

                    return (
                      <div className="p-3 rounded-xl border bg-neutral-50 dark:bg-white/5 border-neutral-100">
                        <span className="text-[9px] uppercase font-bold text-neutral-400 block mb-1">{t('appointmentManagement.detail.caseNotes')}</span>
                        <p className="text-[10px] leading-relaxed font-sans text-neutral-600 dark:text-neutral-300 break-words">
                          <ExpandableText text={cleaned || t('appointmentManagement.detail.noNotes')} maxLength={100} />
                        </p>
                      </div>
                    );
                  })()}

                  {reportInfo && (
                    <div className="p-3 rounded-xl border bg-indigo-50/30 dark:bg-indigo-500/5 border-indigo-100 dark:border-indigo-500/20 flex flex-col gap-2">
                      <span className="text-[9px] uppercase font-bold text-indigo-500 block">{t('appointmentManagement.detail.uploadedReport')}</span>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-neutral-700 dark:text-neutral-200 truncate max-w-[200px]" title={reportInfo.fileName}>
                          📄 {reportInfo.fileName}
                        </span>
                        <div className="flex gap-1.5 shrink-0">
                          <a
                            href={reportInfo.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[9px] cursor-pointer transition-colors"
                          >
                            {t('common.view')}
                          </a>
                          <a
                            href={reportInfo.fileUrl}
                            download={reportInfo.fileName}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-[#0b0f19]/80 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:bg-indigo-500/10 font-bold text-[9px] cursor-pointer transition-colors"
                          >
                            {t('common.download')}
                          </a>
                        </div>
                      </div>
                    </div>
                  )}

                </DetailViewBody>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-neutral-100 bg-white dark:bg-[#0b0f19]/80 px-5 py-4">
                {canConfirmVisit && selectedApptDetails.status !== 'Cancelled' && (
                  <div className="w-full flex flex-col gap-2">
                    {/* Scheduled -> Confirm */}
                    {getAppointmentStepIndex(selectedApptDetails.status) === 0 && (
                      <button
                        onClick={() => handleConfirmVisit(selectedApptDetails.id)}
                        disabled={workflowAction !== null}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        {workflowAction === 'confirm' ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>{t('appointmentManagement.detail.confirming')}</span>
                          </>
                        ) : (
                          <>
                            <Check size={14} className="text-white" />
                            <span>{t('appointmentManagement.detail.confirmAppointment')}</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Confirmed -> Check-In */}
                    {getAppointmentStepIndex(selectedApptDetails.status) === 1 && (
                      <button
                        onClick={() => handleCheckInVisit(selectedApptDetails.id)}
                        disabled={workflowAction !== null}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        {workflowAction === 'check-in' ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>{t('appointmentManagement.detail.checkingIn')}</span>
                          </>
                        ) : (
                          <>
                            <UserCheck size={14} className="text-white" />
                            <span>{t('appointmentManagement.detail.checkInPatient')}</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Checked-In -> Check-Out */}
                    {getAppointmentStepIndex(selectedApptDetails.status) === 2 && (
                      <button
                        onClick={() => handleCheckOutVisit(selectedApptDetails.id)}
                        disabled={workflowAction !== null}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        {workflowAction === 'check-out' ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>{t('appointmentManagement.detail.checkingOut')}</span>
                          </>
                        ) : (
                          <>
                            <LogOut size={14} className="text-white" />
                            <span>{t('appointmentManagement.detail.markCheckedOut')}</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Checked-Out -> Complete Token */}
                    {getAppointmentStepIndex(selectedApptDetails.status) === 3 && (
                      <button
                        onClick={() => handleCompleteVisit(selectedApptDetails.id)}
                        disabled={workflowAction !== null}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        {workflowAction === 'complete' ? (
                          <>
                            <Loader2 size={14} className="animate-spin text-white" />
                            <span>{t('appointmentManagement.detail.completing')}</span>
                          </>
                        ) : (
                          <>
                            <Flag size={14} className="text-white" />
                            <span>Complete Appointment</span>
                          </>
                        )}
                      </button>
                    )}

                    {getAppointmentStepIndex(selectedApptDetails.status) >= 4 &&
                      canRecommendAdmission &&
                      isOutpatientAppointment &&
                      !selectedApptDetails.admissionRecommended && (
                        <button
                          onClick={() => setShowAdmissionModal(true)}
                          disabled={workflowAction !== null}
                          className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                        >
                          <Hospital size={14} /> {t('appointmentManagement.detail.recommendAdmission')}
                        </button>
                      )}

                  </div>
                )}

                {selectedApptDetails.status !== 'Cancelled' && selectedApptDetails.status !== 'Completed' && (
                  <>
                    <button
                      onClick={() => {
                        let docId = String(selectedApptDetails.doctorId || '');
                        if (!docId || !dbDoctors.some((d) => String(d.id) === docId)) {
                          const matched = dbDoctors.find(
                            (d) =>
                              `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase() ===
                              (selectedApptDetails.doctorName || '').trim().toLowerCase() ||
                              `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase() ===
                              (selectedApptDetails.doctorName || '').trim().toLowerCase().replace('dr.', '').trim()
                          );
                          if (matched) docId = String(matched.id);
                        }
                        setRescheduleDoctorId(docId);
                        setRescheduleDate(selectedApptDetails.date);
                        setRescheduleTime('');
                        setRescheduleNotes(selectedApptDetails.notes);
                        setRescheduleAvailableSlots([]);
                        setRescheduleSlotStatus('idle');
                        setShowRescheduleModal(true);
                      }}
                      className="flex-1 min-w-[110px] py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer transition-colors"
                    >
                      {t('common.reschedule')}
                    </button>
                    <button
                      onClick={() => {
                        setCancelReason('');
                        setShowCancelModal(true);
                      }}
                      className="flex-1 min-w-[90px] py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer transition-colors"
                    >
                      {t('common.cancel')}
                    </button>
                  </>
                )}

                {selectedApptDetails.status !== 'Cancelled' && (
                  <button
                    onClick={() => {
                      setUpdateNotes(selectedApptDetails.notes);
                      setShowUpdateModal(true);
                    }}
                    className="flex-1 min-w-[110px] py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs cursor-pointer transition-colors"
                  >
                    {t('appointmentManagement.updateNotes')}
                  </button>
                )}

                <button
                  onClick={() => {
                    setApptIdToDelete(selectedApptDetails.id);
                    setShowDeleteModal(true);
                  }}
                  className="flex-1 min-w-[90px] py-2 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-100 text-red-600 font-bold text-xs cursor-pointer transition-colors"
                >
                  {t('common.delete')}
                </button>

                <button
                  onClick={() => setSelectedApptDetails(null)}
                  className="flex-1 min-w-[100px] py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-neutral-300 font-bold text-xs cursor-pointer transition-colors"
                >
                  {t('appointmentManagement.closePanel')}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Schedulers Booker Modal - Clean Light UI */}
      {/* <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-neutral-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[520px] border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 text-neutral-800 dark:text-white rounded-2xl p-6 z-55 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900">
                  Create Appointment Slot
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded cursor-pointer hover:bg-neutral-100 dark:bg-slate-800 text-neutral-400"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleBook} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">Patient Name</label>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900"
                  >
                    {dbPatients.length === 0 ? (
                      <option value="">No patients available</option>
                    ) : (
                      dbPatients.map(p => (
                        <option key={p.id} value={p.id}>{p.first_name} {p.last_name} (ID: {p.id})</option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400">Physician assigned</label>
                    <select
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900"
                    >
                      {dbDoctors.length === 0 ? (
                        <option value="">No doctors available</option>
                      ) : (
                        dbDoctors.map(d => (
                          <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name} ({d.specialization})</option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400">Category</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900"
                    >
                      <option value="Consultation">Consultation</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Lab Test">Lab Test</option>
                      <option value="Surgery">Surgery</option>
                      <option value="Emergency">Emergency</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400">Slot Time</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 02:30 PM"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono bg-neutral-50 dark:bg-white/5 text-neutral-900"
                    />
                  </div>

                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">Case Notes / Symptoms</label>
                  <textarea
                    rows={3}
                    placeholder="Provide case outline or checkup parameters..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 font-sans bg-neutral-50 dark:bg-slate-800 text-neutral-900 dark:text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Scheduling...' : 'Schedule Appointment'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence> */}

      {/* Reschedule Modal */}
      <AnimatePresence>

        {/* OPD to IPD admission recommendation */}
        <AnimatePresence>
          {showAdmissionModal && selectedApptDetails && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }}
                onClick={() => setShowAdmissionModal(false)}
                className="fixed inset-0 bg-neutral-900/40 z-50 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
                className="fixed inset-0 m-auto w-[92%] max-w-lg h-fit max-h-[90vh] overflow-y-auto border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 rounded-2xl p-5 z-55 shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
                  <div>
                    <h3 className="text-sm font-black text-neutral-900">{t('appointmentManagement.modals.recommendAdmissionTitle')}</h3>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1">{selectedApptDetails.patientName} · {selectedApptDetails.doctorName}</p>
                  </div>
                  <button type="button" onClick={() => setShowAdmissionModal(false)} aria-label={t('appointmentManagement.modals.closeAdmissionAria')}><X size={16} className="text-neutral-400" /></button>
                </div>
                <form onSubmit={handleRecommendAdmission} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.diagnosis')}
                      <input required value={admissionForm.diagnosis} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, diagnosis: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-800 dark:text-white focus:border-indigo-500 focus:outline-none bg-neutral-50 dark:bg-slate-800" />
                    </label>
                    <label className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.expectedLosDays')}
                      <input required min="1" type="number" value={admissionForm.expectedLos} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, expectedLos: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-800 dark:text-white focus:border-indigo-500 focus:outline-none bg-neutral-50 dark:bg-slate-800" />
                    </label>
                  </div>
                  <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.admissionReason')}
                    <textarea required rows={2} value={admissionForm.admissionReason} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, admissionReason: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-800 dark:text-white focus:border-indigo-500 focus:outline-none bg-neutral-50 dark:bg-slate-800" />
                  </label>
                  <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.recommendedWard')}
                    <select required value={admissionForm.recommendedWard} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, recommendedWard: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-800 dark:text-white focus:border-indigo-500 focus:outline-none bg-neutral-50 dark:bg-slate-800">
                      <option value="">{t('appointmentManagement.modals.selectWard')}</option><option value="General Ward">{t('appointmentManagement.wards.generalWard')}</option><option value="ICU">{t('appointmentManagement.wards.icu')}</option><option value="Emergency Ward">{t('appointmentManagement.wards.emergencyWard')}</option><option value="Private Ward">{t('appointmentManagement.wards.privateWard')}</option>
                    </select>
                  </label>
                  <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-400">{t('common.notes')}
                    <textarea rows={2} value={admissionForm.notes} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, notes: e.target.value }))} className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-800 dark:text-white focus:border-indigo-500 focus:outline-none bg-neutral-50 dark:bg-slate-800" />
                  </label>
                  <div className="flex gap-2 pt-2">
                    <button type="button" onClick={() => setShowAdmissionModal(false)} className="flex-1 rounded-lg border border-neutral-200 dark:border-[#4B5563] hover:bg-neutral-50 dark:bg-[#111827] dark:hover:bg-[#1f2937] py-2.5 text-xs font-bold text-neutral-600 dark:text-[#E5E7EB] transition-colors">{t('common.cancel')}</button>
                    <button type="submit" disabled={workflowAction !== null} className="flex-1 rounded-lg bg-amber-600 py-2.5 text-xs font-bold text-white disabled:opacity-60">
                      {workflowAction === 'admit' ? <span className="flex items-center justify-center gap-2"><Loader2 size={13} className="animate-spin" /> {t('appointmentManagement.modals.recommending')}</span> : t('appointmentManagement.detail.recommendAdmission')}
                    </button>
                  </div>
                </form>
              </motion.div>
            </>
          )}
        </AnimatePresence>
        {showRescheduleModal && selectedApptDetails && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRescheduleModal(false)}
              className="fixed inset-0 bg-neutral-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 text-neutral-800 dark:text-white rounded-2xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900 mb-4">
                {t('appointmentManagement.modals.rescheduleTitle')}
              </h3>
              <form onSubmit={handleReschedule} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('common.doctor')}</label>
                  <select
                    required
                    value={rescheduleDoctorId}
                    onChange={(e) => {
                      setRescheduleDoctorId(e.target.value);
                      setRescheduleTime('');
                    }}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900"
                  >
                    <option value="">{t('appointmentManagement.modals.selectDoctor')}</option>
                    {dbDoctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatRescheduleDoctorLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('common.date')}</label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    max="9999-12-31"
                    onChange={(e) => {
                      let val = e.target.value;
                      if (val) {
                        const parts = val.split('-');
                        if (parts.length === 3 && parts[0].length > 4) {
                          val = `${parts[0].slice(0, 4)}-${parts[1]}-${parts[2]}`;
                        }
                      }
                      setRescheduleDate(val);
                      setRescheduleTime('');
                    }}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('appointmentManagement.modals.slot')}</label>
                  {!rescheduleDoctorId || !rescheduleDate ? (
                    <p className="text-[10px] text-neutral-400 italic">
                      {t('appointmentManagement.modals.selectDoctorDateHint')}
                    </p>
                  ) : rescheduleLoadingSlots ? (
                    <div className="flex items-center gap-2 py-2">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.loadingSlots')}</span>
                    </div>
                  ) : rescheduleSlotStatus === 'available' ? (
                    <div className="space-y-2">
                      {rescheduleUsingProvisionalSlots && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 rounded-xl px-3 py-2">
                          {t(
                            'bookAppointment.slotStatus.provisional',
                            'Showing standard 9:00 AM–5:00 PM hours. This doctor’s saved schedule was not available offline.'
                          )}
                        </p>
                      )}
                      <select
                        required
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-white/5 text-neutral-900 font-mono"
                      >
                        <option value="">{t('appointmentManagement.modals.selectTimeSlot')}</option>
                        {rescheduleAvailableSlots.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : rescheduleSlotStatus === 'not_available' ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 dark:bg-amber-500/10 border border-amber-100 rounded-xl px-3 py-2">
                      {t('appointmentManagement.modals.doctorNotAvailable')}
                    </p>
                  ) : rescheduleSlotStatus === 'fully_booked' ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 dark:bg-amber-500/10 border border-amber-100 rounded-xl px-3 py-2">
                      {t('appointmentManagement.modals.noSlotsForDate')}
                    </p>
                  ) : null}
                  {rescheduleSlotStatus !== 'available' && rescheduleDoctorId && rescheduleDate && !rescheduleLoadingSlots && (
                    <select
                      disabled
                      value=""
                      className="w-full border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs bg-neutral-100 dark:bg-slate-800 text-neutral-400 cursor-not-allowed mt-1"
                    >
                      <option value="">{t('appointmentManagement.modals.noSlotsAvailable')}</option>
                    </select>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('appointmentManagement.modals.rescheduleNotes')}</label>
                  <textarea
                    rows={3}
                    placeholder={t('appointmentManagement.modals.rescheduleNotesPlaceholder')}
                    value={rescheduleNotes}
                    onChange={(e) => setRescheduleNotes(e.target.value)}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-slate-800 text-neutral-900 dark:text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={loading || rescheduleLoadingSlots || rescheduleSlotStatus !== 'available' || !rescheduleTime}
                    className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {t('common.reschedule')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRescheduleModal(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 font-bold text-xs cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Cancel Modal */}
      <AnimatePresence>
        {showCancelModal && selectedApptDetails && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCancelModal(false)}
              className="fixed inset-0 bg-neutral-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 text-neutral-800 dark:text-white rounded-2xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900 mb-4">
                {t('appointmentManagement.modals.cancelTitle')}
              </h3>
              <form onSubmit={handleCancel} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center">
                    {t('appointmentManagement.modals.cancelReason')} <span className="text-rose-500 text-sm font-black ml-1 text-base leading-none">{t('common.required')}</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder={t('appointmentManagement.modals.cancelReasonPlaceholder')}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-slate-800 text-neutral-900 dark:text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
                  >
                    {t('appointmentManagement.modals.confirmCancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 font-bold text-xs cursor-pointer"
                  >
                    {t('common.close')}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Update Notes Modal */}
      <AnimatePresence>
        {showUpdateModal && selectedApptDetails && selectedApptDetails.status !== 'Cancelled' && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowUpdateModal(false)}
              className="fixed inset-0 bg-neutral-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[340px] h-fit border border-neutral-200 dark:border-white/100 bg-white dark:bg-[#0b0f19]/100 text-neutral-800 dark:text-white rounded-xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900 mb-4">
                {t('appointmentManagement.modals.updateTitle')}
              </h3>
              {isAppointmentDateInPast(selectedApptDetails.date, selectedApptDetails.time) && (
                <p className="text-[11px] text-white-700 bg-rose-200 dark:bg-gray-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl px-3 py-2 mb-3 leading-relaxed font-medium">
                  {t('appointmentManagement.modals.updateNotesPastHint')}
                </p>
              )}
              <form onSubmit={handleUpdateNotes} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('common.notes')}</label>
                  <textarea
                    rows={8}
                    placeholder={t('appointmentManagement.modals.updateNotesPlaceholder')}
                    value={updateNotes}
                    onChange={(e) => setUpdateNotes(e.target.value)}
                    className="w-full border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white resize-y min-h-[160px]"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs cursor-pointer"
                  >
                    {t('appointmentManagement.modals.saveChanges')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUpdateModal(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 font-bold text-xs cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && apptIdToDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setShowDeleteModal(false);
                setApptIdToDelete(null);
              }}
              className="fixed inset-0 bg-neutral-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 text-neutral-800 dark:text-white rounded-2xl p-6 z-70 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-full bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center shrink-0">
                  <AlertTriangle className="text-rose-600 h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900">
                    {t('appointmentManagement.modals.deleteTitle')}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {t('appointmentManagement.modals.deleteSubtitle')}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-neutral-700 dark:text-neutral-200 font-medium">
                  {t('appointmentManagement.modals.deleteConfirm')}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setShowDeleteModal(false);
                      await handleDelete(apptIdToDelete);
                      setApptIdToDelete(null);
                    }}
                    className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
                  >
                    {t('appointmentManagement.modals.yesDelete')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setApptIdToDelete(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 font-bold text-xs cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <BookAppointmentModal
        open={showBookModal}
        onClose={() => setShowBookModal(false)}
        currentUser={currentUser}
        loggedInDoctorId={loggedInDoctorId}
        dbDoctors={dbDoctors}
        departments={advDepartments}
        appointmentsList={enrichedAppointments}
        onBooked={(appointmentId, appointment) => {
          setShowBookModal(false);
          const appointmentNumber = appointment?.appointment_number
            ? t('appointmentManagement.bookToast.appointmentNumber', { n: appointment.appointment_number })
            : t('appointmentManagement.bookToast.appointmentScheduled');
          const token = appointment?.token_number
            ? t('appointmentManagement.bookToast.token', { n: appointment.token_number })
            : '';
          const patient = appointment?.patient_name ? String(appointment.patient_name) : '';
          const type = appointment?.appointment_type ? String(appointment.appointment_type) : '';
          toast.success([appointmentNumber, patient, type, token].filter(Boolean).join(' · '));
          fetchAppointmentsData();
          fetchCounts();
          refreshAppointments();
          if (appointmentId) {
            setHighlightedApptId(appointmentId);
            window.setTimeout(() => setHighlightedApptId(null), 5000);
          }
        }}
        onError={(message) => toast.error(message)}
      />

      <StatusMessagePopup
        open={Boolean(statusMessage)}
        onClose={() => setStatusMessage(null)}
        type={statusMessage?.type ?? 'success'}
        text={statusMessage?.text ?? ''}
        title={statusMessage?.title}
        subtitle={statusMessage?.subtitle}
        autoDismiss={statusMessage?.autoDismiss}
      />

      {/* Advanced Filter Modal */}
      <AnimatePresence>
        {showAdvancedFilterModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAdvancedFilterModal(false)}
              className="fixed inset-0 bg-neutral-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-fit max-h-[90vh] bg-white dark:bg-[#0b0f19]/80 border border-neutral-200 dark:border-white/10 rounded-2xl p-6 z-55 shadow-2xl flex flex-col gap-4 text-neutral-800 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div className="flex flex-col text-left">
                  <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider">
                    {t('appointmentManagement.modals.advancedFilterBadge')}
                  </span>
                  <h4 className="text-sm font-black text-neutral-900 mt-0.5">
                    {t('appointmentManagement.modals.advancedFilterTitle')}
                  </h4>
                </div>
                <button
                  onClick={() => setShowAdvancedFilterModal(false)}
                  className="p-1 rounded-lg hover:bg-neutral-100 dark:bg-slate-800 text-neutral-400 hover:text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 py-2 overflow-y-auto max-h-[60vh] text-left">
                {/* Patient Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('common.patient')}</label>
                  <select
                    value={tempPatientId}
                    onChange={(e) => setTempPatientId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('appointmentManagement.modals.allPatients')}</option>
                    {dbPatients.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.first_name} {p.last_name} (ID: #{p.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('common.doctor')}</label>
                  <select
                    value={tempDoctorId}
                    onChange={(e) => setTempDoctorId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('appointmentManagement.modals.allDoctors')}</option>
                    {dbDoctors.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        Dr. {d.first_name} {d.last_name} ({d.specialization || t('appointmentManagement.modals.generalSpecialization')})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Department Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('common.department')}</label>
                  <select
                    value={tempDepartmentId}
                    onChange={(e) => setTempDepartmentId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('appointmentManagement.modals.allDepartments')}</option>
                    {advDepartments.map((d) => (
                      <option key={d.department_id} value={String(d.department_id)}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('common.status')}</label>
                  <select
                    value={tempStatus}
                    onChange={(e) => setTempStatus(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('appointmentManagement.modals.allStatuses')}</option>
                    <option value="Scheduled">{t('status.scheduled')}</option>
                    <option value="Completed">{t('status.completed')}</option>
                    <option value="Cancelled">{t('status.cancelled')}</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.admissionStatus')}</label>
                  <select
                    value={tempAdmissionStatus}
                    onChange={(e) => setTempAdmissionStatus(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('appointmentManagement.allAdmissionStatuses')}</option>
                    <option value="admitted">{t('appointmentManagement.admissionStatuses.admitted')}</option>
                    <option value="discharged">{t('appointmentManagement.admissionStatuses.discharged')}</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.appointmentDate')}</label>
                  <input
                    type="date"
                    value={tempAppointmentDate}
                    onChange={(e) => setTempAppointmentDate(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Custom Date Range */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.startDate')}</label>
                    <input
                      type="date"
                      value={tempStartDate}
                      onChange={(e) => setTempStartDate(e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">{t('appointmentManagement.modals.endDate')}</label>
                    <input
                      type="date"
                      value={tempEndDate}
                      min={tempStartDate || undefined}
                      onChange={(e) => setTempEndDate(e.target.value)}
                      className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-neutral-100 pt-3 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempPatientId('');
                    setTempDoctorId('');
                    setTempDepartmentId('');
                    setTempStatus('');
                    setTempAdmissionStatus('');
                    setTempAppointmentDate('');
                    setTempStartDate('');
                    setTempEndDate('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-all cursor-pointer"
                >
                  {t('appointmentManagement.resetForm')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilterModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/80 hover:bg-neutral-50 dark:bg-white/5 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdvPatientId(tempPatientId);
                      setAdvDoctorId(tempDoctorId);
                      setAdvDepartmentId(tempDepartmentId);
                      setAdvStatus(tempStatus);
                      setAdvAdmissionStatus(tempAdmissionStatus);
                      setAdvAppointmentDate(tempAppointmentDate);
                      setCustomStartDate(tempStartDate);
                      setCustomEndDate(tempEndDate);
                      const hasFilters = !!(
                        tempPatientId ||
                        tempDoctorId ||
                        tempDepartmentId ||
                        tempStatus ||
                        tempAdmissionStatus ||
                        tempAppointmentDate ||
                        tempStartDate ||
                        tempEndDate
                      );
                      setIsAdvancedFilterActive(hasFilters);
                      setViewType('list');
                      setPage(1);
                      setShowAdvancedFilterModal(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
                  >
                    {t('appointmentManagement.applyFilters')}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </ResponsiveLayout>
  );
};