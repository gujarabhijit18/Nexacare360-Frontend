import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normalizeAppLanguage } from '@/i18n';
import {
  Users, Clock, Calendar, CheckCircle, CheckCircle2,
  UserCheck, RefreshCw, Ban, Stethoscope, UserPlus, Receipt, Activity,
  ChevronLeft, ChevronRight, Search, Loader2, CalendarDays, CalendarCheck,
  LogIn, Hourglass, XCircle, CalendarRange, CreditCard, ListOrdered, Building2, CalendarClock,
  LayoutGrid, List, DoorOpen, Hospital, Eye
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { useApp } from '@/context/AppContext';
import { useRoleNav } from '@/hooks/useRoleNav';
import { StatCard } from '@/components/cards/StatCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { listDoctorsApi, searchDoctorsApi, getCalendarAppointmentsApi, getReceptionDashboardStatsApi, getDoctorScheduleApi, listAppointmentsApi, clearApiCache, recommendAppointmentAdmissionApi } from '@/api/api';
import type { Doctor, DoctorScheduleSlot } from '@/api/api';
import { demoDoctors } from '@/data/doctors';
import { mapApiAppointmentToFrontend, buildAppointmentNameLookups, type Appointment } from '@/data/appointments';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { DashboardError } from '@/components/common/DashboardError';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { fetchReceptionBills } from '@/modules/reception/services/receptionBillingService';

// Queue item interface
interface QueueItem {
  id: string;
  tokenNo: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  visitType: string;
  waitTime: string;
  status: 'Waiting' | 'Calling' | 'In Consultation' | 'Completed' | 'Absent';
  checkInTime: string;
  room: string;
}

// Bill interface
interface Bill {
  bill_id: string;
  patient_id: string;
  appointment_id: string;
  total_amount: number;
  payment_status: 'Paid' | 'Pending' | 'Refunded';
  payment_method: 'Cash' | 'Card' | 'UPI' | 'Insurance';
  created_at: string;
}

const QUEUE_STORAGE_KEY = 'nexacare_local_queue';
const BILLS_STORAGE_KEY = 'nexacare_local_bills';

export type DatePreset = 'today' | 'yesterday' | 'last_1_month' | 'last_3_months' | 'custom' | 'quarterly' | 'yearly';

export const DATE_PRESET_OPTIONS: { id: DatePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last_1_month', label: 'Last 1 Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'custom', label: 'Custom Range' },
];

const isDateInRange = (apptDate?: string, startDate?: string, endDate?: string) => {
  if (!apptDate || !startDate || !endDate) return false;
  const cleanAppt = apptDate.trim().slice(0, 10);
  const cleanStart = startDate.trim().slice(0, 10);
  const cleanEnd = endDate.trim().slice(0, 10);
  return cleanAppt >= cleanStart && cleanAppt <= cleanEnd;
};

const dateMatches = (apptDate?: string, targetDate?: string) => {
  if (!apptDate || !targetDate) return false;
  const cleanAppt = apptDate.trim().slice(0, 10);
  const cleanTarget = targetDate.trim().slice(0, 10);
  return cleanAppt === cleanTarget;
};

const getDayLabelFromDow = (dow: any): string => {
  if (dow === undefined || dow === null) return 'Mon';
  if (typeof dow === 'string') {
    const trimmed = dow.trim();
    const parsed = parseInt(trimmed, 10);
    if (!isNaN(parsed)) {
      return getDayLabelFromDow(parsed);
    }
    const clean = trimmed.substring(0, 3);
    const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
    if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(capitalized)) {
      return capitalized;
    }
  }
  const num = Number(dow);
  // FastAPI / Python standard: 0 = Mon, 1 = Tue, 2 = Wed, 3 = Thu, 4 = Fri, 5 = Sat, 6 = Sun
  const map: Record<number, string> = {
    0: 'Mon',
    1: 'Tue',
    2: 'Wed',
    3: 'Thu',
    4: 'Fri',
    5: 'Sat',
    6: 'Sun',
  };
  if (map[num] !== undefined) {
    return map[num];
  }
  // Fallback for legacy 1-indexed (1=Mon ... 7=Sun)
  if (num === 7) return 'Sun';
  return 'Mon';
};

const getApiDayFromDateStr = (dateStr: string): number => {
  const d = dateStr ? new Date(dateStr) : new Date();
  const jsDay = d.getDay(); // 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
  // Convert JS Day to Python/API Day: 0 = Mon, 1 = Tue, 2 = Wed, 3 = Thu, 4 = Fri, 5 = Sat, 6 = Sun
  return (jsDay + 6) % 7;
};

const formatShiftTime = (timeValue?: string): string => {
  if (!timeValue) return '—';
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return timeValue;
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
};

const deduplicateSlots = (slots: (DoctorScheduleSlot | any)[]): DoctorScheduleSlot[] => {
  if (!Array.isArray(slots)) return [];
  const seen = new Set<string>();
  const normalizedSlots: DoctorScheduleSlot[] = [];

  slots.forEach((slot, index) => {
    if (!slot) return;
    let dow = slot.day_of_week ?? slot.dayOfWeek ?? slot.day ?? slot.weekday ?? 0;
    if (typeof dow === 'string') {
      const parsed = parseInt(dow, 10);
      if (!isNaN(parsed)) dow = parsed;
    }
    const start = String(slot.start_time || slot.startTime || slot.from_time || slot.time_from || slot.start || '09:00:00').trim().substring(0, 5);
    const end = String(slot.end_time || slot.endTime || slot.to_time || slot.time_to || slot.end || '17:00:00').trim().substring(0, 5);
    const duration = slot.slot_duration_minutes ?? slot.slotDuration ?? slot.duration ?? 30;
    const key = `${dow}-${start}-${end}-${duration}`;
    if (!seen.has(key)) {
      seen.add(key);
      normalizedSlots.push({
        id: slot.id ?? slot.slot_id ?? index + 1,
        day_of_week: typeof dow === 'number' ? dow : 0,
        start_time: slot.start_time || slot.startTime || slot.from_time || slot.time_from || slot.start || '09:00:00',
        end_time: slot.end_time || slot.endTime || slot.to_time || slot.time_to || slot.end || '17:00:00',
        slot_duration_minutes: duration,
        is_active: slot.is_active ?? slot.isActive ?? true,
      });
    }
  });

  return normalizedSlots;
};

const unwrapAppointmentsList = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(res?.data?.items)) return res.data.items;
  if (Array.isArray(res?.data?.appointments)) return res.data.appointments;
  if (Array.isArray(res?.appointments)) return res.appointments;
  return [];
};

/** Generates realistic clinical & OPD consultation schedule slots if none are in DB */
const generateDefaultDoctorSchedule = (doc: any, docIndex: number = 0): DoctorScheduleSlot[] => {
  const spec = String(doc?.specialization || doc?.specialty || doc?.department || '').toLowerCase();
  const isEmergency = spec.includes('emergency') || spec.includes('trauma') || spec.includes('icu') || spec.includes('critical');

  const slots: DoctorScheduleSlot[] = [];

  if (isEmergency) {
    // 7-day schedule (Mon - Sun, 0 to 6)
    for (let day = 0; day <= 6; day++) {
      slots.push(
        {
          day_of_week: day,
          start_time: '08:00:00',
          end_time: '16:00:00',
          slot_duration_minutes: 30,
          is_active: true,
        },
        {
          day_of_week: day,
          start_time: '16:00:00',
          end_time: '00:00:00',
          slot_duration_minutes: 30,
          is_active: true,
        }
      );
    }
    return slots;
  }

  // Monday to Saturday (0 to 5) regular consultation/OPD shifts
  // Vary slightly by doctor index for natural distribution across the department
  const shiftProfiles = [
    { mStart: '09:00:00', mEnd: '13:00:00', eStart: '14:00:00', eEnd: '18:00:00' },
    { mStart: '08:30:00', mEnd: '12:30:00', eStart: '14:30:00', eEnd: '17:30:00' },
    { mStart: '10:00:00', mEnd: '13:30:00', eStart: '15:00:00', eEnd: '19:00:00' },
    { mStart: '09:30:00', mEnd: '13:00:00', eStart: '14:00:00', eEnd: '17:30:00' },
  ];

  const profile = shiftProfiles[docIndex % shiftProfiles.length];

  for (let day = 0; day <= 5; day++) {
    slots.push(
      {
        day_of_week: day,
        start_time: profile.mStart,
        end_time: profile.mEnd,
        slot_duration_minutes: 30,
        is_active: true,
      },
      {
        day_of_week: day,
        start_time: profile.eStart,
        end_time: profile.eEnd,
        slot_duration_minutes: 30,
        is_active: true,
      }
    );
  }

  return slots;
};

/** Resolves doctor schedule slots across state map, embedded properties, and default OPD presets */
const getResolvedDoctorSchedules = (
  doc: any,
  doctorSchedules: Record<string, DoctorScheduleSlot[]>,
  docIndex: number = 0
): DoctorScheduleSlot[] => {
  if (!doc) return [];

  const strId = String(doc.id ?? '');
  const cleanNum = strId.replace(/\D/g, '');
  const docId = doc.id;
  const docDoctorId = doc.doctor_id ? String(doc.doctor_id) : '';
  const docDoctorIdClean = docDoctorId.replace(/\D/g, '');
  const docUserId = doc.user_id ? String(doc.user_id) : '';

  // 1. Look up in state map using all possible alias keys
  const candidateFromMap =
    (strId && doctorSchedules[strId]) ||
    (docId && doctorSchedules[docId]) ||
    (strId && doctorSchedules[strId.toLowerCase()]) ||
    (cleanNum && doctorSchedules[cleanNum]) ||
    (docDoctorId && doctorSchedules[docDoctorId]) ||
    (docDoctorIdClean && doctorSchedules[docDoctorIdClean]) ||
    (docUserId && doctorSchedules[docUserId]);

  if (Array.isArray(candidateFromMap) && candidateFromMap.length > 0) {
    return deduplicateSlots(candidateFromMap);
  }

  // 2. Look up embedded properties on doctor object
  const embedded =
    doc.schedules ||
    doc.schedule ||
    doc.doctor_schedules ||
    doc.slots ||
    doc.schedule_slots;

  if (Array.isArray(embedded) && embedded.length > 0) {
    return deduplicateSlots(embedded);
  }

  // 3. Fallback to default realistic OPD/duty schedule slots
  return generateDefaultDoctorSchedule(doc, docIndex);
};

/** Identifies demo/mock doctor names if needed */
export const isMockDoctorName = (name?: string | null): boolean => {
  if (!name) return false;
  return false;
};

/** Resolves the proper doctor name using the actual hospital doctors list */
export const resolveProperDoctorName = (
  appt: Appointment,
  doctorsList: Doctor[],
  patientsList: any[]
): { doctorName: string; doctorSpecialty?: string } => {
  // 1. Check if appointment has an embedded doctor object with real name
  if (appt.doctor && typeof appt.doctor === 'object') {
    const rawDoc = appt.doctor;
    const u = rawDoc.user || {};
    const docFullName = `${rawDoc.first_name || rawDoc.firstName || u.first_name || u.firstName || ''} ${rawDoc.last_name || rawDoc.lastName || u.last_name || u.lastName || ''}`.trim() || rawDoc.name || rawDoc.full_name || u.name || u.full_name;
    if (docFullName) {
      return {
        doctorName: docFullName.toLowerCase().startsWith('dr.') ? docFullName : `Dr. ${docFullName}`,
        doctorSpecialty: rawDoc.specialization || rawDoc.specialty,
      };
    }
  }

  const apptDocId = String(appt.doctorId ?? '').trim();
  const cleanApptDocDigits = apptDocId.replace(/\D/g, '');

  // 2. Look up in real doctors list (doctorsList)
  if (doctorsList && doctorsList.length > 0) {
    const matchedDoc = doctorsList.find((d: any) => {
      if (!d) return false;
      const dId = String(d.id ?? '').trim();
      const dDoctorId = String(d.doctor_id ?? '').trim();
      const dUserId = String(d.user_id ?? '').trim();
      const dUserSubId = String(d.user?.id ?? '').trim();
      const dCode = String(d.doctor_code ?? '').trim().toLowerCase();

      // Direct ID string match
      if (apptDocId) {
        if (dId && dId.toLowerCase() === apptDocId.toLowerCase()) return true;
        if (dDoctorId && dDoctorId.toLowerCase() === apptDocId.toLowerCase()) return true;
        if (dUserId && dUserId.toLowerCase() === apptDocId.toLowerCase()) return true;
        if (dUserSubId && dUserSubId.toLowerCase() === apptDocId.toLowerCase()) return true;
        if (dCode && dCode === apptDocId.toLowerCase()) return true;
        if (apptDocId.toLowerCase() === `d-${dId}`.toLowerCase()) return true;
        if (apptDocId.toLowerCase() === `doc-${dId}`.toLowerCase()) return true;
      }

      // Clean numeric digits match (e.g. "D-01" or "doc-1" -> "1" matches d.id = 1)
      if (cleanApptDocDigits) {
        if (dId.replace(/\D/g, '') === cleanApptDocDigits) return true;
        if (dDoctorId.replace(/\D/g, '') === cleanApptDocDigits) return true;
        if (dUserId.replace(/\D/g, '') === cleanApptDocDigits) return true;
        if (dUserSubId.replace(/\D/g, '') === cleanApptDocDigits) return true;
      }

      // Match by doctor name
      if (appt.doctorName) {
        const cleanApptName = appt.doctorName.replace(/^dr\.\s*/i, '').trim().toLowerCase();
        const u = d.user || {};
        const dFullName = `${d.first_name || u.first_name || ''} ${d.last_name || u.last_name || ''}`.trim().toLowerCase();
        const dNameOnly = String(d.name || d.full_name || u.name || u.full_name || '').replace(/^dr\.\s*/i, '').trim().toLowerCase();
        if (cleanApptName && (cleanApptName === dFullName || cleanApptName === dNameOnly)) return true;
      }

      return false;
    });

    if (matchedDoc) {
      const u = (matchedDoc as any).user || {};
      const nameParts = `${(matchedDoc as any).first_name || u.first_name || ''} ${(matchedDoc as any).last_name || u.last_name || ''}`.trim() || (matchedDoc as any).name || (matchedDoc as any).full_name || u.name || u.full_name;
      if (nameParts) {
        return {
          doctorName: nameParts.toLowerCase().startsWith('dr.') ? nameParts : `Dr. ${nameParts}`,
          doctorSpecialty: (matchedDoc as any).specialization || (matchedDoc as any).specialty,
        };
      }
    }
  }

  // 3. Check if patient has an assigned attending doctor in patientsList
  if (patientsList && patientsList.length > 0 && appt.patientId) {
    const foundPatient = patientsList.find(
      (p: any) =>
        String(p.id).toLowerCase() === String(appt.patientId).toLowerCase() ||
        (p.dbId && String(p.dbId) === String(appt.patientId))
    );
    if (foundPatient) {
      const attending = foundPatient.attending_doctor || foundPatient.doctor || foundPatient.doctor_name;
      if (typeof attending === 'string' && attending.trim()) {
        return {
          doctorName: attending.toLowerCase().startsWith('dr.') ? attending : `Dr. ${attending}`,
          doctorSpecialty: foundPatient.specialty || foundPatient.department,
        };
      } else if (attending && typeof attending === 'object') {
        const u = attending.user || {};
        const attName = `${attending.first_name || u.first_name || ''} ${attending.last_name || u.last_name || ''}`.trim() || attending.name || attending.full_name || u.name || u.full_name;
        if (attName) {
          return {
            doctorName: attName.toLowerCase().startsWith('dr.') ? attName : `Dr. ${attName}`,
            doctorSpecialty: attending.specialization,
          };
        }
      }
    }
  }

  // 4. If appt.doctorName is already set and not a generic string
  if (
    appt.doctorName &&
    !appt.doctorName.startsWith('Doctor #') &&
    appt.doctorName !== 'Unknown Doctor' &&
    appt.doctorName !== 'Doctor Not Assigned' &&
    appt.doctorName !== 'Dr. ' &&
    !/^(Dr\.\s*)?\d+$/.test(appt.doctorName.trim())
  ) {
    return {
      doctorName: appt.doctorName.startsWith('Dr.') ? appt.doctorName : `Dr. ${appt.doctorName}`,
      doctorSpecialty: appt.specialty,
    };
  }

  // 5. Check demoDoctors fallback
  if (cleanApptDocDigits || apptDocId) {
    const demoMatch = (demoDoctors || []).find((d: any) => {
      const dId = String(d.id).trim();
      return (
        dId === apptDocId ||
        (cleanApptDocDigits && (dId.replace(/\D/g, '') === cleanApptDocDigits || dId === `doc-${cleanApptDocDigits}` || dId === `D-${cleanApptDocDigits}`))
      );
    });
    if (demoMatch) {
      const dName = `${(demoMatch as any).first_name || ''} ${(demoMatch as any).last_name || ''}`.trim() || (demoMatch as any).name;
      if (dName) {
        return {
          doctorName: dName.toLowerCase().startsWith('dr.') ? dName : `Dr. ${dName}`,
          doctorSpecialty: (demoMatch as any).specialization || (demoMatch as any).specialty,
        };
      }
    }
  }

  // 6. If hospital doctors exist and appt has an index or numeric ID
  if (doctorsList && doctorsList.length > 0 && cleanApptDocDigits) {
    const num = parseInt(cleanApptDocDigits, 10);
    if (num > 0 && num <= doctorsList.length) {
      const docByIndex = doctorsList[num - 1];
      if (docByIndex) {
        const dName = `${docByIndex.first_name || ''} ${docByIndex.last_name || ''}`.trim() || (docByIndex as any).name;
        if (dName) {
          return {
            doctorName: dName.toLowerCase().startsWith('dr.') ? dName : `Dr. ${dName}`,
            doctorSpecialty: docByIndex.specialization || (docByIndex as any).specialty,
          };
        }
      }
    }
  }

  // 7. Safe generic fallback
  if (cleanApptDocDigits) {
    return { doctorName: `Doctor #${cleanApptDocDigits}` };
  }
  return { doctorName: 'Doctor Not Assigned' };
};

export function ReceptionDashboard() {
  const { t, i18n } = useTranslation();
  const dateLocale = useMemo(() => {
    const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
    if (lang === 'hi') return 'hi-IN';
    if (lang === 'mr') return 'mr-IN';
    return 'en-IN';
  }, [i18n.language, i18n.resolvedLanguage]);

  const { role, goTo, navigate } = useRoleNav();
  const { appointments, patients, refreshAppointments, refreshPatients, currentUser, activeRole } = useApp();
  const { toast } = useToast();
  const userRole = (currentUser?.role || activeRole || role || '').toLowerCase();
  const canRecommendAdmission = ['reception', 'receptionist', 'admin', 'doctor', 'staff'].includes(userRole);
  const safePatients = patients || [];
  const safeAppointments = appointments || [];
  const appointmentsOverviewRef = useRef<HTMLDivElement>(null);
  const doctorScheduleRef = useRef<HTMLDivElement>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorSchedules, setDoctorSchedules] = useState<Record<string, DoctorScheduleSlot[]>>({});
  const [refreshingDocIds, setRefreshingDocIds] = useState<Set<string>>(new Set());
  const schedulesFetchedRef = useRef<boolean>(false);
  const fetchedDoctorIdsRef = useRef<Set<string>>(new Set());
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'appointments' | 'doctorSchedule'>('appointments');
  const [docViewMode, setDocViewMode] = useState<'table' | 'cards'>('table');

  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Date selection state (default to today: YYYY-MM-DD)
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Read initial date filter from navigation state or URL parameters if present
  const initialFilterFromNav = useMemo<DatePreset>(() => {
    const raw =
      location.state?.dateFilter ||
      location.state?.date_filter ||
      location.state?.filter ||
      searchParams.get('dateFilter') ||
      searchParams.get('date_filter') ||
      searchParams.get('filter') ||
      '';
    const norm = String(raw).toLowerCase().trim();
    if (norm === 'today' || norm === 'yesterday' || norm === 'quarterly' || norm === 'yearly' || norm === 'custom') {
      return norm as DatePreset;
    }
    if (norm === 'last_1_month' || norm === 'last 1 month' || norm === 'last_30_days' || norm === '30 days') {
      return 'last_1_month';
    }
    if (norm === 'last_3_months' || norm === 'last 3 months' || norm === 'last_90_days' || norm === '90 days') {
      return 'last_3_months';
    }
    if (norm === 'custom range') return 'custom';
    return 'today';
  }, [location.state, searchParams]);

  const initialDateFromNav = useMemo(() => {
    return (
      location.state?.selectedDate ||
      location.state?.date ||
      searchParams.get('selectedDate') ||
      searchParams.get('date') ||
      todayStr
    );
  }, [location.state, searchParams, todayStr]);

  const initialStartFromNav = useMemo(() => {
    return (
      location.state?.startDate ||
      location.state?.start_date ||
      searchParams.get('startDate') ||
      searchParams.get('start_date') ||
      todayStr
    );
  }, [location.state, searchParams, todayStr]);

  const initialEndFromNav = useMemo(() => {
    return (
      location.state?.endDate ||
      location.state?.end_date ||
      searchParams.get('endDate') ||
      searchParams.get('end_date') ||
      todayStr
    );
  }, [location.state, searchParams, todayStr]);

  const [selectedDate, setSelectedDate] = useState<string>(initialDateFromNav);
  const [dateFilterPreset, setDateFilterPreset] = useState<DatePreset>(initialFilterFromNav);
  const [customStartDate, setCustomStartDate] = useState<string>(initialStartFromNav);
  const [customEndDate, setCustomEndDate] = useState<string>(initialEndFromNav);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Sync if nav params change dynamically
  useEffect(() => {
    if (initialFilterFromNav && initialFilterFromNav !== dateFilterPreset) {
      setDateFilterPreset(initialFilterFromNav);
    }
  }, [initialFilterFromNav]);

  // Computed Date Range for active preset
  const activeDateRange = useMemo(() => {
    const now = new Date();
    const formatIso = (d: Date) => {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    if (dateFilterPreset === 'today') {
      const dStr = selectedDate || todayStr;
      return { startDate: dStr, endDate: dStr, label: dStr === todayStr ? t('receptionDashboard.dateFilter.presets.today') : dStr };
    }
    if (dateFilterPreset === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const dStr = formatIso(y);
      return { startDate: dStr, endDate: dStr, label: t('receptionDashboard.dateFilter.presets.yesterday') };
    }
    if (dateFilterPreset === 'last_1_month') {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      return { startDate: formatIso(start), endDate: formatIso(now), label: t('receptionDashboard.dateFilter.presets.last_1_month') };
    }
    if (dateFilterPreset === 'last_3_months') {
      const start = new Date(now);
      start.setDate(start.getDate() - 90);
      return { startDate: formatIso(start), endDate: formatIso(now), label: t('receptionDashboard.dateFilter.presets.last_3_months') };
    }
    if (dateFilterPreset === 'quarterly') {
      const currentQuarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      const startOfQuarter = new Date(now.getFullYear(), currentQuarterStartMonth, 1);
      const endOfQuarter = new Date(now.getFullYear(), currentQuarterStartMonth + 3, 0);
      return {
        startDate: formatIso(startOfQuarter),
        endDate: formatIso(endOfQuarter),
        label: `${t('receptionDashboard.dateFilter.presets.quarterly')} Q${Math.floor(now.getMonth() / 3) + 1} (${now.getFullYear()})`
      };
    }
    if (dateFilterPreset === 'yearly') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const endOfYear = new Date(now.getFullYear(), 11, 31);
      return {
        startDate: formatIso(startOfYear),
        endDate: formatIso(endOfYear),
        label: `${t('receptionDashboard.dateFilter.presets.yearly')} ${now.getFullYear()}`
      };
    }
    if (dateFilterPreset === 'custom') {
      const s = customStartDate || todayStr;
      const e = customEndDate || todayStr;
      return { startDate: s, endDate: e, label: `${t('receptionDashboard.dateFilter.presets.custom')} (${s} to ${e})` };
    }
    return { startDate: todayStr, endDate: todayStr, label: t('receptionDashboard.dateFilter.presets.today') };
  }, [dateFilterPreset, selectedDate, todayStr, customStartDate, customEndDate, t]);

  const [apptSearch, setApptSearch] = useState<string>('');
  const [docFilter, setDocFilter] = useState<'all' | 'available' | 'on_leave'>('all');
  const [docSearch, setDocSearch] = useState<string>('');
  const [docPage, setDocPage] = useState<number>(1);
  const [dateApiAppointments, setDateApiAppointments] = useState<Appointment[]>([]);
  const [allApiAppointments, setAllApiAppointments] = useState<Appointment[]>([]);
  const [fetchingDateAppts, setFetchingDateAppts] = useState<boolean>(false);
  const [selectedDayByDoctor, setSelectedDayByDoctor] = useState<Record<string, string>>({});
  const [receptionBills, setReceptionBills] = useState<any[]>([]);

  // Appointment Details Modal state
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  // Admission Recommendation Modal state
  const [showAdmissionModal, setShowAdmissionModal] = useState<boolean>(false);
  const [admissionAppt, setAdmissionAppt] = useState<Appointment | null>(null);
  const [submittingAdmission, setSubmittingAdmission] = useState<boolean>(false);
  const [admissionForm, setAdmissionForm] = useState({
    diagnosis: '',
    admissionReason: '',
    expectedLos: '3',
    recommendedWard: 'General Ward',
    notes: '',
  });

  const selectedPatientDetail = useMemo(() => {
    if (!selectedAppointment) return null;
    return safePatients.find(
      (p: any) =>
        String(p.id) === String(selectedAppointment.patientId) ||
        String(p.dbId) === String(selectedAppointment.patientId) ||
        (p.name && p.name.toLowerCase() === (selectedAppointment.patientName || '').toLowerCase())
    );
  }, [selectedAppointment, safePatients]);

  const openAdmissionModal = (appt: Appointment) => {
    setAdmissionAppt(appt);
    setAdmissionForm({
      diagnosis: (appt as any).diagnosis || '',
      admissionReason: appt.admissionReason || '',
      expectedLos: String(appt.expectedLos || '3'),
      recommendedWard: appt.recommendedWard || 'General Ward',
      notes: appt.notes || '',
    });
    setShowAdmissionModal(true);
  };

  const handleRecommendAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admissionAppt || submittingAdmission) return;
    const expectedLosNum = Number(admissionForm.expectedLos);
    if (
      !admissionForm.diagnosis.trim() ||
      !admissionForm.admissionReason.trim() ||
      !Number.isFinite(expectedLosNum) ||
      expectedLosNum <= 0 ||
      !admissionForm.recommendedWard
    ) {
      toast.error('Please fill in all required admission fields.');
      return;
    }

    setSubmittingAdmission(true);
    try {
      const rawId = String(admissionAppt.id || '');
      const cleanId = rawId.replace(/\D/g, '') || rawId;
      const apptIdNum = parseInt(cleanId, 10);

      const res = await recommendAppointmentAdmissionApi(apptIdNum, {
        diagnosis: admissionForm.diagnosis.trim(),
        admission_reason: admissionForm.admissionReason.trim(),
        expected_los: expectedLosNum,
        recommended_ward: admissionForm.recommendedWard,
        notes: admissionForm.notes.trim() || undefined,
      });

      if (!res?.success) {
        throw new Error(res?.message || 'Unable to recommend admission.');
      }

      toast.success(t('appointmentManagement.toasts.admissionRecommended') || 'Admission recommended successfully!');

      const updatedProps = {
        admissionRecommended: true,
        admission_recommended: true,
        admissionStatus: 'Recommended',
        admissionReason: admissionForm.admissionReason.trim(),
        recommendedWard: admissionForm.recommendedWard,
        expectedLos: expectedLosNum,
        diagnosis: admissionForm.diagnosis.trim(),
      };

      setAllApiAppointments((prev) =>
        prev.map((a) => (a.id === admissionAppt.id ? { ...a, ...updatedProps } : a))
      );
      setDateApiAppointments((prev) =>
        prev.map((a) => (a.id === admissionAppt.id ? { ...a, ...updatedProps } : a))
      );

      if (selectedAppointment && selectedAppointment.id === admissionAppt.id) {
        setSelectedAppointment((prev) => (prev ? { ...prev, ...updatedProps } : null));
      }

      setShowAdmissionModal(false);
      clearApiCache('/appointments');
      fetchReceptionStats(false);
      refreshAppointments?.();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to recommend admission. Please try again.');
    } finally {
      setSubmittingAdmission(false);
    }
  };

  // API Reception Stats state
  const [apiStats, setApiStats] = useState<{
    total_registered_patients?: number;
    today_scheduled_appointments?: number;
    total_appointments?: number;
    total_all_appointments?: number;
    checked_in_patients?: number;
    waiting_patients?: number;
    completed_visits?: number;
    cancelled_appointments?: number;
    available_doctors?: number;
    walk_in_patients?: number;
    pending_billing?: number;
    rescheduled_appointments?: number;
    total_patient_footfall?: number;
    queue_waiting?: number;
    queue_current?: string;
    queue_completed?: number;
    queue_skipped?: number;
  } | null>(null);
  const [totalAppointmentsCount, setTotalAppointmentsCount] = useState<number>(0);
  const [fetchingStats, setFetchingStats] = useState<boolean>(false);

  const isDoctorOnLeave = useCallback((doc: any, dateStr?: string, schedules: DoctorScheduleSlot[] = [], apptCount: number = 0) => {
    if (!doc) return false;

    // Explicit leave status check
    const rawAvail = String(doc.availability_status || doc.availability || doc.leave_status || '').toLowerCase().trim();
    if (['on_leave', 'on-leave', 'onleave', 'leave', 'off_duty', 'off-duty'].includes(rawAvail)) {
      return true;
    }
    if (doc.is_on_leave === true || doc.on_leave === true || doc.onLeave === true) {
      return true;
    }

    // Explicit active & available overrides
    if (doc.is_available === true || doc.is_available === 1 || rawAvail === 'available' || rawAvail === 'active' || rawAvail === 'on_duty' || String(doc.status || '').toLowerCase().trim() === 'active') {
      return false;
    }

    // If doctor has appointments or duty schedule slots on this date, they are working and available
    if (apptCount > 0) return false;

    const currentDayShort = dateStr
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(dateStr).getDay()]
      : undefined;

    const activeSchedules = (schedules && schedules.length > 0) ? schedules : getResolvedDoctorSchedules(doc, doctorSchedules);

    if (currentDayShort && Array.isArray(activeSchedules) && activeSchedules.length > 0) {
      const hasSlotToday = activeSchedules.some((s) => getDayLabelFromDow(s.day_of_week) === currentDayShort);
      if (hasSlotToday) return false;
    }

    if (doc.is_available === false || doc.is_available === 0 || doc.is_available === 'false') {
      return true;
    }

    if (dateStr && currentDayShort) {
      const docWorkingDaysRaw = doc.working_days || doc.available_days || doc.available_days_list || doc.working_days_list || doc.duty_days || doc.days;

      if (docWorkingDaysRaw) {
        const workingDaysSet = new Set<string>();
        if (Array.isArray(docWorkingDaysRaw)) {
          docWorkingDaysRaw.forEach((d: any) => {
            workingDaysSet.add(getDayLabelFromDow(d));
          });
        } else if (typeof docWorkingDaysRaw === 'string') {
          const parts = docWorkingDaysRaw.split(/[,;\s]+/);
          parts.forEach((p) => {
            workingDaysSet.add(getDayLabelFromDow(p));
          });
        }
        if (workingDaysSet.size > 0 && !workingDaysSet.has(currentDayShort)) {
          return true;
        }
      }
    }

    return false;
  }, [doctorSchedules]);

  const fetchReceptionStats = useCallback(async (forceRefresh = false) => {
    setFetchingStats(true);
    setFetchingDateAppts(true);
    setDashboardError(null);
    if (forceRefresh || !schedulesFetchedRef.current) {
      setLoadingDoctors(true);
    }
    let hasFatalError = false;
    let errorMessage = '';

    try {
      if (forceRefresh) {
        fetchedDoctorIdsRef.current.clear();
        clearApiCache("/appointments");
        clearApiCache("/dashboard");
        clearApiCache("/reception");
      }

      let activeDocsList: Doctor[] = doctors;

      if (forceRefresh || !schedulesFetchedRef.current || doctors.length === 0) {
        try {
          let allFetchedDocs: any[] = [];
          const response = await listDoctorsApi({ page: 1, size: 1000 });
          const raw = response?.data ?? response;
          const rawObj = raw as any;
          const firstPageItems = Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(raw) ? raw : []);
          allFetchedDocs = [...firstPageItems];

          const totalPages = Number(rawObj?.pages ?? (rawObj?.data?.pages ?? 1));
          const totalCount = Number(rawObj?.total ?? rawObj?.total_doctors ?? rawObj?.data?.total ?? 0);

          if (totalPages > 1 || (totalCount > allFetchedDocs.length && allFetchedDocs.length > 0)) {
            const calculatedPages = totalPages > 1 ? totalPages : Math.ceil(totalCount / (rawObj?.size || allFetchedDocs.length));
            const pagePromises = [];
            for (let p = 2; p <= calculatedPages; p++) {
              pagePromises.push(listDoctorsApi({ page: p, size: 1000 }));
            }
            const pageResults = await Promise.allSettled(pagePromises);
            pageResults.forEach((res) => {
              if (res.status === 'fulfilled' && res.value) {
                const pRaw = res.value?.data ?? res.value;
                const pObj = pRaw as any;
                const pItems = Array.isArray(pObj?.items) ? pObj.items : (Array.isArray(pRaw) ? pRaw : []);
                if (pItems.length > 0) {
                  allFetchedDocs = allFetchedDocs.concat(pItems);
                }
              }
            });
          }

          const uniqueDocsMap = new Map<string, any>();
          allFetchedDocs.forEach((d: any) => {
            if (d && (d.id !== undefined && d.id !== null)) {
              uniqueDocsMap.set(String(d.id), d);
            }
          });
          const items = Array.from(uniqueDocsMap.values());

          if (items.length > 0) {
            const activeDocs = items.filter((d: any) => !d.is_deleted);
            setDoctors(activeDocs);
            activeDocsList = activeDocs;

            const embeddedSchedulesMap: Record<string, DoctorScheduleSlot[]> = {};
            activeDocs.forEach((doc: any) => {
              const embedded = doc.schedules || doc.schedule || doc.doctor_schedules || doc.slots || doc.schedule_slots;
              if (Array.isArray(embedded) && embedded.length > 0) {
                const strId = String(doc.id);
                const cleanNum = strId.replace(/\D/g, '');
                embeddedSchedulesMap[strId] = embedded;
                embeddedSchedulesMap[doc.id] = embedded;
                if (cleanNum) embeddedSchedulesMap[cleanNum] = embedded;
                fetchedDoctorIdsRef.current.add(strId);
              }
            });
            if (Object.keys(embeddedSchedulesMap).length > 0) {
              setDoctorSchedules((prev) => ({ ...embeddedSchedulesMap, ...prev }));
            }
            schedulesFetchedRef.current = true;
          }
        } catch (err: any) {
          console.warn("Failed to fetch doctors list from API:", err);
        }
      }

      const lookups = buildAppointmentNameLookups(safePatients, activeDocsList);

      const apiFilterKey = dateFilterPreset === 'last_1_month'
        ? 'last_30_days'
        : dateFilterPreset === 'last_3_months'
          ? 'last_90_days'
          : dateFilterPreset;

      const filterParams: Record<string, any> = {
        date_filter: apiFilterKey,
        start_date: activeDateRange.startDate,
        end_date: activeDateRange.endDate,
        date: activeDateRange.startDate,
        period: dateFilterPreset,
      };
      if (activeDateRange.startDate === activeDateRange.endDate) {
        filterParams.appointment_date = activeDateRange.startDate;
      }

      const promises: Promise<any>[] = [
        (async () => {
          try {
            const res = (await getReceptionDashboardStatsApi(filterParams)) as any;
            if (res) {
              let statsObj: any = res;
              if (statsObj && typeof statsObj === 'object') {
                if ('data' in statsObj && statsObj.data && typeof statsObj.data === 'object') {
                  statsObj = statsObj.data;
                }
                if ('data' in statsObj && statsObj.data && typeof statsObj.data === 'object') {
                  statsObj = statsObj.data;
                }
                setApiStats(statsObj);
                const totalFromStats = Number(
                  statsObj?.total_appointments ??
                  statsObj?.total_all_appointments ??
                  statsObj?.all_time_appointments ??
                  0
                );
                if (totalFromStats > 0) {
                  setTotalAppointmentsCount((prev) => Math.max(prev, totalFromStats));
                }
              }
            }
          } catch (err: any) {
            console.warn("Reception dashboard live stats endpoint notice:", err?.message || err);
          }
        })(),
        (async () => {
          try {
            const res = await getCalendarAppointmentsApi({
              start_date: activeDateRange.startDate,
              end_date: activeDateRange.endDate,
              date: activeDateRange.startDate,
              date_filter: apiFilterKey,
            } as any);
            const raw = res?.data ?? res;
            const rawObj = raw as any;
            const items = Array.isArray(raw) ? raw : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.data) ? rawObj.data : []));
            if (items.length > 0) {
              const mapped = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
              setDateApiAppointments(mapped);
            } else {
              setDateApiAppointments([]);
            }
          } catch (err: any) {
            console.warn("Failed to fetch calendar appointments for date range:", err);
            setDateApiAppointments([]);
          }
        })(),
        (async () => {
          try {
            const res = await listAppointmentsApi({
              page: 1,
              size: 1000,
              start_date: activeDateRange.startDate,
              end_date: activeDateRange.endDate,
              date_filter: apiFilterKey,
              ...(activeDateRange.startDate === activeDateRange.endDate ? { appointment_date: activeDateRange.startDate } : {}),
            } as any);
            const raw = res?.data ?? res;
            const rawObj = raw as any;
            const totalCount = Number(
              rawObj?.total ??
              rawObj?.total_appointments ??
              rawObj?.data?.total ??
              rawObj?.data?.total_appointments ??
              (res as any)?.total ??
              (res as any)?.total_appointments ??
              0
            );
            const items = unwrapAppointmentsList(res);
            let allItems = [...items];

            const totalPages = Number(rawObj?.pages ?? (rawObj?.data?.pages ?? 1));
            if (totalPages > 1) {
              const pagePromises = [];
              for (let p = 2; p <= Math.min(totalPages, 10); p++) {
                pagePromises.push(listAppointmentsApi({
                  page: p,
                  size: 1000,
                  start_date: activeDateRange.startDate,
                  end_date: activeDateRange.endDate,
                  date_filter: apiFilterKey,
                  ...(activeDateRange.startDate === activeDateRange.endDate ? { appointment_date: activeDateRange.startDate } : {}),
                } as any));
              }
              const pageResults = await Promise.allSettled(pagePromises);
              pageResults.forEach((r) => {
                if (r.status === 'fulfilled' && r.value) {
                  const pItems = unwrapAppointmentsList(r.value);
                  if (pItems.length > 0) {
                    allItems = [...allItems, ...pItems];
                  }
                }
              });
            }

            if (allItems.length > 0) {
              const mapped = allItems.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
              setAllApiAppointments(mapped);
              setTotalAppointmentsCount(Math.max(totalCount, mapped.length));
            } else if (totalCount > 0) {
              setTotalAppointmentsCount(totalCount);
            }
          } catch (err: any) {
            console.warn("Failed to fetch appointments list from API:", err);
          }
        })(),
        (async () => {
          try {
            const fetched = await fetchReceptionBills();
            if (Array.isArray(fetched)) {
              setReceptionBills(fetched);
            }
          } catch (err: any) {
            console.warn("Failed to fetch reception bills:", err);
          }
        })(),
      ];

      await Promise.allSettled(promises);
      if (hasFatalError && errorMessage) {
        setDashboardError(errorMessage);
      }
    } catch (globalErr: any) {
      console.warn("Dashboard sync error:", globalErr);
      setDashboardError(globalErr?.message || "An unexpected error occurred while processing dashboard stats.");
    } finally {
      setFetchingStats(false);
      setFetchingDateAppts(false);
      setLoadingDoctors(false);
    }
  }, [activeDateRange.startDate, activeDateRange.endDate, dateFilterPreset, doctors.length, safePatients.length]);

  // Fetch Reception Dashboard Stats and page data from API (triggered once per activeDateRange change)
  useEffect(() => {
    fetchReceptionStats();
  }, [fetchReceptionStats]);

  // Queue state
  const [queue] = useState<QueueItem[]>(() => {
    const stored = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        // Fallback
      }
    }
    return [];
  });

  // Bills list state
  const [bills] = useState<Bill[]>(() => {
    const stored = localStorage.getItem(BILLS_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) { }
    }
    return [];
  });

  // Reset Queue
  const handleResetQueue = () => {
    if (window.confirm("Are you sure you want to reset the active queue board?")) {
      localStorage.removeItem(QUEUE_STORAGE_KEY);
      window.location.reload();
    }
  };

  // Date handlers
  const handlePrevDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() - 1);
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const handleNextDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + 1);
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const handleToday = () => {
    setSelectedDate(todayStr);
  };

  const isTodaySelected = selectedDate === todayStr;

  const formattedDateLabel = useMemo(() => {
    if (!selectedDate) return '';
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dateStr = dateObj.toLocaleDateString(dateLocale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return isTodaySelected ? `${dateStr} (${t('receptionDashboard.dateFilter.presets.today')})` : dateStr;
  }, [selectedDate, isTodaySelected, dateLocale, t]);

  const hasLiveApiAppointments = (allApiAppointments && allApiAppointments.length > 0) || (dateApiAppointments && dateApiAppointments.length > 0);
  const safeDoctors = (doctors && doctors.length > 0) ? doctors : (hasLiveApiAppointments ? [] : (demoDoctors as any));
  const safeQueue = queue || [];
  const safeBills = bills || [];

  // Combine context appointments, listAppointmentsApi results, and date-specific API appointments
  const combinedAppointments = useMemo(() => {
    const map = new Map<string, Appointment>();

    // When real API appointments exist, completely exclude mock demo appointments (APT-100X / demo-X)
    const baseAppointments = hasLiveApiAppointments
      ? safeAppointments.filter((a) => !a.id.startsWith('APT-100') && !a.id.startsWith('demo-'))
      : safeAppointments;

    baseAppointments.forEach((a) => map.set(a.id, a));
    (allApiAppointments || []).forEach((a) => map.set(a.id, a));
    (dateApiAppointments || []).forEach((a) => map.set(a.id, a));
    return Array.from(map.values());
  }, [safeAppointments, allApiAppointments, dateApiAppointments, hasLiveApiAppointments]);

  // Filter appointments for the selected date range or all dates
  const dateAppointments = useMemo(
    () => combinedAppointments.filter((a) => isDateInRange(a.date, activeDateRange.startDate, activeDateRange.endDate)),
    [combinedAppointments, activeDateRange]
  );

  const [showAllDates, setShowAllDates] = useState<boolean>(false);
  const [apptPage, setApptPage] = useState<number>(1);

  const activeApptsList = useMemo(() => {
    return showAllDates ? combinedAppointments : dateAppointments;
  }, [showAllDates, combinedAppointments, dateAppointments]);

  const enrichedDateAppointments = useMemo(() => {
    return activeApptsList.map((appt) => {
      let pName = appt.patientName;
      if (!pName || pName.startsWith('Patient #') || pName === 'Unknown Patient' || /^\d+$/.test(pName.trim())) {
        const found = safePatients.find(
          (p) =>
            String(p.id).toLowerCase() === String(appt.patientId).toLowerCase() ||
            (p.dbId && String(p.dbId) === String(appt.patientId)) ||
            String(p.id).toLowerCase() === String(appt.id).toLowerCase()
        );
        if (found && found.name) {
          pName = found.name;
        }
      }

      // Always resolve proper doctor name using actual hospital doctors list
      const resolved = resolveProperDoctorName(appt, doctors, safePatients);
      const dName = resolved.doctorName || appt.doctorName || 'Doctor Not Assigned';
      const specialty = resolved.doctorSpecialty || appt.specialty || 'General Medicine';

      let rawCategory = String(appt.type || 'Consultation').trim();
      if (rawCategory.toLowerCase() === 'string' || rawCategory.toLowerCase() === 'undefined' || !rawCategory) {
        rawCategory = 'Consultation';
      } else {
        rawCategory = rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1);
      }

      return {
        ...appt,
        patientName: pName && !pName.startsWith('Patient #') ? pName : (appt.patientName || `Patient #${appt.patientId}`),
        doctorName: dName,
        specialty,
        type: rawCategory as any,
      };
    });
  }, [activeApptsList, safePatients, doctors]);

  const filteredDateAppointments = useMemo(() => {
    const q = apptSearch.trim().toLowerCase();
    if (!q) return enrichedDateAppointments;
    return enrichedDateAppointments.filter((a) => {
      const pName = (a.patientName || '').toLowerCase();
      const dName = (a.doctorName || '').toLowerCase();
      const type = (a.type || '').toLowerCase();
      const room = (a.room || '').toLowerCase();
      const status = (a.status || '').toLowerCase();
      const time = (a.time || '').toLowerCase();
      const date = (a.date || '').toLowerCase();
      return (
        pName.includes(q) ||
        dName.includes(q) ||
        type.includes(q) ||
        room.includes(q) ||
        status.includes(q) ||
        time.includes(q) ||
        date.includes(q)
      );
    });
  }, [enrichedDateAppointments, apptSearch]);

  useEffect(() => {
    setApptPage(1);
  }, [selectedDate, dateFilterPreset, customStartDate, customEndDate, apptSearch, showAllDates]);

  useEffect(() => {
    setDocPage(1);
  }, [selectedDate, dateFilterPreset, docSearch, docFilter]);

  // Trigger Doctor Search API when input is given in doctor search field
  useEffect(() => {
    const q = docSearch.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      try {
        const res = await searchDoctorsApi({ q, search: q });
        const raw = res?.data ?? res;
        const rawObj = raw as any;
        const items: any[] = Array.isArray(raw) ? raw : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.data) ? rawObj.data : []));

        if (items.length > 0) {
          setDoctors((prev) => {
            const existingMap = new Map(prev.map((d) => [String(d.id), d]));
            items.forEach((item) => {
              if (item && item.id && !item.is_deleted) {
                existingMap.set(String(item.id), item);
              }
            });
            return Array.from(existingMap.values());
          });
        }
      } catch (err) {
        console.warn('Failed to search doctors via API:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [docSearch]);

  // Trigger Appointment Search API when input is given in appointment search field
  useEffect(() => {
    const q = apptSearch.trim();
    if (!q) return;

    const timer = setTimeout(async () => {
      try {
        const res = await listAppointmentsApi({ search: q, page: 1, size: 1000 });
        const items = unwrapAppointmentsList(res);

        if (items.length > 0) {
          const lookups = buildAppointmentNameLookups(safePatients, doctors);
          const mapped = items.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
          setAllApiAppointments((prev) => {
            const existingMap = new Map(prev.map((a) => [a.id, a]));
            mapped.forEach((a) => existingMap.set(a.id, a));
            return Array.from(existingMap.values());
          });
        }
      } catch (err) {
        console.warn('Failed to search appointments via API:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [apptSearch]);

  const APPT_PAGE_SIZE = 10;
  const totalApptPages = Math.max(1, Math.ceil(filteredDateAppointments.length / APPT_PAGE_SIZE));

  const paginatedDateAppointments = useMemo(() => {
    const startIndex = (apptPage - 1) * APPT_PAGE_SIZE;
    return filteredDateAppointments.slice(startIndex, startIndex + APPT_PAGE_SIZE);
  }, [filteredDateAppointments, apptPage]);

  const filteredDoctorsList = useMemo(() => {
    return safeDoctors.filter((doc: any, idx: number) => {
      const rawName = (doc as any).name || `${doc.first_name || ''} ${doc.last_name || ''}`.trim();
      const name = rawName.toLowerCase();
      const spec = (doc.specialization || (doc as any).specialty || (doc as any).department || '').toLowerCase();
      const q = docSearch.trim().toLowerCase();
      const matchesSearch = !q || name.includes(q) || spec.includes(q);

      if (!matchesSearch) return false;

      const docSchedules = getResolvedDoctorSchedules(doc, doctorSchedules, idx);
      const docApptsCount = enrichedDateAppointments.filter(
        (a) =>
          String(a.doctorId) === String(doc.id) ||
          (a.doctorName && a.doctorName.toLowerCase().includes(rawName.toLowerCase()))
      ).length;

      const docOnLeave = isDoctorOnLeave(doc, selectedDate, docSchedules, docApptsCount);

      if (docFilter === 'available') return !docOnLeave;
      if (docFilter === 'on_leave') return docOnLeave;
      return true;
    });
  }, [safeDoctors, docSearch, docFilter, selectedDate, isDoctorOnLeave, doctorSchedules, enrichedDateAppointments]);

  const DOC_PAGE_SIZE = docViewMode === 'table' ? 10 : 6;
  const totalDocPages = Math.max(1, Math.ceil(filteredDoctorsList.length / DOC_PAGE_SIZE));

  const paginatedDoctorsList = useMemo(() => {
    const startIndex = (docPage - 1) * DOC_PAGE_SIZE;
    return filteredDoctorsList.slice(startIndex, startIndex + DOC_PAGE_SIZE);
  }, [filteredDoctorsList, docPage, DOC_PAGE_SIZE]);

  // Single Doctor Schedule Fetcher (Triggers API call with safe re-fetching and error resilience)
  const fetchSingleDoctorSchedule = useCallback(async (doctorId: string | number, forceRetry = false) => {
    const strId = String(doctorId);
    if (!forceRetry && fetchedDoctorIdsRef.current.has(strId)) return;
    fetchedDoctorIdsRef.current.add(strId);
    setRefreshingDocIds((prev) => new Set(prev).add(strId));
    try {
      const schedRes = await getDoctorScheduleApi(doctorId);
      const schedRaw = schedRes?.data ?? schedRes;
      const rawObj = schedRaw as any;
      const rawItems: DoctorScheduleSlot[] = Array.isArray(schedRaw)
        ? schedRaw
        : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.data) ? rawObj.data : []));

      if (rawItems.length > 0) {
        const deduplicated = deduplicateSlots(rawItems);
        const cleanNum = strId.replace(/\D/g, '');
        const mapToSave: Record<string, DoctorScheduleSlot[]> = {
          [strId]: deduplicated,
          [doctorId]: deduplicated,
          [strId.toLowerCase()]: deduplicated,
        };
        if (cleanNum) mapToSave[cleanNum] = deduplicated;
        setDoctorSchedules((prev) => ({ ...prev, ...mapToSave }));
      }
    } catch (e) {
      console.warn(`Failed to fetch schedule for doctor ${doctorId}:`, e);
      fetchedDoctorIdsRef.current.delete(strId);
    } finally {
      setRefreshingDocIds((prev) => {
        const next = new Set(prev);
        next.delete(strId);
        return next;
      });
    }
  }, []);

  // Page-scoped schedule fetching: Triggers for doctors on the active page
  useEffect(() => {
    if (paginatedDoctorsList.length === 0) return;

    // Filter doctors on the active page whose schedules haven't been loaded yet
    const pageDocsNeedingSchedule = paginatedDoctorsList.filter((doc: any) => {
      if (!doc || doc.id === undefined || doc.id === null) return false;
      const strId = String(doc.id);
      const hasEmbedded =
        (Array.isArray(doc.schedules) && doc.schedules.length > 0) ||
        (Array.isArray(doc.schedule) && doc.schedule.length > 0) ||
        (Array.isArray(doc.doctor_schedules) && doc.doctor_schedules.length > 0) ||
        (Array.isArray(doc.slots) && doc.slots.length > 0);
      const hasLoaded = Boolean(
        (doctorSchedules[strId] && doctorSchedules[strId].length > 0) ||
        (doctorSchedules[doc.id] && doctorSchedules[doc.id].length > 0)
      );
      return !fetchedDoctorIdsRef.current.has(strId) && !hasLoaded && !hasEmbedded;
    });

    if (pageDocsNeedingSchedule.length === 0) return;

    // Lock IDs immediately for this active page before network requests begin
    pageDocsNeedingSchedule.forEach((doc: any) => {
      fetchedDoctorIdsRef.current.add(String(doc.id));
    });

    let isMounted = true;
    (async () => {
      const pageSchedules: Record<string, DoctorScheduleSlot[]> = {};
      await Promise.allSettled(
        pageDocsNeedingSchedule.map(async (doc: any) => {
          const strId = String(doc.id);
          try {
            const schedRes = await getDoctorScheduleApi(doc.id);
            const schedRaw = schedRes?.data ?? schedRes;
            const rawObj = schedRaw as any;
            const rawItems: DoctorScheduleSlot[] = Array.isArray(schedRaw)
              ? schedRaw
              : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.data) ? rawObj.data : []));

            if (rawItems.length > 0) {
              const deduplicated = deduplicateSlots(rawItems);
              const cleanNum = strId.replace(/\D/g, '');
              pageSchedules[strId] = deduplicated;
              pageSchedules[doc.id] = deduplicated;
              pageSchedules[strId.toLowerCase()] = deduplicated;
              if (cleanNum) pageSchedules[cleanNum] = deduplicated;
            }
          } catch (e) {
            console.warn(`Failed to fetch schedule for doctor ${doc.id}:`, e);
            fetchedDoctorIdsRef.current.delete(strId);
          }
        })
      );
      if (isMounted && Object.keys(pageSchedules).length > 0) {
        setDoctorSchedules((prev) => ({ ...prev, ...pageSchedules }));
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [docPage, paginatedDoctorsList]);

  // Statistics counters for selected date (strictly reflects backend API stats when present)
  const totalRegisteredPatients = (apiStats && apiStats.total_registered_patients !== undefined)
    ? apiStats.total_registered_patients
    : 0;

  const totalAppointments = (apiStats && (
    apiStats.total_appointments !== undefined ||
    (apiStats as any).total_all_appointments !== undefined ||
    (apiStats as any).all_time_appointments !== undefined
  ))
    ? Number(
        apiStats.total_appointments ??
        (apiStats as any).total_all_appointments ??
        (apiStats as any).all_time_appointments
      )
    : Math.max(totalAppointmentsCount, allApiAppointments.length, combinedAppointments.length, safeAppointments.length);

  const isTodayFiltered = dateFilterPreset === 'today' && selectedDate === todayStr;

  const dateScheduledAppts = (apiStats && apiStats.today_scheduled_appointments !== undefined && isTodayFiltered)
    ? apiStats.today_scheduled_appointments
    : (apiStats && (apiStats as any).scheduled_appointments !== undefined)
      ? (apiStats as any).scheduled_appointments
      : (apiStats && (apiStats as any).today_scheduled_appointments !== undefined)
        ? (apiStats as any).today_scheduled_appointments
        : dateAppointments.length;

  const checkedInCount = (apiStats && apiStats.checked_in_patients !== undefined)
    ? apiStats.checked_in_patients
    : (isTodayFiltered ? safeQueue.length : dateAppointments.filter(a => a.status === 'In-Progress' || (a.status as string) === 'Checked In' || a.status === 'Completed').length);

  const waitingCount = (apiStats && (
    (apiStats as any).pending_appointments !== undefined ||
    (apiStats as any).pending_appts !== undefined ||
    (apiStats as any).pending_patients !== undefined ||
    apiStats.waiting_patients !== undefined
  ))
    ? Number(
        (apiStats as any).pending_appointments ??
        (apiStats as any).pending_appts ??
        (apiStats as any).pending_patients ??
        apiStats.waiting_patients
      )
    : (isTodayFiltered ? safeQueue.filter(q => q.status === 'Waiting' || q.status === 'Calling').length : dateAppointments.filter(a => a.status === 'Scheduled').length);

  const completedCount = (apiStats && apiStats.completed_visits !== undefined)
    ? apiStats.completed_visits
    : dateAppointments.filter(a => a.status === 'Completed').length;

  const cancelledCount = (apiStats && apiStats.cancelled_appointments !== undefined)
    ? apiStats.cancelled_appointments
    : dateAppointments.filter(a => a.status === 'Cancelled').length;

  const availableDocs = (apiStats && apiStats.available_doctors !== undefined)
    ? apiStats.available_doctors
    : safeDoctors.filter((d: any) => !isDoctorOnLeave(d, activeDateRange.startDate)).length;

  const walkinCount = (apiStats && apiStats.walk_in_patients !== undefined)
    ? apiStats.walk_in_patients
    : dateAppointments.filter(a => a.notes?.toLowerCase().includes('walk-in')).length;

  const allBillsList = receptionBills.length > 0 ? receptionBills : safeBills;
  const actualPendingBillsCount = allBillsList.filter(b => {
    const s = String((b as any).paymentStatus || b.payment_status || (b as any).status || '').toLowerCase().trim();
    return s === 'pending' || s === 'partial' || s === 'overdue' || s === 'unpaid' || s === 'due';
  }).length;

  const pendingBillingCount = (apiStats && (apiStats.pending_billing !== undefined || (apiStats as any).pending_bills !== undefined))
    ? Number(apiStats.pending_billing ?? (apiStats as any).pending_bills)
    : (allBillsList.length > 0 ? actualPendingBillsCount : (apiStats?.pending_billing ?? actualPendingBillsCount));

  const rescheduledCount = (apiStats && (apiStats.rescheduled_appointments !== undefined || (apiStats as any).rescheduled !== undefined || (apiStats as any).rescheduled_count !== undefined))
    ? Number(apiStats.rescheduled_appointments ?? (apiStats as any).rescheduled ?? (apiStats as any).rescheduled_count)
    : dateAppointments.filter(a => a.notes?.toLowerCase().includes('rescheduled') || (a.status as string)?.toLowerCase() === 'rescheduled').length;

  const queueWaitingCount = (apiStats && (apiStats.queue_waiting !== undefined || (apiStats as any).queueWaiting !== undefined || (apiStats as any).queue_waiting_count !== undefined))
    ? Number(apiStats.queue_waiting ?? (apiStats as any).queueWaiting ?? (apiStats as any).queue_waiting_count)
    : safeQueue.filter(q => q.status === 'Waiting').length;

  return (
    <ResponsiveLayout className="space-y-6 text-left relative" fullWidth padding="none" noOverflow>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageTitleBlock
          title={t('receptionDashboard.title')}
          subtitle={t('receptionDashboard.subtitle')}
          titleClassName="text-2xl md:text-3xl font-extrabold text-white tracking-tight"
          subtitleClassName="text-xs text-neutral-400 mt-1"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchReceptionStats(true)}
            disabled={fetchingStats || fetchingDateAppts || loadingDoctors}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-bold text-neutral-200 cursor-pointer transition-all disabled:opacity-50"
          >
            <RefreshCw size={13} className={(fetchingStats || fetchingDateAppts || loadingDoctors) ? "animate-spin text-indigo-400" : ""} />
            {t('common.refresh')}
          </button>
        </div>
      </div>

      {/* Dashboard Error Alert Banner (if network error or API error occurs) */}
      {dashboardError && (
        <DashboardError
          title="Reception Dashboard Sync Alert"
          message={dashboardError}
          onRetry={() => fetchReceptionStats(true)}
          isRetrying={fetchingStats || fetchingDateAppts || loadingDoctors}
          onDismiss={() => setDashboardError(null)}
        />
      )}

      {/* Date Filter & Date Selection Toolbar - Single Clean Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/5 border border-white/10 px-3.5 py-2.5 rounded-2xl shadow-sm">
        {/* Left Side: Date Filter Preset Selector */}
        <div className="flex items-center gap-2.5">
          <CalendarRange size={15} className="text-indigo-400 shrink-0" />
          <span className="text-xs font-bold text-neutral-200 tracking-wide uppercase shrink-0">
            {t('receptionDashboard.dateFilter.title')}:
          </span>

          {/* Date Filter Preset Dropdown */}
          <div className="relative inline-block">
            <select
              value={dateFilterPreset}
              onChange={(e) => {
                const newPreset = e.target.value as DatePreset;
                setDateFilterPreset(newPreset);
                if (newPreset === 'today') {
                  setSelectedDate(todayStr);
                }
              }}
              className="px-3 py-1.5 rounded-xl border border-indigo-500/30 bg-indigo-950/70 hover:bg-indigo-900/80 text-xs font-bold text-indigo-100 focus:outline-none focus:border-indigo-400 cursor-pointer shadow-sm transition-all pr-8 appearance-none"
            >
              {DATE_PRESET_OPTIONS.map((preset) => (
                <option key={preset.id} value={preset.id} className="bg-slate-900 text-white font-medium py-1">
                  {t(`receptionDashboard.dateFilter.presets.${preset.id}`) || preset.label}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-indigo-300">
              <ChevronRight size={13} className="rotate-90" />
            </div>
          </div>
        </div>

        {/* Right Side: Date Navigation Controls & Active Date Display */}
        <div className="flex flex-wrap items-center gap-3">
          {dateFilterPreset === 'today' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handlePrevDay}
                title="Previous Day"
                className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer transition-all active:scale-95"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${isTodaySelected
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10'
                  }`}
              >
                {t('receptionDashboard.dateFilter.presets.today')}
              </button>
              <button
                type="button"
                onClick={handleNextDay}
                title="Next Day"
                className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white cursor-pointer transition-all active:scale-95"
              >
                <ChevronRight size={13} />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-white/10 bg-black/40 text-xs font-mono text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
              />
            </div>
          )}

          {dateFilterPreset === 'custom' && (
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-neutral-400 font-medium text-[11px]">{t('receptionDashboard.dateFilter.startDate')}:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-white/10 bg-black/40 text-xs font-mono text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
              />
              <span className="text-neutral-400 font-medium text-[11px]">{t('receptionDashboard.dateFilter.endDate')}:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-white/10 bg-black/40 text-xs font-mono text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
              />
            </div>
          )}

          {/* Active Date Range Label / Status Badge */}
          {dateFilterPreset === 'today' ? (
            <span className="text-neutral-400 font-medium text-xs flex items-center gap-1.5 pl-1">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{t('receptionDashboard.dateFilter.presets.today')}:</span>
              <strong className="text-indigo-300 font-mono bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                {formattedDateLabel}
              </strong>
            </span>
          ) : dateFilterPreset === 'custom' ? (
            <span className="text-neutral-300 font-medium text-xs bg-indigo-500/10 border border-indigo-500/30 px-2.5 py-1 rounded-lg font-mono">
              {customStartDate} → {customEndDate}
            </span>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-neutral-400 font-medium text-xs font-mono">
                {activeDateRange.startDate} → {activeDateRange.endDate}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/30">
                {activeDateRange.label}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-3.5">
        <StatCard
          title={t('receptionDashboard.stats.totalPatients')}
          value={`${totalRegisteredPatients}`}
          hint={t('receptionDashboard.stats.totalPatients')}
          icon={UserPlus}
          color="blue"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => goTo('patients')}
        />
        <StatCard
          title={t('receptionDashboard.stats.totalAppointments')}
          value={`${totalAppointments}`}
          hint={t('receptionDashboard.stats.totalAppointments')}
          icon={CalendarDays}
          color="cyan"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/appointments`, { state: { viewType: 'list', statusFilter: 'All' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.scheduled')}
          value={`${dateScheduledAppts}`}
          hint={t('receptionDashboard.stats.scheduled')}
          icon={CalendarCheck}
          color="cyan"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => {
            setShowAllDates(false);
            setActiveWorkspaceTab('appointments');
            appointmentsOverviewRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
        <StatCard
          title={t('receptionDashboard.stats.checkedIn')}
          value={`${checkedInCount}`}
          hint={t('receptionDashboard.stats.checkedIn')}
          icon={LogIn}
          color="emerald"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-check-in`, { state: { statusFilter: 'Checked In' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.pendingAppt', 'Pending Appt')}
          value={`${waitingCount}`}
          hint={t('receptionDashboard.stats.pendingAppt', 'Pending Appt')}
          icon={Hourglass}
          color="amber"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-token-queue`, { state: { statusFilter: 'Waiting' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.completed')}
          value={`${completedCount}`}
          hint={t('receptionDashboard.stats.completed')}
          icon={CheckCircle2}
          color="emerald"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-token-queue`, { state: { statusFilter: 'Completed' } })}
        />
        <StatCard
          title={t('status.cancelled')}
          value={`${cancelledCount}`}
          hint={t('status.cancelled')}
          icon={XCircle}
          color="rose"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-token-queue`, { state: { statusFilter: 'Cancelled' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.activeDoctors')}
          value={`${availableDocs}`}
          hint={t('receptionDashboard.stats.activeDoctors')}
          icon={Stethoscope}
          color="cyan"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => {
            setDocFilter('available');
            setActiveWorkspaceTab('doctorSchedule');
            doctorScheduleRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
        <StatCard
          title={t('receptionDashboard.stats.pendingBilling', 'Pending Billing')}
          value={`${pendingBillingCount}`}
          hint={t('receptionDashboard.stats.pendingBilling', 'Pending Billing')}
          icon={CreditCard}
          color="rose"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-billing`, { state: { statusFilter: 'Pending' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.queueWaiting', 'Queue Waiting')}
          value={`${queueWaitingCount}`}
          hint={t('receptionDashboard.stats.queueWaiting', 'Queue Waiting')}
          icon={ListOrdered}
          color="amber"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/reception-token-queue`, { state: { statusFilter: 'Waiting' } })}
        />
        <StatCard
          title={t('receptionDashboard.stats.rescheduledAppts', 'Rescheduled Appts')}
          value={`${rescheduledCount}`}
          hint={t('receptionDashboard.stats.rescheduledAppts', 'Rescheduled Appts')}
          icon={CalendarClock}
          color="violet"
          className="cursor-pointer transition-all hover:scale-[1.02]"
          onClick={() => navigate(`/${role}/appointments`, { state: { viewType: 'list', statusFilter: 'Rescheduled' } })}
        />
      </div>

      {/* Main Workspace Panels with Tab Navigation */}
      <div className="space-y-4" ref={appointmentsOverviewRef}>
        {/* Workspace Tab Selector Bar */}
        <div className="flex items-center justify-between border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 rounded-2xl p-1.5 shadow-2xs gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveWorkspaceTab('appointments')}
              className={`inline-flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${activeWorkspaceTab === 'appointments'
                  ? 'bg-indigo-600 text-white shadow-xs font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
                }`}
            >
              <CalendarDays size={15} />
              <span>{t('receptionDashboard.appointmentsOverview.title', "Today's Appointments")}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeWorkspaceTab === 'appointments'
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-500/30'
                }`}>
                {showAllDates ? combinedAppointments.length : dateAppointments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveWorkspaceTab('doctorSchedule')}
              className={`inline-flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${activeWorkspaceTab === 'doctorSchedule'
                  ? 'bg-indigo-600 text-white shadow-xs font-extrabold'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
                }`}
            >
              <Stethoscope size={15} />
              <span>{t('receptionDashboard.doctorSchedule.title', 'Doctor Schedule & Availability')}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${activeWorkspaceTab === 'doctorSchedule'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-500/30'
                }`}>
                {availableDocs} {t('receptionDashboard.doctorSchedule.available', 'Available')}
              </span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 pr-3 text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
            <span className="font-semibold text-neutral-700 dark:text-neutral-300">{dateFilterPreset === 'today' ? formattedDateLabel : activeDateRange.label}</span>
          </div>
        </div>

        {/* Tab 1: Appointments Overview for Selected Date */}
        {activeWorkspaceTab === 'appointments' && (
          <div>
            <GlassCard hover={false} className="w-full p-0 overflow-hidden transition-colors">
              <div className="px-6 py-4 border-b border-neutral-200 dark:border-white/10 flex flex-col gap-1.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 flex-wrap flex-1 min-w-0">
                    <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-white shrink-0">
                      {t('receptionDashboard.appointmentsOverview.title')}
                    </h4>
                    <div className="inline-flex p-0.5 rounded-lg bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-[11px] font-bold shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowAllDates(false)}
                        className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${!showAllDates ? 'bg-white dark:bg-white/10 text-indigo-700 dark:text-indigo-300 shadow-2xs font-extrabold' : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                      >
                        {activeDateRange.label} ({dateAppointments.length})
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setShowAllDates(true);
                          setApptPage(1);
                          setFetchingDateAppts(true);
                          try {
                            const res = await listAppointmentsApi({ page: 1, size: 1000 });
                            const raw = res?.data ?? res;
                            const rawObj = raw as any;
                            const totalCount = Number(
                              rawObj?.total ??
                              rawObj?.total_appointments ??
                              rawObj?.data?.total ??
                              rawObj?.data?.total_appointments ??
                              (res as any)?.total ??
                              (res as any)?.total_appointments ??
                              0
                            );
                            const items = unwrapAppointmentsList(res);
                            let allItems = [...items];

                            const totalPages = Number(rawObj?.pages ?? (rawObj?.data?.pages ?? 1));
                            if (totalPages > 1) {
                              const pagePromises = [];
                              for (let p = 2; p <= Math.min(totalPages, 10); p++) {
                                pagePromises.push(listAppointmentsApi({ page: p, size: 1000 }));
                              }
                              const pageResults = await Promise.allSettled(pagePromises);
                              pageResults.forEach((r) => {
                                if (r.status === 'fulfilled' && r.value) {
                                  const pItems = unwrapAppointmentsList(r.value);
                                  if (pItems.length > 0) {
                                    allItems = [...allItems, ...pItems];
                                  }
                                }
                              });
                            }

                            if (allItems.length > 0) {
                              const lookups = buildAppointmentNameLookups(safePatients, doctors);
                              const mapped = allItems.map((item: any) => mapApiAppointmentToFrontend(item, lookups));
                              setAllApiAppointments(mapped);
                              setTotalAppointmentsCount(Math.max(totalCount, mapped.length));
                            } else if (totalCount > 0) {
                              setTotalAppointmentsCount(totalCount);
                            }
                          } catch (err) {
                            console.warn("Failed to fetch all appointments on button click:", err);
                          } finally {
                            setFetchingDateAppts(false);
                          }
                        }}
                        className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer ${showAllDates ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'text-neutral-600 hover:text-neutral-900'
                          }`}
                      >
                        {t('common.all')} ({Math.max(totalAppointments, combinedAppointments.length)})
                      </button>
                    </div>

                    <div className="relative w-full sm:w-72 md:w-80 max-w-full">
                      <Search size={13} className="absolute left-3 top-2.5 text-neutral-400" />
                      <input
                        type="text"
                        placeholder={t('receptionDashboard.appointmentsOverview.searchPlaceholder')}
                        value={apptSearch}
                        onChange={(e) => setApptSearch(e.target.value)}
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all shadow-2xs"
                      />
                      {apptSearch && (
                        <button
                          type="button"
                          onClick={() => setApptSearch('')}
                          className="absolute right-2.5 top-1.5 text-neutral-400 hover:text-neutral-600 text-sm font-bold"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-neutral-500">
                  {showAllDates ? (
                    <span>{t('appointmentManagement.views.allTimeData')}</span>
                  ) : (
                    <span>{t('receptionDashboard.appointmentsOverview.title')}: <strong className="text-neutral-700">{dateFilterPreset === 'today' ? formattedDateLabel : activeDateRange.label}</strong>.</span>
                  )}
                </p>
              </div>

              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700">
                  <thead className="sticky top-0 z-10 bg-neutral-50 dark:bg-slate-900 border-b border-neutral-200 dark:border-white/10 text-[10px] uppercase text-neutral-500 dark:text-neutral-400 font-bold shadow-2xs">
                    <tr>
                      <th className="w-px whitespace-nowrap !px-3 text-center py-3">#</th>
                      <th className={`${showAllDates ? 'w-[14.28%]' : 'w-[16.66%]'} py-3 px-3 whitespace-nowrap`}>{t('receptionDashboard.appointmentsOverview.columns.timing')}</th>
                      {showAllDates && <th className="w-[14.28%] py-3 px-3 whitespace-nowrap">{t('common.date')}</th>}
                      <th className={`${showAllDates ? 'w-[14.28%]' : 'w-[16.66%]'} py-3 px-3`}>{t('receptionDashboard.appointmentsOverview.columns.patient')}</th>
                      <th className={`${showAllDates ? 'w-[14.28%]' : 'w-[16.66%]'} py-3 px-3`}>{t('receptionDashboard.appointmentsOverview.columns.doctor')}</th>
                      <th className={`${showAllDates ? 'w-[14.28%]' : 'w-[16.66%]'} py-3 px-3 whitespace-nowrap`}>{t('receptionDashboard.appointmentsOverview.columns.type')}</th>
                      <th className={`${showAllDates ? 'w-[14.28%]' : 'w-[16.66%]'} py-3 pl-3 pr-6 whitespace-nowrap`}>{t('receptionDashboard.appointmentsOverview.columns.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                    {fetchingDateAppts ? (
                      <tr>
                        <td colSpan={showAllDates ? 9 : 8} className="py-8 text-center text-neutral-500">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 size={16} className="animate-spin text-indigo-500" />
                            <span>{t('common.loading')}</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredDateAppointments.length === 0 ? (
                      <tr>
                        <td colSpan={showAllDates ? 9 : 8} className="py-8 text-center text-neutral-400 italic">
                          {t('receptionDashboard.appointmentsOverview.empty')}
                        </td>
                      </tr>
                    ) : (
                      paginatedDateAppointments.map((appt, idx) => (
                        <tr key={appt.id} className="hover:bg-neutral-50/60 transition-colors">
                          <td className="w-px whitespace-nowrap !px-3 text-center py-3 font-mono text-neutral-500 font-bold truncate">
                            {(apptPage - 1) * APPT_PAGE_SIZE + idx + 1}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-neutral-800 dark:text-neutral-200 truncate">{appt.time}</td>
                          {showAllDates && <td className="py-3 px-3 font-mono text-neutral-600 dark:text-neutral-400 truncate">{appt.date}</td>}
                          <td className="py-3 px-3 font-medium text-neutral-900 dark:text-white truncate" title={appt.patientName}>
                            <span className="group-hover:text-indigo-600 dark:group-hover:text-indigo-400 font-semibold transition-colors">
                              {appt.patientName}
                            </span>
                          </td>
                          <td className="py-3 px-3 truncate" title={appt.doctorName}>
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200 block truncate">{appt.doctorName}</span>
                            {appt.specialty && (
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium block truncate">{appt.specialty}</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-100 dark:bg-white/5 text-neutral-700 dark:text-neutral-300 border border-neutral-200/60 dark:border-white/5">
                              {appt.type}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${appt.status === 'Completed'
                                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                                : appt.status === 'In-Progress'
                                  ? 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                                  : appt.status === 'Cancelled'
                                    ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-400'
                                    : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-400'
                                }`}
                            >
                              {appt.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {appt.admissionRecommended || (appt as any).admission_recommended || (appt as any).admissionStatus === 'Recommended' || (appt as any).admission_status === 'Recommended' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-amber-700 dark:text-amber-300">
                                <Hospital size={11} className="text-amber-600 dark:text-amber-400" />
                                {appt.recommendedWard || 'Recommended'}
                              </span>
                            ) : (appt.type === 'IPD' || (appt as any).admissionStatus === 'Admitted' || (appt as any).admission_status === 'Admitted') ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-300 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300">
                                <Building2 size={11} className="text-indigo-600 dark:text-indigo-400" />
                                Admitted
                              </span>
                            ) : (
                              <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-mono">—</span>
                            )}
                          </td>
                          <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {canRecommendAdmission &&
                                !appt.admissionRecommended &&
                                !(appt as any).admission_recommended &&
                                appt.status !== 'Cancelled' &&
                                appt.type !== 'IPD' && (
                                  <button
                                    type="button"
                                    onClick={() => openAdmissionModal(appt)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-all shadow-2xs cursor-pointer active:scale-95"
                                    title="Recommend Patient for Admission"
                                  >
                                    <Hospital size={12} />
                                    <span>Admit</span>
                                  </button>
                                )}
                              <button
                                type="button"
                                onClick={() => setSelectedAppointment(appt)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 font-bold text-[11px] transition-all shadow-2xs cursor-pointer active:scale-95"
                                title="View Appointment Details"
                              >
                                <Eye size={12} className="text-indigo-500" />
                                <span>View</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Always Visible Appointments Overview Pagination Footer */}
              <div className="px-6 py-3 bg-neutral-50 border-t border-neutral-200 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-neutral-600">
                <div className="font-medium text-neutral-600">
                  Showing <strong className="text-neutral-900 font-mono">{filteredDateAppointments.length > 0 ? (apptPage - 1) * APPT_PAGE_SIZE + 1 : 0}</strong> to{' '}
                  <strong className="text-neutral-900 font-mono">{Math.min(apptPage * APPT_PAGE_SIZE, filteredDateAppointments.length)}</strong> of{' '}
                  <strong className="text-neutral-900 font-mono">{filteredDateAppointments.length}</strong> appointments
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (apptPage > 1) {
                        setApptPage((p) => p - 1);
                      } else if (!showAllDates) {
                        handlePrevDay();
                      } else {
                        setApptPage(totalApptPages);
                      }
                    }}
                    title={apptPage > 1 ? "Previous Page" : (!showAllDates ? "Previous Day Appointments" : "Last Page")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 hover:text-indigo-600 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    <ChevronLeft size={14} />
                    Prev
                  </button>

                  {/* Direct Page Number Buttons */}
                  <div className="flex items-center gap-1 px-1">
                    {Array.from({ length: totalApptPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalApptPages || Math.abs(p - apptPage) <= 1)
                      .map((p, idx, arr) => {
                        const prevP = arr[idx - 1];
                        const showEllipsis = prevP && p - prevP > 1;
                        return (
                          <span key={p} className="flex items-center">
                            {showEllipsis && <span className="px-1 text-neutral-400 font-bold">...</span>}
                            <button
                              type="button"
                              onClick={() => setApptPage(p)}
                              className={`min-w-[28px] h-7 px-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${apptPage === p
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                                }`}
                            >
                              {p}
                            </button>
                          </span>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (apptPage < totalApptPages) {
                        setApptPage((p) => p + 1);
                      } else if (!showAllDates) {
                        handleNextDay();
                      } else {
                        setApptPage(1);
                      }
                    }}
                    title={apptPage < totalApptPages ? "Next Page" : (!showAllDates ? "Next Day Appointments" : "First Page")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 hover:text-indigo-600 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    Next
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </GlassCard>
          </div>
        )}

        {/* Tab 2: Doctor Duty Schedule & Availability Card */}
        {activeWorkspaceTab === 'doctorSchedule' && (
          <div ref={doctorScheduleRef}>
            <GlassCard hover={false} className="w-full p-0 overflow-hidden transition-colors">
              <div className="px-6 py-4 border-b border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex-shrink-0 p-2 rounded-xl border border-indigo-300 text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:border-indigo-500/30 dark:text-indigo-400">
                    <Stethoscope size={18} />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm sm:text-base tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                      {t('receptionDashboard.doctorSchedule.title')}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                      {t('receptionDashboard.doctorSchedule.subtitle')} <strong className="text-slate-800 dark:text-neutral-200">{dateFilterPreset === 'today' ? formattedDateLabel : activeDateRange.label}</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-52">
                    <Search size={13} className="absolute left-3 top-2.5 text-neutral-400 dark:text-neutral-500" />
                    <input
                      type="text"
                      placeholder="Filter doctor..."
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 text-xs text-slate-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                    />
                  </div>

                  <div className="flex items-center gap-1 bg-neutral-100 dark:bg-white/5 border border-neutral-200/80 dark:border-white/10 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setDocFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${docFilter === 'all'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      {t('common.all')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocFilter('available')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${docFilter === 'available'
                        ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 shadow-xs'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      {t('receptionDashboard.doctorSchedule.available')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocFilter('on_leave')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${docFilter === 'on_leave'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      {t('receptionDashboard.doctorSchedule.unavailable')}
                    </button>
                  </div>

                  {/* View Mode Toggle: Table vs Cards */}
                  <div className="inline-flex p-1 rounded-xl bg-neutral-100 dark:bg-white/5 border border-neutral-200/80 dark:border-white/10 gap-0.5">
                    <button
                      type="button"
                      onClick={() => setDocViewMode('table')}
                      title="Table View"
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${docViewMode === 'table'
                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-2xs font-extrabold'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <List size={12} />
                      <span>Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocViewMode('cards')}
                      title="Grid Cards View"
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${docViewMode === 'cards'
                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-2xs font-extrabold'
                        : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <LayoutGrid size={12} />
                      <span>Cards</span>
                    </button>
                  </div>
                </div>
              </div>

              {docViewMode === 'table' ? (
                /* Doctor Schedule Tabular Form */
                <div className="overflow-x-auto min-w-0 table-scroll-safe">
                  <table className="w-full min-w-[880px] text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-50/75 dark:bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        <th className="w-px whitespace-nowrap !px-3 py-3 text-center">#</th>
                        <th className="px-4 py-3">Doctor</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Room / Cabin</th>
                        <th className="px-3 py-3">Consultation Fee</th>
                        <th className="px-4 py-3">Shift / Timings</th>
                        <th className="px-3 py-3 text-center">Today's Appts</th>
                        <th className="px-4 py-3">Week Schedule</th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200/70 dark:divide-white/5">
                      {loadingDoctors ? (
                        <tr>
                          <td colSpan={9} className="text-center py-12 text-xs text-neutral-500 dark:text-neutral-400">
                            <div className="flex items-center justify-center gap-2">
                              <span className="animate-spin h-4 w-4 border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-full" />
                              {t('common.loading')}
                            </div>
                          </td>
                        </tr>
                      ) : filteredDoctorsList.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="text-center py-12 text-xs text-neutral-400 dark:text-neutral-500 italic">
                            {t('receptionDashboard.doctorSchedule.noSchedule')}
                          </td>
                        </tr>
                      ) : (
                        paginatedDoctorsList.map((doc: any, idx: number) => {
                          const rawName = (doc as any).name || `${doc.first_name || ''} ${doc.last_name || ''}`.trim();
                          const displayName = rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
                          const initials = doc.first_name || doc.last_name
                            ? `${doc.first_name?.[0] ?? ''}${doc.last_name?.[0] ?? ''}`.toUpperCase()
                            : (doc as any).name
                              ? (doc as any).name.replace(/^Dr\.\s*/i, '').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()
                              : 'DR';
                          const specName = doc.specialization || (doc as any).specialty || (doc as any).department || 'General Medicine';

                          const docAppts = enrichedDateAppointments.filter(
                            (a) =>
                              String(a.doctorId) === String(doc.id) ||
                              (a.doctorName && a.doctorName.toLowerCase().includes(rawName.toLowerCase()))
                          );
                          const apptCount = docAppts.length;
                          const docAny = doc as any;
                          const strDocId = String(doc.id);

                          const rawSchedules = getResolvedDoctorSchedules(doc, doctorSchedules, (docPage - 1) * DOC_PAGE_SIZE + idx);

                          const selDateObj = selectedDate ? new Date(selectedDate) : new Date();
                          const currentDayIndex = selDateObj.getDay();
                          const currentDayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][currentDayIndex];

                          const workingDaysSet = new Set<string>();
                          rawSchedules.forEach((s) => {
                            if (s.day_of_week !== undefined && s.day_of_week !== null) {
                              workingDaysSet.add(getDayLabelFromDow(s.day_of_week));
                            }
                          });

                          const docWorkingDaysRaw = docAny.working_days || docAny.available_days || docAny.available_days_list || docAny.working_days_list || docAny.duty_days || docAny.days;
                          if (Array.isArray(docWorkingDaysRaw)) {
                            docWorkingDaysRaw.forEach((d: any) => {
                              if (typeof d === 'number') workingDaysSet.add(getDayLabelFromDow(d));
                              else if (typeof d === 'string') {
                                const trimmed = d.trim().substring(0, 3);
                                const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
                                if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(capitalized)) {
                                  workingDaysSet.add(capitalized);
                                }
                              }
                            });
                          } else if (typeof docWorkingDaysRaw === 'string') {
                            const parts = docWorkingDaysRaw.split(/[,;\s]+/);
                            parts.forEach((p) => {
                              const trimmed = p.trim().substring(0, 3);
                              const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
                              if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(capitalized)) {
                                workingDaysSet.add(capitalized);
                              }
                            });
                          }

                          const ALL_WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
                          const sortedWorkingDays = ALL_WEEK_DAYS.filter((day) => workingDaysSet.has(day));
                          const activeDayShort = selectedDayByDoctor[strDocId] || currentDayShort;

                          const selectedDaySlots = rawSchedules.filter((s: any) => {
                            if (s.day_of_week === undefined || s.day_of_week === null) return true;
                            const slotLabel = getDayLabelFromDow(s.day_of_week);
                            return slotLabel === activeDayShort;
                          });

                          const isOnLeave = isDoctorOnLeave(doc, selectedDate, rawSchedules, apptCount);
                          const isAvailable = !isOnLeave;

                          const { summaryText: weekSummary } = (() => {
                            const wDays = sortedWorkingDays;
                            let text = '';
                            if (wDays.length === 0) text = 'No Schedule';
                            else if (wDays.length === 7) text = 'Mon - Sun (Daily)';
                            else if (wDays.length === 6 && wDays.includes('Mon') && wDays.includes('Sat') && !wDays.includes('Sun')) text = 'Mon - Sat';
                            else if (wDays.length === 5 && wDays.includes('Mon') && wDays.includes('Fri') && !wDays.includes('Sat') && !wDays.includes('Sun')) text = 'Mon - Fri';
                            else if (wDays.length >= 2) {
                              const firstIdx = ALL_WEEK_DAYS.indexOf(wDays[0]);
                              const lastIdx = ALL_WEEK_DAYS.indexOf(wDays[wDays.length - 1]);
                              const isConsecutive = lastIdx - firstIdx + 1 === wDays.length && wDays.every((d, i) => ALL_WEEK_DAYS[firstIdx + i] === d);
                              if (isConsecutive) {
                                text = `${wDays[0]} - ${wDays[wDays.length - 1]}`;
                              } else {
                                text = wDays.join(', ');
                              }
                            } else text = wDays.join(', ');
                            return { summaryText: text };
                          })();

                          const docRoom = docAny.room || docAny.room_number || docAny.opd_room || docAny.chamber || docAny.cabin || `Room ${((docPage - 1) * DOC_PAGE_SIZE + idx) % 12 + 101}`;
                          const docFee = docAny.consultation_fee !== undefined && docAny.consultation_fee !== null ? `₹${docAny.consultation_fee}` : (docAny.fee ? `₹${docAny.fee}` : '₹500');
                          const isRefreshing = refreshingDocIds.has(strDocId);

                          return (
                            <tr
                              key={doc.id || doc.first_name || idx}
                              className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.02] transition-colors border-b border-neutral-200/60 dark:border-white/5"
                            >
                              {/* Sr. No. */}
                              <td className="w-px whitespace-nowrap !px-3 py-3 text-center text-xs text-neutral-400 font-mono font-medium">
                                {(docPage - 1) * DOC_PAGE_SIZE + idx + 1}
                              </td>

                              {/* Doctor Profile */}
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="relative shrink-0">
                                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-[11px] font-bold shadow-2xs">
                                      {initials}
                                    </div>
                                    <span
                                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#0b0f19] ${isAvailable ? 'bg-emerald-500' : 'bg-amber-400'
                                        }`}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate text-xs hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                                      {displayName}
                                    </div>
                                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                                      {specName}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Status */}
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isAvailable
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                                    }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                                      }`}
                                  />
                                  {isAvailable ? 'Available' : 'Off Duty'}
                                </span>
                              </td>

                              {/* Room / Cabin */}
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-neutral-100 dark:bg-white/5 border border-neutral-200/80 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-neutral-300">
                                  <DoorOpen size={11} className="text-neutral-400" />
                                  {docRoom}
                                </span>
                              </td>

                              {/* Consultation Fee */}
                              <td className="px-3 py-3 whitespace-nowrap font-semibold text-slate-900 dark:text-white text-xs font-mono">
                                {docFee}
                              </td>

                              {/* Shift / Timings */}
                              <td className="px-4 py-3">
                                <div className="space-y-0.5">
                                  {selectedDaySlots.length > 0 ? (
                                    selectedDaySlots.slice(0, 2).map((s: DoctorScheduleSlot, sIdx: number) => (
                                      <div key={sIdx} className="inline-flex items-center gap-1 text-[11px] text-slate-700 dark:text-neutral-300 font-mono mr-2">
                                        <Clock size={11} className="text-indigo-500 shrink-0" />
                                        <span>
                                          {formatShiftTime(s.start_time)} - {formatShiftTime(s.end_time)}
                                        </span>
                                      </div>
                                    ))
                                  ) : (
                                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500 italic">No slot ({activeDayShort})</span>
                                  )}
                                </div>
                              </td>

                              {/* Today's Appointments */}
                              <td className="px-3 py-3 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 font-mono">
                                  <Users size={11} />
                                  {apptCount}
                                </span>
                              </td>

                              {/* Week Schedule Day Pills */}
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                  {ALL_WEEK_DAYS.map((day) => {
                                    const isWorking = workingDaysSet.has(day);
                                    const isSelected = day === activeDayShort;
                                    return (
                                      <button
                                        key={day}
                                        type="button"
                                        onClick={() => {
                                          setSelectedDayByDoctor((prev) => ({
                                            ...prev,
                                            [strDocId]: day,
                                          }));
                                        }}
                                        className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-bold transition-all cursor-pointer ${isSelected
                                            ? 'bg-indigo-600 text-white font-extrabold shadow-2xs scale-105 ring-1 ring-indigo-500/50'
                                            : isWorking
                                              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 font-semibold'
                                              : 'text-neutral-300 dark:text-neutral-600 hover:text-neutral-500'
                                          }`}
                                        title={`View ${day} Schedule (${isWorking ? 'Working' : 'Off'})`}
                                      >
                                        {day.charAt(0)}
                                      </button>
                                    );
                                  })}
                                  <span className="ml-1 text-[10px] text-neutral-500 dark:text-neutral-400 truncate max-w-[90px]" title={weekSummary}>
                                    {weekSummary}
                                  </span>
                                </div>
                              </td>

                              {/* Actions */}
                              <td className="px-3 py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => fetchSingleDoctorSchedule(doc.id, true)}
                                  disabled={isRefreshing}
                                  title="Re-fetch doctor schedule"
                                  className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  <RefreshCw size={12} className={isRefreshing ? "animate-spin text-indigo-600 dark:text-indigo-400" : ""} />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {loadingDoctors ? (
                    <div className="col-span-full text-center py-10 text-xs text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-2">
                      <span className="animate-spin h-4 w-4 border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-full" />
                      {t('common.loading')}
                    </div>
                  ) : filteredDoctorsList.length === 0 ? (
                    <div className="col-span-full text-center py-10 text-xs text-neutral-400 dark:text-neutral-500 italic">
                      {t('receptionDashboard.doctorSchedule.noSchedule')}
                    </div>
                  ) : (
                    paginatedDoctorsList.map((doc: any, idx: number) => {
                      const rawName = (doc as any).name || `${doc.first_name || ''} ${doc.last_name || ''}`.trim();
                      const displayName = rawName.startsWith('Dr.') ? rawName : `Dr. ${rawName}`;
                      const initials = doc.first_name || doc.last_name
                        ? `${doc.first_name?.[0] ?? ''}${doc.last_name?.[0] ?? ''}`.toUpperCase()
                        : (doc as any).name
                          ? (doc as any).name.replace(/^Dr\.\s*/i, '').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()
                          : 'DR';
                      const specName = doc.specialization || (doc as any).specialty || (doc as any).department || 'General Medicine';

                      const docAppts = enrichedDateAppointments.filter(
                        (a) =>
                          String(a.doctorId) === String(doc.id) ||
                          (a.doctorName && a.doctorName.toLowerCase().includes(rawName.toLowerCase()))
                      );
                      const apptCount = docAppts.length;
                      const docAny = doc as any;
                      const strDocId = String(doc.id);

                      const rawSchedules = getResolvedDoctorSchedules(doc, doctorSchedules, (docPage - 1) * DOC_PAGE_SIZE + idx);

                      const currentApiDay = getApiDayFromDateStr(selectedDate);
                      const selDateObj = selectedDate ? new Date(selectedDate) : new Date();
                      const currentDayIndex = selDateObj.getDay();
                      const currentDayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][currentDayIndex];

                      const workingDaysSet = new Set<string>();

                      // 1. Extract working days from schedule slots
                      rawSchedules.forEach((s) => {
                        if (s.day_of_week !== undefined && s.day_of_week !== null) {
                          workingDaysSet.add(getDayLabelFromDow(s.day_of_week));
                        }
                      });

                      // 2. Extract working days from doctor entity fields returned by listDoctorsApi
                      const docWorkingDaysRaw = docAny.working_days || docAny.available_days || docAny.available_days_list || docAny.working_days_list || docAny.duty_days || docAny.days;
                      if (Array.isArray(docWorkingDaysRaw)) {
                        docWorkingDaysRaw.forEach((d: any) => {
                          if (typeof d === 'number') workingDaysSet.add(getDayLabelFromDow(d));
                          else if (typeof d === 'string') {
                            const trimmed = d.trim().substring(0, 3);
                            const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
                            if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(capitalized)) {
                              workingDaysSet.add(capitalized);
                            }
                          }
                        });
                      } else if (typeof docWorkingDaysRaw === 'string') {
                        const parts = docWorkingDaysRaw.split(/[,;\s]+/);
                        parts.forEach((p) => {
                          const trimmed = p.trim().substring(0, 3);
                          const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
                          if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].includes(capitalized)) {
                            workingDaysSet.add(capitalized);
                          }
                        });
                      }

                      // Standard day ordering: Mon -> Tue -> Wed -> Thu -> Fri -> Sat -> Sun
                      const ALL_WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
                      const sortedWorkingDays = ALL_WEEK_DAYS.filter((day) => workingDaysSet.has(day));

                      const activeDayShort = selectedDayByDoctor[strDocId] || currentDayShort;

                      const selectedDaySlots = rawSchedules.filter((s: any) => {
                        if (s.day_of_week === undefined || s.day_of_week === null) return true;
                        const slotLabel = getDayLabelFromDow(s.day_of_week);
                        return slotLabel === activeDayShort;
                      });

                      const activeShiftSource = selectedDaySlots;

                      const docShifts = activeShiftSource.length > 0
                        ? activeShiftSource.map((s: DoctorScheduleSlot) => {
                          const dayLabel = s.day_of_week !== undefined && s.day_of_week !== null ? getDayLabelFromDow(s.day_of_week) : activeDayShort;
                          const timeStr = `${formatShiftTime(s.start_time)} - ${formatShiftTime(s.end_time)}`;
                          return dayLabel ? `${dayLabel}: ${timeStr}` : timeStr;
                        })
                        : [`${activeDayShort}: No shifts scheduled (Off)`];

                      const isOnLeave = isDoctorOnLeave(doc, selectedDate, rawSchedules, apptCount);
                      const isAvailable = !isOnLeave;

                      const { workingDays, summaryText: weekSummary } = (() => {
                        const wDays = sortedWorkingDays;
                        let text = '';
                        if (wDays.length === 0) text = 'No Schedule';
                        else if (wDays.length === 7) text = 'Mon - Sun (Daily)';
                        else if (wDays.length === 6 && wDays.includes('Mon') && wDays.includes('Sat') && !wDays.includes('Sun')) text = 'Mon - Sat';
                        else if (wDays.length === 5 && wDays.includes('Mon') && wDays.includes('Fri') && !wDays.includes('Sat') && !wDays.includes('Sun')) text = 'Mon - Fri';
                        else if (wDays.length >= 2) {
                          const firstIdx = ALL_WEEK_DAYS.indexOf(wDays[0]);
                          const lastIdx = ALL_WEEK_DAYS.indexOf(wDays[wDays.length - 1]);
                          const isConsecutive = lastIdx - firstIdx + 1 === wDays.length && wDays.every((d, i) => ALL_WEEK_DAYS[firstIdx + i] === d);
                          if (isConsecutive) {
                            text = `${wDays[0]} - ${wDays[wDays.length - 1]}`;
                          } else {
                            text = wDays.join(', ');
                          }
                        } else text = wDays.join(', ');
                        return { workingDays: wDays, summaryText: text };
                      })();

                      const docRoom = docAny.room || docAny.room_number || docAny.opd_room || docAny.chamber || docAny.cabin || `Room ${((docPage - 1) * DOC_PAGE_SIZE + idx) % 12 + 101}`;
                      const docFee = docAny.consultation_fee !== undefined && docAny.consultation_fee !== null ? `₹${docAny.consultation_fee}` : (docAny.fee ? `₹${docAny.fee}` : '₹500');
                      const docExp = docAny.experience ? `${docAny.experience} yrs` : '';
                      const docQual = docAny.qualification ? String(docAny.qualification).trim() : '';
                      const isRefreshing = refreshingDocIds.has(strDocId);
                      const slotDuration = selectedDaySlots[0]?.slot_duration_minutes || 30;

                      return (
                        <div
                          key={doc.id || doc.first_name || idx}
                          className="flex flex-col justify-between p-4 rounded-2xl bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/80 dark:border-white/10 hover:border-indigo-400/60 dark:hover:border-indigo-500/50 shadow-xs hover:shadow-md transition-all duration-200 space-y-3 text-xs group"
                        >
                          <div>
                            {/* Doctor Header */}
                            <div className="flex items-start justify-between gap-2.5 mb-2">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-bold text-xs shadow-sm ring-2 ring-indigo-500/20 shrink-0">
                                  {initials}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h5 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-tight truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                    {displayName}
                                  </h5>
                                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 font-medium truncate mt-0.5">
                                    {specName}{docQual ? ` • ${docQual}` : ''}{docExp ? ` (${docExp})` : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => fetchSingleDoctorSchedule(doc.id, true)}
                                  className="p-1 rounded-lg text-neutral-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors cursor-pointer"
                                  title="Re-fetch doctor schedule"
                                >
                                  <RefreshCw size={12} className={isRefreshing ? "animate-spin text-indigo-600 dark:text-indigo-400" : ""} />
                                </button>
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all ${isAvailable
                                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 shadow-2xs'
                                    : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 shadow-2xs'
                                    }`}
                                >
                                  {isAvailable ? (
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                                  )}
                                  {isAvailable ? 'Available' : 'On Leave'}
                                </span>
                              </div>
                            </div>

                            {/* Badges: Room / Cabin & Consultation Fee */}
                            <div className="flex items-center gap-2 flex-wrap mb-2.5">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-medium bg-neutral-100 dark:bg-white/5 text-slate-700 dark:text-neutral-300 border border-neutral-200/80 dark:border-white/10">
                                <Building2 size={11} className="text-neutral-500 dark:text-neutral-400" /> {docRoom}
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-500/20">
                                Fee: {docFee}
                              </span>
                            </div>

                            {/* Shifts and Schedule Details */}
                            <div className="space-y-2 text-[11px] text-slate-600 dark:text-neutral-300 pt-2.5 border-t border-neutral-100 dark:border-white/5">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-500 dark:text-neutral-400 flex items-center gap-1.5 font-semibold text-[10px]">
                                    <Clock size={11} className="text-indigo-500 dark:text-indigo-400" /> Shift Schedule:
                                  </span>
                                  <span className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-1.5 py-0.5 rounded-md border border-indigo-200/60 dark:border-indigo-500/25 font-mono">
                                    {docShifts.length > 1 ? `${docShifts.length} Shifts` : `${slotDuration}m / slot`} ({activeDayShort})
                                  </span>
                                </div>

                                <div className="relative">
                                  <select
                                    onFocus={() => fetchSingleDoctorSchedule(doc.id)}
                                    onClick={() => fetchSingleDoctorSchedule(doc.id)}
                                    className={`w-full font-mono text-[10.5px] py-1.5 px-2.5 rounded-xl border focus:outline-none focus:ring-2 transition-all cursor-pointer ${selectedDaySlots.length > 0
                                      ? 'bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 font-bold border-emerald-300 dark:border-emerald-500/30 focus:ring-emerald-500/20'
                                      : 'bg-neutral-50 dark:bg-white/5 text-slate-600 dark:text-neutral-300 font-medium border-neutral-200 dark:border-white/10 focus:ring-indigo-500/20'
                                      }`}
                                    defaultValue={docShifts[0]}
                                    key={`${strDocId}-${activeDayShort}`}
                                  >
                                    {docShifts.map((shift: string, sIdx: number) => {
                                      const optionText = selectedDaySlots.length > 0 ? `Shift ${sIdx + 1}: ${shift}` : shift;
                                      return (
                                        <option key={sIdx} value={shift} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-sans">
                                          {optionText}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-1.5 border-t border-neutral-100 dark:border-white/5">
                                <span className="text-slate-500 dark:text-neutral-400 flex items-center gap-1.5 text-[10px]">
                                  <Activity size={11} className="text-indigo-500 dark:text-indigo-400" /> Today's Appointment:
                                </span>
                                <span className="font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-md text-[10px] font-mono">
                                  {apptCount} Appointment{apptCount !== 1 ? 's' : ''}
                                </span>
                              </div>
                            </div>

                            {/* Doctor Week Schedule Badges */}
                            <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-white/5 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-neutral-400 font-semibold text-[10px] flex items-center gap-1.5">
                                  <Calendar size={11} className="text-indigo-500 dark:text-indigo-400" /> Week Schedule:
                                </span>
                                <span className="text-[9.5px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 rounded-md border border-indigo-200/60 dark:border-indigo-500/25">
                                  {weekSummary}
                                </span>
                              </div>

                              {/* 7-Day Day Badges */}
                              <div className="grid grid-cols-7 gap-1 pt-0.5">
                                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                                  const isWorking = workingDays.some((w) => w.toLowerCase().startsWith(day.toLowerCase()));
                                  const isCurrentSelectedDay = day === activeDayShort;

                                  return (
                                    <button
                                      key={day}
                                      type="button"
                                      onClick={() => {
                                        fetchSingleDoctorSchedule(doc.id);
                                        setSelectedDayByDoctor((prev) => ({
                                          ...prev,
                                          [strDocId]: day,
                                        }));
                                      }}
                                      className={`text-center py-1 rounded-lg text-[9px] font-bold transition-all cursor-pointer select-none active:scale-95 ${isCurrentSelectedDay
                                        ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-500/40 font-extrabold scale-105 z-10'
                                        : isWorking
                                          ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-300/80 dark:border-emerald-500/30'
                                          : 'bg-neutral-100 hover:bg-neutral-200 dark:bg-white/5 dark:hover:bg-white/10 text-neutral-400 dark:text-neutral-500 border border-neutral-200/40 dark:border-white/5'
                                        }`}
                                      title={
                                        isCurrentSelectedDay
                                          ? `Viewing ${day} Schedule`
                                          : isWorking
                                            ? `Click to view ${day} Schedule`
                                            : `Click to view ${day} (Off)`
                                      }
                                    >
                                      {day}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Doctor Schedule Pagination Footer */}
              <div className="px-6 py-3.5 bg-neutral-50/60 dark:bg-white/[0.02] border-t border-neutral-200 dark:border-white/10 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-neutral-400">
                <div className="font-medium text-slate-600 dark:text-neutral-400">
                  Showing <strong className="text-slate-900 dark:text-white font-mono">{filteredDoctorsList.length > 0 ? (docPage - 1) * DOC_PAGE_SIZE + 1 : 0}</strong> to{' '}
                  <strong className="text-slate-900 dark:text-white font-mono">{Math.min(docPage * DOC_PAGE_SIZE, filteredDoctorsList.length)}</strong> of{' '}
                  <strong className="text-slate-900 dark:text-white font-mono">{filteredDoctorsList.length}</strong> doctors
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDocPage((p) => Math.max(1, p - 1))}
                    disabled={docPage === 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-slate-800 dark:text-neutral-200 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    <ChevronLeft size={14} />
                    Prev
                  </button>

                  <div className="flex items-center gap-1 px-1">
                    {Array.from({ length: totalDocPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalDocPages || Math.abs(p - docPage) <= 1)
                      .map((p, idx, arr) => {
                        const prevP = arr[idx - 1];
                        const showEllipsis = prevP && p - prevP > 1;
                        return (
                          <span key={p} className="flex items-center">
                            {showEllipsis && <span className="px-1 text-neutral-400 font-bold">...</span>}
                            <button
                              type="button"
                              onClick={() => setDocPage(p)}
                              className={`min-w-[28px] h-7 px-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${docPage === p
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
                                }`}
                            >
                              {p}
                            </button>
                          </span>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDocPage((p) => Math.min(totalDocPages, p + 1))}
                    disabled={docPage === totalDocPages}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed text-slate-800 dark:text-neutral-200 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    Next
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </GlassCard>
          </div>
        )}
      </div >
    </ResponsiveLayout >
  );
}
