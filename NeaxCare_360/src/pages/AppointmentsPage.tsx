import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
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
  Stethoscope
} from 'lucide-react';
import {
  Appointment,
  AppointmentBedAllocation,
  mapApiAppointmentToFrontend,
  buildAppointmentNameLookups,
  enrichAppointmentsWithNames,
  isScheduledApiAppointment,
  normalizeBedAllocation,
  hasActiveBedAllocation,
} from '../data/appointments';
import { PageHeader } from '@/components/layout/PageHeader';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Pagination } from '@/components/ui/Pagination';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { BookAppointmentModal } from '@/components/appointments/BookAppointmentModal';
import { useToast } from '@/hooks/useToast';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { StatusMessagePopup } from '@/components/ui/StatusMessagePopup';
import {
  listAppointmentsApi,
  createAppointmentApi,
  updateAppointmentApi,
  deleteAppointmentApi,
  confirmAppointmentApi,
  cancelAppointmentApi,
  rescheduleAppointmentApi,
  getTodayAppointmentsApi,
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
  const canRecommendAdmission = ['admin', 'doctor'].includes(
    (currentUser?.role || activeRole || '').toLowerCase()
  );
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'Completed' | 'Cancelled'>('All');
  type MetricCardFilter = 'all' | 'today' | 'scheduled' | 'pending' | 'confirmed' | 'in-progress' | 'checked-in' | 'completed' | 'checked-out' | 'cancelled';
  const [metricCardFilter, setMetricCardFilter] = useState<MetricCardFilter | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBookModal, setShowBookModal] = useState(false);
  const [highlightedApptId, setHighlightedApptId] = useState<string | null>(null);
  const { toast } = useToast();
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
    const initial = enrichAppointmentWithBed(appt);
    setSelectedApptDetails(initial);
    setSelectedDateForPopup(null);

    if (!appointmentNeedsBedLookup(initial)) return;

    setBedAllocationChecking(true);
    try {
      const rawId = (appt as any).numericId || appt.id;
      let detailed = initial;
      if (rawId) {
        const res: any = await getAppointmentByIdApi(rawId);
        if (res?.data || res?.appointment || res?.id) {
          const item = res?.data ?? res?.appointment ?? res;
          const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
          detailed = mapApiAppointmentToFrontend(item, lookups);
        }
      }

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
    } catch (err) {
      console.warn('Failed to resolve appointment bed allocation:', err);
    } finally {
      setBedAllocationChecking(false);
    }
  }, [dbPatients, dbDoctors, enrichAppointmentWithBed, appointmentNeedsBedLookup, resolveAppointmentBedAllocation]);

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

  // Active Advanced Filter States
  const [isAdvancedFilterActive, setIsAdvancedFilterActive] = useState(false);
  const [advPatientId, setAdvPatientId] = useState<string>('');
  const [advDoctorId, setAdvDoctorId] = useState<string>('');
  const [advDepartmentId, setAdvDepartmentId] = useState<string>('');
  const [advStatus, setAdvStatus] = useState<string>('');
  const [advAppointmentDate, setAdvAppointmentDate] = useState<string>('');
  const [advDepartments, setAdvDepartments] = useState<any[]>([]);

  // Temporary Form States inside the Modal
  const [showAdvancedFilterModal, setShowAdvancedFilterModal] = useState(false);
  const [tempPatientId, setTempPatientId] = useState<string>('');
  const [tempDoctorId, setTempDoctorId] = useState<string>('');
  const [tempDepartmentId, setTempDepartmentId] = useState<string>('');
  const [tempStatus, setTempStatus] = useState<string>('');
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

  const getRawAppointmentStatus = useCallback((item: any): string => {
    return String(item.appointment_status || item.status || 'Pending').toLowerCase().trim();
  }, []);

  const matchesRawMetricStatus = useCallback((item: any, filter: MetricCardFilter): boolean => {
    const statusRaw = getRawAppointmentStatus(item);
    const apptDate = String(item.appointment_date || item.date || '').split('T')[0];
    const todayStr = formatDateString(new Date());

    switch (filter) {
      case 'today':
        return apptDate === todayStr;
      case 'pending':
        return statusRaw === 'pending';
      case 'confirmed':
        return statusRaw === 'confirmed' || statusRaw === 'confirm';
      case 'in-progress':
        return statusRaw === 'in_progress' || statusRaw === 'in progress';
      case 'checked-in':
        return statusRaw === 'checked-in' || statusRaw === 'checkin';
      case 'checked-out':
        return statusRaw === 'checked-out' || statusRaw === 'checkout';
      case 'completed':
        return statusRaw === 'completed' || statusRaw === 'complete';
      case 'cancelled':
        return statusRaw === 'cancelled' || statusRaw === 'cancel';
      case 'scheduled':
        return isScheduledApiAppointment(item);
      default:
        return true;
    }
  }, [getRawAppointmentStatus]);

  const matchesMetricCardFilter = useCallback((appt: Appointment, filter: MetricCardFilter | null): boolean => {
    if (!filter || filter === 'all') return true;
    const todayStr = formatDateString(new Date());
    switch (filter) {
      case 'today':
        return appt.date === todayStr;
      case 'scheduled':
        return appt.status === 'Scheduled' || appt.status === 'Confirmed';
      case 'pending':
        return appt.status === 'Scheduled';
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
        }
      }

      if (allDoctors.length > 0) {
        setDbDoctors(allDoctors);
        setSelectedDoctorId(String(allDoctors[0].id));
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

  const refreshDoctorsForBooking = useCallback(async () => {
    try {
      clearApiCache('/doctors');
      const allDoctors = await fetchAllDoctorsFromListApi();
      if (allDoctors.length > 0) {
        setDbDoctors(allDoctors);
      }
    } catch (err) {
      console.error('Failed to refresh doctors for book appointment:', err);
    }
  }, []);

  // Load patients, doctors, and departments once on mount (bulk fetch — avoids N+1 per-ID API calls)
  useEffect(() => {
    if (lookupDataLoadedRef.current) return;
    lookupDataLoadedRef.current = true;
    loadDropdownData();
  }, [loadDropdownData]);

  // Refresh doctor list from GET /doctors when book appointment modal opens
  useEffect(() => {
    if (!showBookModal) return;
    refreshDoctorsForBooking();
  }, [showBookModal, refreshDoctorsForBooking]);

  // Sync temp advanced filter values when the modal opens
  useEffect(() => {
    if (showAdvancedFilterModal) {
      setTempPatientId(advPatientId);
      setTempDoctorId(advDoctorId);
      setTempDepartmentId(advDepartmentId);
      setTempStatus(advStatus);
      setTempAppointmentDate(advAppointmentDate);
      setTempStartDate(customStartDate);
      setTempEndDate(customEndDate);
    }
  }, [showAdvancedFilterModal, advPatientId, advDoctorId, advDepartmentId, advStatus, advAppointmentDate, customStartDate, customEndDate]);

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
          .filter(isScheduledApiAppointment)
          .map((item: any) => mapApiAppointmentToFrontend(item, lookups, { preserveScheduledStatus: true }))
          .sort((a, b) => {
            const byDate = b.date.localeCompare(a.date);
            return byDate !== 0 ? byDate : a.time.localeCompare(b.time);
          });

      const fetchAllAppointmentItems = async (payload: Record<string, any>) => {
        const fetchSize = 100;
        const seenIds = new Set<string>();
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

          for (const item of batch) {
            const id = String(item.id ?? item.appointment_id ?? '');
            if (id && seenIds.has(id)) continue;
            if (id) seenIds.add(id);
            allItems.push(item);
          }

          reportedTotal = Number(
            res.data.total ??
            res.data.total_appointments ??
            reportedTotal
          );

          if (batch.length === 0) break;
          if (reportedTotal > 0 && allItems.length >= reportedTotal) break;

          currentPage += 1;
        }

        return { items: allItems, meta: lastData, success: Boolean(lastData) };
      };

      const fetchScheduledAppointments = async (payload: Record<string, any>) => {
        const { items, meta, success } = await fetchAllAppointmentItems(payload);
        if (!success || !meta) {
          setError('Failed to fetch scheduled appointments.');
          return [];
        }

        syncDashboardCounts(meta);
        const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
        let scheduledItems = mapScheduledAppointments(items, lookups);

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

        if (metricCardFilter === 'scheduled') {
          fetched = await fetchScheduledAppointments(payload);
        } else {
          const { items, meta, success } = await fetchAllAppointmentItems(payload);
          if (success && (meta || items.length > 0)) {
            syncDashboardCounts(meta);
            const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
            const filteredItems = items.filter((item) => matchesRawMetricStatus(item, metricCardFilter));
            fetched = filteredItems.map((item: any) =>
              mapApiAppointmentToFrontend(item, lookups, { preserveScheduledStatus: true })
            );
            const resolvedTotal = fetched.length;
            setTotalItems(resolvedTotal);
            setTotalPages(Math.max(1, Math.ceil(resolvedTotal / pageSize)));
          } else {
            setError('Failed to fetch appointments.');
          }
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

        if (shouldLoadFullHistory) {
          const range = getViewDateRange(viewType);
          if (range) {
            payload.start_date = range.start_date;
            payload.end_date = range.end_date;
          }

          const { items, meta, success } = await fetchAllAppointmentItems(payload);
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
              const mappedLocal = localAppts.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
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

      setAppointmentsList(fetched);
    } catch (err: any) {
      setError(err?.message || 'An error occurred while fetching appointments.');
    } finally {
      setLoading(false);
    }
  };

  // Helper to sync dashboard card counts from get appointment API response summary fields (all 10 metrics)
  const applyApiCounts = useCallback((data: any) => {
    if (!data) return;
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
  }, []);

  // Fetch stats dashboard counts
  const fetchCounts = useCallback(async () => {
    try {
      const isDoctor = (currentUser?.role || '').toLowerCase() === 'doctor';
      const countPayload: any = { page: 1, size: 500 };
      if (isDoctor && loggedInDoctorId) {
        countPayload.doctor_id = loggedInDoctorId;
      }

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

      const todayStr = formatDateString(new Date());

      const computeCounts = (targetItems: any[]) => {
        let s = 0;   // scheduled
        let c = 0;   // completed
        let cn = 0;  // cancelled
        let td = 0;  // today
        let p = 0;   // pending
        let cf = 0;  // confirmed
        let ip = 0;  // in_progress
        let ci = 0;  // checked_in
        let co = 0;  // checked_out

        for (const item of targetItems) {
          const statusRaw = String(item.appointment_status || item.status || 'Pending').toLowerCase().trim();
          const apptDate = String(item.appointment_date || item.date || '').split('T')[0];

          if (apptDate === todayStr) {
            td++;
          }

          if (statusRaw === 'completed' || statusRaw === 'complete') {
            c++;
          } else if (statusRaw === 'cancelled' || statusRaw === 'cancel') {
            cn++;
          } else if (statusRaw === 'checked-out' || statusRaw === 'checkout') {
            co++;
          } else if (statusRaw === 'checked-in' || statusRaw === 'checkin') {
            ci++;
          } else if (statusRaw === 'in_progress' || statusRaw === 'in progress') {
            ip++;
          } else if (statusRaw === 'confirmed' || statusRaw === 'confirm') {
            cf++;
            s++;
          } else if (statusRaw === 'pending') {
            p++;
            s++;
          } else {
            s++;
          }
        }

        return { s, c, cn, td, p, cf, ip, ci, co };
      };

      if (isDoctor) {
        // For Doctor role: calculate counts exclusively for this doctor
        const docItems = items.filter((item: any) => isDocItemMatch(item));
        const res = computeCounts(docItems);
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
      } else {
        // For Admin / Receptionist: use API summary counts or calculate from all items
        const hasApiSummary =
          d &&
          typeof d.total_appointments === 'number' &&
          typeof d.today_appointments === 'number' &&
          typeof d.total_scheduled === 'number' &&
          typeof d.completed === 'number' &&
          typeof d.cancelled === 'number';

        if (hasApiSummary) {
          applyApiCounts(d);
        } else {
          const res = computeCounts(items);
          setTotalAppointmentsCount(d?.total || items.length);
          setTodayCount(res.td);
          setScheduledCount(res.s);
          setCompletedCount(res.c);
          setCancelledCount(res.cn);
          setPendingCount(res.p);
          setConfirmedCount(res.cf);
          setInProgressCount(res.ip);
          setCheckedInCount(res.ci);
          setCheckedOutCount(res.co);
        }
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
  }, [applyApiCounts, currentUser?.role, loggedInDoctorId, isDocItemMatch]);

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
    const view = searchParams.get('view');
    const filter = searchParams.get('filter');

    if (view === 'list') {
      setViewType('list');
    }

    if (filter === 'today') {
      const todayStr = formatDateString(new Date());
      setAdvAppointmentDate(todayStr);
      setTempAppointmentDate(todayStr);
      setIsAdvancedFilterActive(true);
      setSelectedDate(new Date());
      setPage(1);
    }
  }, [location.search]);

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

  useEffect(() => {
    fetchAppointmentsData();
  }, [
    viewType,
    selectedDate,
    usesClientListPagination ? 'client-list-page' : page,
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
    const checkDate = type === 'date' ? value : advAppointmentDate;
    const checkStart = type === 'start' ? value : customStartDate;
    const checkEnd = type === 'end' ? value : customEndDate;

    if (!checkPatient && !checkDoctor && !checkDept && !checkStatus && !checkDate && !checkStart && !checkEnd) {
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

      const res = await createAppointmentApi(payload);
      if (res?.success) {
        showStatus(res.message || 'Appointment booked successfully.', 'success');
        setShowAddModal(false);
        setTime('11:00 AM');
        setNotes('');
        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || 'Failed to book appointment.', 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || 'Failed to book appointment.', 'error');
    } finally {
      setLoading(false);
    }
  };
  const getAppointmentStepIndex = (statusStr: string): number => {
    const status = (statusStr || '').toLowerCase().replace(/_/g, '-').trim();
    if (status === 'completed' || status === 'done' || status === 'finished') return 4;
    if (status === 'checked-out' || status === 'checkout') return 3;
    if (status === 'checked-in' || status === 'checkin' || status === 'in-progress' || status === 'in consultation') return 2;
    if (status === 'confirmed' || status === 'confirm') return 1;
    return 0;
  };

  const refreshWorkflowAppointment = async (appointmentId: string) => {
    await Promise.all([fetchAppointmentsData(), fetchCounts()]);
    const response: any = await getAppointmentByIdApi(appointmentId);
    const item = response?.data ?? response?.appointment ?? response;
    if (item?.id) {
      const lookups = buildAppointmentNameLookups(dbPatients, dbDoctors);
      const detailed = mapApiAppointmentToFrontend(item, lookups);
      const bedAllocation = await resolveAppointmentBedAllocation(detailed);
      setSelectedApptDetails({ ...detailed, bedAllocation });
    }
  };

  const handleConfirmVisit = async (apptId: string) => {
    if (workflowAction) return;
    setWorkflowAction('confirm');
    try {
      const apptIdNum = parseInt(String(apptId).replace(/^[^\d]+/, ''), 10);
      const res = await confirmAppointmentApi({ appointment_id: apptIdNum });
      if (!res?.success) throw new Error(res?.message || 'Unable to confirm appointment.');
      showStatus('Appointment confirmed successfully.', 'success');
      await refreshWorkflowAppointment(apptId);
    } catch (err: any) {
      showStatus(getMutationError(err, 'Unable to confirm appointment. Please try again.'), 'error');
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
      const res = await checkInAppointmentApi(targetId);
      if (!res?.success) throw new Error(res?.message || 'Unable to check in appointment.');
      showStatus('Appointment checked in successfully.', 'success');
      await refreshWorkflowAppointment(apptId);
    } catch (err: any) {
      showStatus(getMutationError(err, 'Unable to check in appointment. Please confirm the appointment first.'), 'error');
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
      showStatus('Appointment checked out successfully.', 'success');
      await refreshWorkflowAppointment(apptId);
    } catch (err: any) {
      showStatus(getMutationError(err, 'Unable to check out appointment. Please try again.'), 'error');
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
      showStatus('Queue token completed successfully.', 'success');
      await refreshWorkflowAppointment(apptId);
    } catch (err: any) {
      showStatus(getMutationError(err, 'Unable to complete queue token. Please try again.'), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleRecommendAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails || workflowAction) return;
    const expectedLos = Number(admissionForm.expectedLos);
    if (!admissionForm.diagnosis.trim() || !admissionForm.admissionReason.trim() || !Number.isFinite(expectedLos) || expectedLos <= 0 || !admissionForm.recommendedWard) {
      showStatus('Diagnosis, admission reason, expected LOS, and ward are required.', 'error');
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
      showStatus('Admission recommended successfully.', 'success');
      await refreshWorkflowAppointment(selectedApptDetails.id);
    } catch (err: any) {
      showStatus(getMutationError(err, 'Unable to recommend admission. Please try again.'), 'error');
    } finally {
      setWorkflowAction(null);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (!cancelReason.trim()) {
      showStatus('Cancel reason is mandatory.', 'error');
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
        showStatus('Appointment cancelled successfully!', 'success');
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
        showStatus(res?.message || 'Failed to cancel appointment.', 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || 'Failed to cancel appointment.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (!rescheduleDate || !rescheduleTime || !rescheduleDoctorId) {
      showStatus('Doctor, date, and time slot are required.', 'error');
      return;
    }
    const todayStr = new Date().toISOString().split('T')[0];
    if (rescheduleDate < todayStr) {
      showStatus('Appointments can only be rescheduled to today or a future date.', 'error');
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
        showStatus("Doctor is on leave on selected date.", "error");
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
        showStatus("Doctor is not available on selected date and time slot.", "error");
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

        showStatus('Appointment rescheduled successfully!', 'success');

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
        showStatus(res?.message || 'Failed to reschedule appointment.', 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || 'Failed to reschedule appointment.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApptDetails) return;
    if (selectedApptDetails.status === 'Cancelled') {
      showStatus('Cannot update notes for a cancelled appointment.', 'error');
      setShowUpdateModal(false);
      return;
    }
    const apptId = selectedApptDetails.id;
    try {
      setLoading(true);
      let formattedTime = selectedApptDetails.time.trim();
      const match = formattedTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (match) {
        let hr = parseInt(match[1], 10);
        const min = match[2];
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hr !== 12) hr += 12;
        if (ampm === 'AM' && hr === 12) hr = 0;
        formattedTime = `${String(hr).padStart(2, '0')}:${min}:00`;
      }

      const res = await updateAppointmentApi(parseInt(apptId, 10), {
        appointment_date: selectedApptDetails.date,
        appointment_time: formattedTime,
        notes: updateNotes,
      });
      if (res?.success) {
        showStatus('Appointment updated successfully!', 'success');
        setSelectedApptDetails(null);
        setShowUpdateModal(false);
        setUpdateNotes('');
        fetchAppointmentsData();
        refreshAppointments();
      } else {
        showStatus(res?.message || 'Failed to update appointment.', 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || 'Failed to update appointment.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (apptId: string) => {
    try {
      setLoading(true);
      const res = await deleteAppointmentApi(parseInt(apptId, 10));
      if (res?.success) {
        showStatus('Appointment deleted successfully.', 'success');
        setSelectedApptDetails(null);
        fetchAppointmentsData();
        fetchCounts();
        refreshAppointments();
      } else {
        showStatus(res?.message || 'Failed to delete appointment.', 'error');
      }
    } catch (err: any) {
      showStatus(err?.message || 'Failed to delete appointment.', 'error');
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

      return {
        ...appt,
        patientName: resolvedPatientName
      };
    });
  }, [appointmentsList, nameLookups, contextPatients, contextAppointments]);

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
      return;
    }

    const doctorFromDb = dbDoctors.find((d) => String(d.id) === String(rescheduleDoctorId));
    if (doctorFromDb?.availability_status === 'on_leave') {
      setRescheduleSlotStatus('not_available');
      setRescheduleAvailableSlots([]);
      return;
    }

    setRescheduleLoadingSlots(true);
    setRescheduleSlotStatus('idle');
    setRescheduleAvailableSlots([]);

    try {
      const scheduleRes = await getDoctorScheduleApi(rescheduleDoctorId);

      let rawSlots: string[] = [];
      const seen = new Set<string>();

      // Doctor schedule API slots (working hours & slot duration)
      if (scheduleRes?.data) {
        const slotsData = Array.isArray(scheduleRes.data) ? scheduleRes.data : [];
        const dateObj = new Date(rescheduleDate);
        // Support both standard 0-indexed (0=Mon...6=Sun) and 1-indexed (1=Mon...7=Sun)
        const jsDay = dateObj.getDay();
        const apiDay0 = (jsDay + 6) % 7;
        const apiDay1 = jsDay === 0 ? 7 : jsDay;
        const daySlots = slotsData.filter((s: any) => s.day_of_week === apiDay0 || s.day_of_week === apiDay1);

        for (const slot of daySlots) {
          if (!slot.start_time || !slot.end_time) continue;
          const startParts = slot.start_time.split(':');
          const endParts = slot.end_time.split(':');
          const duration = slot.slot_duration_minutes || 30;

          let currentMin = parseInt(startParts[0], 10) * 60 + parseInt(startParts[1], 10);
          const endMin = parseInt(endParts[0], 10) * 60 + parseInt(endParts[1], 10);

          while (currentMin < endMin) {
            const h = Math.floor(currentMin / 60);
            const m = currentMin % 60;
            const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
            const display = convertRescheduleSlotTo12h(timeStr);
            if (display) {
              const key = normalizeRescheduleSlot(display);
              if (key && !seen.has(key)) {
                seen.add(key);
                rawSlots.push(display);
              }
            }
            currentMin += duration;
          }
        }
      }

      // Fallback: If no custom schedule entries set, generate default working slots (09:00 AM - 05:00 PM)
      if (rawSlots.length === 0) {
        const defaultTimes = [
          "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
          "12:00 PM", "12:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM",
          "04:00 PM", "04:30 PM", "05:00 PM"
        ];
        for (const display of defaultTimes) {
          const key = normalizeRescheduleSlot(display);
          if (key && !seen.has(key)) {
            seen.add(key);
            rawSlots.push(display);
          }
        }
      }

      rawSlots.sort((a, b) => normalizeRescheduleSlot(a).localeCompare(normalizeRescheduleSlot(b)));

      const doctorName = doctorFromDb
        ? `Dr. ${doctorFromDb.first_name || ''} ${doctorFromDb.last_name || ''}`.trim()
        : '';

      const currentApptId = selectedApptDetails?.id;
      const freeSlots = rawSlots.filter((slot) => {
        const isBooked = rescheduleAppointmentsRef.current.some((appt) => {
          if (currentApptId && String(appt.id) === String(currentApptId)) return false;
          const sameDoctor =
            String(appt.doctorId) === String(rescheduleDoctorId) ||
            (doctorName &&
              appt.doctorName.toLowerCase().includes(doctorName.toLowerCase().replace('dr.', '').trim()));
          return (
            sameDoctor &&
            appt.date === rescheduleDate &&
            normalizeRescheduleSlot(appt.time) === normalizeRescheduleSlot(slot) &&
            appt.status !== 'Cancelled'
          );
        });
        return !isBooked;
      });

      const todayStr = formatDateString(new Date());
      const isToday = rescheduleDate === todayStr;
      const now = new Date();
      const currentTime24h = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const filteredSlots = isToday
        ? freeSlots.filter((slot) => normalizeRescheduleSlot(slot) > currentTime24h)
        : freeSlots;

      if (filteredSlots.length === 0) {
        setRescheduleSlotStatus('fully_booked');
        setRescheduleAvailableSlots([]);
      } else {
        setRescheduleSlotStatus('available');
        setRescheduleAvailableSlots(filteredSlots);
      }
    } catch (e) {
      console.warn('Error fetching slots:', e);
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
  useEffect(() => {
    const anyOpen =
      showAddModal ||
      showBookModal ||
      showRescheduleModal ||
      showCancelModal ||
      showUpdateModal ||
      showDeleteModal ||
      showAdvancedFilterModal ||
      !!selectedApptDetails ||
      !!selectedDateForPopup;

    // Find the nearest scroll container (DashboardLayout's <main> with overflow-y-auto)
    const scrollContainer = document.querySelector('main.overflow-y-auto') as HTMLElement | null;

    if (anyOpen) {
      document.body.style.overflow = 'hidden';
      if (scrollContainer) {
        scrollContainer.dataset.prevOverflow = scrollContainer.style.overflow || '';
        scrollContainer.style.overflow = 'hidden';
      }
    } else {
      document.body.style.overflow = '';
      if (scrollContainer) {
        scrollContainer.style.overflow = scrollContainer.dataset.prevOverflow || '';
        delete scrollContainer.dataset.prevOverflow;
      }
    }
    return () => {
      document.body.style.overflow = '';
      if (scrollContainer) {
        scrollContainer.style.overflow = scrollContainer.dataset.prevOverflow || '';
        delete scrollContainer.dataset.prevOverflow;
      }
    };
  }, [
    showAddModal,
    showBookModal,
    showRescheduleModal,
    showCancelModal,
    showUpdateModal,
    showDeleteModal,
    showAdvancedFilterModal,
    selectedApptDetails,
    selectedDateForPopup,
  ]);

  const filteredAppts = useMemo(() => {
    return enrichedAppointments.filter(a => {
      if (!isDocItemMatch(a)) return false;

      const matchesSearch =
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
      // Metric card lists are pre-filtered during fetch using raw API status (matches dashboard counts)
      const matchesMetric = metricCardFilter ? true : matchesMetricCardFilter(a, metricCardFilter);

      return matchesSearch && matchesFilter && matchesMetric;
    });
  }, [enrichedAppointments, search, statusFilter, metricCardFilter, matchesMetricCardFilter, viewType, loggedInDoctorId, dbDoctors, currentUser]);

  const listAppts = useMemo(() => {
    if (isAdvancedFilterActive || statusFilter !== 'All' || viewType === 'list') {
      return filteredAppts;
    }
    const cellDateStr = formatDateString(selectedDate);
    return filteredAppts.filter((appt) => appt.date === cellDateStr);
  }, [filteredAppts, selectedDate, isAdvancedFilterActive, statusFilter, viewType]);

  const usesClientPagination = useMemo(() => {
    return (
      Boolean(search.trim()) ||
      statusFilter === 'Scheduled' ||
      metricCardFilter !== null ||
      (isAdvancedFilterActive && advStatus === 'Scheduled') ||
      (statusFilter === 'All' &&
        viewType === 'list' &&
        !metricCardFilter &&
        !isAdvancedFilterActive)
    );
  }, [search, statusFilter, metricCardFilter, isAdvancedFilterActive, advStatus, viewType]);

  const paginatedListAppts = useMemo(() => {
    if (!usesClientPagination) {
      return listAppts;
    }
    const safePage = Math.max(1, Math.min(page, Math.ceil(listAppts.length / pageSize) || 1));
    const start = (safePage - 1) * pageSize;
    return listAppts.slice(start, start + pageSize);
  }, [listAppts, page, pageSize, usesClientPagination]);

  const displayTotalItems = useMemo(() => {
    if (search.trim()) {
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
      return totalItems || listAppts.length;
    }
    return currentUser?.role === 'doctor' ? listAppts.length : (totalItems || appointmentsList.length);
  }, [search, metricCardFilter, statusFilter, isAdvancedFilterActive, viewType, totalItems, listAppts.length, currentUser?.role, appointmentsList.length]);

  const displayTotalPages = useMemo(() => {
    if (search.trim()) {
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
      return totalPages || 1;
    }
    return currentUser?.role === 'doctor' ? 1 : totalPages;
  }, [search, metricCardFilter, statusFilter, isAdvancedFilterActive, viewType, totalPages, totalItems, listAppts.length, pageSize, currentUser?.role]);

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

  const formatHourLabel = (h: number): string => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  const reportInfo = useMemo(() => {
    if (!selectedApptDetails) return null;

    if (selectedApptDetails.notes) {
      const match = selectedApptDetails.notes.match(/\s*-\s*Attached Report:\s*(.*?)\s*\((.*?)\)/i);
      if (match) {
        const fileName = match[1].trim();
        let fileUrl = match[2].trim();
        if (fileUrl.startsWith('/')) {
          fileUrl = `https://api-testing.nexacare360.com${fileUrl}`;
        }
        const cleanNotes = selectedApptDetails.notes.replace(match[0], '').trim();
        return { fileName, fileUrl, cleanNotes };
      }
    }

    if (selectedApptDetails.document && selectedApptDetails.document.file_url) {
      let fileUrl = selectedApptDetails.document.file_url;
      if (fileUrl.startsWith('/')) {
        fileUrl = `https://api-testing.nexacare360.com${fileUrl}`;
      }
      return {
        fileName: selectedApptDetails.document.file_name || 'Clinical Report',
        fileUrl,
        cleanNotes: selectedApptDetails.notes
      };
    }

    return null;
  }, [selectedApptDetails]);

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

  return (
    <ResponsiveLayout className="space-y-3 text-left relative font-sans" fullWidth padding="none" noOverflow>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <PageHeader title="Appointment Management" subtitle="AI-optimized scheduling & physician slots" />
        <div className="flex items-center gap-2">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={isRefreshing || loading}
          />
          <button
            onClick={() => setShowAdvancedFilterModal(true)}
            className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border transition-all font-bold text-xs shadow-sm cursor-pointer ${isAdvancedFilterActive
              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
          >
            <Filter size={12} />
            Advanced Filter
            {isAdvancedFilterActive && (
              <span className="ml-1 h-2 w-2 rounded-full bg-indigo-600" />
            )}
          </button>
          <button
            onClick={() => navigate(`/${activeRole}/confirm-visit-list`)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer"
          >
            <Check size={12} />
            Confirm Visit List
          </button>
          <button
            onClick={() => setShowBookModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Plus size={14} />
            Book Appointment
          </button>
          {/* <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Plus size={14} />
            Book Slot
          </button> */}
        </div>
      </div>

      {/* 10 Appointment Stats Cards - Clickable filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {([
          { filter: 'all' as MetricCardFilter, label: 'Total Appts', count: totalAppointmentsCount, icon: Calendar, iconBg: 'bg-indigo-50 text-indigo-600', hoverBorder: 'hover:border-indigo-200', activeBorder: 'border-indigo-400 ring-2 ring-indigo-200' },
          { filter: 'today' as MetricCardFilter, label: "Today's Appts", count: todayCount, icon: Clock, iconBg: 'bg-sky-50 text-sky-600', hoverBorder: 'hover:border-sky-200', activeBorder: 'border-sky-400 ring-2 ring-sky-200' },
          { filter: 'scheduled' as MetricCardFilter, label: 'Scheduled', count: scheduledCount, icon: Calendar, iconBg: 'bg-blue-50 text-blue-600', hoverBorder: 'hover:border-blue-200', activeBorder: 'border-blue-400 ring-2 ring-blue-200' },
          { filter: 'pending' as MetricCardFilter, label: 'Pending', count: pendingCount, icon: AlertTriangle, iconBg: 'bg-purple-50 text-purple-600', hoverBorder: 'hover:border-purple-200', activeBorder: 'border-purple-400 ring-2 ring-purple-200' },
          { filter: 'confirmed' as MetricCardFilter, label: 'Confirmed', count: confirmedCount, icon: Check, iconBg: 'bg-teal-50 text-teal-600', hoverBorder: 'hover:border-teal-200', activeBorder: 'border-teal-400 ring-2 ring-teal-200' },
          { filter: 'in-progress' as MetricCardFilter, label: 'In Progress', count: inProgressCount, icon: RefreshCw, iconBg: 'bg-cyan-50 text-cyan-600', hoverBorder: 'hover:border-cyan-200', activeBorder: 'border-cyan-400 ring-2 ring-cyan-200' },
          { filter: 'checked-in' as MetricCardFilter, label: 'Checked-In', count: checkedInCount, icon: UserCheck, iconBg: 'bg-amber-50 text-amber-600', hoverBorder: 'hover:border-amber-200', activeBorder: 'border-amber-400 ring-2 ring-amber-200' },
          { filter: 'completed' as MetricCardFilter, label: 'Completed', count: completedCount, icon: Check, iconBg: 'bg-emerald-50 text-emerald-600', hoverBorder: 'hover:border-emerald-200', activeBorder: 'border-emerald-400 ring-2 ring-emerald-200' },
          { filter: 'checked-out' as MetricCardFilter, label: 'Checked-Out', count: checkedOutCount, icon: LogOut, iconBg: 'bg-emerald-100/70 text-emerald-800', hoverBorder: 'hover:border-emerald-300', activeBorder: 'border-emerald-500 ring-2 ring-emerald-200' },
          { filter: 'cancelled' as MetricCardFilter, label: 'Cancelled', count: cancelledCount, icon: X, iconBg: 'bg-rose-50 text-rose-600', hoverBorder: 'hover:border-rose-200', activeBorder: 'border-rose-400 ring-2 ring-rose-200' },
        ]).map(({ filter, label, count, icon: Icon, iconBg, hoverBorder, activeBorder }) => {
          const isActive = filter === 'all' ? metricCardFilter === null && viewType === 'list' : metricCardFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => handleMetricCardClick(filter)}
              className={`bg-white border rounded-xl p-2.5 shadow-xs hover:shadow-sm transition-all flex items-center gap-2 text-left cursor-pointer w-full ${hoverBorder} ${isActive ? activeBorder : 'border-slate-200/80'}`}
            >
              <div className={`p-1.5 rounded-lg shrink-0 ${iconBg}`}>
                <Icon size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider truncate">{label}</p>
                <h3 className="text-base font-extrabold text-slate-900 leading-tight">{count}</h3>
              </div>
            </button>
          );
        })}
      </div>

      {/* View Switcher Controls - Clean Light Theme */}
      <div className="flex flex-row flex-wrap items-center gap-2 xl:gap-3 p-2.5 border border-slate-200 bg-white shadow-sm rounded-2xl overflow-x-auto min-w-0">

        {/* Navigation for Date Ranges — hidden while advanced filter is active or list view */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          {isAdvancedFilterActive ? (
            <h3 className="text-sm font-black font-heading text-slate-800">
              All time data
            </h3>
          ) : viewType === 'list' ? (
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-xs font-black font-heading text-slate-800 whitespace-nowrap hidden sm:block">
                All Appointments List
              </h3>
              {/* Search Box shown ONLY when List view is selected */}
              <div className="relative min-w-[160px] sm:min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={15} />
                <input
                  type="text"
                  placeholder="Search patient, doctor, ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50 hover:bg-slate-100/80 transition-all text-slate-800 placeholder-slate-400 shadow-xs"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                    title="Clear search"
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
                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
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
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold'
                    }`}
                >
                  Today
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
                  className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              <h3 className="text-xs font-black font-heading text-slate-800 flex items-center gap-1.5 whitespace-nowrap">
                {viewType === 'day' ? (
                  <>
                    <span>{selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    {formatDateString(selectedDate) === formatDateString(new Date()) && (
                      <span className="bg-indigo-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs">
                        Today
                      </span>
                    )}
                  </>
                ) : viewType === 'week' ? (
                  <>
                    {currentWeekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    <span className="text-slate-400 mx-2">→</span>
                    {(() => {
                      const end = new Date(currentWeekStart);
                      end.setDate(end.getDate() + 6);
                      return end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    })()}
                  </>
                ) : (
                  currentMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                )}
              </h3>
            </>
          )}
        </div>

        {/* Categories Indicators */}
        <div className="hidden md:flex items-center gap-2 lg:gap-3 shrink-0 text-[9px] lg:text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            <span>Scheduled</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>Completed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>Cancelled</span>
          </div>
        </div>

        {/* Status Filter & View Selection Controls */}
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 ml-auto shrink-0">
          {/* Status Filter Pill Tabs */}
          <div className="flex gap-0.5 p-0.5 rounded-xl border bg-slate-50 border-slate-200/80 shadow-xs shrink-0">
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
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* View Selection Buttons (Daily / Week / Month / List) */}
          <div className="flex gap-0.5 p-0.5 rounded-xl bg-slate-50 border border-slate-100 shrink-0">
            {([
              { id: 'day', label: 'Daily' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'list', label: 'List' }
            ] as const).map((v) => {
              const isActive = viewType === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setViewType(v.id)}
                  className={`px-2 lg:px-2.5 py-1 rounded-lg text-[11px] lg:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer
                    ${isActive
                      ? 'bg-indigo-600 text-white font-bold shadow-sm'
                      : 'text-slate-400 hover:text-slate-900'}`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isAdvancedFilterActive && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl">
          <span className="text-[10px] uppercase font-bold text-indigo-500 tracking-wider">Active Filters:</span>
          {advPatientId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              Patient: {dbPatients.find(p => String(p.id) === advPatientId) ? `${dbPatients.find(p => String(p.id) === advPatientId).first_name} ${dbPatients.find(p => String(p.id) === advPatientId).last_name}` : 'Patient #' + advPatientId}
              <button onClick={() => { setAdvPatientId(''); triggerClearOrUpdateFilter('patient', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advDoctorId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              Doctor: Dr. {dbDoctors.find(d => String(d.id) === advDoctorId) ? `${dbDoctors.find(d => String(d.id) === advDoctorId).first_name} ${dbDoctors.find(d => String(d.id) === advDoctorId).last_name}` : 'Doctor #' + advDoctorId}
              <button onClick={() => { setAdvDoctorId(''); triggerClearOrUpdateFilter('doctor', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advDepartmentId && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              Dept: {advDepartments.find(d => String(d.department_id) === advDepartmentId)?.department_name || 'Dept #' + advDepartmentId}
              <button onClick={() => { setAdvDepartmentId(''); triggerClearOrUpdateFilter('department', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advStatus && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              Status: {advStatus}
              <button onClick={() => { setAdvStatus(''); triggerClearOrUpdateFilter('status', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {advAppointmentDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              Date: {advAppointmentDate}
              <button onClick={() => { setAdvAppointmentDate(''); triggerClearOrUpdateFilter('date', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {customStartDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              From: {customStartDate}
              <button onClick={() => { setCustomStartDate(''); triggerClearOrUpdateFilter('start', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          {customEndDate && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-indigo-150 text-[11px] font-semibold text-indigo-700">
              To: {customEndDate}
              <button onClick={() => { setCustomEndDate(''); triggerClearOrUpdateFilter('end', ''); }} className="hover:text-rose-600 cursor-pointer ml-1">
                <X size={10} />
              </button>
            </span>
          )}
          <button
            onClick={clearAllAdvancedFilters}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-700 ml-auto cursor-pointer"
          >
            Clear All
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-250 text-rose-800 rounded-2xl text-xs font-bold">
          ⚠️ {error}
        </div>
      )}

      {/* Daily Calendar View - Single Day Hourly Schedule */}
      {viewType === 'day' && (
        <div className="border border-slate-200 bg-white rounded-2xl p-4 overflow-x-auto shadow-sm">
          <div className="min-w-[600px]">
            {/* Grid Header */}
            <div className="grid grid-cols-[100px_1fr] gap-2 border-b border-slate-100 pb-3 mb-2">
              <div className="text-center font-black text-xs text-black uppercase py-3 flex items-center justify-center font-mono">
                Hour
              </div>
              {(() => {
                const isToday = formatDateString(selectedDate) === formatDateString(new Date());
                return (
                  <div
                    className={`text-center py-2.5 px-3 flex flex-col items-center border rounded-xl relative transition-all ${isToday
                      ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-400/40 shadow-sm'
                      : 'border-slate-200 bg-slate-50'
                      }`}
                  >
                    {isToday && (
                      <span className="bg-indigo-600 text-white text-[9.5px] font-black uppercase px-3 py-0.5 rounded-full shadow-xs mb-1">
                        Today
                      </span>
                    )}
                    <span className="text-xs uppercase font-black text-black tracking-wider">
                      {selectedDate.toLocaleDateString('en-US', { weekday: 'long' })}
                    </span>
                    <span className="text-sm font-black text-black mt-0.5">
                      {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Grid Rows */}
            <div className="divide-y divide-slate-150 border-t border-slate-100">
              {hours.map((hour) => {
                const dayStr = formatDateString(selectedDate);
                const cellAppts = filteredAppts.filter((appt) => {
                  return appt.date === dayStr && parseAppointmentHour(appt.time) === hour;
                });

                return (
                  <div key={hour} className="grid grid-cols-[100px_1fr] gap-0 min-h-[90px] items-stretch">
                    {/* Hour column */}
                    <div className="text-right pr-4 py-3 border-r border-slate-200 flex items-start justify-end bg-slate-50/20">
                      <span className="font-mono text-xs font-black text-black uppercase">
                        {formatHourLabel(hour)}
                      </span>
                    </div>

                    {/* Appointments container for this hour */}
                    <div className="p-2 border-b border-slate-200 bg-white hover:bg-slate-50/30 transition-all flex flex-wrap gap-2 items-start min-h-[90px]">
                      {cellAppts.length === 0 ? (
                        <span className="text-[10px] text-slate-300 italic py-2 pl-2">No appointments</span>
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
                                  ? 'bg-rose-50/40 border-rose-200 text-slate-400 line-through decoration-rose-300'
                                  : isCompletedOrCheckedOut
                                    ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 hover:bg-emerald-100/80 shadow-sm font-semibold'
                                    : isCheckedIn
                                      ? 'bg-amber-50/90 border-amber-300 text-amber-950 hover:bg-amber-100/80 shadow-sm font-semibold'
                                      : isSurgery
                                        ? 'bg-rose-50/80 border-rose-200 text-rose-900 hover:bg-rose-100/60'
                                        : isLab
                                          ? 'bg-purple-50/80 border-purple-200 text-purple-900 hover:bg-purple-100/60'
                                          : isEmergency
                                            ? 'bg-red-50/80 border-red-200 text-red-900 hover:bg-red-100/60'
                                            : isFollowUp
                                              ? 'bg-amber-50/80 border-amber-200 text-amber-900 hover:bg-amber-100/60'
                                              : 'bg-indigo-50/80 border-indigo-200 text-indigo-900 hover:bg-indigo-100/60'
                                }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div className="h-5 w-5 rounded-full bg-slate-200/60 flex items-center justify-center shrink-0">
                                    <User size={12} className="text-slate-600 opacity-80" />
                                  </div>
                                  <span className="font-extrabold text-xs text-slate-900 truncate block">{appt.patientName}</span>
                                </div>
                                <span className="text-[10px] font-mono font-bold bg-white/80 px-2 py-0.5 rounded border border-black/5 text-slate-700 shrink-0">
                                  {appt.time}
                                </span>
                              </div>
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/[0.04] text-[10px]">
                                <span className="font-semibold text-slate-600 truncate">{appt.doctorName} ({appt.specialty})</span>
                                <span className="px-2 py-0.5 rounded bg-white/90 font-bold border border-black/5 text-[9px] text-slate-800 shrink-0">
                                  {appt.admissionRecommended || String(appt.type).toUpperCase() === 'IPD' || String(appt.type).toUpperCase() === 'EMERGENCY' ? 'IPD' : (appt.status === 'Completed' || appt.status === 'Checked-Out' ? 'Completed' : 'OPD')}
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
        <div className="border border-slate-200 bg-white rounded-2xl p-4 overflow-x-auto shadow-sm">
          <div className="min-w-[900px]">
            {/* Grid Header */}
            <div className="grid grid-cols-8 gap-2 border-b border-slate-100 pb-3 mb-2">
              <div className="text-center font-black text-xs text-black uppercase py-3 flex items-center justify-center font-mono">
                Hour
              </div>
              {weekDays.map((day, idx) => {
                const isToday = formatDateString(day) === formatDateString(new Date());
                const isSelected = formatDateString(day) === formatDateString(selectedDate);
                const dayLabel = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.getDay()];
                const monthLabel = day.toLocaleDateString('en-US', { month: 'short' });

                return (
                  <div
                    key={idx}
                    onClick={() => setSelectedDate(day)}
                    className={`text-center py-2 px-1 flex flex-col items-center border rounded-xl cursor-pointer transition-all relative ${isToday && isSelected
                      ? 'border-indigo-600 bg-indigo-100/90 text-black shadow-md ring-2 ring-indigo-500'
                      : isToday
                        ? 'border-indigo-400 bg-indigo-50 text-black ring-2 ring-indigo-300'
                        : isSelected
                          ? 'border-indigo-500 bg-indigo-50/40 text-black ring-2 ring-indigo-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                      }`}
                  >
                    {isToday && (
                      <span className="text-[8.5px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider mb-0.5 bg-white text-black border border-indigo-200 shadow-xs">
                        Today
                      </span>
                    )}
                    <span className="text-[9px] uppercase font-black text-black tracking-wider">
                      {dayLabel}
                    </span>
                    <span className="text-xs font-black text-black mt-0.5">
                      {monthLabel} {day.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Grid Rows */}
            <div className="divide-y divide-slate-150 border-t border-slate-100">
              {hours.map((hour) => (
                <div key={hour} className="grid grid-cols-8 gap-0 min-h-[95px] items-stretch">
                  {/* Hour column */}
                  <div className="text-right pr-4 py-3 border-r border-slate-200 flex items-start justify-end bg-slate-50/20">
                    <span className="font-mono text-xs font-black text-black uppercase">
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
                        className={`p-1.5 border-r border-b border-slate-200 transition-all relative flex flex-col gap-1 min-h-[95px] items-stretch ${isSelected ? 'bg-indigo-50/10' : 'bg-white hover:bg-slate-50/30'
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
                                ? 'bg-rose-50/40 border-rose-200 text-slate-400 line-through decoration-rose-300 hover:bg-rose-50/70'
                                : isCompletedOrCheckedOut
                                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 hover:bg-emerald-100/80 hover:border-emerald-400 shadow-sm font-semibold'
                                  : isCheckedIn
                                    ? 'bg-amber-50/90 border-amber-300 text-amber-950 hover:bg-amber-100/80 hover:border-amber-400 shadow-sm font-semibold'
                                    : isSurgery
                                      ? 'bg-rose-50/80 border-rose-200 text-rose-900 hover:bg-rose-100/60 hover:border-rose-350'
                                      : isLab
                                        ? 'bg-purple-50/80 border-purple-200 text-purple-900 hover:bg-purple-100/60 hover:border-purple-350'
                                        : isEmergency
                                          ? 'bg-red-50/80 border-red-200 text-red-900 hover:bg-red-100/60 hover:border-red-350'
                                          : isFollowUp
                                            ? 'bg-amber-50/80 border-amber-200 text-amber-900 hover:bg-amber-100/60 hover:border-amber-350'
                                            : 'bg-indigo-50/80 border-indigo-200 text-indigo-900 hover:bg-indigo-100/60 hover:border-indigo-350'
                                }`}
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-4 w-4 rounded-full bg-slate-200/50 flex items-center justify-center shrink-0">
                                    <User size={10} className="text-slate-600 opacity-80" />
                                  </div>
                                  <span className="font-extrabold text-[9px] truncate block leading-tight">{appt.patientName}</span>
                                </div>
                                <span className="text-[8px] font-mono text-slate-500 block truncate font-bold">{appt.time}</span>
                              </div>
                              <div className="flex items-center justify-between mt-1 pt-1 border-t border-black/[0.03]">
                                <span className="text-[7.5px] uppercase tracking-wider font-semibold text-slate-500 truncate">{appt.doctorName}</span>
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
        <div className="border border-slate-200 bg-white rounded-2xl p-5 shadow-sm">
          <div className="grid grid-cols-7 gap-2 border-b border-slate-100 pb-3 mb-3">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div key={day} className="text-center font-extrabold text-[10px] text-slate-400 uppercase py-1">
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
              const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][cell.date.getDay()];
              const monthRelation = cell.date.toLocaleDateString('en-US', { month: 'short' });

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDate(cell.date);
                    const cellDateStr = formatDateString(cell.date);
                    const cellAppts = filteredAppts.filter((appt) => appt.date === cellDateStr);
                    if (cellAppts.length === 0) {
                      showStatus('There are no appointments scheduled for this date.', 'info', {
                        autoDismiss: false,
                        title: 'Notice',
                        subtitle: 'No appointments',
                      });
                    } else {
                      setSelectedDateForPopup(cell.date);
                    }
                  }}
                  className={`min-h-[105px] p-3 bg-white border rounded-xl flex flex-col justify-between transition-all hover:bg-slate-50/50 hover:border-indigo-400 hover:shadow-md cursor-pointer ${!cell.currentMonth ? 'opacity-40' : ''
                    } ${isSelected
                      ? 'border-indigo-500 ring-2 ring-indigo-500/10 bg-indigo-50/20'
                      : 'border-slate-200'
                    }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">
                      {dayName}
                    </span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${isToday
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-800'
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
                            ? 'bg-rose-50 border-rose-200 text-slate-400 line-through decoration-rose-300'
                            : isCompletedOrCheckedOut
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-extrabold'
                              : isCheckedIn
                                ? 'bg-amber-50 border-amber-300 text-amber-900 font-extrabold'
                                : appt.type === 'Surgery'
                                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                                  : appt.type === 'Lab Test'
                                    ? 'bg-purple-50 border-purple-200 text-purple-900'
                                    : appt.type === 'Follow-up'
                                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                                      : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                            }`}
                        >
                          {appt.time} - {appt.patientName}
                        </div>
                      );
                    })}
                    {cellAppts.length > 3 && (
                      <span className="text-[7.5px] text-indigo-600 font-bold block text-center mt-0.5 bg-indigo-50 rounded py-0.5">
                        + {cellAppts.length - 3} more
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
        <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {metricCardFilter && listAppts.length > 0 && (
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
              <p className="text-xs font-bold text-slate-700">
                Showing <span className="text-indigo-600">{listAppts.length}</span>{' '}
                {({
                  today: "today's",
                  scheduled: 'scheduled',
                  pending: 'pending',
                  confirmed: 'confirmed',
                  'in-progress': 'in progress',
                  'checked-in': 'checked-in',
                  completed: 'completed',
                  'checked-out': 'checked-out',
                  cancelled: 'cancelled',
                  all: '',
                } as Record<MetricCardFilter, string>)[metricCardFilter]}{' '}
                appointment{listAppts.length === 1 ? '' : 's'}
              </p>
              {displayTotalPages > 1 && (
                <p className="text-[10px] font-semibold text-slate-400">
                  Page {page} of {displayTotalPages}
                </p>
              )}
            </div>
          )}
          {listAppts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Calendar size={48} className="text-slate-300 mb-2" />
              <p className="text-sm font-bold">
                {search.trim() ? `No appointments found matching "${search}"` : 'No appointments found'}
              </p>
              <p className="text-xs text-slate-400">
                {search.trim() ? 'Try searching with a different term or clear the search filter.' : 'There are no appointment records to display.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-slate-600">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase font-bold">
                    <th className="py-2.5 px-3">Sr No</th>
                    <th className="py-2.5 px-3">Patient Name</th>
                    <th className="py-2.5 px-3">Physician assigned</th>
                    <th className="py-2.5 px-3">Timing</th>
                    <th className="py-2.5 px-3">Consult Category</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Triage Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedListAppts.map((appt, index) => (
                    <tr key={appt.id} className={`hover:bg-slate-50/40 transition-colors ${highlightedApptId === appt.id ? 'bg-indigo-50/40 ring-2 ring-inset ring-indigo-500' : ''}`}>
                      <td className="py-3 px-3 font-semibold text-slate-500">{(page - 1) * pageSize + index + 1}</td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-bold text-slate-900 block"><ExpandableText text={appt.patientName} maxLength={22} /></span>
                          {appt.symptoms && (
                            <span className="text-[10px] text-rose-500 block mt-0.5 max-w-[200px]" title={appt.symptoms}>
                              <ExpandableText text={appt.symptoms} maxLength={20} />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-bold text-slate-800"><ExpandableText text={appt.doctorName} maxLength={22} /></span>
                          <span className="text-[9px] text-indigo-500 block font-semibold"><ExpandableText text={appt.specialty} maxLength={20} /></span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div>
                          <span className="font-mono font-semibold block text-slate-800">{appt.time}</span>
                          <span className="text-[9px] text-slate-500 block font-mono">{appt.date}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 font-semibold text-[10px]">
                          {appt.admissionRecommended || String(appt.type).toUpperCase() === 'IPD' || String(appt.type).toUpperCase() === 'EMERGENCY' ? 'IPD' : (appt.status === 'Completed' || appt.status === 'Checked-Out' ? 'Completed' : 'OPD')}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold border
                          ${(appt.status === 'Completed' || appt.status === 'Checked-Out') ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                            appt.status === 'Checked-In' ? 'bg-amber-50 border-amber-200 text-amber-700' :
                              appt.status === 'Cancelled' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                                'bg-indigo-50 border-indigo-200 text-indigo-700'}`}>
                          {appt.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleOpenAppointmentDetails(appt)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold transition-colors text-[10px] cursor-pointer"
                        >
                          View details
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
                  className="mt-0 border-t border-slate-100 bg-transparent"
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
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-fit max-h-[85vh] bg-white border border-slate-200 rounded-2xl p-6 z-55 shadow-2xl flex flex-col gap-4 text-slate-800"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                    Day Schedule Preview
                  </span>
                  <h4 className="text-sm font-black text-slate-900 mt-0.5">
                    {selectedDateForPopup.toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </h4>
                </div>
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer"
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
                        className="min-h-full space-y-6 text-slate-800 p-4 md:p-6 flex flex-col items-center justify-center py-10 px-4 text-center"
                        fullWidth
                        padding="none"
                      >
                        <div className="h-12 w-12 rounded-full bg-slate-50 border border-slate-150 flex items-center justify-center text-slate-400 mb-3">
                          <Calendar size={20} />
                        </div>
                        <p className="text-xs font-bold text-slate-700">No Appointments Available</p>
                        <p className="text-[10px] text-slate-400 mt-1">There are no slots booked for this day.</p>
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
                            ? 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-50'
                            : isCheckedIn
                              ? 'bg-amber-50/70 border-amber-200 hover:bg-amber-50'
                              : 'bg-white border-indigo-100 hover:bg-indigo-50/20'
                          }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[9px] font-bold font-mono text-slate-600 bg-white/80 border border-slate-200 px-1.5 py-0.5 rounded">
                              {appt.time}
                            </span>
                            <span className={`text-[9px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full border ${isCompletedOrCheckedOut ? 'bg-emerald-100 border-emerald-300 text-emerald-800' :
                                isCheckedIn ? 'bg-amber-100 border-amber-300 text-amber-800' :
                                  appt.status === 'Cancelled' ? 'bg-rose-100 border-rose-300 text-rose-800' :
                                    'bg-indigo-100 border-indigo-300 text-indigo-800'
                              }`}>
                              {appt.status}
                            </span>
                          </div>
                          <h5 className="text-xs font-black text-slate-800 truncate">{appt.patientName}</h5>
                          {appt.symptoms && (
                            <p className="text-[10px] text-rose-500 truncate mt-0.5" title={appt.symptoms}>
                              🤒 {appt.symptoms}
                            </p>
                          )}
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            {appt.doctorName}
                          </p>
                        </div>
                        <ChevronRight size={14} className="text-slate-400 shrink-0" />
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="flex gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close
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
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="fixed left-1/2 top-1/2 z-55 flex w-[92%] max-w-[390px] max-h-[min(90vh,calc(100dvh-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <User size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-950">{selectedApptDetails.patientName}</h4>
                      {selectedApptDetails.date === formatDateString(new Date()) && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-extrabold bg-emerald-500 text-white animate-pulse">
                          ⚡ Today
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[8.5px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full border ${(selectedApptDetails.status === 'Completed' || selectedApptDetails.status === 'Checked-Out') ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                      selectedApptDetails.status === 'Checked-In' ? 'bg-amber-50 border-amber-200 text-amber-700' :
                        selectedApptDetails.status === 'Cancelled' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                          'bg-indigo-50 border-indigo-200 text-indigo-700'}`}>
                    {selectedApptDetails.status}
                  </span>
                  <button
                    onClick={() => setSelectedApptDetails(null)}
                    className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <X size={14} className="text-slate-400" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              <DetailViewBody showClose={false}>
                <DetailViewGrid>
                  <DetailViewField 
                    label="Visit Type" 
                    value={selectedApptDetails.admissionRecommended || String(selectedApptDetails.type).toUpperCase() === 'IPD' || String(selectedApptDetails.type).toUpperCase() === 'EMERGENCY' ? 'IPD' : (selectedApptDetails.status === 'Completed' || selectedApptDetails.status === 'Checked-Out' ? 'Completed' : 'OPD')} 
                  />
                  <DetailViewField label="Physician" value={selectedApptDetails.doctorName} />
                  <DetailViewField
                    label="Date"
                    value={
                      selectedApptDetails.date
                        ? (() => {
                          const [year, month, day] = selectedApptDetails.date.split('-').map(Number);
                          return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          });
                        })()
                        : 'N/A'
                    }
                  />
                  <DetailViewField label="Timing" value={selectedApptDetails.time} variant="mono" />
                  <DetailViewField
                    label="Status"
                    value={selectedApptDetails.status}
                    variant="badge"
                    badgeActive={selectedApptDetails.status === 'Completed'}
                  />
                </DetailViewGrid>

                {/* Backend-driven appointment journey */}
                <div className="p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-xl space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-500">Appointment Journey</span>
                    <span className="text-[9px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700">
                      {selectedApptDetails.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Confirmed', icon: Check, index: 0 },
                      { label: 'Check-In', icon: LogIn, index: 1 },
                      { label: 'Check-Out', icon: LogOut, index: 2 },
                      { label: 'Complete', icon: Flag, index: 3 },
                    ].map(({ label, icon: Icon, index }) => {
                      const current = getAppointmentStepIndex(selectedApptDetails.status);
                      const completed = current > index;
                      const active = current === index;
                      return (
                        <div key={label} className="relative flex flex-col items-center gap-1 text-center">
                          <div className={`h-8 w-8 rounded-full border flex items-center justify-center ${completed ? 'bg-emerald-600 border-emerald-600 text-white' : active ? 'bg-indigo-600 border-indigo-600 text-white ring-2 ring-indigo-200' : 'bg-white border-slate-300 text-slate-400'}`}>
                            {completed ? <Check size={13} /> : <Icon size={13} />}
                          </div>
                          <span className={`text-[8px] font-bold ${active ? 'text-indigo-700' : completed ? 'text-emerald-700' : 'text-slate-500'}`}>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                  {(selectedApptDetails.queueStatus || selectedApptDetails.queueToken) && (
                    <div className="flex flex-wrap gap-2 text-[10px] font-bold text-slate-600 border-t border-slate-200 pt-2">
                      <span>Queue: {selectedApptDetails.queueStatus || 'Pending'}</span>
                      {selectedApptDetails.queueToken && <span>Token: {selectedApptDetails.queueToken}</span>}
                    </div>
                  )}
                </div>

                {/* Legacy visual retained for layout compatibility but superseded by the backend-driven journey above. */}
                <div className="hidden p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-xl space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-500 block">
                      Appointment Lifecycle Flow
                    </span>
                    <span className="text-[9px] font-mono font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700">
                      {selectedApptDetails.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between relative mt-2 px-2">
                    <div className="absolute top-[14px] left-[12%] right-[12%] h-[2px] bg-slate-200 z-0" />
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
                          : 'bg-white border-slate-300 text-slate-400'
                        }`}>
                        {getAppointmentStepIndex(selectedApptDetails.status) > 0 ? <Check size={12} /> : '1'}
                      </div>
                      <span className="text-[8px] font-extrabold mt-1 text-slate-600">Confirmed</span>
                    </div>

                    {/* Step 2: Checked-In */}
                    <div className="flex flex-col items-center z-10">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) > 1
                        ? 'bg-amber-500 border-amber-500 text-white shadow-sm'
                        : getAppointmentStepIndex(selectedApptDetails.status) === 1
                          ? 'bg-amber-500 border-amber-500 text-white ring-2 ring-amber-200 shadow-sm animate-pulse'
                          : 'bg-white border-slate-300 text-slate-400'
                        }`}>
                        {getAppointmentStepIndex(selectedApptDetails.status) > 1 ? <Check size={12} /> : '2'}
                      </div>
                      <span className="text-[8px] font-extrabold mt-1 text-slate-600">Checked-In</span>
                    </div>

                    {/* Step 3: Completed */}
                    <div className="flex flex-col items-center z-10">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) > 2
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                        : getAppointmentStepIndex(selectedApptDetails.status) === 2
                          ? 'bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-200 shadow-sm animate-pulse'
                          : 'bg-white border-slate-300 text-slate-400'
                        }`}>
                        {getAppointmentStepIndex(selectedApptDetails.status) > 2 ? <Check size={12} /> : '3'}
                      </div>
                      <span className="text-[8px] font-extrabold mt-1 text-slate-600">Completed</span>
                    </div>

                    {/* Step 4: Checked-Out */}
                    <div className="flex flex-col items-center z-10">
                      <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${getAppointmentStepIndex(selectedApptDetails.status) === 3
                        ? 'bg-teal-600 border-teal-600 text-white ring-2 ring-teal-200 shadow-sm'
                        : 'bg-white border-slate-300 text-slate-400'
                        }`}>
                        {getAppointmentStepIndex(selectedApptDetails.status) === 3 ? <Check size={12} /> : '4'}
                      </div>
                      <span className="text-[8px] font-extrabold mt-1 text-slate-600">Checked-Out</span>
                    </div>
                  </div>
                </div>

                {selectedApptDetails.symptoms && (
                  <div className="p-3 rounded-xl border bg-rose-50/20 border-rose-100">
                    <span className="text-[9px] uppercase font-bold text-rose-500 block mb-1">Symptoms</span>
                    <p className="text-[10px] leading-relaxed font-sans text-slate-700 break-words">
                      {selectedApptDetails.symptoms}
                    </p>
                  </div>
                )}

                {showAdmissionBedCard && (
                  <div className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-left">
                    <div className="flex items-center gap-2 text-amber-800 text-xs font-black">
                      {activeBedAllocation ? <Bed size={14} /> : selectedAppointmentType === 'EMERGENCY' ? <AlertTriangle size={14} /> : <Hospital size={14} />}
                      {activeBedAllocation ? 'Bed Allocated' : selectedAppointmentType === 'EMERGENCY' ? 'Emergency Admission Required' : 'Admission Required'}
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-[10px] text-amber-900">
                      <span>Admission: {selectedApptDetails.admissionNumber || 'Pending'}</span>
                      <span>Ward: {selectedApptDetails.recommendedWard || 'Not assigned'}</span>
                      <span>Expected LOS: {selectedApptDetails.expectedLos ?? '—'} days</span>
                      <span>Status: {activeBedAllocation ? 'Bed Assigned' : selectedApptDetails.admissionStatus || 'Recommended'}</span>
                    </div>
                    {activeBedAllocation ? (
                      <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[10px] text-emerald-900">
                        <div className="font-black">
                          {activeBedAllocation.bed_name || 'Assigned bed'}
                          {activeBedAllocation.bed_type ? ` (${activeBedAllocation.bed_type})` : ''}
                        </div>
                        <div className="mt-1">
                          Room: {activeBedAllocation.room_number || activeBedAllocation.room_name || '—'} · Floor: {activeBedAllocation.floor_name || activeBedAllocation.floor_number || '—'}
                        </div>
                        {activeBedAllocation.allocation_time && (
                          <div className="mt-1">Allocated: {new Date(activeBedAllocation.allocation_time).toLocaleString('en-IN')}</div>
                        )}
                      </div>
                    ) : bedAllocationChecking ? (
                      <div className="mt-3 rounded-lg border border-amber-200 bg-white/70 px-2.5 py-2 text-[10px] font-semibold text-amber-800">
                        Checking bed status...
                      </div>
                    ) : canConfirmVisit ? (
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
                        <Bed size={13} /> Go to Bed Allocation
                      </button>
                    ) : null}
                  </div>
                )}

                <div className="p-3 rounded-xl border bg-slate-50 border-slate-100">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Case Notes</span>
                  <p className="text-[10px] leading-relaxed font-sans text-slate-600 break-words">
                    <ExpandableText text={reportInfo ? reportInfo.cleanNotes : (selectedApptDetails.notes || "No notes available.")} maxLength={100} />
                  </p>
                </div>

                {reportInfo && (
                  <div className="p-3 rounded-xl border bg-indigo-50/30 border-indigo-100 flex flex-col gap-2">
                    <span className="text-[9px] uppercase font-bold text-indigo-500 block">Uploaded Report</span>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-700 truncate max-w-[200px]" title={reportInfo.fileName}>
                        📄 {reportInfo.fileName}
                      </span>
                      <div className="flex gap-1.5 shrink-0">
                        <a
                          href={reportInfo.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[9px] cursor-pointer transition-colors"
                        >
                          View
                        </a>
                        <a
                          href={reportInfo.fileUrl}
                          download={reportInfo.fileName}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded border border-indigo-200 bg-white text-indigo-600 hover:bg-indigo-50 font-bold text-[9px] cursor-pointer transition-colors"
                        >
                          Download
                        </a>
                      </div>
                    </div>
                  </div>
                )}

              </DetailViewBody>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 bg-white px-5 py-4">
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
                            <span>Confirming...</span>
                          </>
                        ) : (
                          <>
                            <Check size={14} className="text-white" />
                            <span>Confirm Appointment</span>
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
                            <span>Checking in...</span>
                          </>
                        ) : (
                          <>
                            <UserCheck size={14} className="text-white" />
                            <span>Check In Patient</span>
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
                            <span>Checking Out...</span>
                          </>
                        ) : (
                          <>
                            <LogOut size={14} className="text-white" />
                            <span>Mark Checked-Out</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Checked-Out -> Complete Token */}
                    {getAppointmentStepIndex(selectedApptDetails.status) === 3 && (
                      <button
                        onClick={() => handleCompleteVisit(selectedApptDetails.id)}
                        disabled={workflowAction !== null}
                        className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                      >
                        {workflowAction === 'complete' ? <Loader2 size={14} className="animate-spin" /> : <Flag size={14} />}
                        {workflowAction === 'complete' ? 'Completing...' : 'Complete Token'}
                      </button>
                    )}

                    {getAppointmentStepIndex(selectedApptDetails.status) >= 4 && canRecommendAdmission &&
                      isOutpatientAppointment && !selectedApptDetails.admissionRecommended && (
                        <button
                          onClick={() => setShowAdmissionModal(true)}
                          disabled={workflowAction !== null}
                          className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-2"
                        >
                          <Hospital size={14} /> Recommend Admission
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
                      Reschedule
                    </button>
                    <button
                      onClick={() => {
                        setCancelReason('');
                        setShowCancelModal(true);
                      }}
                      className="flex-1 min-w-[90px] py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer transition-colors"
                    >
                      Cancel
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
                    Update Notes
                  </button>
                )}

                <button
                  onClick={() => {
                    setApptIdToDelete(selectedApptDetails.id);
                    setShowDeleteModal(true);
                  }}
                  className="flex-1 min-w-[90px] py-2 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-100 text-red-600 font-bold text-xs cursor-pointer transition-colors"
                >
                  Delete
                </button>

                <button
                  onClick={() => setSelectedApptDetails(null)}
                  className="flex-1 min-w-[100px] py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close Panel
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
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[520px] border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-55 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  Create Appointment Slot
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded cursor-pointer hover:bg-slate-100 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleBook} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Patient Name</label>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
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
                    <label className="text-[9px] uppercase font-bold text-slate-400">Physician assigned</label>
                    <select
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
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
                    <label className="text-[9px] uppercase font-bold text-slate-400">Category</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                    >
                      <option value="Consultation">Consultation</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Lab Test">Lab Test</option>
                      <option value="Surgery">Surgery</option>
                      <option value="Emergency">Emergency</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Slot Time</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 02:30 PM"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono bg-slate-50 text-slate-900"
                    />
                  </div>

                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Case Notes / Symptoms</label>
                  <textarea
                    rows={3}
                    placeholder="Provide case outline or checkup parameters..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 font-sans bg-slate-50 text-slate-900"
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
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
              className="fixed inset-0 m-auto w-[92%] max-w-lg h-fit max-h-[90vh] overflow-y-auto border border-slate-200 bg-white rounded-2xl p-5 z-55 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Recommend Patient for Admission</h3>
                  <p className="text-[10px] text-slate-500 mt-1">{selectedApptDetails.patientName} · {selectedApptDetails.doctorName}</p>
                </div>
                <button type="button" onClick={() => setShowAdmissionModal(false)} aria-label="Close admission recommendation"><X size={16} className="text-slate-400" /></button>
              </div>
              <form onSubmit={handleRecommendAdmission} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-[10px] font-bold text-slate-500">Diagnosis *
                    <input required value={admissionForm.diagnosis} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, diagnosis: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none" />
                  </label>
                  <label className="text-[10px] font-bold text-slate-500">Expected LOS (days) *
                    <input required min="1" type="number" value={admissionForm.expectedLos} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, expectedLos: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none" />
                  </label>
                </div>
                <label className="block text-[10px] font-bold text-slate-500">Admission Reason *
                  <textarea required rows={2} value={admissionForm.admissionReason} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, admissionReason: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none" />
                </label>
                <label className="block text-[10px] font-bold text-slate-500">Recommended Ward *
                  <select required value={admissionForm.recommendedWard} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, recommendedWard: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none">
                    <option value="">Select ward</option><option value="General Ward">General Ward</option><option value="ICU">ICU</option><option value="Emergency Ward">Emergency Ward</option><option value="Private Ward">Private Ward</option>
                  </select>
                </label>
                <label className="block text-[10px] font-bold text-slate-500">Notes
                  <textarea rows={2} value={admissionForm.notes} onChange={(e) => setAdmissionForm((prev) => ({ ...prev, notes: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none" />
                </label>
                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdmissionModal(false)} className="flex-1 rounded-lg border border-slate-200 py-2.5 text-xs font-bold text-slate-600">Cancel</button>
                  <button type="submit" disabled={workflowAction !== null} className="flex-1 rounded-lg bg-amber-600 py-2.5 text-xs font-bold text-white disabled:opacity-60">
                    {workflowAction === 'admit' ? <span className="flex items-center justify-center gap-2"><Loader2 size={13} className="animate-spin" /> Recommending...</span> : 'Recommend Admission'}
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
              className="fixed inset-0 bg-slate-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900 mb-4">
                Reschedule Appointment
              </h3>
              <form onSubmit={handleReschedule} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Doctor</label>
                  <select
                    required
                    value={rescheduleDoctorId}
                    onChange={(e) => {
                      setRescheduleDoctorId(e.target.value);
                      setRescheduleTime('');
                    }}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  >
                    <option value="">Select a doctor</option>
                    {dbDoctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {formatRescheduleDoctorLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Date</label>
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
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Slot</label>
                  {!rescheduleDoctorId || !rescheduleDate ? (
                    <p className="text-[10px] text-slate-400 italic">
                      Select a doctor and date to view available slots.
                    </p>
                  ) : rescheduleLoadingSlots ? (
                    <div className="flex items-center gap-2 py-2">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      <span className="text-xs text-slate-500">Loading available slots...</span>
                    </div>
                  ) : rescheduleSlotStatus === 'available' ? (
                    <select
                      required
                      value={rescheduleTime}
                      onChange={(e) => setRescheduleTime(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 font-mono"
                    >
                      <option value="">Select a time slot</option>
                      {rescheduleAvailableSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  ) : rescheduleSlotStatus === 'not_available' ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      This doctor is not available on the selected date.
                    </p>
                  ) : rescheduleSlotStatus === 'fully_booked' ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      No appointment slots are available for the selected date.
                    </p>
                  ) : null}
                  {rescheduleSlotStatus !== 'available' && rescheduleDoctorId && rescheduleDate && !rescheduleLoadingSlots && (
                    <select
                      disabled
                      value=""
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-100 text-slate-400 cursor-not-allowed mt-1"
                    >
                      <option value="">No slots available</option>
                    </select>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Reschedule Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Provide reason or comments..."
                    value={rescheduleNotes}
                    onChange={(e) => setRescheduleNotes(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={loading || rescheduleLoadingSlots || rescheduleSlotStatus !== 'available' || !rescheduleTime}
                    className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRescheduleModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer"
                  >
                    Cancel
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
              className="fixed inset-0 bg-slate-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900 mb-4">
                Cancel Appointment
              </h3>
              <form onSubmit={handleCancel} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center">
                    Reason for Cancellation <span className="text-rose-500 text-sm font-black ml-1 text-base leading-none">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Provide reason for cancellation..."
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
                  >
                    Confirm Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer"
                  >
                    Close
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
              className="fixed inset-0 bg-slate-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-70 shadow-2xl"
            >
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900 mb-4">
                Update Appointment Details
              </h3>
              <form onSubmit={handleUpdateNotes} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Notes</label>
                  <textarea
                    rows={4}
                    placeholder="Update notes/comments..."
                    value={updateNotes}
                    onChange={(e) => setUpdateNotes(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs cursor-pointer"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUpdateModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer"
                  >
                    Cancel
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
              className="fixed inset-0 bg-slate-900/40 z-60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-70 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="text-rose-600 h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                    Delete Appointment
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    This action is permanent and cannot be undone.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-slate-700 font-medium">
                  Are you sure you want to delete this appointment?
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
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteModal(false);
                      setApptIdToDelete(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer"
                  >
                    Cancel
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
          const appointmentNumber = appointment?.appointment_number ? `Appointment ${appointment.appointment_number}` : 'Appointment scheduled';
          const token = appointment?.token_number ? `Token ${appointment.token_number}` : '';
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
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-fit max-h-[90vh] bg-white border border-slate-200 rounded-2xl p-6 z-55 shadow-2xl flex flex-col gap-4 text-slate-800"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex flex-col text-left">
                  <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider">
                    Search & Filter
                  </span>
                  <h4 className="text-sm font-black text-slate-900 mt-0.5">
                    Advanced Appointments Filter
                  </h4>
                </div>
                <button
                  onClick={() => setShowAdvancedFilterModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 py-2 overflow-y-auto max-h-[60vh] text-left">
                {/* Patient Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Patient</label>
                  <select
                    value={tempPatientId}
                    onChange={(e) => setTempPatientId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">All Patients</option>
                    {dbPatients.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.first_name} {p.last_name} (ID: #{p.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Doctor</label>
                  <select
                    value={tempDoctorId}
                    onChange={(e) => setTempDoctorId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">All Doctors</option>
                    {dbDoctors.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        Dr. {d.first_name} {d.last_name} ({d.specialization || 'General'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Department Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Department</label>
                  <select
                    value={tempDepartmentId}
                    onChange={(e) => setTempDepartmentId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">All Departments</option>
                    {advDepartments.map((d) => (
                      <option key={d.department_id} value={String(d.department_id)}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Status Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Status</label>
                  <select
                    value={tempStatus}
                    onChange={(e) => setTempStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">All Statuses</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Appointment Date</label>
                  <input
                    type="date"
                    value={tempAppointmentDate}
                    onChange={(e) => setTempAppointmentDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Custom Date Range */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500">Start Date</label>
                    <input
                      type="date"
                      value={tempStartDate}
                      onChange={(e) => setTempStartDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-slate-500">End Date</label>
                    <input
                      type="date"
                      value={tempEndDate}
                      min={tempStartDate || undefined}
                      onChange={(e) => setTempEndDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50 text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempPatientId('');
                    setTempDoctorId('');
                    setTempDepartmentId('');
                    setTempStatus('');
                    setTempAppointmentDate('');
                    setTempStartDate('');
                    setTempEndDate('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Reset Form
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilterModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdvPatientId(tempPatientId);
                      setAdvDoctorId(tempDoctorId);
                      setAdvDepartmentId(tempDepartmentId);
                      setAdvStatus(tempStatus);
                      setAdvAppointmentDate(tempAppointmentDate);
                      setCustomStartDate(tempStartDate);
                      setCustomEndDate(tempEndDate);
                      const hasFilters = !!(
                        tempPatientId ||
                        tempDoctorId ||
                        tempDepartmentId ||
                        tempStatus ||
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
                    Apply Filters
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
