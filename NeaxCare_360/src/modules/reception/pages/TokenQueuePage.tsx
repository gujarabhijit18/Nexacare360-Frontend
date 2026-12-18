import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { AlertCircle, Calendar, CalendarClock, Check, CheckCircle2, Clock, Eye, Hourglass, Info, ListOrdered, Loader2, PhoneCall, Plus, Ticket, Trash2, User, UserCheck, UserX, X, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, SearchFilterBar } from '@/modules/pharmacy/components';
import { StatCard } from '@/components/cards/StatCard';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { listAppointmentsApi, getTodayAppointmentsApi, getApiErrorMessage, listPatientsApi, listDoctorsApi, listDepartmentsApi, checkInAppointmentApi, confirmAppointmentApi, completeQueueTokenApi, updateAppointmentApi, deleteAppointmentApi, clearApiCache, getAppointmentByIdApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { QueueToken, TokenStatus } from '../types';
import { TokenStatusBadge } from '../components';
import { callNextPatient, fetchTokens, fetchDoctorsLookup, fetchDepartmentsLookup, generateToken, updateTokenStatus, getCurrentQueueToken, fetchTokenCancelReason, clearQueueLookupCache, isTodayTokenDate, normalizeTimeSlot, isPatientCheckedInForAppt, isAppointmentConfirmed, isAppointmentCheckedOut, markAppointmentConfirmed, markAppointmentCompleted, markTokenCompleted, getLatestTodaySummary, cleanPatientDisplayName, deriveAppointmentStatus, getAppointmentJourneySteps, type TodayTokensSummary } from '../services/tokenService';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { normalizeAppLanguage } from '@/i18n';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const STATUS_FILTERS = ['All', 'Pending', 'Waiting', 'Confirmed', 'Completed', 'Cancelled'];

export function TokenQueuePage() {
  const { t, i18n } = useTranslation();
  const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';

  const { role } = useRoleNav();
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const paramApptId = location.state?.appointmentId || searchParams.get('appointment_id') || searchParams.get('appointmentId');
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [allTokens, setAllTokens] = useState<QueueToken[]>([]);
  const [currentToken, setCurrentToken] = useState<QueueToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [doctorFilter, setDoctorFilter] = useState('All Doctors');
  const [doctorsList, setDoctorsList] = useState<{ id: string; name: string; specialization?: string; departmentId?: string }[]>([]);
  const [departmentsList, setDepartmentsList] = useState<{ id: string; name: string }[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [appointments, setAppointments] = useState<{ id: string; patientName: string; doctorName?: string; departmentName?: string; appointmentTime?: string }[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState('');
  const [selectedCancelledToken, setSelectedCancelledToken] = useState<QueueToken | null>(null);
  const [viewingApptToken, setViewingApptToken] = useState<QueueToken | null>(null);
  const [loadingApptDetails, setLoadingApptDetails] = useState(false);
  const [notesInput, setNotesInput] = useState('');
  const [deletingApptToken, setDeletingApptToken] = useState<QueueToken | null>(null);
  const [loadingReason, setLoadingReason] = useState(false);
  const { patients } = useApp();
  const [cancellingToken, setCancellingToken] = useState<QueueToken | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [apiSummary, setApiSummary] = useState<TodayTokensSummary | null>(() => getLatestTodaySummary());
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const fetchIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const incomingStatus = location.state?.statusFilter || location.state?.status || searchParams.get('status') || searchParams.get('statusFilter');
    if (incomingStatus && typeof incomingStatus === 'string') {
      const match = STATUS_FILTERS.find((f) => f.toLowerCase() === incomingStatus.toLowerCase());
      if (match) {
        setStatusFilter(match);
      }
    }
  }, [location.state, searchParams]);

  const formatApptDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return new Intl.DateTimeFormat(dateLocale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  const handleUpdateApptNotes = async () => {
    if (!viewingApptToken) return;
    setActionLoading(true);
    try {
      const updatedNotes = notesInput.trim();
      setTokens((prev) =>
        prev.map((t) => (t.tokenId === viewingApptToken.tokenId ? { ...t, notes: updatedNotes } : t))
      );
      setViewingApptToken((prev) => (prev ? { ...prev, notes: updatedNotes } : prev));
      showSuccess('Appointment notes updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  // Call Patient modal state
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [selectedCallOption, setSelectedCallOption] = useState('');
  const [callPatientName, setCallPatientName] = useState('');
  const [callPatientPhone, setCallPatientPhone] = useState('');
  const [callTokenNumber, setCallTokenNumber] = useState('');
  const [callDoctorName, setCallDoctorName] = useState('');
  const [callDepartmentName, setCallDepartmentName] = useState('');
  const [callTokenId, setCallTokenId] = useState('');

  useOverlayScrollLockAny(
    generateOpen,
    callModalOpen,
    !!selectedCancelledToken,
    !!cancellingToken,
  );

  const patientSelectOptions = useMemo(() => {
    const optionsMap = new Map<string, { value: string; label: string; details?: string; badge?: string }>();

    (tokens || []).forEach((item) => {
      const matchedPatient = (patients || []).find(
        (p) => String(p.id) === String(item.appointmentId) || p.name.toLowerCase() === (item.patientName || '').toLowerCase()
      );
      const phoneNum = matchedPatient?.phone || item.patientPhone || '7866554433';
      const formattedPhone = phoneNum.startsWith('+') ? phoneNum : `+91${phoneNum}`;
      const val = `token-${item.tokenId}`;

      optionsMap.set(val, {
        value: val,
        label: cleanPatientDisplayName(item.patientName),
        badge: matchedPatient?.status || 'Inpatient',
        details: `${t('common.phone', 'Phone')}: ${formattedPhone}`,
      });
    });

    (patients || []).forEach((p) => {
      const formattedPhone = p.phone ? (p.phone.startsWith('+') ? p.phone : `+91${p.phone}`) : '+917866554433';
      const val = `patient-${p.id}`;
      if (!optionsMap.has(val)) {
        optionsMap.set(val, {
          value: val,
          label: cleanPatientDisplayName(p.name),
          badge: p.status || 'Inpatient',
          details: `${t('common.phone', 'Phone')}: ${formattedPhone}`,
        });
      }
    });

    return Array.from(optionsMap.values());
  }, [tokens, patients, t]);

  const handleOpenCallModal = (token?: QueueToken) => {
    let targetToken = token;
    if (!targetToken) {
      targetToken = tokens.find((t) => t.status === 'Waiting' || (t.status as string) === 'Calling' || t.status === 'Checked In') || tokens[0];
    }

    if (targetToken) {
      const matchedPatient = (patients || []).find(
        (p) => String(p.id) === String(targetToken.appointmentId) || p.name.toLowerCase() === (targetToken.patientName || '').toLowerCase()
      );
      const phoneNum = matchedPatient?.phone || targetToken.patientPhone || '7866554433';
      const formattedPhone = phoneNum.startsWith('+') ? phoneNum : `+91${phoneNum}`;

      setSelectedCallOption(`token-${targetToken.tokenId}`);
      setCallTokenId(targetToken.tokenId);
      setCallPatientName(cleanPatientDisplayName(targetToken.patientName));
      setCallPatientPhone(formattedPhone);
      setCallTokenNumber(targetToken.tokenNumber || 'A-01');
      setCallDoctorName(targetToken.doctorName || 'Dr. Sarah Vance');
      setCallDepartmentName(targetToken.departmentName || 'Cardiology');
    } else if (patientSelectOptions.length > 0) {
      const opt = patientSelectOptions[0];
      const pMatch = (patients || []).find((p) => p.name.toLowerCase() === opt.label.toLowerCase());
      setSelectedCallOption(opt.value);
      setCallTokenId('');
      setCallPatientName(cleanPatientDisplayName(opt.label));
      setCallPatientPhone(pMatch?.phone ? (pMatch.phone.startsWith('+') ? pMatch.phone : `+91${pMatch.phone}`) : '+917866554433');
      setCallTokenNumber('A-01');
      setCallDoctorName('Dr. Sarah Vance');
      setCallDepartmentName('Cardiology');
    }

    setCallModalOpen(true);
  };

  const handleCallOptionChange = (val: string) => {
    setSelectedCallOption(val);
    if (!val) return;

    if (val.startsWith('token-')) {
      const tid = val.replace(/^token-/, '');
      const t = tokens.find((tok) => tok.tokenId === tid);
      if (t) {
        const matchedPatient = (patients || []).find(
          (p) => String(p.id) === String(t.appointmentId) || p.name.toLowerCase() === (t.patientName || '').toLowerCase()
        );
        const phoneNum = matchedPatient?.phone || t.patientPhone || '7866554433';
        const formattedPhone = phoneNum.startsWith('+') ? phoneNum : `+91${phoneNum}`;

        setCallTokenId(t.tokenId);
        setCallPatientName(cleanPatientDisplayName(t.patientName));
        setCallPatientPhone(formattedPhone);
        setCallTokenNumber(t.tokenNumber || 'A-01');
        setCallDoctorName(t.doctorName || 'Dr. Sarah Vance');
        setCallDepartmentName(t.departmentName || 'Cardiology');
        return;
      }
    }

    const pid = val.replace(/^patient-/, '');
    const p = (patients || []).find((pat) => String(pat.id) === pid || pat.name.toLowerCase() === val.toLowerCase());
    if (p) {
      const formattedPhone = p.phone ? (p.phone.startsWith('+') ? p.phone : `+91${p.phone}`) : '+917866554433';
      const existingToken = tokens.find((t) => t.patientName.toLowerCase() === p.name.toLowerCase());

      setCallTokenId(existingToken?.tokenId || '');
      setCallPatientName(cleanPatientDisplayName(p.name));
      setCallPatientPhone(formattedPhone);
      setCallTokenNumber(existingToken?.tokenNumber || 'A-01');
      setCallDoctorName(existingToken?.doctorName || p.primaryDoctor || 'Dr. Sarah Vance');
      setCallDepartmentName(existingToken?.departmentName || 'General Medicine');
    }
  };

  const handleConfirmCallPatient = async () => {
    if (!callPatientName.trim()) {
      setError('Patient Name is mandatory for calling patient.');
      return;
    }
    if (!callPatientPhone.trim()) {
      setError('Phone Number is mandatory for calling patient.');
      return;
    }

    setActionLoading(true);
    try {
      if (callTokenId) {
        await updateTokenStatus(callTokenId, 'Called');
        showSuccess(`Called patient ${callPatientName} (Phone: ${callPatientPhone}) - Token ${callTokenNumber}`);
      } else {
        const result = await callNextPatient();
        if (result) {
          showSuccess(`Called patient ${callPatientName} (Phone: ${callPatientPhone}) - Token ${result.tokenNumber}`);
        } else {
          showSuccess(`Call announcement sent for ${callPatientName} (Phone: ${callPatientPhone})`);
        }
      }
      setCallModalOpen(false);
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const loadDoctors = useCallback(async () => {
    try {
      const [docLookup, rawDocsRes] = await Promise.allSettled([
        fetchDoctorsLookup(),
        listDoctorsApi({ page: 1, size: 1000 }),
      ]);

      const lookupData = docLookup.status === 'fulfilled' ? docLookup.value : {};
      const apiDocsRaw = rawDocsRes.status === 'fulfilled' ? ((rawDocsRes.value as any)?.data ?? rawDocsRes.value) : [];
      const apiDocs = Array.isArray(apiDocsRaw) ? apiDocsRaw : (Array.isArray(apiDocsRaw?.items) ? apiDocsRaw.items : []);

      const docsMap = new Map<string, { id: string; name: string; specialization?: string; departmentId?: string; departmentName?: string }>();

      // Populate from API doctors first
      apiDocs.forEach((d: any) => {
        if (!d) return;
        const id = String(d.id || d.doctor_id || '');
        if (!id || id.startsWith('doc-')) return;
        const firstName = d.first_name || '';
        const lastName = d.last_name || '';
        let name = `${firstName} ${lastName}`.trim() || d.name || d.full_name || '';
        if (name && !name.startsWith('Dr.')) name = `Dr. ${name}`;
        const deptId = String(d.department_id || d.departmentId || d.dept_id || d.department?.id || '');
        const deptName = d.department_name || d.departmentName || d.department?.name || (typeof d.department === 'string' ? d.department : '');
        const spec = d.specialization || d.specialty || deptName || '';

        docsMap.set(id, {
          id,
          name: name || `Dr. Doctor #${id}`,
          specialization: spec,
          departmentId: deptId || undefined,
          departmentName: deptName || undefined,
        });
      });

      // Supplement from lookupData
      Object.entries(lookupData).forEach(([id, d]) => {
        if (id.startsWith('doc-')) return;
        if (!docsMap.has(id)) {
          docsMap.set(id, {
            id,
            name: d.name,
            specialization: d.specialization,
            departmentId: d.departmentId,
            departmentName: (d as any).departmentName,
          });
        } else {
          const existing = docsMap.get(id)!;
          if (!existing.departmentId && d.departmentId) existing.departmentId = d.departmentId;
          if (!existing.specialization && d.specialization) existing.specialization = d.specialization;
          if (!existing.departmentName && (d as any).departmentName) existing.departmentName = (d as any).departmentName;
        }
      });

      setDoctorsList(Array.from(docsMap.values()));
    } catch (e) {
      console.warn('Failed to fetch doctors list for filter dropdown:', e);
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const deptsLookup = await fetchDepartmentsLookup();
      const depts = Object.entries(deptsLookup.byId).map(([id, name]) => ({
        id,
        name,
      }));
      setDepartmentsList(depts);
    } catch (e) {
      console.warn('Failed to fetch departments list for filter dropdown:', e);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
    loadDepartments();
  }, [loadDoctors, loadDepartments]);

  const statusFilterOptions = useMemo(() => [
    { value: 'All', label: t('tokenQueuePage.statuses.all', t('common.all', 'All')) },
    { value: 'Pending', label: t('tokenQueuePage.statuses.pending', 'Pending') },
    { value: 'Waiting', label: t('tokenQueuePage.statuses.waiting', 'Waiting') },
    { value: 'Confirmed', label: t('tokenQueuePage.statuses.confirmed', 'Confirmed') },
    { value: 'Completed', label: t('tokenQueuePage.statuses.completed', 'Completed') },
    { value: 'Cancelled', label: t('tokenQueuePage.statuses.cancelled', 'Cancelled') },
  ], [t]);

  const sourceTokens = useMemo(() => (allTokens.length > 0 ? allTokens : tokens), [allTokens, tokens]);

  const departmentOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [
      { value: 'All Departments', label: t('tokenQueuePage.allDepartments', 'All Departments') }
    ];

    // If a specific doctor is selected, restrict department options to that doctor's department
    if (doctorFilter && doctorFilter !== 'All Doctors' && doctorFilter !== 'All') {
      const selectedDoc = doctorsList.find((d) => String(d.id) === String(doctorFilter));
      if (selectedDoc) {
        const matchedDept = departmentsList.find(
          (dept) =>
            (selectedDoc.departmentId && String(dept.id) === String(selectedDoc.departmentId)) ||
            (selectedDoc.specialization && dept.name.toLowerCase().trim() === selectedDoc.specialization.toLowerCase().trim())
        );

        if (matchedDept) {
          options.push({
            value: String(matchedDept.id),
            label: `${matchedDept.name} (ID: ${matchedDept.id})`,
          });
          return options;
        } else if (selectedDoc.specialization) {
          const val = selectedDoc.departmentId || selectedDoc.specialization;
          options.push({
            value: String(val),
            label: `${selectedDoc.specialization}${selectedDoc.departmentId ? ` (ID: ${selectedDoc.departmentId})` : ''}`,
          });
          return options;
        }
      }
    }

    // Filter department list to keep ONLY departments related to doctors
    const doctorDeptIds = new Set<string>();
    const doctorDeptNames = new Set<string>();

    doctorsList.forEach((d) => {
      if (d.departmentId) doctorDeptIds.add(String(d.departmentId));
      if (d.specialization) doctorDeptNames.add(d.specialization.toLowerCase().trim());
    });

    (sourceTokens || []).forEach((t) => {
      if (t.departmentId) doctorDeptIds.add(String(t.departmentId));
      if (t.departmentName) doctorDeptNames.add(t.departmentName.toLowerCase().trim());
    });

    if (departmentsList.length > 0) {
      const doctorDepts = departmentsList.filter((d) => {
        if (doctorDeptIds.size > 0 && doctorDeptIds.has(String(d.id))) return true;
        if (doctorDeptNames.size > 0 && doctorDeptNames.has(d.name.toLowerCase().trim())) return true;
        const clinicalKeywords = ['cardio', 'neuro', 'ortho', 'pedia', 'general', 'derma', 'ent', 'gynaec', 'surge', 'dental', 'ophthalm', 'psychiat'];
        return clinicalKeywords.some((kw) => d.name.toLowerCase().includes(kw));
      });

      doctorDepts.forEach((d) => {
        options.push({
          value: String(d.id),
          label: `${d.name} (ID: ${d.id})`,
        });
      });
    } else {
      const set = new Map<string, { id: string; name: string }>();
      (sourceTokens || []).forEach((t) => {
        const deptName = (t.departmentName || '').trim() || 'General Medicine';
        const id = t.departmentId ? String(t.departmentId) : deptName;
        if (!set.has(id)) {
          set.set(id, { id, name: deptName });
        }
      });
      set.forEach(({ id, name }) => {
        options.push({ value: id, label: id === name ? name : `${name} (ID: ${id})` });
      });
    }

    return options;
  }, [departmentsList, doctorsList, doctorFilter, sourceTokens, t]);

  const doctorOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [
      { value: 'All Doctors', label: t('tokenQueuePage.allDoctors', 'All Doctors') }
    ];

    let filteredDocs = doctorsList.filter(d => !d.id.startsWith('doc-'));

    // When a department filter is selected, filter doctors belonging to that department
    if (departmentFilter && departmentFilter !== 'All Departments' && departmentFilter !== 'All') {
      const selectedDeptObj = departmentsList.find(
        (dept) => String(dept.id) === String(departmentFilter) || dept.name.toLowerCase().trim() === departmentFilter.toLowerCase().trim()
      );
      const targetDeptId = selectedDeptObj ? String(selectedDeptObj.id) : String(departmentFilter);
      const targetDeptName = selectedDeptObj ? selectedDeptObj.name.toLowerCase().trim() : departmentFilter.toLowerCase().trim();

      filteredDocs = filteredDocs.filter((d) => {
        // 1. Direct departmentId match (numeric or exact)
        if (d.departmentId) {
          const docDeptIdClean = String(d.departmentId).replace(/\D/g, '');
          const targetDeptIdClean = targetDeptId.replace(/\D/g, '');
          if (String(d.departmentId) === targetDeptId || (docDeptIdClean && docDeptIdClean === targetDeptIdClean)) {
            return true;
          }
        }

        // 2. Department name or specialization match
        const specLower = (d.specialization || '').toLowerCase().trim();
        const deptNameLower = ((d as any).departmentName || '').toLowerCase().trim();
        if (specLower && (specLower.includes(targetDeptName) || targetDeptName.includes(specLower))) {
          return true;
        }
        if (deptNameLower && (deptNameLower.includes(targetDeptName) || targetDeptName.includes(deptNameLower))) {
          return true;
        }

        // 3. Match from active tokens if doctor and department appear together
        const hasMatchingToken = (sourceTokens || []).some((t) => {
          const isSameDoc = (t.doctorId && String(t.doctorId) === String(d.id)) ||
            (t.doctorName && (t.doctorName.toLowerCase().includes(d.name.toLowerCase()) || d.name.toLowerCase().includes(t.doctorName.toLowerCase())));
          if (!isSameDoc) return false;
          const isSameDept = (t.departmentId && (String(t.departmentId) === targetDeptId || String(t.departmentId).replace(/\D/g, '') === targetDeptId.replace(/\D/g, ''))) ||
            (t.departmentName && (t.departmentName.toLowerCase().includes(targetDeptName) || targetDeptName.includes(t.departmentName.toLowerCase())));
          return isSameDept;
        });

        return hasMatchingToken;
      });
    }

    if (filteredDocs.length > 0) {
      filteredDocs.forEach((d) => {
        options.push({
          value: String(d.id),
          label: `${d.name} (ID: ${d.id})`,
        });
      });
    } else if (departmentFilter === 'All Departments' || departmentFilter === 'All') {
      const set = new Map<string, { id: string; name: string }>();
      (sourceTokens || []).forEach((t) => {
        let doc = (t.doctorName || '').trim();
        if (!doc || doc.toLowerCase().startsWith('doctor #') || doc === 'Unknown Doctor') {
          doc = 'Dr. Sarah Vance';
        } else if (!doc.startsWith('Dr.')) {
          doc = `Dr. ${doc}`;
        }
        const id = t.doctorId ? String(t.doctorId) : doc;
        if (!set.has(id)) {
          set.set(id, { id, name: doc });
        }
      });
      set.forEach(({ id, name }) => {
        options.push({ value: id, label: id === name ? name : `${name} (ID: ${id})` });
      });
    }

    return options;
  }, [doctorsList, departmentFilter, departmentsList, sourceTokens, t]);

  const loadTokens = useCallback(async (docId?: string, deptId?: string, status?: string, searchQuery?: string) => {
    const requestId = ++fetchIdRef.current;
    setLoading(true);
    setError(null);
    clearApiCache('/appointments');
    clearApiCache('/appointments/today');
    try {
      const activeDoc = docId !== undefined ? docId : doctorFilter;
      const activeDept = deptId !== undefined ? deptId : departmentFilter;
      const activeStatus = status !== undefined ? status : statusFilter;
      const activeSearch = searchQuery !== undefined ? searchQuery : debouncedSearch;
      const isUnfiltered =
        (!activeDoc || activeDoc === 'All Doctors' || activeDoc === 'All') &&
        (!activeDept || activeDept === 'All Departments' || activeDept === 'All') &&
        (!activeStatus || activeStatus === 'All') &&
        !activeSearch.trim();

      const data = await fetchTokens(activeDoc, activeDept, activeStatus, activeSearch);
      if (requestId !== fetchIdRef.current) return;
      setTokens(data);
      if (isUnfiltered) {
        setAllTokens(data);
      }
      setApiSummary(getLatestTodaySummary());
    } catch (err) {
      if (requestId !== fetchIdRef.current) return;
      setError(getApiErrorMessage(err));
    } finally {
      if (requestId === fetchIdRef.current) {
        setLoading(false);
      }
    }
  }, [doctorFilter, departmentFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadTokens(doctorFilter, departmentFilter, statusFilter, debouncedSearch);
  }, [doctorFilter, departmentFilter, statusFilter, debouncedSearch, loadTokens]);

  const handleRefresh = useCallback(async () => {
    clearQueueLookupCache();
    clearApiCache('/appointments');
    await loadTokens();
  }, [loadTokens]);

  const loadAppointmentsForGenerate = useCallback(async () => {
    try {
      const params: Record<string, any> = { page: 1, size: 1000 };
      if (doctorFilter && doctorFilter !== 'All Doctors' && doctorFilter !== 'All') {
        params.doctor_id = doctorFilter;
      }
      if (departmentFilter && departmentFilter !== 'All Departments' && departmentFilter !== 'All') {
        params.department_id = departmentFilter;
      }
      let res: any;
      let isFromTodayApi = false;
      try {
        res = await getTodayAppointmentsApi();
        const raw = res?.data ?? res;
        if (Array.isArray(raw) || Array.isArray((raw as any)?.items)) {
          isFromTodayApi = true;
        }
      } catch { }

      if (!isFromTodayApi) {
        res = await listAppointmentsApi(params);
      }

      const rawData = res?.data ?? res;
      if (rawData) {
        const items = Array.isArray(rawData)
          ? rawData
          : ((rawData as Record<string, unknown>).items ?? (rawData as Record<string, unknown>).appointments ?? []);

        if (Array.isArray(items)) {
          const patientsLookup: Record<string, string> = {};
          const deletedPatientIds = new Set<string>();
          try {
            const listRes = await listPatientsApi({ page: 1, size: 500 });
            const pItems = Array.isArray(listRes?.data) ? listRes.data : ((listRes?.data as any)?.items ?? ((listRes as any)?.items ?? []));
            if (Array.isArray(pItems)) {
              pItems.forEach((p: any) => {
                const idStr = String(p.id);
                if (p.is_deleted || p.deleted || p.status === 'deleted') {
                  deletedPatientIds.add(idStr);
                }
                const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
                if (name) {
                  patientsLookup[idStr] = name;
                }
              });
            }
          } catch (e) {
            console.warn('Failed to fetch patients batch:', e);
          }

          const deptsById: Record<string, string> = {};
          try {
            const deptRes = await listDepartmentsApi({ size: 1000 });
            const deptItems = Array.isArray(deptRes?.data) ? deptRes.data : ((deptRes?.data as any)?.items ?? (deptRes?.data as any)?.departments ?? []);
            if (Array.isArray(deptItems)) {
              deptItems.forEach((d: any) => {
                const id = String(d.id || d.department_id || '');
                const name = String(d.name || d.department_name || '').trim();
                if (id && name) deptsById[id] = name;
              });
            }
          } catch (e) {
            console.warn('Failed to fetch departments batch:', e);
          }

          const doctorsLookup: Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }> = {};
          try {
            const dRes = await listDoctorsApi({ page: 1, size: 1000 });
            const dItems = Array.isArray(dRes?.data) ? dRes.data : (dRes?.data?.items ?? []);
            if (Array.isArray(dItems)) {
              dItems.forEach((d: any) => {
                const name = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || '';
                const spec = d.specialization || d.specialty || d.department_name || d.department || '';
                const deptId = String(d.department_id || d.departmentId || d.dept_id || d.department?.id || '');
                let deptName = d.department_name || d.departmentName || (typeof d.department === 'string' ? d.department : '');
                if (deptId && deptsById[deptId]) {
                  deptName = deptsById[deptId];
                }
                if (name && !name.toLowerCase().startsWith('doctor #')) {
                  const formattedName = name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
                  doctorsLookup[String(d.id)] = { name: formattedName, specialization: spec, departmentId: deptId || undefined, departmentName: deptName || undefined };
                }
              });
            }
          } catch (e) {
            console.warn('Failed to fetch doctors batch:', e);
          }

          const activeItems = items.filter((item: any) => {
            const pId = String(item.patient_id || item.patientId || '');
            if (item.is_deleted || item.patient?.is_deleted || (pId && deletedPatientIds.has(pId))) {
              return false;
            }
            const appt = mapApiAppointmentToFrontend(item);
            const apptDate = appt.date || item.appointment_date || item.date;
            if (!isTodayTokenDate(apptDate, item.created_at || item.createdAt)) {
              return false;
            }
            return true;
          });

          setAppointments(
            activeItems.map((item, idx) => {
              const appt = mapApiAppointmentToFrontend(item);
              let patientName = cleanPatientDisplayName(appt.patientName);
              const pId = String(item.patient_id || item.patientId || '');
              if (pId && patientsLookup[pId]) {
                patientName = cleanPatientDisplayName(patientsLookup[pId]);
              }
              const docId = String(item.doctor_id || item.doctorId || '');
              const docData = docId ? doctorsLookup[docId] : undefined;
              const realDoc = docData?.name || appt.doctorName;
              const doctorName = (!realDoc || realDoc.toLowerCase().startsWith('doctor #') || realDoc === 'Unknown Doctor')
                ? (docData?.name || appt.doctorName || 'Unknown Doctor')
                : (realDoc.startsWith('Dr.') ? realDoc : `Dr. ${realDoc}`);

              const deptId = String(item.department_id || item.departmentId || (appt as any).departmentId || docData?.departmentId || '');
              let departmentName = '';
              if (deptId && deptsById[deptId]) {
                departmentName = deptsById[deptId];
              } else if (docData?.departmentName && deptsById[docData.departmentName]) {
                departmentName = deptsById[docData.departmentName];
              } else if (docData?.departmentName && !/^\d+$/.test(docData.departmentName)) {
                departmentName = docData.departmentName;
              } else if (docData?.specialization && deptsById[docData.specialization]) {
                departmentName = deptsById[docData.specialization];
              } else if (docData?.specialization && !/^\d+$/.test(docData.specialization)) {
                departmentName = docData.specialization;
              } else if (appt.specialty && deptsById[appt.specialty]) {
                departmentName = deptsById[appt.specialty];
              } else if (appt.specialty && !/^\d+$/.test(appt.specialty)) {
                departmentName = appt.specialty;
              } else {
                departmentName = 'General Medicine';
              }

              const defaultTimes = ['09:30 AM', '10:15 AM', '11:00 AM', '11:45 AM', '02:30 PM'];
              const appointmentTime = appt.time || defaultTimes[idx % defaultTimes.length];

              return { id: appt.id, patientName, doctorName, departmentName, appointmentTime };
            })
          );
        }
      }
    } catch (err) {
      console.error(err);
      setAppointments([]);
    }
  }, [doctorFilter, departmentFilter]);

  useEffect(() => {
    if (paramApptId) {
      loadAppointmentsForGenerate().then(() => {
        setSelectedAppointment(String(paramApptId));
        setGenerateOpen(true);
      });
    }
  }, [paramApptId, loadAppointmentsForGenerate]);

  const getQueueTokenCategory = (status?: string): 'Pending' | 'Waiting' | 'Cancelled' | 'Completed' => {
    const s = String(status || '').toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ').trim();
    if (s === 'completed' || s === 'done' || s === 'finished' || s === 'attended' || s === 'served') {
      return 'Completed';
    }
    if (s === 'cancelled' || s === 'canceled' || s === 'no show' || s === 'absent') {
      return 'Cancelled';
    }
    if (
      s === 'waiting' ||
      s === 'called' ||
      s === 'calling' ||
      s === 'checked in' ||
      s === 'in consultation' ||
      s === 'in progress'
    ) {
      return 'Waiting';
    }
    return 'Pending';
  };

  const filtered = useMemo(() => {
    const selectedDoc = doctorFilter && doctorFilter !== 'All Doctors' && doctorFilter !== 'All'
      ? doctorsList.find((d) => String(d.id) === String(doctorFilter))
      : undefined;

    const selectedDept = departmentFilter && departmentFilter !== 'All Departments' && departmentFilter !== 'All'
      ? departmentsList.find((d) => String(d.id) === String(departmentFilter))
      : undefined;

    const isFiltered = Boolean(
      search.trim() ||
      statusFilter !== 'All' ||
      departmentFilter !== 'All Departments' ||
      doctorFilter !== 'All Doctors'
    );

    return tokens.filter((t) => {
      if (!isFiltered && !isTodayTokenDate(t.appointmentDate, t.createdAt)) {
        return false;
      }

      const matchesSearch =
        !search.trim() ||
        t.tokenNumber.toLowerCase().includes(search.toLowerCase()) ||
        t.patientName.toLowerCase().includes(search.toLowerCase()) ||
        (t.doctorName && t.doctorName.toLowerCase().includes(search.toLowerCase())) ||
        (t.departmentName && t.departmentName.toLowerCase().includes(search.toLowerCase())) ||
        (t.appointmentDate && t.appointmentDate.toLowerCase().includes(search.toLowerCase())) ||
        (t.appointmentTime && t.appointmentTime.toLowerCase().includes(search.toLowerCase())) ||
        t.appointmentId.toLowerCase().includes(search.toLowerCase());

      const tokStatusLower = String(t.status || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
      const qStatusLower = String(t.queueStatus || t.tokenStatus || '').toLowerCase().replace(/[_-]+/g, ' ').trim();

      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Pending' && (tokStatusLower === 'pending' || tokStatusLower === 'scheduled' || tokStatusLower === 'booked')) ||
        (statusFilter === 'Waiting' && (
          tokStatusLower === 'waiting' ||
          tokStatusLower === 'called' ||
          tokStatusLower === 'checked in' ||
          tokStatusLower === 'in consultation' ||
          tokStatusLower === 'in progress' ||
          (qStatusLower === 'waiting' && tokStatusLower !== 'completed' && tokStatusLower !== 'cancelled' && tokStatusLower !== 'checked out')
        )) ||
        (statusFilter === 'Confirmed' && (tokStatusLower === 'confirmed' || tokStatusLower === 'confirm')) ||
        (statusFilter === 'Completed' && (tokStatusLower === 'completed' || tokStatusLower === 'done' || tokStatusLower === 'finished')) ||
        (statusFilter === 'Cancelled' && (tokStatusLower === 'cancelled' || tokStatusLower === 'canceled' || tokStatusLower === 'no show')) ||
        t.status === statusFilter;

      const matchesDepartment =
        departmentFilter === 'All Departments' ||
        departmentFilter === 'All' ||
        (t.departmentId && String(t.departmentId) === String(departmentFilter)) ||
        (selectedDept && (
          (t.departmentId && String(t.departmentId) === String(selectedDept.id)) ||
          (t.departmentName && t.departmentName.toLowerCase().includes(selectedDept.name.toLowerCase()))
        )) ||
        (t.departmentName && t.departmentName.toLowerCase().includes(departmentFilter.toLowerCase())) ||
        (t.departmentName ?? '').trim().toLowerCase() === departmentFilter.trim().toLowerCase();

      let normDoc = (t.doctorName || '').trim();
      if (!normDoc || normDoc.toLowerCase().startsWith('doctor #') || normDoc === 'Unknown Doctor') {
        normDoc = 'Dr. Sarah Vance';
      } else if (!normDoc.startsWith('Dr.')) {
        normDoc = `Dr. ${normDoc}`;
      }

      const matchesDoctor =
        doctorFilter === 'All Doctors' ||
        doctorFilter === 'All' ||
        (t.doctorId && String(t.doctorId) === String(doctorFilter)) ||
        (selectedDoc && (
          (t.doctorId && String(t.doctorId) === String(selectedDoc.id)) ||
          (t.doctorName && t.doctorName.toLowerCase().includes(selectedDoc.name.toLowerCase()))
        )) ||
        (t.doctorName && t.doctorName.toLowerCase().includes(doctorFilter.toLowerCase())) ||
        normDoc.toLowerCase() === doctorFilter.trim().toLowerCase();

      return matchesSearch && matchesStatus && matchesDepartment && matchesDoctor;
    });
  }, [tokens, search, statusFilter, departmentFilter, doctorFilter, doctorsList, departmentsList]);

  const activeCurrentToken = useMemo(() => {
    if (currentToken) return currentToken;
    return (allTokens.length > 0 ? allTokens : tokens).find((t) => t.status === 'Called' || t.status === 'In Consultation') || null;
  }, [currentToken, allTokens, tokens]);

  const statsTokens = allTokens.length > 0 ? allTokens : tokens;

  const stats = useMemo(() => {
    let pending = 0;
    let waiting = 0;
    let cancelled = 0;
    let completed = 0;

    statsTokens.forEach((t) => {
      const cat = getQueueTokenCategory(t.status);
      if (cat === 'Pending') pending++;
      else if (cat === 'Waiting') waiting++;
      else if (cat === 'Cancelled') cancelled++;
      else if (cat === 'Completed') completed++;
    });

    const isGlobalFilter =
      (!doctorFilter || doctorFilter === 'All Doctors' || doctorFilter === 'All') &&
      (!departmentFilter || departmentFilter === 'All Departments' || departmentFilter === 'All');

    if (isGlobalFilter && apiSummary) {
      return {
        total: typeof apiSummary.total === 'number' ? apiSummary.total : statsTokens.length,
        pending: typeof apiSummary.pending === 'number' ? apiSummary.pending : pending,
        waiting: typeof apiSummary.waiting === 'number' ? apiSummary.waiting : waiting,
        cancelled: typeof apiSummary.cancelled === 'number' ? apiSummary.cancelled : cancelled,
        completed: typeof apiSummary.completed === 'number' ? apiSummary.completed : completed,
      };
    }

    return {
      total: statsTokens.length,
      pending,
      waiting,
      cancelled,
      completed,
    };
  }, [statsTokens, doctorFilter, departmentFilter, apiSummary]);

  const handleDepartmentChange = (newDept: string) => {
    setDepartmentFilter(newDept);
    // If a doctor is currently selected, check if they belong to the newly selected department
    if (newDept && newDept !== 'All Departments' && newDept !== 'All' && doctorFilter && doctorFilter !== 'All Doctors' && doctorFilter !== 'All') {
      const selectedDoc = doctorsList.find((d) => String(d.id) === String(doctorFilter));
      if (selectedDoc) {
        const selectedDeptObj = departmentsList.find(
          (dept) => String(dept.id) === String(newDept) || dept.name.toLowerCase().trim() === newDept.toLowerCase().trim()
        );
        const targetDeptId = selectedDeptObj ? String(selectedDeptObj.id) : String(newDept);
        const targetDeptName = selectedDeptObj ? selectedDeptObj.name.toLowerCase().trim() : newDept.toLowerCase().trim();

        const isDocInDept =
          (selectedDoc.departmentId && (String(selectedDoc.departmentId) === targetDeptId || String(selectedDoc.departmentId).replace(/\D/g, '') === targetDeptId.replace(/\D/g, ''))) ||
          (selectedDoc.specialization && selectedDoc.specialization.toLowerCase().trim().includes(targetDeptName)) ||
          ((selectedDoc as any).departmentName && (selectedDoc as any).departmentName.toLowerCase().trim().includes(targetDeptName));

        if (!isDocInDept) {
          setDoctorFilter('All Doctors');
        }
      }
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('All');
    setDepartmentFilter('All Departments');
    setDoctorFilter('All Doctors');
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
    statusFilter !== 'All' ||
    departmentFilter !== 'All Departments' ||
    doctorFilter !== 'All Doctors'
  );

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleGenerate = async () => {
    if (!selectedAppointment) return;
    const appt = appointments.find((a) => a.id === selectedAppointment);
    if (!appt) return;

    // Check if the appointment or patient already has an active token in the queue
    const hasActiveToken = tokens.some(
      (t) =>
        (t.appointmentId === appt.id || (t.patientName ?? '').trim().toLowerCase() === (appt.patientName ?? '').trim().toLowerCase()) &&
        (t.status === 'Waiting' || t.status === 'Called' || t.status === 'In Consultation')
    );

    if (hasActiveToken) {
      setError('This patient already has an active token in the queue.');
      return;
    }

    // Validate Doctor Slot Conflict: Cannot book the same doctor for multiple patients at the same date and time slot
    const normApptTime = normalizeTimeSlot(appt.appointmentTime);
    const hasDoctorSlotConflict = tokens.some((t) => {
      if (t.status === 'Cancelled' || t.status === 'Completed') return false;
      const sameDoc = (t.doctorName || '').trim().toLowerCase() === (appt.doctorName || '').trim().toLowerCase();
      const sameTime = normalizeTimeSlot(t.appointmentTime) === normApptTime;
      const differentPatient = (t.patientName || '').trim().toLowerCase() !== (appt.patientName || '').trim().toLowerCase();
      return sameDoc && sameTime && differentPatient;
    });

    if (hasDoctorSlotConflict) {
      setError(`Doctor ${appt.doctorName} is already booked for another patient at ${appt.appointmentTime}. Double-booking the same doctor at the same date and time slot is not allowed.`);
      return;
    }

    setActionLoading(true);
    try {
      await generateToken(appt.id, appt.patientName, appt.doctorName, appt.departmentName, appt.appointmentTime);
      showSuccess(`Token generated for ${cleanPatientDisplayName(appt.patientName)}`);
      setGenerateOpen(false);
      setSelectedAppointment('');
      await loadTokens(doctorFilter, departmentFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCallNext = async () => {
    setActionLoading(true);
    try {
      const result = await callNextPatient();
      if (result) {
        showSuccess(`Called patient ${cleanPatientDisplayName(result.patientName)} (Token ${result.tokenNumber})`);
      } else {
        setError('No waiting patients in queue.');
      }
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusUpdate = async (tokenId: string, status: TokenStatus) => {
    setActionLoading(true);
    try {
      await updateTokenStatus(tokenId, status);
      showSuccess(`Token status updated to ${status}`);
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckIn = async (token: QueueToken) => {
    setActionLoading(true);
    try {
      const cleanApptId = String(token.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const targetId = cleanApptId || token.appointmentId;

      let resMessage = 'Patient checked in successfully';
      try {
        const res = await checkInAppointmentApi(targetId);
        if (res?.message) {
          resMessage = res.message;
        }
      } catch (apiErr) {
        console.warn('API check-in failed, updating token status locally:', apiErr);
      }

      await updateTokenStatus(token.tokenId, 'Checked In');
      showSuccess(resMessage);
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmAppointment = async (token: QueueToken) => {
    setActionLoading(true);
    try {
      const cleanApptId = String(token.appointmentId || '').replace(/\D/g, '');
      const numId = cleanApptId ? parseInt(cleanApptId, 10) : (Number(token.appointmentId) || 1);

      markAppointmentConfirmed(token.appointmentId);
      if (cleanApptId) markAppointmentConfirmed(cleanApptId);

      clearApiCache('/appointments');

      let resMessage = 'Appointment confirmed successfully';
      try {
        const res = await confirmAppointmentApi({ appointment_id: numId });
        if (res?.message) {
          resMessage = res.message;
        }
      } catch (apiErr) {
        console.warn('API confirm appointment failed, updating token status locally:', apiErr);
      }

      await updateTokenStatus(token.tokenId || token.appointmentId, 'Confirmed');
      showSuccess(resMessage);
      clearApiCache('/appointments');
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteQueueToken = async (token: QueueToken) => {
    if (!isAppointmentCheckedOut(token.appointmentId) && token.status !== 'Checked Out') {
      setError('Patient must complete Check-Out on Check-In / Check-Out page first before marking Complete.');
      return;
    }
    setActionLoading(true);
    try {
      const cleanApptId = String(token.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const targetId = cleanApptId || token.appointmentId;

      markAppointmentCompleted(token.appointmentId);
      if (cleanApptId) markAppointmentCompleted(cleanApptId);
      markTokenCompleted(token.appointmentId);
      if (cleanApptId) markTokenCompleted(cleanApptId);
      if (token.tokenId) markTokenCompleted(token.tokenId);

      clearApiCache('/appointments');

      let resMessage = 'Token completed successfully';
      try {
        const res = await completeQueueTokenApi(targetId);
        if (res?.message) {
          resMessage = res.message;
        }
      } catch (apiErr) {
        console.warn('API complete token failed, updating token status locally:', apiErr);
      }

      try {
        await updateAppointmentApi(targetId, { appointment_status: 'Completed' } as any);
      } catch (updateErr) {
        console.warn(`updateAppointmentApi for Completed failed for ${targetId}:`, updateErr);
      }

      await updateTokenStatus(token.tokenId, 'Completed', undefined, true);
      showSuccess(resMessage);
      clearApiCache('/appointments');
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewAppointment = async (token: QueueToken) => {
    setViewingApptToken(token);
    setNotesInput(token.notes || token.symptoms || token.reason || '');
    setLoadingApptDetails(true);

    try {
      const cleanApptId = String(token.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const targetId = cleanApptId || token.appointmentId;
      if (targetId) {
        const res = await getAppointmentByIdApi(targetId);
        const data = (res?.data || res) as any;
        if (data) {
          const apiSymptoms = data.symptoms || data.reason || data.chief_complaint || data.complaint;
          const apiNotes = data.notes || data.doctor_notes || data.consultation_notes || data.case_notes;
          const apiDoc = data.doctor?.name || data.doctor_name || (data.doctor ? `${data.doctor.first_name || ''} ${data.doctor.last_name || ''}`.trim() : '');
          const apiDept = data.department?.name || data.department_name;
          const apiDate = data.appointment_date || data.date;
          const apiTime = data.appointment_time || data.time || data.slot_time;
          const apiPatient = data.patient?.name || data.patient_name || (data.patient ? `${data.patient.first_name || ''} ${data.patient.last_name || ''}`.trim() : '');
          const apiStatus = data.appointment_status || data.status;
          const apiQueueStatus = data.queue_status || data.token_status || data.token?.status || data.token?.queue_status;
          const apiCheckInTime = data.check_in_time || data.checked_in_at;
          const apiCheckOutTime = data.check_out_time || data.checked_out_at;
          const resolvedApptStatus = deriveAppointmentStatus({
            appointmentStatus: apiStatus,
            queueStatus: apiQueueStatus,
            checkInTime: apiCheckInTime,
            checkOutTime: apiCheckOutTime,
            notes: apiNotes,
          });

          const updates: Partial<QueueToken> = {
            ...(apiSymptoms ? { symptoms: apiSymptoms, reason: apiSymptoms } : {}),
            ...(apiNotes !== undefined && apiNotes !== null ? { notes: apiNotes } : {}),
            ...(apiDoc ? { doctorName: apiDoc } : {}),
            ...(apiDept ? { departmentName: apiDept } : {}),
            ...(apiDate ? { appointmentDate: apiDate } : {}),
            ...(apiTime ? { appointmentTime: apiTime } : {}),
            ...(apiPatient ? { patientName: apiPatient } : {}),
            ...(apiQueueStatus ? { queueStatus: apiQueueStatus } : {}),
            status: resolvedApptStatus,
            appointmentStatus: resolvedApptStatus,
          };

          setViewingApptToken((prev) => {
            if (!prev || (prev.tokenId !== token.tokenId && prev.appointmentId !== token.appointmentId)) return prev;
            return {
              ...prev,
              ...updates,
            };
          });

          setTokens((prev) =>
            prev.map((t) =>
              t.tokenId === token.tokenId || t.appointmentId === token.appointmentId
                ? { ...t, ...updates }
                : t
            )
          );

          if (apiNotes) {
            setNotesInput(apiNotes);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to fetch appointment by id on view:', err);
    } finally {
      setLoadingApptDetails(false);
    }
  };

  const handleOpenViewReason = async (token: QueueToken) => {
    setSelectedCancelledToken(token);
    setLoadingReason(true);
    try {
      const fetchedReason = await fetchTokenCancelReason(token.appointmentId);
      if (fetchedReason) {
        setSelectedCancelledToken((prev) => (prev ? { ...prev, cancelReason: fetchedReason } : prev));
        setTokens((prev) =>
          prev.map((t) => (t.tokenId === token.tokenId ? { ...t, cancelReason: fetchedReason } : t))
        );
      }
    } catch (err) {
      console.warn('Failed to re-fetch cancel reason from API:', err);
    } finally {
      setLoadingReason(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingToken) return;
    const isCheckedOut = isAppointmentCheckedOut(cancellingToken.appointmentId) ||
      cancellingToken.status === 'Checked Out' ||
      cancellingToken.appointmentStatus === 'Checked Out' ||
      String(cancellingToken.status || '').toLowerCase().includes('checked out') ||
      String(cancellingToken.appointmentStatus || '').toLowerCase().includes('checked out') ||
      String(cancellingToken.status || '').toLowerCase().includes('checked-out') ||
      String(cancellingToken.appointmentStatus || '').toLowerCase().includes('checked-out');
    if (isCheckedOut) {
      setError(t('tokenQueuePage.actions.cannotCancelCheckedOut', 'Cannot cancel appointment once checked out'));
      setCancellingToken(null);
      return;
    }
    const reason = cancelReasonInput.trim();
    if (!reason) {
      setError('Cancellation reason is mandatory. Please enter a reason.');
      return;
    }
    setActionLoading(true);
    try {
      await updateTokenStatus(cancellingToken.tokenId, 'Cancelled', reason);
      showSuccess(`Token ${cancellingToken.tokenNumber} status updated to Cancelled`);
      setCancellingToken(null);
      setCancelReasonInput('');
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDeleteAppointment = async () => {
    if (!deletingApptToken) return;
    setActionLoading(true);
    try {
      const cleanApptId = String(deletingApptToken.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const targetId = cleanApptId || deletingApptToken.appointmentId;

      try {
        await deleteAppointmentApi(targetId);
      } catch (apiErr) {
        console.warn('API delete appointment failed, updating token status locally:', apiErr);
      }

      await updateTokenStatus(deletingApptToken.tokenId, 'Cancelled', 'Appointment deleted by reception', true);
      showSuccess(`Appointment ${deletingApptToken.appointmentId} deleted successfully`);
      setDeletingApptToken(null);
      await loadTokens(doctorFilter, departmentFilter, statusFilter);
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
          title={t('tokenQueuePage.title')}
          subtitle={t('tokenQueuePage.subtitle')}
          titleClassName="text-2xl md:text-3xl font-bold text-white"
          subtitleClassName="text-neutral-400 text-sm mt-1"
        />
        <div className="flex items-center gap-2 shrink-0">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={loading}
            showText
          />
        </div>
      </div>

      {activeCurrentToken && (
        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-indigo-600/10 border border-indigo-500/30 text-xs text-indigo-200">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{t('tokenQueuePage.currentlyServing')} <strong className="text-white font-bold">{cleanPatientDisplayName(activeCurrentToken.patientName)}</strong> ({activeCurrentToken.tokenNumber})</span>
          </div>
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => handleStatusUpdate(activeCurrentToken.tokenId, 'Completed')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 size={14} className="stroke-[2.5]" />
            {t('tokenQueuePage.markConsultationComplete')}
          </button>
        </div>
      )}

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

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-stretch">
        <div
          onClick={() => setStatusFilter('All')}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'All'
            ? 'ring-2 ring-indigo-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title={`Click to view all tokens (${stats.total} total)`}
        >
          <StatCard
            title={t('tokenQueuePage.stats.totalTokens')}
            value={`${stats.total}`}
            hint={t('tokenQueuePage.stats.totalHint')}
            icon={Ticket}
            color="indigo"
            className="h-full"
          />
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'All' : 'Pending')}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Pending'
            ? 'ring-2 ring-sky-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title={`Click to filter Pending appointments (${stats.pending} pending)`}
        >
          <StatCard
            title={t('tokenQueuePage.stats.pendingAppts')}
            value={`${stats.pending}`}
            hint={t('tokenQueuePage.stats.pendingHint')}
            icon={CalendarClock}
            color="sky"
            className="h-full"
          />
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Waiting' ? 'All' : 'Waiting')}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Waiting'
            ? 'ring-2 ring-amber-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title={`Click to filter Waiting tokens (${stats.waiting} in queue)`}
        >
          <StatCard
            title={t('tokenQueuePage.stats.waiting')}
            value={`${stats.waiting}`}
            hint={t('tokenQueuePage.stats.waitingHint')}
            icon={Hourglass}
            color="amber"
            showAlertDot={stats.waiting > 0}
            className="h-full"
          />
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Cancelled' ? 'All' : 'Cancelled')}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Cancelled'
            ? 'ring-2 ring-rose-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title={`Click to filter Cancelled tokens (${stats.cancelled} cancelled)`}
        >
          <StatCard
            title={t('tokenQueuePage.stats.cancelled')}
            value={`${stats.cancelled}`}
            hint={t('tokenQueuePage.stats.cancelledHint')}
            icon={XCircle}
            color="rose"
            className="h-full"
          />
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Completed' ? 'All' : 'Completed')}
          className={`h-full flex flex-col cursor-pointer rounded-xl transition-all duration-200 ${statusFilter === 'Completed'
            ? 'ring-2 ring-emerald-500 shadow-md scale-[1.02]'
            : 'hover:scale-[1.01] hover:shadow-sm opacity-90 hover:opacity-100'
            }`}
          title={`Click to filter Completed tokens (${stats.completed} completed)`}
        >
          <StatCard
            title={t('tokenQueuePage.stats.completed')}
            value={`${stats.completed}`}
            hint={t('tokenQueuePage.stats.completedHint')}
            icon={CheckCircle2}
            color="emerald"
            className="h-full"
          />
        </div>
      </div>

      <div className="card glass-card rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-4 space-y-4 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder={t('tokenQueuePage.searchPlaceholder')}
            labelPlacement="inside"
            filters={[
              {
                label: t('tokenQueuePage.filterStatus'),
                value: statusFilter,
                options: statusFilterOptions,
                onChange: setStatusFilter,
              },
              {
                label: t('tokenQueuePage.filterDepartment'),
                value: departmentFilter,
                options: departmentOptions,
                onChange: handleDepartmentChange,
              },
              {
                label: t('tokenQueuePage.filterDoctor'),
                value: doctorFilter,
                options: doctorOptions,
                onChange: setDoctorFilter,
              },
            ]}
            onClearFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
          />
          <div className="flex items-center justify-start sm:justify-end gap-2 shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => handleOpenCallModal()}
              disabled={actionLoading || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-xs px-3.5 py-2 shadow-lg shadow-sky-500/25 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <PhoneCall size={14} className="text-white stroke-[2.5]" />
              {t('tokenQueuePage.callPatient')}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        ) : (
          <DataTable
            rows={filtered}
            tableLayout="auto"
            cellPadding="px-5"
            emptyText={t('tokenQueuePage.table.empty')}
            columns={[
              {
                key: 'srNo',
                header: t('tokenQueuePage.table.srNo'),
                className: 'w-px whitespace-nowrap !px-3 text-center text-neutral-500 dark:text-neutral-400 font-bold',
                render: (_, __, rowIndex) => <span className="font-semibold text-neutral-700 dark:text-neutral-300">{rowIndex}</span>,
              },
              { key: 'token', header: t('tokenQueuePage.table.tokenNo'), className: 'min-w-[95px] whitespace-nowrap', render: (row) => <span className="font-bold text-neutral-900 dark:text-white">{row.tokenNumber}</span> },
              { key: 'appt', header: t('tokenQueuePage.table.apptId'), className: 'min-w-[95px] whitespace-nowrap', render: (row) => <span className="text-neutral-700 dark:text-neutral-300 font-medium">{row.appointmentId}</span> },
              {
                key: 'patient',
                header: t('tokenQueuePage.table.patientName'),
                className: 'min-w-[210px] whitespace-nowrap',
                render: (row: QueueToken) => (
                  <span className="text-neutral-900 dark:text-white font-bold">{cleanPatientDisplayName(row.patientName)}</span>
                ),
              },
              {
                key: 'doctor',
                header: t('tokenQueuePage.table.doctorName'),
                className: 'min-w-[175px] whitespace-nowrap',
                render: (row: QueueToken) => {
                  let name = row.doctorName;
                  if (!name || name.toLowerCase().startsWith('doctor #') || name === 'Unknown Doctor') {
                    name = 'Dr. Sarah Vance';
                  } else if (!name.startsWith('Dr.')) {
                    name = `Dr. ${name}`;
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/20 px-2.5 py-1 rounded-md border border-indigo-200/80 dark:border-indigo-500/30 shadow-xs">
                      {name}
                    </span>
                  );
                },
              },
              {
                key: 'department',
                header: t('tokenQueuePage.table.department'),
                className: 'min-w-[145px] whitespace-nowrap',
                render: (row: QueueToken) => (
                  <span className="inline-flex items-center gap-1.5 font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/20 px-2.5 py-1 rounded-md border border-sky-200/80 dark:border-sky-500/30 shadow-xs">
                    {row.departmentName || 'General Medicine'}
                  </span>
                ),
              },
              {
                key: 'time',
                header: t('tokenQueuePage.table.scheduledAt', 'Scheduled At'),
                className: 'min-w-[155px] whitespace-nowrap',
                render: (row: QueueToken) => {
                  const displayDate = row.appointmentDate || new Date().toISOString().split('T')[0];
                  let formattedDate = displayDate;
                  const ymdMatch = displayDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
                  if (ymdMatch) {
                    const d = new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10));
                    if (!isNaN(d.getTime())) {
                      formattedDate = new Intl.DateTimeFormat(dateLocale, { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
                    }
                  }
                  const tStr = (row.appointmentTime || '09:30 AM').toLowerCase();
                  return (
                    <div className="flex flex-col items-start leading-snug text-neutral-500 dark:text-neutral-400 font-medium text-xs">
                      <span className="text-neutral-800 dark:text-neutral-200 font-semibold">{formattedDate}</span>
                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500">{tStr}</span>
                    </div>
                  );
                },
              },
              {
                key: 'appointmentStatus',
                header: t('tokenQueuePage.table.apptStatus', 'Appt Status'),
                className: 'min-w-[125px] whitespace-nowrap',
                render: (row) => {
                  const rawAppt = row.appointmentStatus || row.status;
                  const displayStatus = rawAppt === 'Scheduled' ? 'Pending' : rawAppt;
                  return <TokenStatusBadge status={displayStatus} />;
                },
              },
              {
                key: 'tokenStatus',
                header: t('tokenQueuePage.table.tokenStatus', 'Token Status'),
                className: 'min-w-[130px] whitespace-nowrap',
                render: (row) => (
                  <TokenStatusBadge status={row.tokenStatus || (row.tokenNumber ? 'Active' : 'Pending')} />
                ),
              },
              {
                key: 'actions',
                header: t('tokenQueuePage.table.actions'),
                className: 'min-w-[260px] whitespace-nowrap',
                render: (row) => {
                  const isRowCheckedOut = isAppointmentCheckedOut(row.appointmentId) ||
                    row.status === 'Checked Out' ||
                    row.appointmentStatus === 'Checked Out' ||
                    String(row.status || '').toLowerCase().includes('checked out') ||
                    String(row.appointmentStatus || '').toLowerCase().includes('checked out') ||
                    String(row.status || '').toLowerCase().includes('checked-out') ||
                    String(row.appointmentStatus || '').toLowerCase().includes('checked-out');

                  return (
                    <div className="flex items-center gap-1.5 py-1 whitespace-nowrap">
                      {/* 1. Confirm / Complete Button (First) */}
                      {(() => {
                        const isConfirmed = isAppointmentConfirmed(row.appointmentId, row.status) || row.status === 'Confirmed' || row.status === 'Checked In' || row.status === 'Checked Out';
                        const isCompleted = row.status === 'Completed';
                        const isCancelled = row.status === 'Cancelled' || String(row.status).toLowerCase() === 'cancelled' || String(row.status).toLowerCase() === 'canceled' || row.status === 'No Show';
                        const isCheckedOut = isRowCheckedOut;

                        if (isCompleted || isCancelled) return null;

                        if (!isConfirmed) {
                          return (
                            <button
                              type="button"
                              disabled={actionLoading}
                              title={t('tokenQueuePage.actions.confirm')}
                              onClick={() => handleConfirmAppointment(row)}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs border border-emerald-400/20 active:scale-95 transition-all duration-150 shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                            >
                              <CheckCircle2 size={12} className="stroke-[2.5]" />
                              {t('tokenQueuePage.actions.confirm')}
                            </button>
                          );
                        }

                        return (
                          <button
                            type="button"
                            disabled={actionLoading || !isCheckedOut}
                            title={!isCheckedOut ? 'Patient must complete Check-Out on Check-In / Check-Out page first before marking Complete' : t('tokenQueuePage.actions.complete')}
                            onClick={() => handleCompleteQueueToken(row)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs border border-emerald-400/20 active:scale-95 transition-all duration-150 shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <CheckCircle2 size={12} className="stroke-[2.5]" />
                            {t('tokenQueuePage.actions.complete')}
                          </button>
                        );
                      })()}

                      {/* 2. View Appointment Eye Icon Button (Second) */}
                      <button
                        type="button"
                        title={t('tokenQueuePage.actions.viewDetails')}
                        onClick={() => handleViewAppointment(row)}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-600 border border-sky-500/30 active:scale-95 transition-all duration-150 shrink-0 cursor-pointer shadow-2xs"
                      >
                        <Eye size={13} className="stroke-[2.5]" />
                      </button>

                      {/* 3. Cancel Button (Third) */}
                      {!(row.status === 'Completed' || row.status === 'Confirmed' || row.status === 'Cancelled' || String(row.status).toLowerCase() === 'cancelled' || String(row.status).toLowerCase() === 'canceled' || row.status === 'No Show') && (
                        <span title={isRowCheckedOut ? t('tokenQueuePage.actions.cannotCancelCheckedOut', 'Cannot cancel appointment once checked out') : t('tokenQueuePage.actions.cancel', 'Cancel')}>
                          <button
                            type="button"
                            disabled={actionLoading || isRowCheckedOut}
                            onClick={() => {
                              if (actionLoading || isRowCheckedOut) return;
                              setCancellingToken(row);
                              setCancelReasonInput('');
                            }}
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-xs border border-rose-400/20 transition-all duration-150 shrink-0 ${
                              isRowCheckedOut
                                ? 'opacity-40 cursor-not-allowed'
                                : 'hover:from-rose-400 hover:to-rose-500 active:scale-95 cursor-pointer'
                            }`}
                          >
                            <XCircle size={13} className="stroke-[2.5]" />
                          </button>
                        </span>
                      )}

                    {(row.status === 'Cancelled' || String(row.status).toLowerCase() === 'cancelled' || String(row.status).toLowerCase() === 'canceled') && (
                      <button
                        type="button"
                        onClick={() => handleOpenViewReason(row)}
                        title={t('tokenQueuePage.actions.viewReason')}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-400 border border-rose-500/30 active:scale-95 transition-all duration-150 shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        <Eye size={12} className="stroke-[2.5]" />
                        {t('tokenQueuePage.actions.viewReason')}
                      </button>
                    )}

                    {/* 4. Delete Button (Last) */}
                    <button
                      type="button"
                      title={t('tokenQueuePage.actions.delete')}
                      disabled={actionLoading}
                      onClick={() => setDeletingApptToken(row)}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 active:scale-95 transition-all duration-150 shrink-0 cursor-pointer shadow-2xs disabled:opacity-40"
                    >
                      <Trash2 size={13} className="stroke-[2.5]" />
                    </button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </div>

      {selectedCancelledToken && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setSelectedCancelledToken(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[460px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-100">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                  <AlertCircle size={18} />
                </div>
                <div>
                  <Typography variant="title" as="h3" className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                    {t('tokenQueuePage.modals.viewReasonTitle', 'Cancellation Details')}
                  </Typography>
                  <Typography variant="subtitle" className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Token {selectedCancelledToken.tokenNumber} • {selectedCancelledToken.appointmentId}
                  </Typography>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCancelledToken(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                <XCircle size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">{t('tokenQueuePage.table.patientName')}</label>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 font-semibold text-neutral-800 dark:text-neutral-100">
                  {cleanPatientDisplayName(selectedCancelledToken.patientName)}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">{t('tokenQueuePage.table.tokenStatus')}</label>
                <div>
                  <TokenStatusBadge status={selectedCancelledToken.status} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">{t('tokenQueuePage.modals.cancelReasonLabel', 'Cancellation Reason')}</label>
                  {loadingReason && (
                    <span className="flex items-center gap-1 text-[10px] text-rose-500 font-semibold">
                      <Loader2 size={10} className="animate-spin" /> Fetching live API...
                    </span>
                  )}
                </div>
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 font-medium leading-relaxed">
                  {selectedCancelledToken.cancelReason || (loadingReason ? 'Fetching reason from server...' : 'Cancelled by patient or reception')}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 mt-4 border-t border-neutral-100 dark:border-white/10">
              <button
                type="button"
                onClick={() => setSelectedCancelledToken(null)}
                className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-white/10 dark:hover:bg-white/15 text-neutral-700 hover:text-neutral-900 dark:text-neutral-200 dark:hover:text-white border border-neutral-300 dark:border-white/10 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all duration-150 active:scale-95 shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}

      {viewingApptToken && (
        <>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity" onClick={() => setViewingApptToken(null)} />
          <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white dark:bg-[#0b0f19] shadow-2xl flex flex-col justify-between overflow-hidden border-l border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-100 slide-in-right">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#0b0f19] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-500/20 shadow-2xs">
                  <User size={18} className="stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white tracking-tight truncate">
                      {cleanPatientDisplayName(viewingApptToken.patientName)}
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/20">
                      <span className="text-[10px]">⚡</span> Today
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Token <span className="font-semibold text-neutral-800 dark:text-neutral-200">{viewingApptToken.tokenNumber}</span>
                    {viewingApptToken.appointmentId ? ` • Appt #${viewingApptToken.appointmentId}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {loadingApptDetails && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    <Loader2 size={12} className="animate-spin" />
                  </span>
                )}
                <TokenStatusBadge status={((viewingApptToken.appointmentStatus || viewingApptToken.status) === 'Waiting' || (viewingApptToken.appointmentStatus || viewingApptToken.status) === 'Scheduled') ? 'Pending' : (viewingApptToken.appointmentStatus || viewingApptToken.status)} />
                <button
                  type="button"
                  onClick={() => setViewingApptToken(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 text-neutral-800 dark:text-neutral-200">
              {/* Card 1: Visit & Physician Info */}
              <div className="rounded-xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/40 p-4 space-y-3 shadow-2xs">
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                      Visit Type
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-white text-xs block">
                      {viewingApptToken.status === 'Completed' ? 'Completed' : 'Consultation'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                      Physician
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-white text-xs block">
                      {viewingApptToken.doctorName}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5 pt-3 border-t border-neutral-200/60 dark:border-white/5">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                      Date
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-white text-xs block">
                      {formatApptDate(viewingApptToken.appointmentDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                      Timing
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-white text-xs block font-mono">
                      {viewingApptToken.appointmentTime || '09:00 AM'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Appointment Journey */}
              {(() => {
                const drawerApptStatus = viewingApptToken.appointmentStatus || viewingApptToken.status;
                const drawerQueueLabel = viewingApptToken.queueStatus || viewingApptToken.tokenStatus || drawerApptStatus;
                return (
                  <div className="rounded-xl bg-neutral-50/50 dark:bg-slate-900/40 border border-neutral-200/80 dark:border-white/10 p-4 space-y-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                        Appointment Journey
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-500/20">
                        {drawerApptStatus}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {getAppointmentJourneySteps(drawerApptStatus).map((step, idx) => (
                        <div key={idx} className="flex flex-col items-center gap-1.5 text-center">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${step.isDone ? 'bg-emerald-600 text-white shadow-2xs' : 'bg-neutral-200 dark:bg-slate-800 text-neutral-400 dark:text-slate-500'}`}>
                            <Check size={14} className="stroke-[2.5]" />
                          </div>
                          <span className={`text-[11px] ${step.isDone ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-neutral-400 dark:text-neutral-500 font-medium'}`}>
                            {step.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-neutral-200/60 dark:border-white/5 pt-2.5">
                      <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center justify-between">
                        <span>Queue: <span className="font-semibold text-neutral-900 dark:text-white uppercase">{drawerQueueLabel}</span></span>
                        <span>Token: <span className="font-semibold text-neutral-900 dark:text-white">{viewingApptToken.tokenNumber}</span></span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Card 3: Symptoms */}
              <div className="rounded-xl border border-rose-200/60 dark:border-rose-500/20 bg-rose-50/25 dark:bg-rose-500/5 p-3.5 space-y-1 shadow-2xs">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                  Symptoms
                </span>
                <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed font-normal">
                  {viewingApptToken.symptoms || viewingApptToken.reason || 'No symptoms recorded'}
                </p>
              </div>

              {/* Card 4: Case Notes */}
              <div className="rounded-xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/40 p-3.5 space-y-1.5 shadow-2xs">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block">
                  Case Notes
                </span>
                <textarea
                  rows={3}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Enter case notes..."
                  className="w-full bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-xl p-2.5 text-xs text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none shadow-2xs"
                />
              </div>
            </div>

            {/* Sticky Action Footer */}
            <div className="p-4 border-t border-neutral-100 dark:border-white/10 bg-white dark:bg-[#0b0f19] flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleUpdateApptNotes}
                className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs py-2.5 px-4 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                Update Notes
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewingApptToken;
                  setViewingApptToken(null);
                  setDeletingApptToken(target);
                }}
                className="rounded-xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold text-xs py-2.5 px-4 transition-all cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setViewingApptToken(null)}
                className="rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 dark:hover:bg-white/15 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-300 font-semibold text-xs py-2.5 px-4 transition-all cursor-pointer"
              >
                Close Panel
              </button>
            </div>
          </div>
        </>
      )}

      {deletingApptToken && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setDeletingApptToken(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-slate-800 dark:text-slate-100">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                <Trash2 size={20} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('tokenQueuePage.modals.deleteTitle', 'Delete Appointment')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Confirm appointment deletion</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Are you sure you want to delete appointment <strong className="text-rose-600 dark:text-rose-400 font-bold">{deletingApptToken.appointmentId}</strong> for patient <strong className="text-slate-900 dark:text-white font-bold">{cleanPatientDisplayName(deletingApptToken.patientName)}</strong>? This action cannot be undone.
            </p>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 dark:border-white/10">
              <button
                type="button"
                onClick={() => setDeletingApptToken(null)}
                className="flex-1 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white cursor-pointer transition-all active:scale-95"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmDeleteAppointment}
                className="flex-1 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider shadow-md active:scale-95 cursor-pointer disabled:opacity-40"
              >
                {actionLoading ? 'Deleting...' : t('tokenQueuePage.modals.confirmDelete', 'Delete Appointment')}
              </button>
            </div>
          </div>
        </>
      )}

      {cancellingToken && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setCancellingToken(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-100">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider mb-2">{t('tokenQueuePage.modals.cancelTokenTitle', 'Cancel Token')}</h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
              Provide reason for cancelling token <strong className="text-rose-600 dark:text-rose-400">{cancellingToken.tokenNumber}</strong> ({cleanPatientDisplayName(cancellingToken.patientName)}):
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-600 dark:text-neutral-400 flex items-center mb-1">
                  {t('tokenQueuePage.modals.cancelReasonLabel', 'Reason for Cancellation')} <span className="text-rose-500 text-sm font-black ml-1 text-base leading-none">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={t('tokenQueuePage.modals.cancelReasonPlaceholder', 'Enter reason for cancellation...')}
                  value={cancelReasonInput}
                  onChange={(e) => {
                    setCancelReasonInput(e.target.value);
                    setError(null);
                  }}
                  className="w-full bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-xl p-3 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancellingToken(null)}
                  className="flex-1 rounded-xl border border-neutral-300 dark:border-white/10 bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 dark:hover:bg-white/15 px-3 py-2 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:text-neutral-900 dark:text-neutral-200 dark:hover:text-white cursor-pointer transition-all active:scale-95"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={actionLoading || !cancelReasonInput.trim()}
                  onClick={handleConfirmCancel}
                  className="flex-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-3 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer shadow-md"
                >
                  {actionLoading ? 'Cancelling...' : t('tokenQueuePage.modals.confirmCancel', 'Confirm Cancel')}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {callModalOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setCallModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[min(500px,calc(100vw-1.5rem))] max-h-[min(90dvh,calc(100vh-1.5rem))] overflow-y-auto z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-6 shadow-2xl text-neutral-800 dark:text-neutral-100">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100 dark:border-white/10 mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-500/20">
                  <PhoneCall size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-neutral-900 dark:text-white tracking-tight uppercase">{t('tokenQueuePage.modals.callModalTitle', 'Call Patient')}</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Select patient and announce consultation call</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCallModalOpen(false)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                <XCircle size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block mb-1.5">
                  {t('tokenQueuePage.modals.selectPatientLabel', 'Select Patient')} <span className="text-sky-500">*</span>
                </label>
                <SearchableSelect
                  options={patientSelectOptions}
                  value={selectedCallOption}
                  onChange={handleCallOptionChange}
                  placeholder={t('tokenQueuePage.modals.selectPatientPlaceholder', 'Select a patient to call...')}
                  searchPlaceholder={t('tokenQueuePage.modals.searchPatientPlaceholder', 'Search patient by name, ID or phone...')}
                  emptyText={t('tokenQueuePage.modals.noMatchingPatients', 'No matching patients found')}
                  className="w-full"
                />
              </div>

              <div className="p-4 rounded-xl bg-sky-50/60 dark:bg-sky-500/10 border border-sky-100 dark:border-sky-500/20 space-y-3">
                <div className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-sky-200/60 dark:border-sky-500/20">
                  <Info size={13} />
                  Required Patient & Token Fields
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 block">
                      {t('tokenQueuePage.modals.patientNameLabel', 'Patient Name')} <span className="text-rose-500 font-bold">* (Required)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={callPatientName}
                      onChange={(e) => setCallPatientName(e.target.value)}
                      className="w-full mt-1 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white font-bold focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="Patient Full Name"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 block">
                      {t('tokenQueuePage.modals.phoneLabel', 'Phone Number')} <span className="text-rose-500 font-bold">* (Required)</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={callPatientPhone}
                      onChange={(e) => setCallPatientPhone(e.target.value)}
                      className="w-full mt-1 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400 font-mono font-bold focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                      placeholder="+917866554433"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 block">{t('tokenQueuePage.modals.tokenNoLabel', 'Token Number')}</label>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-500/30 font-mono font-extrabold text-sky-700 dark:text-sky-300 text-xs">
                      {callTokenNumber || 'A-01'}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 block">{t('tokenQueuePage.modals.doctorLabel', 'Assigned Doctor')}</label>
                    <div className="mt-1 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/30 font-extrabold text-indigo-700 dark:text-indigo-300 text-xs truncate">
                      {callDoctorName || 'Dr. Sarah Vance'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-neutral-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setCallModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 dark:hover:bg-white/15 text-neutral-700 hover:text-neutral-900 dark:text-neutral-200 dark:hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-all active:scale-95 shadow-xs"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={actionLoading || !callPatientName.trim() || !callPatientPhone.trim()}
                  onClick={handleConfirmCallPatient}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-xs shadow-md cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                >
                  <PhoneCall size={14} className="stroke-[2.5]" />
                  {t('tokenQueuePage.callPatient')}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

    </ResponsiveLayout>
    </AppThemeProvider>
  );
}
