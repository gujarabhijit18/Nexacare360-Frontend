import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Eye,
  Loader2,
  LogIn,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { toast } from '@/hooks/useToast';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, SearchFilterBar } from '@/modules/pharmacy/components';
import { StatCard } from '@/components/cards/StatCard';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { clearApiCache, getApiErrorMessage } from '@/api/api';
import type { DoctorOption, VisitAppointment, VisitStatus } from '../types';
import {
  AssignDoctorModal,
  CheckInModal,
  CheckOutConfirmModal,
  CompleteVisitConfirmModal,
  VisitStatusBadge,
  VisitTrackingDrawer,
} from '../components';
import {
  advanceVisitStatus,
  fetchDoctors,
  fetchTodayVisits,
  fetchTodayVisitsWithSummary,
  fetchVisitTrackingDetail,
  getNextVisitStatus,
  getTodayVisitsSummary,
  isAppointmentBeforeScheduledTime,
  isTodayDate,
  searchVisits,
  type TodayVisitsSummary,
} from '../services/checkInService';
import { canViewVisitTracking, normalizeVisitTrackingDetail } from '../services/visitTrackingRules';
import { isAppointmentConfirmed } from '../services/tokenService';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { normalizeAppLanguage } from '@/i18n';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const ACTION_LABELS: Partial<Record<VisitStatus, string>> = {
  Scheduled: 'Check-In',
  Arrived: 'Check-In',
  'Checked In': 'Check-Out',
  'In Consultation': 'Check-Out',
};

function getDateTimeParts(dateStr?: string, timeStr?: string, locale = 'en-IN'): { formattedDate: string; formattedTime: string } {
  let formattedDate = '—';
  let formattedTime = '';

  if (dateStr && dateStr.trim()) {
    const cleanStr = dateStr.trim();
    const ymdMatch = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
      const year = parseInt(ymdMatch[1], 10);
      const month = parseInt(ymdMatch[2], 10) - 1;
      const day = parseInt(ymdMatch[3], 10);
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) {
        formattedDate = new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(date);
      }
    } else {
      try {
        const d = new Date(cleanStr);
        if (!isNaN(d.getTime())) {
          formattedDate = new Intl.DateTimeFormat(locale, {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }).format(d);
        }
      } catch {
        formattedDate = cleanStr;
      }
    }
  }

  if (timeStr && timeStr.trim()) {
    formattedTime = timeStr.trim().toLowerCase();
  } else if (dateStr && dateStr.includes('T')) {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        formattedTime = new Intl.DateTimeFormat(locale, {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(d).toLowerCase();
      }
    } catch {
      // fallback
    }
  }

  return { formattedDate, formattedTime };
}

function isFutureDate(dateStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const cleanDate = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(cleanDate)) {
    return cleanDate.substring(0, 10) > todayStr;
  }

  const parsed = new Date(cleanDate);
  if (isNaN(parsed.getTime())) return false;

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parsedStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return parsedStart.getTime() > todayStart.getTime();
}

export function CheckInCheckOutPage() {
  const { t, i18n } = useTranslation();
  const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';

  const { role } = useRoleNav();
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const { patients } = useApp();
  const [todayVisits, setTodayVisits] = useState<VisitAppointment[]>([]);
  const [visits, setVisits] = useState<VisitAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInVisit, setCheckInVisit] = useState<VisitAppointment | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignVisit, setAssignVisit] = useState<VisitAppointment | null>(null);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [checkOutVisit, setCheckOutVisit] = useState<VisitAppointment | null>(null);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeVisit, setCompleteVisit] = useState<VisitAppointment | null>(null);

  const [trackingVisit, setTrackingVisit] = useState<VisitAppointment | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const trackingReqIdRef = useRef(0);

  const [statusFilter, setStatusFilter] = useState<'ALL' | VisitStatus>('ALL');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [todaySummary, setTodaySummary] = useState<TodayVisitsSummary | null>(null);
  const fetchIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const incomingStatus =
      location.state?.statusFilter ||
      location.state?.status ||
      searchParams.get('status') ||
      searchParams.get('statusFilter');

    if (incomingStatus && typeof incomingStatus === 'string') {
      const clean = incomingStatus.trim();
      const validStatuses: ('ALL' | VisitStatus)[] = [
        'ALL',
        'Scheduled',
        'Confirmed',
        'Arrived',
        'Checked In',
        'In Consultation',
        'Completed',
        'Checked Out',
      ];
      const match = validStatuses.find(
        (s) =>
          s.toLowerCase() === clean.toLowerCase() ||
          s.toLowerCase().replace(/\s+/g, '') === clean.toLowerCase().replace(/[-_]/g, '')
      );
      if (match) {
        setStatusFilter(match);
      }
    }
  }, [location.state, searchParams]);

  const loadVisits = useCallback(async (customStatus?: 'ALL' | VisitStatus, customSearch?: string) => {
    const requestId = ++fetchIdRef.current;
    setLoading(true);
    setError(null);
    clearApiCache('/appointments');
    clearApiCache('/appointments/today');
    const activeStatus = customStatus !== undefined ? customStatus : statusFilter;
    const activeSearch = customSearch !== undefined ? customSearch : debouncedSearch;

    try {
      const { visits: todayData, summary } = await fetchTodayVisitsWithSummary({
        status: activeStatus,
        search: activeSearch,
      });
      if (requestId !== fetchIdRef.current) return;
      if (activeStatus === 'ALL' && !activeSearch.trim()) {
        setTodayVisits(todayData);
      }
      if (summary) {
        setTodaySummary(summary);
      }
      setVisits(todayData);
    } catch (err) {
      if (requestId !== fetchIdRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (requestId === fetchIdRef.current) {
        setLoading(false);
      }
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  // Pre-load doctors list on mount for name lookup/resolution
  useEffect(() => {
    fetchDoctors().then(setDoctors).catch(() => { });
  }, []);

  const enrichVisitList = useCallback((list: VisitAppointment[]) => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    return list
      .filter((v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled')
      .map((v) => {
        let pName = v.patientName;
        const p = patients.find(
          (pat) =>
            String(pat.id).toLowerCase() === String(v.patientId).toLowerCase() ||
            (pat.dbId && String(pat.dbId) === String(v.patientId)) ||
            String(pat.id).toLowerCase() === String(v.patientName).toLowerCase()
        );
        if (p) {
          pName = p.name;
        } else if (!pName || pName === 'Unknown Patient' || pName.includes('#') || /^\d+$/.test(pName.trim())) {
          pName = `Patient #${v.patientId || v.appointmentId}`;
        }

        let dName = v.doctorName;
        const d = doctors.find(
          (doc) =>
            String(doc.id).toLowerCase() === String(v.doctorId).toLowerCase() ||
            String(doc.id).toLowerCase() === String(v.doctorName).toLowerCase()
        );
        if (d) {
          dName = d.name;
        } else if (!dName || dName === 'Unknown Doctor' || dName === 'Dr. ' || dName.includes('#') || /^(Dr\.\s*)?\d+$/.test(dName.trim())) {
          dName = 'Unknown Doctor';
        }

        return {
          ...v,
          patientName: pName || 'Unknown Patient',
          doctorName: dName || 'Unknown Doctor',
          appointmentDate: v.appointmentDate || todayStr,
        };
      });
  }, [patients, doctors]);

  const enrichedTodayVisits = useMemo(() => enrichVisitList(todayVisits), [todayVisits, enrichVisitList]);
  const enrichedVisits = useMemo(() => enrichVisitList(visits), [visits, enrichVisitList]);

  const stats = useMemo(() => {
    const isCheckedInStatus = (status?: string) => {
      const s = String(status || '').toLowerCase().trim();
      return (
        s === 'checked in' ||
        s === 'checked-in' ||
        s === 'checked_in' ||
        s === 'in consultation' ||
        s === 'in-progress' ||
        s === 'in_progress' ||
        s === 'in_consultation'
      );
    };

    const isCheckedOutStatus = (status?: string) => {
      const s = String(status || '').toLowerCase().trim();
      return (
        s === 'checked out' ||
        s === 'checked-out' ||
        s === 'checked_out' ||
        s === 'completed'
      );
    };

    const localCheckedIn = enrichedTodayVisits.filter((v) => isCheckedInStatus(v.visitStatus)).length;
    const localCheckedOut = enrichedTodayVisits.filter((v) => isCheckedOutStatus(v.visitStatus)).length;

    // 1. Direct counts from Backend API Summary (Top priority)
    const apiTodayTotal = todaySummary?.total_today_appointments != null && !isNaN(Number(todaySummary.total_today_appointments))
      ? Number(todaySummary.total_today_appointments)
      : (todaySummary?.today_appointments != null && !isNaN(Number(todaySummary.today_appointments))
        ? Number(todaySummary.today_appointments)
        : (todaySummary?.total_appointments != null && !isNaN(Number(todaySummary.total_appointments))
          ? Number(todaySummary.total_appointments)
          : (todaySummary?.total != null && !isNaN(Number(todaySummary.total))
            ? Number(todaySummary.total)
            : enrichedTodayVisits.length)));

    const apiCheckedIn = todaySummary?.checked_in != null && !isNaN(Number(todaySummary.checked_in))
      ? Number(todaySummary.checked_in)
      : (todaySummary?.total_checked_in != null && !isNaN(Number(todaySummary.total_checked_in))
        ? Number(todaySummary.total_checked_in)
        : (todaySummary?.checked_in_count != null && !isNaN(Number(todaySummary.checked_in_count))
          ? Number(todaySummary.checked_in_count)
          : null));

    const apiCheckedOut = todaySummary?.checked_out != null && !isNaN(Number(todaySummary.checked_out))
      ? Number(todaySummary.checked_out)
      : (todaySummary?.total_checked_out != null && !isNaN(Number(todaySummary.total_checked_out))
        ? Number(todaySummary.total_checked_out)
        : (todaySummary?.checked_out_count != null && !isNaN(Number(todaySummary.checked_out_count))
          ? Number(todaySummary.checked_out_count)
          : null));

    return {
      today: apiTodayTotal,
      checkedIn: apiCheckedIn != null ? apiCheckedIn : localCheckedIn,
      checkedOut: apiCheckedOut != null ? apiCheckedOut : localCheckedOut,
    };
  }, [enrichedTodayVisits, todaySummary]);

  const filteredVisits = useMemo(() => {
    return enrichedVisits.filter((v) => {
      if (v.visitStatus === 'Cancelled' || String(v.visitStatus).toLowerCase() === 'cancelled') {
        return false;
      }

      if (statusFilter !== 'ALL') {
        const s = String(v.visitStatus || '').toLowerCase().trim();
        if (statusFilter === 'Checked In') {
          const isCheckedIn = (
            s === 'checked in' ||
            s === 'checked-in' ||
            s === 'checked_in' ||
            s === 'in consultation' ||
            s === 'in-progress' ||
            s === 'in_progress' ||
            s === 'in_consultation'
          );
          if (!isCheckedIn) {
            return false;
          }
        } else if (statusFilter === 'Checked Out') {
          if (s !== 'checked out' && s !== 'checked-out' && s !== 'checked_out') {
            return false;
          }
        } else if (statusFilter === 'Confirmed') {
          if (s !== 'confirmed' && s !== 'confirm') {
            return false;
          }
        } else if (statusFilter === 'Completed') {
          if (s !== 'completed') {
            return false;
          }
        } else if (statusFilter === 'Scheduled') {
          if (s !== 'scheduled' && s !== 'pending' && s !== 'arrived') {
            return false;
          }
        } else if (v.visitStatus !== statusFilter) {
          return false;
        }
      }

      const q = search.trim().toLowerCase();
      if (!q) return true;

      const terms = q.split(/\s+/).filter(Boolean);

      const p = patients.find(
        (pat) =>
          String(pat.id).toLowerCase() === String(v.patientId).toLowerCase() ||
          (pat.dbId && String(pat.dbId) === String(v.patientId))
      );

      const searchableText = [
        v.appointmentNumber,
        v.appointmentId,
        v.patientName,
        v.patientId,
        p?.phone,
        p?.email,
        v.doctorName,
        v.doctorId,
        v.appointmentDate,
        v.appointmentTime,
        v.visitStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return terms.every((term) => searchableText.includes(term));
    });
  }, [enrichedVisits, patients, search, statusFilter]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const updateVisitInList = (updated: VisitAppointment) => {
    setTodayVisits((prev) => prev.map((v) => (v.appointmentId === updated.appointmentId ? updated : v)));
    setVisits((prev) => prev.map((v) => (v.appointmentId === updated.appointmentId ? updated : v)));
  };

  const handleViewTracking = async (visit: VisitAppointment) => {
    const matchedPatient = patients.find(
      (pat) =>
        String(pat.id).toLowerCase() === String(visit.patientId).toLowerCase() ||
        (pat.dbId && String(pat.dbId) === String(visit.patientId))
    );
    const patientLookup = matchedPatient
      ? {
          phone: matchedPatient.phone,
          email: matchedPatient.email,
          code: String(matchedPatient.id),
        }
      : undefined;

    const initialDetail = normalizeVisitTrackingDetail(visit, undefined, patientLookup);
    setTrackingVisit(initialDetail);

    const reqId = ++trackingReqIdRef.current;
    setTrackingLoading(true);
    try {
      const liveDetail = await fetchVisitTrackingDetail(initialDetail);
      if (reqId !== trackingReqIdRef.current) return;
      const merged = normalizeVisitTrackingDetail(liveDetail, undefined, patientLookup);
      setTrackingVisit(merged);
      updateVisitInList(merged);
    } finally {
      if (reqId === trackingReqIdRef.current) {
        setTrackingLoading(false);
      }
    }
  };

  const handleSimpleAdvance = async (visit: VisitAppointment) => {
    const next = getNextVisitStatus(visit.visitStatus);
    if (!next) return;

    if ((next === 'Checked In' || visit.visitStatus === 'Scheduled') && isFutureDate(visit.appointmentDate)) {
      setError("Check-In is only active for current day's appointments.");
      return;
    }

    if (next === 'Checked In') {
      if (!isAppointmentConfirmed(visit.appointmentId, visit.visitStatus)) {
        setError('Check-In is disabled until the appointment is confirmed on the Token Management page.');
        return;
      }
      setCheckInVisit(visit);
      setCheckInOpen(true);
      return;
    }
    if (next === 'Checked Out') {
      if (isAppointmentBeforeScheduledTime(visit.appointmentDate, visit.appointmentTime)) {
        const { formattedTime } = getDateTimeParts(visit.appointmentDate, visit.appointmentTime);
        const timeSuffix = formattedTime || visit.appointmentTime ? ` (${formattedTime || visit.appointmentTime})` : '';
        const warn = `Appointment cannot complete before scheduled time${timeSuffix}.`;
        toast.warning(warn);
        setWarningMsg(warn);
        setError(null);
        return;
      }
      setWarningMsg(null);
      setCheckOutVisit(visit);
      setCheckOutOpen(true);
      return;
    }
    if (next === 'Completed') {
      setCompleteVisit(visit);
      setCompleteOpen(true);
      return;
    }

    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(visit, next);
      updateVisitInList(updated);
      showSuccess(`${visit.patientName} — ${next}`);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (visit: VisitAppointment, targetStatus: VisitStatus) => {
    if (targetStatus === visit.visitStatus) return;

    const currentLower = String(visit.visitStatus || '').toLowerCase();
    if (currentLower === 'completed' || currentLower === 'cancelled' || currentLower === 'canceled') {
      setError('Finalized appointment status cannot be changed.');
      return;
    }

    if (targetStatus === 'Checked In' && isFutureDate(visit.appointmentDate)) {
      setError("Check-In is only active for current day's appointments.");
      return;
    }

    if (targetStatus === 'Checked In') {
      if (!isAppointmentConfirmed(visit.appointmentId, visit.visitStatus)) {
        setError('Check-In is disabled until the appointment is confirmed on the Token Management page.');
        return;
      }
      setCheckInVisit(visit);
      setCheckInOpen(true);
      return;
    }
    if (targetStatus === 'Checked Out') {
      if (isAppointmentBeforeScheduledTime(visit.appointmentDate, visit.appointmentTime)) {
        const { formattedTime } = getDateTimeParts(visit.appointmentDate, visit.appointmentTime);
        const timeSuffix = formattedTime || visit.appointmentTime ? ` (${formattedTime || visit.appointmentTime})` : '';
        const warn = `Appointment cannot complete before scheduled time${timeSuffix}.`;
        toast.warning(warn);
        setWarningMsg(warn);
        setError(null);
        return;
      }
      setWarningMsg(null);
      setCheckOutVisit(visit);
      setCheckOutOpen(true);
      return;
    }
    if (targetStatus === 'Completed') {
      setCompleteVisit(visit);
      setCompleteOpen(true);
      return;
    }

    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(visit, targetStatus);
      updateVisitInList(updated);
      showSuccess(`${visit.patientName} — Status set to ${targetStatus}`);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckInConfirm = async () => {
    if (!checkInVisit) return;
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(checkInVisit, 'Checked In');
      updateVisitInList(updated);
      showSuccess(`${checkInVisit.patientName} checked in`);
      setCheckInOpen(false);
      setCheckInVisit(null);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleAssignConfirm = async () => {
    if (!assignVisit || !selectedDoctorId) return;
    const doctor = doctors.find((d) => d.id === selectedDoctorId);
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(assignVisit, 'Scheduled', {
        doctorId: selectedDoctorId,
        doctorName: doctor?.name ?? assignVisit.doctorName,
      });
      updateVisitInList(updated);
      showSuccess(`Doctor assigned to ${assignVisit.patientName}`);
      setAssignOpen(false);
      setAssignVisit(null);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOutConfirm = async () => {
    if (!checkOutVisit) return;
    if (isAppointmentBeforeScheduledTime(checkOutVisit.appointmentDate, checkOutVisit.appointmentTime)) {
      const { formattedTime } = getDateTimeParts(checkOutVisit.appointmentDate, checkOutVisit.appointmentTime);
      const timeSuffix = formattedTime || checkOutVisit.appointmentTime ? ` (${formattedTime || checkOutVisit.appointmentTime})` : '';
      const warn = `Appointment cannot complete before scheduled time${timeSuffix}.`;
      toast.warning(warn);
      setWarningMsg(warn);
      setError(null);
      setCheckOutOpen(false);
      setCheckOutVisit(null);
      return;
    }
    setWarningMsg(null);
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(checkOutVisit, 'Checked Out');
      updateVisitInList(updated);
      showSuccess(`${checkOutVisit.patientName} checked out`);
      setCheckOutOpen(false);
      setCheckOutVisit(null);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteConfirm = async () => {
    if (!completeVisit) return;
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(completeVisit, 'Completed');
      updateVisitInList(updated);
      showSuccess(`${completeVisit.patientName} — Completed`);
      setCompleteOpen(false);
      setCompleteVisit(null);
      await loadVisits();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (role !== 'reception') {
    return <Navigate to={`/${role}/dashboard`} replace />;
  }

  return (
    <AppThemeProvider>
      <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <PageTitleBlock
          title={t('checkInCheckOutPage.title')}
          subtitle={t('checkInCheckOutPage.subtitle')}
          titleClassName="text-2xl md:text-3xl font-bold text-white"
          subtitleClassName="text-neutral-400 text-sm mt-1"
        />
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 size={14} />
          {successMsg}
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            {error}
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-200 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {warningMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-amber-400 shrink-0" />
            {warningMsg}
          </div>
          <button type="button" onClick={() => setWarningMsg(null)} className="text-amber-200 hover:text-white cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => {
            setStatusFilter('ALL');
          }}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'ALL'
            ? 'ring-2 ring-indigo-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title="Click to view all appointments"
        >
          <StatCard
            title={t('checkInCheckOutPage.stats.todayAppointments')}
            value={`${stats.today}`}
            hint={t('checkInCheckOutPage.stats.todayHint')}
            icon={CalendarCheck}
            color="indigo"
            className="h-full"
          />
        </div>
        <div
          onClick={() => {
            const nextStatus = statusFilter === 'Checked In' ? 'ALL' : 'Checked In';
            setStatusFilter(nextStatus);
          }}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Checked In'
            ? 'ring-2 ring-emerald-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title="Click to filter Checked In"
        >
          <StatCard
            title={t('checkInCheckOutPage.stats.checkedIn')}
            value={`${stats.checkedIn}`}
            hint={t('checkInCheckOutPage.stats.checkedInHint')}
            icon={LogIn}
            color="emerald"
            className="h-full"
          />
        </div>
        <div
          onClick={() => {
            const nextStatus = statusFilter === 'Checked Out' ? 'ALL' : 'Checked Out';
            setStatusFilter(nextStatus);
          }}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Checked Out'
            ? 'ring-2 ring-sky-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title="Click to filter Checked Out"
        >
          <StatCard
            title={t('checkInCheckOutPage.stats.checkedOut')}
            value={`${stats.checkedOut}`}
            hint={t('checkInCheckOutPage.stats.checkedOutHint')}
            icon={LogOut}
            color="sky"
            className="h-full"
          />
        </div>
      </div>

      <div className="card glass-card rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-4 space-y-4 shadow-sm">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          placeholder={t('checkInCheckOutPage.searchPlaceholder')}
          filters={[
            {
              label: t('checkInCheckOutPage.statusFilterLabel', 'Status:'),
              value: statusFilter,
              options: [
                { value: 'ALL', label: t('checkInCheckOutPage.allStatus', 'All Status') },
                { value: 'Scheduled', label: 'Scheduled' },
                { value: 'Confirmed', label: 'Confirmed' },
                { value: 'Checked In', label: 'Checked In' },
                { value: 'Completed', label: 'Completed' },
                { value: 'Checked Out', label: 'Checked Out' },
              ],
              onChange: (val) => {
                setStatusFilter(val as 'ALL' | VisitStatus);
              },
              className: 'w-auto min-w-[135px]',
            },
          ]}
          onClearFilters={
            search.trim() || statusFilter !== 'ALL'
              ? () => {
                  setSearch('');
                  setDebouncedSearch('');
                  setStatusFilter('ALL');
                }
              : undefined
          }
          hasActiveFilters={Boolean(search.trim() || statusFilter !== 'ALL')}
        >
          <RefreshButton
            onRefresh={loadVisits}
            loading={loading}
            showText
            text={t('checkInCheckOutPage.refresh')}
          />
        </SearchFilterBar>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        ) : (
          <DataTable
            rows={filteredVisits}
            emptyText={search.trim() || statusFilter !== 'ALL' ? t('checkInCheckOutPage.table.emptyMatching') : t('checkInCheckOutPage.table.emptyToday')}
            columns={[
              {
                key: 'srNo',
                header: t('checkInCheckOutPage.table.srNo'),
                className: 'w-px whitespace-nowrap !px-3 text-center text-neutral-500 dark:text-neutral-400 font-bold',
                render: (_, __, rowIndex) => <span className="font-semibold text-neutral-700 dark:text-neutral-300">{rowIndex}</span>,
              },
              {
                key: 'id',
                header: t('checkInCheckOutPage.table.appointmentNumber'),
                className: 'whitespace-nowrap',
                render: (row) => <span className="font-bold text-neutral-900 dark:text-white font-mono">{row.appointmentNumber || row.appointmentId}</span>,
              },
              { key: 'patient', header: t('checkInCheckOutPage.table.patientName'), className: 'whitespace-nowrap font-bold text-neutral-900 dark:text-white', render: (row) => row.patientName },
              {
                key: 'doctor',
                header: t('checkInCheckOutPage.table.doctorName'),
                className: 'whitespace-nowrap text-neutral-700 dark:text-neutral-300',
                render: (row) => (
                  <span className="inline-flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/20 px-2.5 py-1 rounded-md border border-indigo-200/80 dark:border-indigo-500/30 shadow-xs">
                    {row.doctorName}
                  </span>
                ),
              },
              {
                key: 'dateTime',
                header: t('checkInCheckOutPage.table.dateTime', 'Scheduled At'),
                className: 'whitespace-nowrap',
                render: (row) => {
                  const { formattedDate, formattedTime } = getDateTimeParts(row.appointmentDate, row.appointmentTime, dateLocale);
                  return (
                    <div className="flex flex-col items-start leading-snug text-neutral-500 dark:text-neutral-400 font-medium text-xs">
                      <span className="text-neutral-800 dark:text-neutral-200 font-semibold">{formattedDate}</span>
                      {formattedTime && <span className="text-[11px] text-neutral-400 dark:text-neutral-500">{formattedTime}</span>}
                    </div>
                  );
                },
              },
              { key: 'status', header: t('checkInCheckOutPage.table.visitStatus'), className: 'whitespace-nowrap', render: (row) => <VisitStatusBadge status={row.visitStatus} /> },
              {
                key: 'action',
                header: t('checkInCheckOutPage.table.action'),
                className: 'whitespace-nowrap text-right',
                render: (row) => {
                  const s = row.visitStatus;
                  const showViewButton = canViewVisitTracking(s);
                  const viewLabel = t('checkInCheckOutPage.actions.view', 'View');
                  const viewButton = showViewButton ? (
                    <button
                      type="button"
                      onClick={() => handleViewTracking(row)}
                      title={`${viewLabel} — ${row.patientName}`}
                      aria-label={`${viewLabel} ${row.patientName}`}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 transition-all shadow-2xs cursor-pointer"
                    >
                      <Eye size={14} />
                    </button>
                  ) : null;

                  if (s === 'Completed' || s === 'Checked Out') {
                    return (
                      <div className="inline-flex items-center justify-end gap-2">
                        {viewButton}
                      </div>
                    );
                  }

                  const isCheckedIn = s === 'Checked In' || s === 'In Consultation';
                  const buttonText = isCheckedIn ? t('checkInCheckOutPage.actions.checkOut') : t('checkInCheckOutPage.actions.checkIn');
                  const isCheckOut = isCheckedIn;
                  const isConfirmed = isAppointmentConfirmed(row.appointmentId, row.visitStatus);
                  const isCheckOutBeforeTime = isCheckOut && isAppointmentBeforeScheduledTime(row.appointmentDate, row.appointmentTime);
                  const isButtonDisabled = actionLoading || (!isCheckOut && !isConfirmed);
                  const { formattedTime } = getDateTimeParts(row.appointmentDate, row.appointmentTime, dateLocale);

                  return (
                    <div className="inline-flex items-center justify-end gap-2">
                      {viewButton}
                      <button
                        type="button"
                        disabled={isButtonDisabled}
                        title={
                          isCheckOutBeforeTime
                            ? `Appointment cannot complete before scheduled time (${formattedTime || row.appointmentTime || 'scheduled time'})`
                            : !isCheckOut && !isConfirmed
                              ? 'Check-In is disabled until the appointment is confirmed on the Token Management page'
                              : `${buttonText} Patient`
                        }
                        onClick={() => handleSimpleAdvance(row)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${isCheckOut
                          ? 'bg-amber-100 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-500/30'
                          }`}
                      >
                        {isCheckOut ? <LogOut size={13} /> : <LogIn size={13} />}
                        {buttonText}
                      </button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </div>

      <CheckInModal
        open={checkInOpen}
        visit={checkInVisit}
        onConfirm={handleCheckInConfirm}
        onClose={() => {
          setCheckInOpen(false);
          setCheckInVisit(null);
        }}
        submitting={actionLoading}
      />

      <AssignDoctorModal
        open={assignOpen}
        visit={assignVisit}
        doctors={doctors}
        loadingDoctors={loadingDoctors}
        selectedDoctorId={selectedDoctorId}
        onDoctorChange={setSelectedDoctorId}
        onConfirm={handleAssignConfirm}
        onClose={() => {
          setAssignOpen(false);
          setAssignVisit(null);
        }}
        submitting={actionLoading}
      />

      <CheckOutConfirmModal
        open={checkOutOpen}
        visit={checkOutVisit}
        onConfirm={handleCheckOutConfirm}
        onClose={() => {
          setCheckOutOpen(false);
          setCheckOutVisit(null);
        }}
        submitting={actionLoading}
      />

      <CompleteVisitConfirmModal
        open={completeOpen}
        visit={completeVisit}
        onConfirm={handleCompleteConfirm}
        onClose={() => {
          setCompleteOpen(false);
          setCompleteVisit(null);
        }}
        submitting={actionLoading}
      />

      <VisitTrackingDrawer
        open={Boolean(trackingVisit)}
        visit={trackingVisit}
        loading={trackingLoading}
        locale={dateLocale}
        onClose={() => {
          trackingReqIdRef.current++;
          setTrackingLoading(false);
          setTrackingVisit(null);
        }}
      />
    </ResponsiveLayout>
    </AppThemeProvider>
  );
}
