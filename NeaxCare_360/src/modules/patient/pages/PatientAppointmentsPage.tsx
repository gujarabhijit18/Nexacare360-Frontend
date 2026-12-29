import { useState, useMemo, useRef, useEffect } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  CalendarPlus,
  Eye,
  RefreshCw,
  X,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
  Stethoscope,
  Loader2,
  Building2,
} from 'lucide-react';
import type { Appointment, AppointmentCategory, ConsultationType, Department, Doctor } from '../types';
import { toast } from '@/hooks/useToast';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  PatientPageHeader,
  EmptyState,
  SkeletonList,
  SuccessDialog,
  StatusBadge,
} from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import {
  getDoctorScheduleApi,
  listDepartmentsApi,
  listDoctorsApi,
  listPublicDoctorsApi,
} from '@/api/api';
import { patientCard, patientInput, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import {
  DEFAULT_OFFLINE_SLOTS,
  expandDoctorScheduleToSlots,
} from '@/components/appointments/appointmentSlotUtils';
import {
  cleanText,
  extractAssetErrorMessage,
  extractListItems,
  formatDoctorDisplay,
  sanitizeImageUrl,
} from '../services/patientPortalApi';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

type SlotStatus = 'idle' | 'available' | 'no_slots' | 'on_leave' | 'fully_booked';

const CONSULTATION_TYPES: ConsultationType[] = ['In-Person', 'Video', 'Follow-up'];

const FILTERS = [
  'All',
  'Upcoming',
  'Completed',
  'Cancelled',
  'Today',
  'This Month',
  'Last 3 Months',
  'Last 6 Months',
  'Custom Range',
];

const inputClass =
  'w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 text-neutral-900 disabled:opacity-50';
const labelClass = 'text-[9px] uppercase font-bold text-neutral-400';
const sectionClass = 'text-[9px] uppercase font-bold text-indigo-500 tracking-wider block';

function normalizeTimeStr(timeStr: string): string {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const modifier = match[4];
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
  if (modifier) {
    if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
    if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function convert24hTo12h(timeStr: string): string {
  if (!timeStr || typeof timeStr !== 'string') return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return '';
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return '';
  }
  const modifier = hours >= 12 ? 'PM' : 'AM';
  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)} ${modifier}`;
}

function convertTimeTo24h(timeStr: string): string {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return timeStr;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = match[3] ? parseInt(match[3], 10) : 0;
  const modifier = match[4];
  if (modifier && modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function formatDateString(dateObj: Date): string {
  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toDateOnly(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function monthsAgo(months: number): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return startOfDay(d);
}

function formatDoctorLabel(d: Doctor): string {
  const spec = d.specialization || 'Specialist';
  const feeText = d.fee > 0 ? ` · ₹${d.fee}` : '';
  return `${d.name} (${spec}${feeText})`;
}

export function PatientAppointmentsPage() {
  const {
    patient,
    hospitals,
    selectedHospital: portalHospital,
    departments: contextDepartments,
    doctors: contextDoctors,
    appointments,
    isLoading,
    isRefreshing,
    refreshPortalData,
    bookAppointment,
    cancelAppointment,
    rescheduleAppointment,
  } = usePatientPortal();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewAppt, setViewAppt] = useState<Appointment | null>(null);
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [cancelAppt, setCancelAppt] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]);
  const [rescheduleSlotStatus, setRescheduleSlotStatus] = useState<SlotStatus>('idle');
  const [rescheduleLoadingSlots, setRescheduleLoadingSlots] = useState(false);
  const rescheduleSlotFetchSeqRef = useRef(0);
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);

  // Dynamic departments, doctors, and live doctor schedule slots (aligned with main BookAppointmentModal)
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [apiDoctors, setApiDoctors] = useState<Doctor[]>([]);
  const [doctorAvailabilityMap, setDoctorAvailabilityMap] = useState<Record<string, string>>({});
  const [loadingBookingDirectory, setLoadingBookingDirectory] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotStatus, setSlotStatus] = useState<SlotStatus>('idle');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const slotFetchSeqRef = useRef(0);

  // Book form state
  const [hospitalId, setHospitalId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [appointmentCategory, setAppointmentCategory] = useState<AppointmentCategory>('OPD');
  const [appointmentType, setAppointmentType] = useState<ConsultationType>('In-Person');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [bookedAppt, setBookedAppt] = useState<Appointment | null>(null);

  // History filter state
  const [filter, setFilter] = useState('All');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const filterKey = `${filter}|${customFrom}|${customTo}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const todayStr = formatDateString(new Date());
  const defaultHospitalId = portalHospital?.id || hospitals[0]?.id || '';
  const activeHospitalId = hospitalId || defaultHospitalId;

  const departments = useMemo(() => {
    const byId = new Map<string, Department>();
    [...contextDepartments, ...apiDepartments].forEach((d) => {
      if (d.id && d.name && !byId.has(d.id)) {
        byId.set(d.id, d);
      }
    });
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [apiDepartments, contextDepartments]);

  const doctors = useMemo(() => {
    const byId = new Map<string, Doctor>();
    [...contextDoctors, ...apiDoctors].forEach((d) => {
      if (d.id && !byId.has(d.id)) {
        byId.set(d.id, d);
      }
    });
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [apiDoctors, contextDoctors]);

  const filteredDepts = useMemo(
    () => departments.filter((d) => !activeHospitalId || !d.hospitalId || String(d.hospitalId) === String(activeHospitalId)),
    [departments, activeHospitalId]
  );

  const doctorsForDept = useMemo(() => {
    if (!departmentId) return [];
    const selectedDepartment = departments.find((d) => d.id === departmentId);
    const deptNameLower = selectedDepartment?.name.trim().toLowerCase() ?? '';
    return doctors.filter((d) => {
      const avail = doctorAvailabilityMap[d.id];
      if (avail === 'on_leave') return false;
      if (d.hospitalId && activeHospitalId && String(d.hospitalId) !== String(activeHospitalId)) return false;
      if (d.departmentId === departmentId) return true;
      if (deptNameLower && d.specialization.trim().toLowerCase() === deptNameLower) return true;
      return false;
    });
  }, [doctors, departmentId, departments, activeHospitalId, doctorAvailabilityMap]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const selectedDept = departments.find((d) => d.id === departmentId);
  const selectedHospital =
    hospitals.find((h) => String(h.id) === String(activeHospitalId)) ?? portalHospital ?? hospitals[0] ?? null;

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!activeHospitalId && hospitals.length > 1) e.hospital = 'Please select a hospital';
    if (!departmentId) e.department = 'Please select a department';
    if (!doctorId) e.doctor = 'Please select a doctor';
    if (!date) e.date = 'Please select an appointment date';
    else if (date < todayStr) e.date = 'Please choose today or a future date';
    if (doctorId && date) {
      if (loadingSlots) e.slot = 'Loading available slots...';
      else if (slotStatus !== 'available') e.slot = 'No bookable time slot selected for this date';
      else if (!time) e.slot = 'Please select a time slot';
    }
    if (symptoms.trim().length < 5) e.symptoms = 'Please describe your symptoms (min 5 characters)';
    return e;
  }, [
    activeHospitalId,
    hospitals.length,
    departmentId,
    doctorId,
    date,
    todayStr,
    loadingSlots,
    slotStatus,
    time,
    symptoms,
  ]);

  const shouldShowError = (key: string) => (touched[key] || submitted) && Boolean(errors[key]);
  const markTouched = (key: string) => setTouched((prev) => ({ ...prev, [key]: true }));
  const fieldBorder = (key: string) =>
    shouldShowError(key)
      ? 'border-rose-400 focus:border-rose-500'
      : 'border-neutral-200 focus:border-indigo-500';

  const loadBookingDirectory = async (hospId: string) => {
    setLoadingBookingDirectory(true);
    try {
      const numHospId = Number(hospId) || undefined;
      const [deptsRes, docsRes] = await Promise.all([
        listDepartmentsApi({ page: 1, size: 20, hospital_id: numHospId }).catch(() => null),
        listPublicDoctorsApi({ hospital_id: numHospId })
          .then(async (pubRes) => {
            if (extractListItems(pubRes).length > 0) return pubRes;
            return listDoctorsApi({ page: 1, size: 20, hospital_id: numHospId }).catch(() => pubRes);
          })
          .catch(() => listDoctorsApi({ page: 1, size: 20, hospital_id: numHospId }).catch(() => null)),
      ]);

      const rawDepts = extractListItems(deptsRes);
      const parsedDepts: Department[] = rawDepts
        .map((d) => ({
          id: cleanText(d.department_id ?? d.id),
          name: cleanText(d.department_name ?? d.name),
          hospitalId: cleanText(d.hospital_id) || hospId,
        }))
        .filter((d) => Boolean(d.id && d.name));

      const rawDocs = extractListItems(docsRes);
      const availMap: Record<string, string> = {};
      const parsedDocs: Doctor[] = [];
      const synthDepts = [...parsedDepts];

      for (const raw of rawDocs) {
        if (raw.is_deleted) continue;
        const id = cleanText(raw.id ?? raw.doctor_id);
        if (!id) continue;
        const availStatus = cleanText(raw.availability_status).toLowerCase();
        if (availStatus) availMap[id] = availStatus;

        const rawName =
          cleanText(`${cleanText(raw.first_name)} ${cleanText(raw.last_name)}`) ||
          cleanText(raw.name ?? raw.full_name);
        const name = formatDoctorDisplay(rawName) || `Doctor #${id}`;
        const deptName = cleanText(raw.department ?? raw.department_name ?? raw.specialty) || 'General Medicine';
        let deptId = cleanText(raw.department_id);
        if (!deptId) {
          const matched = synthDepts.find((dp) => dp.name.toLowerCase() === deptName.toLowerCase());
          if (matched) {
            deptId = matched.id;
          } else {
            deptId = deptName;
            synthDepts.push({
              id: deptId,
              name: deptName,
              hospitalId: cleanText(raw.hospital_id ?? raw.hospitalId) || hospId,
            });
          }
        } else if (!synthDepts.some((dp) => dp.id === deptId)) {
          synthDepts.push({
            id: deptId,
            name: deptName,
            hospitalId: cleanText(raw.hospital_id ?? raw.hospitalId) || hospId,
          });
        }
        const slots = Array.isArray(raw.availability_slots)
          ? raw.availability_slots.map((s) => cleanText(s)).filter(Boolean)
          : [];

        parsedDocs.push({
          id,
          name,
          departmentId: deptId,
          hospitalId: cleanText(raw.hospital_id ?? raw.hospitalId) || hospId,
          photo: sanitizeImageUrl(raw.profile_image),
          specialization: cleanText(raw.specialization ?? raw.specialty ?? deptName) || 'Specialist',
          fee: Number(raw.consultation_fee ?? raw.fee ?? 0) || 0,
          availableSlots: slots,
        });
      }

      if (synthDepts.length > 0) {
        setApiDepartments(synthDepts);
      }

      if (parsedDocs.length > 0) {
        setApiDoctors(parsedDocs);
      }
      if (Object.keys(availMap).length > 0) {
        setDoctorAvailabilityMap((prev) => ({ ...prev, ...availMap }));
      }
    } finally {
      setLoadingBookingDirectory(false);
    }
  };

  const loadDoctorSlots = async (targetDocId: string, targetDate: string) => {
    if (!targetDocId || !targetDate) {
      setSlotStatus('idle');
      setAvailableSlots([]);
      return;
    }

    if (doctorAvailabilityMap[targetDocId] === 'on_leave') {
      setSlotStatus('on_leave');
      setAvailableSlots([]);
      return;
    }

    const seq = ++slotFetchSeqRef.current;
    setLoadingSlots(true);
    setSlotStatus('idle');
    setAvailableSlots([]);

    try {
      const res = await getDoctorScheduleApi(targetDocId).catch(() => null);
      if (seq !== slotFetchSeqRef.current) return;

      const scheduleRows = extractListItems(res);
      const dateObj = new Date(`${targetDate}T00:00:00`);
      const jsDay = dateObj.getDay();
      const apiDay0 = (jsDay + 6) % 7;
      const apiDay1 = jsDay === 0 ? 7 : jsDay;

      const dayRows = scheduleRows.filter((s) => {
        const dow = Number(s.day_of_week);
        return dow === apiDay0 || dow === apiDay1;
      });

      const rawSlots: string[] = [];
      const seen = new Set<string>();

      for (const slot of dayRows) {
        const startStr = cleanText(slot.start_time);
        const endStr = cleanText(slot.end_time);
        if (!startStr || !endStr) continue;

        const startParts = startStr.split(':');
        const endParts = endStr.split(':');
        const duration = Number(slot.slot_duration_minutes) || 30;
        let currentMin = parseInt(startParts[0], 10) * 60 + parseInt(startParts[1], 10);
        const endMin = parseInt(endParts[0], 10) * 60 + parseInt(endParts[1], 10);

        while (currentMin < endMin) {
          const h = Math.floor(currentMin / 60);
          const m = currentMin % 60;
          const time24 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
          const display = convert24hTo12h(time24);
          if (display) {
            const key = normalizeTimeStr(display);
            if (key && !seen.has(key)) {
              seen.add(key);
              rawSlots.push(display);
            }
          }
          currentMin += duration;
        }
      }

      const docObj = doctors.find((d) => d.id === targetDocId);
      if (rawSlots.length === 0 && docObj && docObj.availableSlots.length > 0) {
        for (const s of docObj.availableSlots) {
          const display = /am|pm/i.test(s) ? s : convert24hTo12h(s) || s;
          const key = normalizeTimeStr(display);
          if (key && !seen.has(key)) {
            seen.add(key);
            rawSlots.push(display);
          }
        }
      }

      rawSlots.sort((a, b) => normalizeTimeStr(a).localeCompare(normalizeTimeStr(b)));

      if (rawSlots.length === 0) {
        setSlotStatus('no_slots');
        setAvailableSlots([]);
        return;
      }

      const targetDocName = (docObj?.name ?? '').toLowerCase().replace(/^dr\.?\s*/i, '').trim();
      const freeSlots = rawSlots.filter((slot) => {
        const isBooked = appointments.some((appt) => {
          const apptDocName = appt.doctorName.toLowerCase().replace(/^dr\.?\s*/i, '').trim();
          const sameDoctor =
            String(appt.doctorId) === targetDocId ||
            (Boolean(targetDocName) && apptDocName.includes(targetDocName));
          return (
            sameDoctor &&
            appt.date === targetDate &&
            normalizeTimeStr(appt.time) === normalizeTimeStr(slot) &&
            appt.status !== 'Cancelled'
          );
        });
        return !isBooked;
      });

      const isToday = targetDate === todayStr;
      const now = new Date();
      const currentTime24h = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const finalSlots = isToday
        ? freeSlots.filter((slot) => normalizeTimeStr(slot) > currentTime24h)
        : freeSlots;

      if (finalSlots.length === 0) {
        setSlotStatus(isToday ? 'no_slots' : 'fully_booked');
        setAvailableSlots([]);
      } else {
        setSlotStatus('available');
        setAvailableSlots(finalSlots);
      }
    } finally {
      if (seq === slotFetchSeqRef.current) {
        setLoadingSlots(false);
      }
    }
  };

  const loadRescheduleSlots = async (appt: Appointment, targetDate: string) => {
    if (!targetDate || targetDate < todayStr) {
      setRescheduleSlotStatus('idle');
      setRescheduleSlots([]);
      return;
    }

    const resolvedDoc =
      doctors.find((d) => String(d.id) === String(appt.doctorId)) ??
      doctors.find((d) => d.name.toLowerCase() === appt.doctorName.toLowerCase());
    const targetDocId = String(appt.doctorId || resolvedDoc?.id || '');

    if (targetDocId && doctorAvailabilityMap[targetDocId] === 'on_leave') {
      setRescheduleSlotStatus('on_leave');
      setRescheduleSlots([]);
      return;
    }

    const seq = ++rescheduleSlotFetchSeqRef.current;
    setRescheduleLoadingSlots(true);
    setRescheduleSlotStatus('idle');
    setRescheduleSlots([]);

    try {
      const res = targetDocId ? await getDoctorScheduleApi(targetDocId).catch(() => null) : null;
      if (seq !== rescheduleSlotFetchSeqRef.current) return;

      const scheduleRows = extractListItems(res);
      let rawSlots = expandDoctorScheduleToSlots(scheduleRows, targetDate);

      if (rawSlots.length === 0 && resolvedDoc && resolvedDoc.availableSlots.length > 0) {
        const seen = new Set<string>();
        for (const s of resolvedDoc.availableSlots) {
          const display = /am|pm/i.test(s) ? s : convert24hTo12h(s) || s;
          const key = normalizeTimeStr(display);
          if (key && !seen.has(key)) {
            seen.add(key);
            rawSlots.push(display);
          }
        }
        rawSlots.sort((a, b) => normalizeTimeStr(a).localeCompare(normalizeTimeStr(b)));
      }

      if (rawSlots.length === 0) {
        rawSlots = [...DEFAULT_OFFLINE_SLOTS];
      }

      const targetDocName = appt.doctorName.toLowerCase().replace(/^dr\.?\s*/i, '').trim();
      const freeSlots = rawSlots.filter((slot) => {
        const isBooked = appointments.some((existing) => {
          if (String(existing.id) === String(appt.id)) return false;
          if (existing.status === 'Cancelled') return false;
          const existingDocName = existing.doctorName.toLowerCase().replace(/^dr\.?\s*/i, '').trim();
          const sameDoctor =
            (targetDocId && String(existing.doctorId) === targetDocId) ||
            (Boolean(targetDocName) && existingDocName.includes(targetDocName));
          return (
            sameDoctor &&
            existing.date === targetDate &&
            normalizeTimeStr(existing.time) === normalizeTimeStr(slot)
          );
        });
        return !isBooked;
      });

      const isToday = targetDate === todayStr;
      const now = new Date();
      const currentTime24h = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const finalSlots = isToday
        ? freeSlots.filter((slot) => normalizeTimeStr(slot) > currentTime24h)
        : freeSlots;

      if (finalSlots.length === 0) {
        setRescheduleSlotStatus(isToday ? 'no_slots' : 'fully_booked');
        setRescheduleSlots([]);
      } else {
        setRescheduleSlotStatus('available');
        setRescheduleSlots(finalSlots);
      }
    } finally {
      if (seq === rescheduleSlotFetchSeqRef.current) {
        setRescheduleLoadingSlots(false);
      }
    }
  };

  const openRescheduleModal = (appt: Appointment) => {
    const initialDate = appt.date && appt.date >= todayStr ? appt.date : todayStr;
    setRescheduleAppt(appt);
    setNewDate(initialDate);
    setNewTime('');
    void loadRescheduleSlots(appt, initialDate);
  };

  const handleOpenBooking = () => {
    setBookingError(null);
    const targetHospId = defaultHospitalId || portalHospital?.id || hospitals[0]?.id || '';
    if (targetHospId) {
      setHospitalId(targetHospId);
    }
    setDrawerOpen(true);
    void loadBookingDirectory(targetHospId);
  };

  useEffect(() => {
    if (!defaultHospitalId) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadBookingDirectory(defaultHospitalId);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [defaultHospitalId]);

  const resetForm = () => {
    slotFetchSeqRef.current += 1;
    setHospitalId(defaultHospitalId);
    setDepartmentId('');
    setDoctorId('');
    setAppointmentCategory('OPD');
    setAppointmentType('In-Person');
    setDate('');
    setTime('');
    setSymptoms('');
    setReason('');
    setTouched({});
    setSubmitted(false);
    setBookingError(null);
    setSlotStatus('idle');
    setAvailableSlots([]);
    setLoadingSlots(false);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    resetForm();
  };

  const handleDepartmentChange = (nextDeptId: string) => {
    setDepartmentId(nextDeptId);
    setDoctorId('');
    setTime('');
    setSlotStatus('idle');
    setAvailableSlots([]);
    markTouched('department');
  };

  const handleDoctorChange = (nextDocId: string) => {
    setDoctorId(nextDocId);
    setTime('');
    markTouched('doctor');
    void loadDoctorSlots(nextDocId, date);
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setTime('');
    markTouched('date');
    void loadDoctorSlots(doctorId, nextDate);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setBookingError(null);
    if (Object.keys(errors).length > 0 || isBookingSubmitting) return;

    const noteParts: string[] = [];
    if (appointmentCategory) noteParts.push(`Type: ${appointmentCategory}`);
    if (reason.trim()) noteParts.push(`Notes: ${reason.trim()}`);

    try {
      setIsBookingSubmitting(true);
      const appt = await bookAppointment({
        hospitalId: activeHospitalId,
        departmentId,
        doctorId,
        appointmentCategory,
        consultationType: appointmentType,
        appointmentType,
        date,
        time: convertTimeTo24h(time),
        symptoms: symptoms.trim(),
        reason: noteParts.join(' | '),
      });
      setBookedAppt(appt);
      setDrawerOpen(false);
      resetForm();
      setFilter('All');
      setSuccessOpen(true);
    } catch (err) {
      const errMsg = extractAssetErrorMessage(err, 'Failed to book appointment');
      setBookingError(errMsg);
      toast.error(errMsg);
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const handleFilterChange = (tab: string) => {
    setFilter(tab);
    if (tab !== 'Custom Range') {
      setCustomFrom('');
      setCustomTo('');
    }
  };

  const filteredHistory = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = today.slice(0, 7);
    const now = startOfDay(new Date());
    const threeMonthsAgo = monthsAgo(3);
    const sixMonthsAgo = monthsAgo(6);
    const fromDate = toDateOnly(customFrom);
    const toDate = toDateOnly(customTo);
    if (toDate) toDate.setHours(23, 59, 59, 999);

    return appointments.filter((a) => {
      const apptDate = toDateOnly(a.date);
      if (!apptDate) return false;

      if (filter === 'All') return true;
      if (filter === 'Upcoming') return a.status === 'Upcoming' || a.status === 'Today';
      if (filter === 'Completed') return a.status === 'Completed';
      if (filter === 'Cancelled') return a.status === 'Cancelled';
      if (filter === 'Today') return a.date === today || a.status === 'Today';
      if (filter === 'This Month') return a.date.startsWith(thisMonth);
      if (filter === 'Last 3 Months') return apptDate >= threeMonthsAgo && apptDate <= now;
      if (filter === 'Last 6 Months') return apptDate >= sixMonthsAgo && apptDate <= now;
      if (filter === 'Custom Range') {
        if (!fromDate && !toDate) return true;
        if (fromDate && apptDate < startOfDay(fromDate)) return false;
        if (toDate && apptDate > toDate) return false;
        return true;
      }
      return true;
    });
  }, [appointments, filter, customFrom, customTo]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedHistory = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, safePage, pageSize]);

  const summary = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return {
      total: appointments.length,
      today: appointments.filter((a) => a.date === today || a.status === 'Today').length,
      upcoming: appointments.filter((a) => a.status === 'Upcoming' || a.status === 'Today').length,
      completed: appointments.filter((a) => a.status === 'Completed').length,
      cancelled: appointments.filter((a) => a.status === 'Cancelled').length,
    };
  }, [appointments]);

  const nextAppointment = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return (
      [...appointments]
        .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
        .sort((a, b) => {
          if (a.date === today && b.date !== today) return -1;
          if (b.date === today && a.date !== today) return 1;
          return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
        })[0] ?? null
    );
  }, [appointments]);

  if (isLoading) return <SkeletonList count={4} />;

  const summaryCards = [
    {
      key: 'All',
      label: 'Total',
      value: summary.total,
      hint: 'All appointments',
      icon: Calendar,
      accent: 'bg-neutral-50 text-neutral-600 border-neutral-200',
    },
    {
      key: 'Today',
      label: 'Today',
      value: summary.today,
      hint: 'Scheduled today',
      icon: CalendarClock,
      accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      key: 'Upcoming',
      label: 'Upcoming',
      value: summary.upcoming,
      hint: 'Including today',
      icon: CalendarCheck,
      accent: 'bg-blue-50 text-blue-600 border-blue-100',
    },
    {
      key: 'Completed',
      label: 'Completed',
      value: summary.completed,
      hint: 'Past visits',
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      key: 'Cancelled',
      label: 'Cancelled',
      value: summary.cancelled,
      hint: 'Cancelled visits',
      icon: XCircle,
      accent: 'bg-rose-50 text-rose-600 border-rose-100',
    },
  ] as const;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="My Appointments"
        subtitle="Manage scheduled consultations, view visit history & book new appointments"
        badge="Appointments & Bookings"
        action={
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              type="button"
              onClick={handleOpenBooking}
              className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 gap-2 rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20"
            >
              <CalendarPlus size={15} />
              Book New Appointment
            </Button>
          </div>
        }
      />

      {/* Summary stats */}
      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {summaryCards.map(({ key, label, value, hint, icon: Icon, accent }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleFilterChange(key)}
              className={`${patientCard} p-4 sm:p-5 text-left transition-all duration-200 hover:shadow-md cursor-pointer group ${active
                ? 'ring-2 ring-indigo-500/40 border-indigo-400 bg-indigo-50/30'
                : 'hover:border-slate-300'
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{label}</p>
                  <p className="mt-1 text-2xl font-black text-slate-900 tracking-tight">{value}</p>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">{hint}</p>
                </div>
                <div className={`h-10 w-10 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${accent}`}>
                  <Icon size={18} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Next appointment highlight */}
      {nextAppointment && (
        <div className={`${patientCard} p-5 sm:p-6 bg-indigo-50/40 border-indigo-200/90 shadow-xs`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                  Next Scheduled Visit
                </span>
                <StatusBadge status={nextAppointment.status} />
                <span className="text-[11px] font-mono text-slate-400 bg-white px-2 py-0.5 rounded-md border border-slate-200">#{nextAppointment.id}</span>
              </div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">{nextAppointment.doctorName}</h3>
              <p className="text-xs text-indigo-600 font-bold mt-0.5 flex items-center gap-1.5">
                <Stethoscope size={13} />
                {nextAppointment.department}
                <span className="text-slate-300">•</span>
                <span className="text-slate-600 font-medium">{nextAppointment.consultationType}</span>
              </p>
              <div className="flex flex-wrap gap-2.5 mt-3 text-xs text-slate-700 font-medium">
                <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                  <Calendar size={13} className="text-indigo-600" />
                  {nextAppointment.date}
                </span>
                <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                  <Clock size={13} className="text-indigo-600" />
                  {nextAppointment.time}
                </span>
                <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200/80 shadow-2xs">
                  <MapPin size={13} className="text-slate-400" />
                  {nextAppointment.hospital}
                </span>
                {typeof nextAppointment.fee === 'number' && (
                  <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-xl border border-emerald-200 font-bold">
                    Fee: ₹{nextAppointment.fee}
                  </span>
                )}
              </div>
              {nextAppointment.symptoms && (
                <p className="text-xs text-slate-600 mt-2.5 bg-white/70 p-2.5 rounded-xl border border-slate-200/60 line-clamp-2">
                  <strong className="text-slate-800">Reported Symptoms:</strong> {nextAppointment.symptoms}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 self-start lg:self-center">
              <Button
                variant="outline"
                size="sm"
                className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl h-9 px-3"
                onClick={() => setViewAppt(nextAppointment)}
              >
                <Eye size={13} className="mr-1" /> View Details
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl h-9 px-3"
                onClick={() => openRescheduleModal(nextAppointment)}
              >
                <RefreshCw size={13} className="mr-1" /> Reschedule
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Appointment list */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div>
            <p className="text-sm font-bold text-slate-900">
              {filteredHistory.length > 0 ? (
                <>
                  Showing {Math.min((safePage - 1) * pageSize + 1, filteredHistory.length)}–{Math.min(safePage * pageSize, filteredHistory.length)} of {filteredHistory.length} appointment
                  {filteredHistory.length === 1 ? '' : 's'}
                </>
              ) : (
                <>Showing 0 of {summary.total} appointment{summary.total === 1 ? '' : 's'}</>
              )}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Filtered by: <span className="font-semibold text-slate-700">{filter}</span>
              {filter === 'Custom Range' && (customFrom || customTo)
                ? ` · ${customFrom || '…'} to ${customTo || '…'}`
                : ''}
            </p>
          </div>
          <div className="w-full sm:w-56">
            <label htmlFor="appt-filter" className="sr-only">
              Filter appointments
            </label>
            <select
              id="appt-filter"
              value={filter}
              onChange={(e) => handleFilterChange(e.target.value)}
              className={patientSelect}
              aria-label="Filter appointments"
            >
              {FILTERS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filter === 'Custom Range' && (
          <div className={`${patientCard} p-4 border-slate-200/80 shadow-xs`}>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Custom date range
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="appt-from" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  From
                </label>
                <input
                  id="appt-from"
                  type="date"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className={patientInput}
                />
              </div>
              <div>
                <label htmlFor="appt-to" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  To
                </label>
                <input
                  id="appt-to"
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className={patientInput}
                />
              </div>
            </div>
            {(customFrom || customTo) && (
              <button
                type="button"
                onClick={() => {
                  setCustomFrom('');
                  setCustomTo('');
                }}
                className="mt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Clear date filters
              </button>
            )}
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <EmptyState
            title="No appointments found"
            message={
              filter === 'Custom Range' && (customFrom || customTo)
                ? 'No appointments found in the selected date range.'
                : 'No appointments match your current filter.'
            }
            actionLabel="Book Appointment"
            onAction={handleOpenBooking}
          />
        ) : (
          <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
            <div className={patientTableWrap}>
              <table className="w-full min-w-[1000px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80">
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 w-14">
                      #
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      ID
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Doctor & Department
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Hospital
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Schedule
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Type
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Fee
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Status
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedHistory.map((appt, index) => {
                    const canModify = appt.status === 'Upcoming' || appt.status === 'Today';
                    return (
                      <tr
                        key={appt.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-400 whitespace-nowrap">
                          {(safePage - 1) * pageSize + index + 1}
                        </td>
                        <td className="px-4 py-3.5 text-[11px] font-mono text-slate-500 whitespace-nowrap">
                          #{appt.id}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="text-sm font-bold text-slate-900">{appt.doctorName}</p>
                          <p className="text-xs text-indigo-600 font-medium">{appt.department}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 min-w-[160px]" title={appt.hospital}>
                          {appt.hospital}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                          <span className="font-bold text-slate-900">{appt.date}</span>
                          <span className="text-slate-300 mx-1.5">•</span>
                          <span className="font-medium text-slate-600">{appt.time}</span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap font-medium">
                          {appt.consultationType}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-bold text-slate-800 whitespace-nowrap">
                          {typeof appt.fee === 'number' ? `₹${appt.fee}` : '—'}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge status={appt.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {canModify ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 border-neutral-200 bg-white text-xs px-2.5"
                                  onClick={() => openRescheduleModal(appt)}
                                >
                                  <RefreshCw size={12} className="mr-1" /> Reschedule
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="h-8 text-xs px-2.5"
                                  onClick={() => setCancelAppt(appt)}
                                >
                                  <X size={12} className="mr-1" /> Cancel
                                </Button>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredHistory.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        )}
      </section>

      {/* View dialog */}
      <Dialog open={Boolean(viewAppt)} onOpenChange={(open) => !open && setViewAppt(null)}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">{viewAppt?.id}</DialogTitle>
          </DialogHeader>
          {viewAppt && (
            <div className="space-y-2 text-sm text-neutral-700">
              <p>
                <strong>Doctor:</strong> {viewAppt.doctorName}
              </p>
              <p>
                <strong>Department:</strong> {viewAppt.department}
              </p>
              <p>
                <strong>Hospital:</strong> {viewAppt.hospital}
              </p>
              <p>
                <strong>Date:</strong> {viewAppt.date} at {viewAppt.time}
              </p>
              <p>
                <strong>Status:</strong> {viewAppt.status}
              </p>
              <p>
                <strong>Consultation:</strong> {viewAppt.consultationType}
              </p>
              <p>
                <strong>Fee:</strong>{' '}
                {typeof viewAppt.fee === 'number' ? `Rs. ${viewAppt.fee}` : '—'}
              </p>
              <p>
                <strong>Symptoms:</strong> {viewAppt.symptoms || '—'}
              </p>
              <p>
                <strong>Notes:</strong> <ExpandableText text={viewAppt.notes || '—'} maxLength={100} />
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reschedule dialog */}
      <Dialog
        open={Boolean(rescheduleAppt)}
        onOpenChange={(open) => {
          if (!open) {
            rescheduleSlotFetchSeqRef.current += 1;
            setRescheduleAppt(null);
            setRescheduleSlots([]);
            setRescheduleSlotStatus('idle');
            setRescheduleLoadingSlots(false);
          }
        }}
      >
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">Reschedule Appointment</DialogTitle>
          </DialogHeader>
          {rescheduleAppt && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Doctor
                </p>
                <p className="text-sm font-bold text-slate-900">{rescheduleAppt.doctorName}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  {rescheduleAppt.department && (
                    <span className="text-indigo-600 font-medium">{rescheduleAppt.department}</span>
                  )}
                  <span className="text-slate-300">•</span>
                  <span>
                    Current: <strong className="text-slate-800">{rescheduleAppt.date}</strong> at{' '}
                    <strong className="text-slate-800">{rescheduleAppt.time}</strong>
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  New Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  min={todayStr}
                  max="9999-12-31"
                  value={newDate}
                  disabled={isActionSubmitting}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (val) {
                      const parts = val.split('-');
                      if (parts.length === 3 && parts[0].length > 4) {
                        val = `${parts[0].slice(0, 4)}-${parts[1]}-${parts[2]}`;
                      }
                    }
                    setNewDate(val);
                    setNewTime('');
                    void loadRescheduleSlots(rescheduleAppt, val);
                  }}
                  className={patientInput}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Time Slot <span className="text-rose-500">*</span>
                </label>
                {!newDate ? (
                  <p className="text-xs text-slate-400 italic py-1">
                    Select a date to view available slots.
                  </p>
                ) : rescheduleLoadingSlots ? (
                  <div className="flex items-center gap-2 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    <span className="text-xs text-slate-500">Loading available time slots...</span>
                  </div>
                ) : rescheduleSlotStatus === 'available' ? (
                  <select
                    value={newTime}
                    disabled={isActionSubmitting}
                    onChange={(e) => setNewTime(e.target.value)}
                    className={`${patientSelect} font-mono`}
                  >
                    <option value="">Select time slot</option>
                    {rescheduleSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-xs text-amber-700 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      {rescheduleSlotStatus === 'on_leave'
                        ? 'Selected doctor is currently on leave. Please choose another date.'
                        : rescheduleSlotStatus === 'fully_booked'
                          ? 'All slots for this date are booked. Please choose another date.'
                          : 'No slots available for this date. Please select a different date.'}
                    </p>
                    <select
                      disabled
                      value=""
                      className={`${patientSelect} bg-neutral-100 text-neutral-400 cursor-not-allowed`}
                    >
                      <option value="">No slots available</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="border-neutral-200"
                  disabled={isActionSubmitting}
                  onClick={() => setRescheduleAppt(null)}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  disabled={
                    isActionSubmitting ||
                    rescheduleLoadingSlots ||
                    rescheduleSlotStatus !== 'available' ||
                    !newDate ||
                    !newTime
                  }
                  onClick={async () => {
                    if (!rescheduleAppt || isActionSubmitting || !newDate || !newTime) return;
                    try {
                      setIsActionSubmitting(true);
                      await rescheduleAppointment(
                        rescheduleAppt.id,
                        newDate,
                        convertTimeTo24h(newTime)
                      );
                      setRescheduleAppt(null);
                    } catch (err) {
                      toast.error(extractAssetErrorMessage(err, 'Failed to reschedule appointment'));
                    } finally {
                      setIsActionSubmitting(false);
                    }
                  }}
                >
                  {isActionSubmitting ? 'Rescheduling...' : 'Confirm Reschedule'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Cancel dialog */}
      <Dialog open={Boolean(cancelAppt)} onOpenChange={(open) => !open && setCancelAppt(null)}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">Cancel Appointment?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-neutral-500">
            Are you sure you want to cancel this appointment
            {cancelAppt ? ` (${cancelAppt.id})` : ''}?
          </p>
          <div className="flex gap-2 mt-4">
            <Button
              variant="outline"
              className="border-neutral-200"
              onClick={() => setCancelAppt(null)}
            >
              Keep
            </Button>
            <Button
              variant="destructive"
              disabled={isActionSubmitting}
              onClick={async () => {
                if (!cancelAppt || isActionSubmitting) return;
                try {
                  setIsActionSubmitting(true);
                  await cancelAppointment(cancelAppt.id);
                  setCancelAppt(null);
                } catch (err) {
                  toast.error(extractAssetErrorMessage(err, 'Failed to cancel appointment'));
                } finally {
                  setIsActionSubmitting(false);
                }
              }}
            >
              {isActionSubmitting ? 'Cancelling...' : 'Cancel Appointment'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Right-side book form drawer */}
      <Sheet
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) handleCloseDrawer();
          else setDrawerOpen(true);
        }}
      >
        <SheetContent side="right" className="patient-portal-scope w-full sm:max-w-xl p-0 flex flex-col bg-white text-slate-900 border-l border-slate-200">
          <SheetHeader>
            <SheetTitle>Book Appointment</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody className="flex flex-col gap-0">
            <form onSubmit={handleSubmit} className="space-y-5 text-left pb-4">
              {/* Patient Information */}
              <div className="space-y-3">
                <span className={sectionClass}>Patient Information</span>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass}>
                      Patient Name <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Registered Patient
                    </span>
                  </div>
                  <input
                    type="text"
                    value={patient.fullName}
                    disabled
                    className={`${inputClass} bg-neutral-100 cursor-not-allowed`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass}>
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={patient.phone || '—'}
                      disabled
                      className={`${inputClass} bg-neutral-100 cursor-not-allowed font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>
                      Age <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={patient.age || ''}
                      disabled
                      className={`${inputClass} bg-neutral-100 cursor-not-allowed`}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-3">
                    {(['Male', 'Female', 'Other'] as const).map((g) => (
                      <span
                        key={g}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${patient.gender.toLowerCase() === g.toLowerCase()
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                          }`}
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                </div>

                {hospitals.length > 1 ? (
                  <div className="space-y-1">
                    <label className={labelClass}>
                      Hospital <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={activeHospitalId}
                      disabled={isBookingSubmitting}
                      onChange={(e) => {
                        setHospitalId(e.target.value);
                        setDepartmentId('');
                        setDoctorId('');
                        setTime('');
                        setSlotStatus('idle');
                        setAvailableSlots([]);
                        markTouched('hospital');
                      }}
                      onBlur={() => markTouched('hospital')}
                      className={`${inputClass} ${fieldBorder('hospital')}`}
                    >
                      <option value="">Select hospital</option>
                      {hospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                          {h.city ? ` — ${h.city}` : ''}
                        </option>
                      ))}
                    </select>
                    {shouldShowError('hospital') && (
                      <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.hospital}</p>
                    )}
                  </div>
                ) : (
                  selectedHospital?.name && (
                    <div className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-xs text-indigo-800">
                      <Building2 size={14} className="text-indigo-600 shrink-0" />
                      <span className="font-semibold truncate">{selectedHospital.name}</span>
                    </div>
                  )
                )}
              </div>

              {/* Medical Information */}
              <div className="space-y-3">
                <span className={sectionClass}>Medical Information</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Symptoms <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={symptoms}
                    disabled={isBookingSubmitting}
                    onChange={(e) => setSymptoms(e.target.value)}
                    onBlur={() => markTouched('symptoms')}
                    placeholder="Describe your symptoms or reason for visit..."
                    className={`w-full border rounded-xl p-3 text-xs focus:outline-none bg-neutral-50 text-neutral-900 resize-none disabled:opacity-50 ${fieldBorder('symptoms')}`}
                  />
                  {shouldShowError('symptoms') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.symptoms}</p>
                  )}
                </div>
              </div>

              {/* Doctor Selection */}
              <div className="space-y-3">
                <span className={sectionClass}>Doctor Selection</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={departmentId}
                    disabled={isBookingSubmitting}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    onBlur={() => markTouched('department')}
                    className={`${inputClass} ${fieldBorder('department')}`}
                  >
                    <option value="">Select department</option>
                    {filteredDepts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {shouldShowError('department') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.department}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass}>
                      Doctor <span className="text-red-500">*</span>
                    </label>
                    {departmentId && !loadingBookingDirectory && doctorsForDept.length > 0 && (
                      <span className="text-[9px] font-medium text-neutral-400 whitespace-nowrap">
                        {doctorsForDept.length} {doctorsForDept.length === 1 ? 'doctor' : 'doctors'} available
                      </span>
                    )}
                  </div>
                  {!departmentId ? (
                    <p className="text-[10px] text-neutral-400 italic py-2">
                      Select a department to view available doctors.
                    </p>
                  ) : loadingBookingDirectory && doctorsForDept.length === 0 ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-neutral-500">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      Loading doctors...
                    </div>
                  ) : doctorsForDept.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-medium">
                      No doctors available in this department. Please choose another.
                    </div>
                  ) : (
                    <select
                      value={doctorId}
                      disabled={isBookingSubmitting}
                      onChange={(e) => handleDoctorChange(e.target.value)}
                      onBlur={() => markTouched('doctor')}
                      className={`${inputClass} ${fieldBorder('doctor')}`}
                    >
                      <option value="">Select a doctor</option>
                      {doctorsForDept.map((d) => (
                        <option key={d.id} value={d.id}>
                          {formatDoctorLabel(d)}
                        </option>
                      ))}
                    </select>
                  )}
                  {shouldShowError('doctor') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.doctor}</p>
                  )}
                </div>
              </div>

              {/* Appointment Date & Time Slot */}
              <div className="space-y-3">
                <span className={sectionClass}>Scheduling</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Appointment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    max="9999-12-31"
                    value={date}
                    disabled={isBookingSubmitting}
                    onChange={(e) => {
                      let val = e.target.value;
                      if (val) {
                        const parts = val.split('-');
                        if (parts.length === 3 && parts[0].length > 4) {
                          val = `${parts[0].slice(0, 4)}-${parts[1]}-${parts[2]}`;
                        }
                      }
                      handleDateChange(val);
                    }}
                    onBlur={() => markTouched('date')}
                    className={`${inputClass} ${fieldBorder('date')}`}
                  />
                  {shouldShowError('date') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.date}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className={labelClass}>
                    Time Slot <span className="text-red-500">*</span>
                  </label>
                  {!doctorId || !date ? (
                    <p className="text-[10px] text-neutral-400 italic">
                      Select a doctor and date to view available slots.
                    </p>
                  ) : loadingSlots ? (
                    <div className="flex items-center gap-2 py-3">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      <span className="text-xs text-neutral-500">Loading available time slots...</span>
                    </div>
                  ) : slotStatus === 'available' ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {availableSlots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            disabled={isBookingSubmitting}
                            onClick={() => {
                              setTime(slot);
                              markTouched('slot');
                            }}
                            className={`px-3 py-2 rounded-xl border text-xs font-bold font-mono transition-all disabled:opacity-50 ${time === slot
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                              : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-indigo-300'
                              }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      {slotStatus === 'on_leave'
                        ? 'Selected doctor is currently on leave. Please choose another doctor or date.'
                        : slotStatus === 'fully_booked'
                          ? 'All slots for this date are booked. Please choose another date.'
                          : 'No slots available for this date. Please select a different date.'}
                    </p>
                  )}
                  {shouldShowError('slot') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.slot}</p>
                  )}
                </div>
              </div>

              {/* Optional Fields */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider block">
                  Optional
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass}>Appointment Type</label>
                    <select
                      value={appointmentCategory}
                      disabled={isBookingSubmitting}
                      onChange={(e) => setAppointmentCategory(e.target.value as AppointmentCategory)}
                      className={inputClass}
                    >
                      <option value="OPD">OPD</option>
                      <option value="IPD">IPD</option>
                      <option value="Emergency">Emergency</option>
                      <option value="Follow-up">Follow-up</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>Consultation Type</label>
                    <select
                      value={appointmentType}
                      disabled={isBookingSubmitting}
                      onChange={(e) => setAppointmentType(e.target.value as ConsultationType)}
                      className={inputClass}
                    >
                      {CONSULTATION_TYPES.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Patient Notes</label>
                  <textarea
                    rows={2}
                    value={reason}
                    disabled={isBookingSubmitting}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Additional notes (optional)"
                    className="w-full border border-neutral-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 text-neutral-900 resize-none disabled:opacity-50"
                  />
                </div>
              </div>

              {selectedDoctor && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1.5 text-xs text-neutral-700">
                  <p className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider">
                    Summary
                  </p>
                  <p>
                    <strong>Doctor:</strong> {selectedDoctor.name}
                  </p>
                  <p>
                    <strong>Hospital:</strong> {selectedHospital?.name ?? '—'}
                  </p>
                  <p>
                    <strong>Department:</strong> {selectedDept?.name ?? '—'}
                  </p>
                  <p>
                    <strong>Date / Time:</strong> {date || '—'} {time ? `· ${time}` : ''}
                  </p>
                  <p>
                    <strong>Fee:</strong> {selectedDoctor.fee > 0 ? `₹${selectedDoctor.fee}` : 'Standard consultation fee'}
                  </p>
                </div>
              )}

              {bookingError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                >
                  {bookingError}
                </div>
              )}

              <div className="flex gap-2 pt-2 sticky bottom-0 bg-white pb-1">
                <button
                  type="submit"
                  disabled={isBookingSubmitting}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-50 transition-all font-bold text-xs text-white cursor-pointer"
                >
                  {isBookingSubmitting ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Booking...
                    </>
                  ) : (
                    'Book Appointment'
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  disabled={isBookingSubmitting}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <SuccessDialog open={successOpen} onClose={() => setSuccessOpen(false)} appointment={bookedAppt} />
    </ResponsiveLayout>
  );
}
