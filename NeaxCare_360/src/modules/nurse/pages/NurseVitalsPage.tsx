import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import {
  AlertTriangle,
  Activity,
  Loader2,
  Heart,
  Thermometer,
  Wind,
  Gauge,
  Sparkles,
  Users,
  CheckCircle2,
  ShieldAlert,
  ClipboardList,
  Eye,
  Edit,
  Trash2,
  X,
  Plus,
  Search,
  Check,
  User,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { checkVitalsAbnormal } from '../data';
import { DataTable } from '@/modules/pharmacy/components/DataTable';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { cn } from '@/lib/utils';
import {
  listNursePatientsApi,
  listNursePatientStatusesApi,
  listPatientVitalsApi,
  getPatientVitalApi,
  recordPatientVitalsApi,
  updatePatientVitalApi,
  deletePatientVitalApi,
  listNursesApi,
  fetchAllPaginatedApi,
  resolveAuthenticatedNurseIdApi,
  clearApiCache,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
import { buildTodayLatestVitalsMap, getAbnormalVitalFlags, getLocalDateKey } from '../services/nurseVitalsDateRules';
import { matchLoggedInNurse, resolveValidEntityId } from '../services/nurseIdentityRules';
import { isPatientActiveForAlert } from '../services/emergencyAlertDisplayRules';

export interface PatientOption {
  id: string;
  dbId: number;
  patientCode: string;
  name: string;
  room: string;
  status: string;
  isAssigned: boolean;
  isActive: boolean;
  gender?: string;
  bloodGroup?: string;
}

export interface VitalRecord {
  id: number | string;
  nurseId: number | string;
  nurseName?: string;
  patientId: number | string;
  time: string;
  date: string;
  heartRate: number;
  bloodPressure: string;
  oxygenLevel: number;
  temperatureC: number;
  temperatureF: number;
  temperature: number;
  temperatureUnit?: string;
  status?: string;
  notes: string;
  recordedAt: string;
  gender?: string | null;
  bloodGroup?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export function NurseVitalsPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    triggerEmergencyAlert,
  } = useApp();
  const { toast } = useToast();

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Authoritative logged-in nurse DB ID (null until resolved — never defaults to authUserId or 1)
  const [resolvedNurseId, setResolvedNurseId] = useState<number | null>(() => {
    const authUid = resolveValidEntityId(currentUser?.id);
    if (authUid !== null) {
      return resolveValidEntityId(localStorage.getItem(`nexacare_nurse_id_u_${authUid}`));
    }
    return null;
  });
  const [nurseIdentityReady, setNurseIdentityReady] = useState<boolean>(false);

  // Tab State: 'record' (Patient Roster & Record Table) vs 'history' (Recorded Vitals Log Table)
  const [tab, setTab] = useState<'record' | 'history'>('record');

  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [allPatients, setAllPatients] = useState<PatientOption[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [vitalsList, setVitalsList] = useState<VitalRecord[]>([]);
  const [loadingPatients, setLoadingPatients] = useState<boolean>(true);
  const [loadingVitals, setLoadingVitals] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [viewingVital, setViewingVital] = useState<VitalRecord | null>(null);
  const [fetchingViewVital, setFetchingViewVital] = useState<boolean>(false);
  const viewVitalReqIdRef = useRef<number>(0);
  const editVitalReqIdRef = useRef<number>(0);
  const nurseSeqRef = useRef<number>(0);
  const loadSeqRef = useRef<number>(0);
  const vitalsSeqRef = useRef<number>(0);

  // Search & Filters for Patients (Record Table)
  const [patientSearch, setPatientSearch] = useState('');
  const [patientGenderFilter, setPatientGenderFilter] = useState<string>('All');
  const [patientBloodGroupFilter, setPatientBloodGroupFilter] = useState<string>('All');

  // Search & Filters for Recorded Vitals Log Table
  const [vitalsSearch, setVitalsSearch] = useState('');
  const [vitalStatusFilter, setVitalStatusFilter] = useState<'All' | 'Normal' | 'Abnormal'>('All');
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getLocalDateKey());

  // Automatically roll daily vitals view over at midnight
  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextKey = getLocalDateKey();
      setTodayDateKey((prev) => (prev === nextKey ? prev : nextKey));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Record Vital Modal Dialog state
  const [isRecordModalOpen, setIsRecordModalOpen] = useState<boolean>(false);
  const [modalPatient, setModalPatient] = useState<PatientOption | null>(null);

  // Temperature unit selection (°C is the native unit for Swagger / API schema)
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');

  // Recording Form state - set to zero by default before recording
  const [form, setForm] = useState({
    nurseId: resolvedNurseId ? String(resolvedNurseId) : '',
    temperature: '0',
    bloodPressure: '0/0',
    heartRate: '0',
    oxygenLevel: '0',
    notes: '',
  });

  const [alerts, setAlerts] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Edit / Update Vital state (PUT /api/v1/nurses/patient-vitals/{vital_id})
  const [editingVital, setEditingVital] = useState<VitalRecord | null>(null);
  const [editTempUnit, setEditTempUnit] = useState<'C' | 'F'>('C');
  const [editForm, setEditForm] = useState({
    temperature: '37.0',
    bloodPressure: '120/80',
    heartRate: '72',
    oxygenLevel: '98',
    notes: '',
  });
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [fetchingEditVital, setFetchingEditVital] = useState<boolean>(false);

  // Deleting Vital state
  const [deletingVitalId, setDeletingVitalId] = useState<number | string | null>(null);

  const [availableNurses, setAvailableNurses] = useState<any[]>([]);
  const [nurseNameMap, setNurseNameMap] = useState<Record<string, string>>({});

  const isGenericNurseName = useCallback(
    (str?: string | null): boolean => !str || /^nurse(\s*#?\d+)?$/i.test(str.trim()),
    []
  );

  // Resolve authenticated nurse identity and load registered nurse directory cleanly
  const loadNurses = useCallback(async (forceRefresh = false) => {
    const seq = ++nurseSeqRef.current;
    const u = currentUserRef.current;
    try {
      const [authNurseId, items] = await Promise.all([
        resolveAuthenticatedNurseIdApi(u, { forceRefresh }),
        fetchAllPaginatedApi((p) => listNursesApi(p), {}, 15).catch(() => []),
      ]);
      if (!mountedRef.current || seq !== nurseSeqRef.current) return;

      const matched = matchLoggedInNurse(Array.isArray(items) ? items : [], {
        authUserId: resolveValidEntityId(u?.id),
        dbId: resolveValidEntityId(u?.dbId),
        email: u?.email ?? null,
        name: u?.name ?? null,
        userCode: (u as any)?.userCode ?? null,
      });

      const verifiedId = resolveValidEntityId(matched?.id) ?? authNurseId ?? null;
      if (verifiedId !== null) {
        setResolvedNurseId(verifiedId);
      }

      if (Array.isArray(items) && items.length > 0) {
        const extractName = (obj: any): string => {
          if (!obj || typeof obj !== 'object') return '';
          return String(
            obj.full_name ||
              obj.nurse_name ||
              obj.name ||
              (obj.first_name ? `${obj.first_name} ${obj.last_name || ''}`.trim() : '') ||
              obj.user?.full_name ||
              obj.user?.name ||
              ''
          ).trim();
        };

        const nextNameEntries: Record<string, string> = {};
        const finalMapped = items.map((n: any) => {
          const rawName = extractName(n);
          const isThisUser = matched && Number(matched.id) === Number(n.id);
          const preferredName = !isGenericNurseName(rawName)
            ? rawName
            : isThisUser && u?.name && !isGenericNurseName(u.name)
            ? u.name.trim()
            : rawName || `Nurse #${n.id}`;

          if (!isGenericNurseName(preferredName)) {
            nextNameEntries[String(n.id)] = preferredName;
            if (n.nurse_code) nextNameEntries[String(n.nurse_code)] = preferredName;
          }

          return {
            id: Number(n.id),
            nurse_code: n.nurse_code || n.code || `NUR-${n.id}`,
            user_id: n.user_id,
            email: n.email,
            name: preferredName,
            department_id: n.department_id,
            shift: n.shift,
          };
        });

        setAvailableNurses(finalMapped);
        if (Object.keys(nextNameEntries).length > 0) {
          setNurseNameMap(prev => ({ ...prev, ...nextNameEntries }));
        }
      }
    } catch (err) {
      console.warn('Failed to load registered nurses:', err);
    } finally {
      if (mountedRef.current && seq === nurseSeqRef.current) {
        setNurseIdentityReady(true);
      }
    }
  }, [isGenericNurseName]);

  const authKey = `${currentUser?.id ?? ''}:${currentNurseId ?? ''}`;
  const prevAuthKeyRef = useRef<string>(authKey);
  useEffect(() => {
    if (prevAuthKeyRef.current !== authKey) {
      prevAuthKeyRef.current = authKey;
      setPatients([]);
      setAllPatients([]);
      setVitalsList([]);
      setSelectedPatientId('');
      setNurseIdentityReady(false);
    }
    void loadNurses(false);
  }, [authKey, loadNurses]);

  // Match logged-in nurse in database registered nurses list if available
  const loggedInNurseRecord = useMemo(() => {
    if (!availableNurses || availableNurses.length === 0) return null;
    return matchLoggedInNurse(availableNurses, {
      authUserId: resolveValidEntityId(currentUser?.id),
      dbId: resolveValidEntityId(currentUser?.dbId),
      email: currentUser?.email ?? null,
      name: currentUser?.name ?? null,
      userCode: (currentUser as any)?.userCode ?? null,
    });
  }, [availableNurses, currentUser]);

  const activeNurseId = useMemo(
    () => (loggedInNurseRecord?.id ? Number(loggedInNurseRecord.id) : resolvedNurseId),
    [loggedInNurseRecord, resolvedNurseId]
  );

  // Logged-in Nurse Name from current user session / dashboard
  const loggedInNurseName = useMemo(() => {
    // 1. Prioritize authenticated user's real name (e.g. "Test Nurse", "Nurse Ruby")
    const currentUserName = currentUser?.name || (currentUser as any)?.full_name || (currentUser as any)?.nurseName;
    if (currentUserName && !isGenericNurseName(currentUserName)) {
      return currentUserName.trim();
    }

    // 2. Logged-in nurse database record name if not generic "Nurse #..."
    const recordName = loggedInNurseRecord?.name || (loggedInNurseRecord as any)?.full_name;
    if (recordName && !isGenericNurseName(recordName)) {
      return recordName.trim();
    }

    // 3. Fallback
    return currentUserName?.trim() || recordName?.trim() || (resolvedNurseId ? `Nurse #${resolvedNurseId}` : 'Duty Nurse');
  }, [loggedInNurseRecord, currentUser, resolvedNurseId, isGenericNurseName]);

  // Helper to resolve nurse display name from ID or explicit API field
  const resolveNurseName = useCallback(
    (nId: string | number | undefined | null, explicitName?: string | null) => {
      if (explicitName && !isGenericNurseName(explicitName)) {
        return explicitName.trim();
      }
      if (!nId) return '—';

      const rawStr = String(nId).trim();
      const numId = Number(rawStr.replace(/\D/g, ''));
      const numStr = Number.isFinite(numId) && numId > 0 ? String(numId) : '';

      const mappedName = (numStr && nurseNameMap[numStr]) || nurseNameMap[rawStr];
      if (mappedName && !isGenericNurseName(mappedName)) {
        return mappedName;
      }

      const found = availableNurses.find(
        n => (numStr && Number(n.id) === numId) || String(n.id) === rawStr || String(n.nurse_code) === rawStr
      );
      if (found?.name && !isGenericNurseName(found.name)) {
        return found.name;
      }

      const isLoggedInMatch =
        (resolvedNurseId !== null && rawStr === String(resolvedNurseId)) ||
        ((currentUser as any)?.nurseId && rawStr === String((currentUser as any)?.nurseId)) ||
        (loggedInNurseRecord &&
          (Number(loggedInNurseRecord.id) === numId || String(loggedInNurseRecord.nurse_code) === rawStr));

      if (isLoggedInMatch) {
        return loggedInNurseName;
      }

      return found?.name || (numStr ? `Nurse #${numStr}` : '—');
    },
    [availableNurses, nurseNameMap, loggedInNurseName, resolvedNurseId, currentUser, loggedInNurseRecord, isGenericNurseName]
  );

  // Keep form.nurseId synchronized strictly with the logged-in nurse
  useEffect(() => {
    const activeId = activeNurseId ? String(activeNurseId) : '';
    setForm(f => {
      if (f.nurseId !== activeId) {
        return { ...f, nurseId: activeId };
      }
      return f;
    });
  }, [activeNurseId]);

  // Helper to strip marked IDs/codes from patient names and provide a clean display name
  const cleanPatientDisplayName = useCallback((rawName?: string | null): string => {
    if (!rawName) return 'Patient';
    const cleaned = String(rawName)
      .replace(/\s*\((?:P-|PAT-|ID\s*#?|#)[^)]+\)/gi, '')
      .replace(/\s*\[(?:P-|PAT-|ID\s*#?|#)[^\]]+\]/gi, '')
      .replace(/^Patient\s*#?\d+$/i, 'Patient')
      .trim();
    return cleaned || 'Patient';
  }, []);

  // Helper to format date consistently with day, month, and full year (e.g., "29 Oct 2026")
  const formatDateWithYear = useCallback((isoOrDate?: string, fallbackDate?: string): string => {
    if (isoOrDate) {
      const d = new Date(isoOrDate);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
    if (fallbackDate) {
      const parsed = new Date(fallbackDate);
      if (!isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
      // If fallbackDate lacks a 4-digit year, append current year
      if (!/\b\d{4}\b/.test(fallbackDate)) {
        return `${fallbackDate} ${new Date().getFullYear()}`;
      }
      return fallbackDate;
    }
    return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  // Helper to format time consistently (e.g., "01:16 PM")
  const formatTimeDisplay = useCallback((isoOrDate?: string, fallbackTime?: string): string => {
    if (isoOrDate) {
      const d = new Date(isoOrDate);
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      }
    }
    if (fallbackTime) return fallbackTime;
    return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  }, []);

  // Helper to resolve patient by ID or code
  const resolvePatient = useCallback((pId: string | number | undefined | null): PatientOption | undefined => {
    if (!pId) return undefined;
    const strId = String(pId);
    const numId = Number(String(pId).replace(/\D/g, ''));
    const matchFn = (p: PatientOption) =>
      p.id === strId ||
      p.dbId === numId ||
      String(p.patientCode) === strId ||
      String(p.dbId) === strId;
    return patients.find(matchFn) || allPatients.find(matchFn);
  }, [patients, allPatients]);

  // Determine whether a vital record is abnormal via clinical thresholds or backend status
  const isVitalRecordAbnormal = useCallback((v: VitalRecord): boolean => {
    const apiStatus = String(v.status || '').trim().toLowerCase();
    const clinicalAbnormal =
      checkVitalsAbnormal({
        heartRate: v.heartRate,
        bloodPressure: v.bloodPressure,
        oxygenLevel: v.oxygenLevel,
        temperature: v.temperatureF,
      }).length > 0;
    if (apiStatus === 'abnormal' || apiStatus === 'critical') return true;
    return clinicalAbnormal;
  }, []);

  // Fetch canonical unfiltered vitals across assigned patients in throttled batches
  const fetchAllVitals = useCallback(
    async (patientList: PatientOption[]) => {
      const vitalsReqId = ++vitalsSeqRef.current;
      if (!patientList || patientList.length === 0) {
        setVitalsList([]);
        setLoadingVitals(false);
        return;
      }
      setLoadingVitals(true);

      try {
        const fetchedRecords: VitalRecord[] = [];
        const failedPatientIds = new Set<string>();
        const batchSize = 5;

        for (let start = 0; start < patientList.length; start += batchSize) {
          const batch = patientList.slice(start, start + batchSize);
          const results = await Promise.allSettled(
            batch.map(p => {
              const pid = p.dbId || Number(String(p.id).replace(/\D/g, '')) || p.id;
              return fetchAllPaginatedApi((params) => listPatientVitalsApi(pid, params), {}, 5);
            })
          );
          if (vitalsReqId !== vitalsSeqRef.current) return;

          results.forEach((res, offset) => {
            const targetPat = batch[offset];
            if (res.status === 'fulfilled') {
              const items = Array.isArray(res.value) ? res.value : [];
              items.forEach((r: any, idx: number) => {
                const rawTemp = Number(r.temperature || 0);
                const unitRaw = String(r.temperature_unit || '').toUpperCase();
                const isFahrenheit = unitRaw.includes('F') || rawTemp > 50;
                const tempC = isFahrenheit
                  ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1))
                  : parseFloat(rawTemp.toFixed(1));
                const tempF = isFahrenheit
                  ? parseFloat(rawTemp.toFixed(1))
                  : parseFloat(((rawTemp * 9 / 5) + 32).toFixed(1));
                const rawTs = r.recorded_at || r.created_at || r.timestamp || '';

                fetchedRecords.push({
                  id: r.id || `${targetPat.id}-${idx}`,
                  nurseId: r.nurse_id || '',
                  nurseName: r.nurse_name || r.nurseName || r.nurse?.full_name || r.nurse?.name || '',
                  patientId: r.patient_id || targetPat.dbId || targetPat.id,
                  time: rawTs ? formatTimeDisplay(rawTs) : '—',
                  date: rawTs ? formatDateWithYear(rawTs) : '—',
                  heartRate: Number(r.pulse_rate || r.heart_rate || r.heartRate || 0),
                  bloodPressure: r.blood_pressure || r.bloodPressure || '—',
                  oxygenLevel: Number(r.oxygen_saturation || r.oxygen_level || r.oxygenLevel || 0),
                  temperatureC: tempC,
                  temperatureF: tempF,
                  temperature: tempC,
                  temperatureUnit: r.temperature_unit || '°C',
                  status: r.status || r.vital_status || '',
                  notes: r.notes || '',
                  recordedAt: rawTs,
                });
              });
            } else {
              failedPatientIds.add(String(targetPat.id));
              if (targetPat.dbId) failedPatientIds.add(String(targetPat.dbId));
            }
          });
        }

        if (vitalsReqId === vitalsSeqRef.current) {
          setVitalsList(prev => {
            // Retain existing records for any patient whose request transiently failed
            const preservedForFailed =
              failedPatientIds.size > 0
                ? prev.filter(v => failedPatientIds.has(String(v.patientId)))
                : [];
            const combined = [...fetchedRecords, ...preservedForFailed];
            combined.sort((a, b) => {
              const tA = a.recordedAt ? new Date(a.recordedAt).getTime() : 0;
              const tB = b.recordedAt ? new Date(b.recordedAt).getTime() : 0;
              return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
            });
            return combined;
          });
        }
      } catch (err) {
        console.warn('Error fetching all vitals:', err);
      } finally {
        if (vitalsReqId === vitalsSeqRef.current) {
          setLoadingVitals(false);
        }
      }
    },
    [formatDateWithYear, formatTimeDisplay]
  );

  // Load assigned patients via paginated GET /api/v1/nurses/{nurse_id}/patients
  const loadPatients = useCallback(async (targetNurseId?: number | null) => {
    const useNurseId = targetNurseId ?? activeNurseId;
    if (!useNurseId) {
      setPatients([]);
      setAllPatients([]);
      setVitalsList([]);
      setLoadingPatients(false);
      setLoadingVitals(false);
      return;
    }

    const reqId = ++loadSeqRef.current;
    setLoadingPatients(true);
    try {
      const [patientsRes, statusesRes] = await Promise.allSettled([
        fetchAllPaginatedApi(
          (params) => listNursePatientsApi(useNurseId, params),
          { sort_by: 'created_at', sort_order: 'desc' },
          15
        ),
        fetchAllPaginatedApi(
          (params) => listNursePatientStatusesApi(useNurseId, params),
          {},
          15
        ),
      ]);
      if (!mountedRef.current || reqId !== loadSeqRef.current) return;

      if (patientsRes.status === 'rejected') {
        throw patientsRes.reason;
      }

      const statusByPatientId = new Map<number, any>();
      if (statusesRes.status === 'fulfilled' && Array.isArray(statusesRes.value)) {
        statusesRes.value.forEach((s: any) => {
          const pId = Number(s?.patient_id ?? s?.id);
          if (Number.isFinite(pId) && pId > 0) {
            statusByPatientId.set(pId, s);
          }
        });
      }

      const items = Array.isArray(patientsRes.value) ? patientsRes.value : [];

      const mappedList: PatientOption[] = items.map((p: any) => {
        const rawId = p.id ?? p.dbId ?? p.patient_id;
        const numId = Number(rawId);
        const idStr = String(rawId);
        const rawName =
          `${p.first_name || ''} ${p.last_name || ''}`.trim() ||
          p.full_name ||
          p.patient_name ||
          p.name ||
          p.user?.full_name ||
          p.user?.name ||
          'Patient';
        const bed = p.bed_allocation;
        const roomLabel =
          bed && typeof bed === 'object'
            ? (bed.bed_number || [bed.room_name, bed.bed_name].filter(Boolean).join(' / '))
            : '';
        const statusRec = Number.isFinite(numId) ? statusByPatientId.get(numId) : undefined;
        const isActive =
          isPatientActiveForAlert(p) &&
          (statusRec ? isPatientActiveForAlert(statusRec) : true);
        return {
          id: idStr,
          dbId: numId,
          patientCode: p.patient_code || `P-${idStr}`,
          name: cleanPatientDisplayName(rawName),
          room: roomLabel || p.room || p.ward || '—',
          status: p.status || 'Inpatient',
          isAssigned: true,
          isActive,
          gender: String(p.gender || p.patient_gender || p.raw?.gender || '').trim(),
          bloodGroup: String(
            p.blood_group ||
              p.bloodGroup ||
              p.blood_type ||
              p.bloodType ||
              p.raw?.blood_group ||
              p.raw?.bloodGroup ||
              ''
          ).trim(),
        };
      });

      setPatients(mappedList);
      setAllPatients(mappedList);

      const activeMapped = mappedList.filter(p => p.isActive !== false);
      if (activeMapped.length > 0) {
        setSelectedPatientId(prev => (prev && activeMapped.some(c => c.id === prev) ? prev : activeMapped[0].id));
      } else {
        setSelectedPatientId('');
      }
    } catch (err) {
      console.warn('Failed to load patients for vitals:', err);
    } finally {
      if (mountedRef.current && reqId === loadSeqRef.current) {
        setLoadingPatients(false);
      }
    }
  }, [activeNurseId, cleanPatientDisplayName]);

  // Wait for authoritative nurse identity before loading assigned patients
  useEffect(() => {
    if (!nurseIdentityReady) return;
    void loadPatients(activeNurseId);
  }, [nurseIdentityReady, activeNurseId, loadPatients]);

  // Fetch canonical unfiltered vitals once assigned patients are loaded
  useEffect(() => {
    if (!nurseIdentityReady || loadingPatients) return;
    if (patients.length === 0) {
      setVitalsList([]);
      setLoadingVitals(false);
      return;
    }
    void fetchAllVitals(patients);
  }, [nurseIdentityReady, loadingPatients, patients, fetchAllVitals]);

  // Fetch canonical unfiltered vitals once assigned patients are loaded
  useEffect(() => {
    if (!nurseIdentityReady || loadingPatients) return;
    if (patients.length === 0) {
      setVitalsList([]);
      setLoadingVitals(false);
      return;
    }
    void fetchAllVitals(patients);
  }, [nurseIdentityReady, loadingPatients, patients, fetchAllVitals]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setTodayDateKey(getLocalDateKey());
    try {
      clearApiCache('/nurses');
      clearApiCache('/patients');
      await loadNurses(true);
      await loadPatients();
      toast.success('Patient vitals data refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  // Map of patient ID -> latest VitalRecord recorded TODAY only (past dates shift to Recorded Vitals Log tab)
  const latestVitalsMap = useMemo(() => {
    void todayDateKey;
    return buildTodayLatestVitalsMap(vitalsList, new Date());
  }, [vitalsList, todayDateKey]);

  // Filtered Patients for the Record Vitals Table (only assigned patients with recorded vitals today)
  const filteredPatients = useMemo(() => {
    const q = patientSearch.toLowerCase().trim();

    return patients.filter(p => {
      const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
      if (!latest) return false;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.room.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q) ||
        (p.gender && p.gender.toLowerCase().includes(q)) ||
        (p.bloodGroup && p.bloodGroup.toLowerCase().includes(q));

      const matchGender =
        patientGenderFilter === 'All' ||
        (p.gender && p.gender.toLowerCase() === patientGenderFilter.toLowerCase());

      const matchBloodGroup =
        patientBloodGroupFilter === 'All' ||
        (p.bloodGroup && p.bloodGroup.toLowerCase() === patientBloodGroupFilter.toLowerCase());

      const matchStatus = (() => {
        if (vitalStatusFilter === 'All') return true;
        if (!latest) return false;
        const isAbnormal = isVitalRecordAbnormal(latest);
        return vitalStatusFilter === 'Abnormal' ? isAbnormal : !isAbnormal;
      })();

      return matchSearch && matchGender && matchBloodGroup && matchStatus;
    });
  }, [patients, latestVitalsMap, patientSearch, patientGenderFilter, patientBloodGroupFilter, vitalStatusFilter, isVitalRecordAbnormal]);

  const kpiPatients = allPatients.length > 0 ? allPatients : patients;
  const modalPatientsList = allPatients.length > 0 ? allPatients : patients;
  const activeModalPatients = useMemo(
    () => modalPatientsList.filter(p => p.isActive !== false),
    [modalPatientsList]
  );

  // Filtered Vitals for the Recorded Vitals Log Table
  const filteredVitals = useMemo(() => {
    return vitalsList.filter(v => {
      const pat = resolvePatient(v.patientId);
      const patName = pat?.name || (v.patientId ? `Patient #${v.patientId}` : '');
      const patCode = pat?.patientCode || '';
      const patRoom = pat?.room || '';
      const nurseName = resolveNurseName(v.nurseId, v.nurseName);
      const isAbnormal = isVitalRecordAbnormal(v);
      const statusLabel = isAbnormal ? 'abnormal critical' : 'normal';

      const q = vitalsSearch.toLowerCase().trim();
      const matchSearch =
        !q ||
        patName.toLowerCase().includes(q) ||
        patCode.toLowerCase().includes(q) ||
        patRoom.toLowerCase().includes(q) ||
        nurseName.toLowerCase().includes(q) ||
        v.notes.toLowerCase().includes(q) ||
        v.bloodPressure.toLowerCase().includes(q) ||
        String(v.heartRate).includes(q) ||
        String(v.oxygenLevel).includes(q) ||
        String(v.temperatureC).includes(q) ||
        statusLabel.includes(q) ||
        String(v.id).includes(q);

      const matchFilter =
        vitalStatusFilter === 'All' ||
        (vitalStatusFilter === 'Abnormal' && isAbnormal) ||
        (vitalStatusFilter === 'Normal' && !isAbnormal);

      return matchSearch && matchFilter;
    });
  }, [vitalsList, vitalsSearch, vitalStatusFilter, resolvePatient, resolveNurseName, isVitalRecordAbnormal]);

  // Quick preset helper
  const applyPreset = (type: 'zero' | 'normal' | 'fever' | 'tachy' | 'lowSpo2') => {
    if (type === 'zero') {
      setForm(f => ({
        ...f,
        temperature: '0',
        bloodPressure: '0/0',
        heartRate: '0',
        oxygenLevel: '0',
        notes: '',
      }));
    } else if (type === 'normal') {
      setForm(f => ({
        ...f,
        temperature: tempUnit === 'C' ? '37.0' : '98.6',
        bloodPressure: '120/80',
        heartRate: '72',
        oxygenLevel: '98',
        notes: 'Routine baseline vitals; patient stable.',
      }));
    } else if (type === 'fever') {
      setForm(f => ({
        ...f,
        temperature: tempUnit === 'C' ? '38.8' : '101.8',
        bloodPressure: '130/85',
        heartRate: '98',
        oxygenLevel: '96',
        notes: 'Febrile episode noted. Cold compress applied.',
      }));
    } else if (type === 'tachy') {
      setForm(f => ({
        ...f,
        temperature: tempUnit === 'C' ? '37.2' : '99.0',
        bloodPressure: '145/92',
        heartRate: '118',
        oxygenLevel: '95',
        notes: 'Elevated heart rate and blood pressure.',
      }));
    } else if (type === 'lowSpo2') {
      setForm(f => ({
        ...f,
        temperature: tempUnit === 'C' ? '36.8' : '98.2',
        bloodPressure: '110/70',
        heartRate: '88',
        oxygenLevel: '89',
        notes: 'Low oxygen saturation. Supplemental O2 started.',
      }));
    }
  };

  // Open Record Vitals Modal for a selected patient (set to zero by default before recording)
  const handleOpenRecordModal = (patientTarget?: PatientOption) => {
    setViewingVital(null);
    setEditingVital(null);
    const target =
      (patientTarget && patientTarget.isActive !== false ? patientTarget : null) ||
      activeModalPatients.find(p => p.id === selectedPatientId) ||
      activeModalPatients[0] ||
      null;
    setModalPatient(target);
    setSelectedPatientId(target ? target.id : '');

    const defaultNurseId = activeNurseId ? String(activeNurseId) : '';

    setForm(f => ({
      ...f,
      nurseId: defaultNurseId,
      temperature: '0',
      bloodPressure: '0/0',
      heartRate: '0',
      oxygenLevel: '0',
      notes: '',
    }));
    setAlerts([]);
    setIsRecordModalOpen(true);
  };

  // Record Patient Vitals via POST /api/v1/nurses/{nurse_id}/patients/{patient_id}/vitals
  const handleSaveVitals = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const submitNurseId = activeNurseId || resolveValidEntityId(form.nurseId);
    if (!submitNurseId) {
      toast.error('Valid Nurse ID is required to record vitals.');
      return;
    }

    const currentPatient =
      (modalPatient && modalPatient.isActive !== false ? modalPatient : null) ||
      activeModalPatients.find(p => p.id === selectedPatientId) ||
      activeModalPatients[0];
    if (!currentPatient) {
      toast.error('Please select an active patient to record vitals.');
      return;
    }
    const cleanPatientId = resolveValidEntityId(currentPatient.dbId) ?? resolveValidEntityId(currentPatient.id);
    if (!cleanPatientId) {
      toast.error('Selected patient has no valid backend ID.');
      return;
    }

    // Validate inputs (must be positive physiological values matching backend)
    const bpTrimmed = form.bloodPressure.trim();
    const bpParts = bpTrimmed.split('/').map(s => Number(s.trim()));
    if (!bpTrimmed || bpParts.length !== 2 || !Number.isFinite(bpParts[0]) || !Number.isFinite(bpParts[1]) || bpParts[0] <= 0 || bpParts[1] <= 0) {
      toast.error('Valid Blood Pressure is required (e.g. 120/80).');
      return;
    }
    const pulseNum = Math.round(Number(form.heartRate));
    if (isNaN(pulseNum) || pulseNum <= 0) {
      toast.error('Valid positive Pulse Rate is required (e.g. 72 bpm).');
      return;
    }
    const spo2Num = Number(form.oxygenLevel);
    if (isNaN(spo2Num) || spo2Num <= 0 || spo2Num > 100) {
      toast.error('Oxygen Saturation must be between 1% and 100%.');
      return;
    }
    const rawTempInput = parseFloat(form.temperature);
    if (isNaN(rawTempInput) || rawTempInput <= 0) {
      toast.error('Valid positive temperature reading is required.');
      return;
    }

    const tempCelsius = tempUnit === 'F'
      ? parseFloat(((rawTempInput - 32) * (5 / 9)).toFixed(1))
      : parseFloat(rawTempInput.toFixed(1));

    const tempFahrenheit = tempUnit === 'F'
      ? rawTempInput
      : parseFloat(((rawTempInput * 9 / 5) + 32).toFixed(1));

    const payload: any = {
      temperature: tempCelsius,
      temperature_unit: tempUnit,
      blood_pressure: bpTrimmed,
      pulse_rate: pulseNum,
      oxygen_saturation: spo2Num,
      recorded_at: new Date().toISOString(),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    };

    // Check for abnormal vitals
    const abnormal = checkVitalsAbnormal({
      heartRate: pulseNum,
      bloodPressure: bpTrimmed,
      oxygenLevel: spo2Num,
      temperature: tempFahrenheit,
    });
    setAlerts(abnormal);
    if (abnormal.length > 0) {
      triggerEmergencyAlert(`${currentPatient.name}: ${abnormal.join(', ')}`);
    }

    setIsSaving(true);
    try {
      const res = await recordPatientVitalsApi(submitNurseId, cleanPatientId, payload);
      clearApiCache('/nurses/patient-vitals');
      clearApiCache(`/nurses/patients/${cleanPatientId}/vitals`);
      const resData: any = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      const createdId = resData?.id;

      toast.success(`Vitals recorded successfully for ${currentPatient.name}!`);
      setIsRecordModalOpen(false);

      // Single clean refetch for this patient (no optimistic duplicate or 35-patient cascade)
      try {
        const pItems = await fetchAllPaginatedApi((p) => listPatientVitalsApi(cleanPatientId, p), {}, 5);
        if (Array.isArray(pItems) && pItems.length > 0) {
          const fetchedList: VitalRecord[] = pItems.map((r: any, idx: number) => {
            const rawTemp = Number(r.temperature || 0);
            const unitRaw = String(r.temperature_unit || '').toUpperCase();
            const isFahrenheit = unitRaw.includes('F') || rawTemp > 50;
            const tempC = isFahrenheit ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1)) : parseFloat(rawTemp.toFixed(1));
            const tempF = isFahrenheit ? parseFloat(rawTemp.toFixed(1)) : parseFloat(((rawTemp * 9 / 5) + 32).toFixed(1));
            const rawTs = r.recorded_at || r.created_at || r.timestamp || '';
            return {
              id: r.id || `${cleanPatientId}-${idx}`,
              nurseId: r.nurse_id || submitNurseId,
              nurseName: r.nurse_name || r.nurseName || r.nurse?.full_name || r.nurse?.name || '',
              patientId: r.patient_id || currentPatient.id,
              time: rawTs ? formatTimeDisplay(rawTs) : '—',
              date: rawTs ? formatDateWithYear(rawTs) : '—',
              heartRate: Number(r.pulse_rate || r.heart_rate || r.heartRate || 0),
              bloodPressure: r.blood_pressure || r.bloodPressure || '—',
              oxygenLevel: Number(r.oxygen_saturation || r.oxygen_level || r.oxygenLevel || 0),
              temperatureC: tempC,
              temperatureF: tempF,
              temperature: tempC,
              temperatureUnit: r.temperature_unit || '°C',
              status: r.status || r.vital_status || '',
              notes: r.notes || '',
              recordedAt: rawTs,
            };
          });

          setVitalsList(prev => {
            const samePatIdStr = String(currentPatient.id);
            const samePatDbStr = String(cleanPatientId);
            const remainder = prev.filter(
              p => String(p.patientId) !== samePatIdStr && String(p.patientId) !== samePatDbStr
            );
            const merged = [...fetchedList, ...remainder];
            merged.sort((a, b) => {
              const tA = a.recordedAt ? new Date(a.recordedAt).getTime() : 0;
              const tB = b.recordedAt ? new Date(b.recordedAt).getTime() : 0;
              return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
            });
            return merged;
          });
        } else if (createdId) {
          const nowIso = new Date().toISOString();
          setVitalsList(prev => [
            {
              id: createdId,
              nurseId: submitNurseId,
              nurseName: loggedInNurseName,
              patientId: currentPatient.id,
              time: formatTimeDisplay(nowIso),
              date: formatDateWithYear(nowIso),
              heartRate: pulseNum,
              bloodPressure: bpTrimmed,
              oxygenLevel: spo2Num,
              temperatureC: tempCelsius,
              temperatureF: tempFahrenheit,
              temperature: tempCelsius,
              status: abnormal.length > 0 ? 'Abnormal' : 'Normal',
              notes: form.notes.trim(),
              recordedAt: nowIso,
            },
            ...prev.filter(v => v.id !== createdId),
          ]);
        }
      } catch (errRefetch) {
        console.warn('Refetch patient vitals note:', errRefetch);
      }
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to save patient vitals to backend.');
    } finally {
      setIsSaving(false);
    }
  };

  // Open View Details Drawer and fetch fresh vital details via GET /api/v1/nurses/patient-vitals/{vital_id}
  const handleOpenViewModal = async (vital: VitalRecord) => {
    setEditingVital(null);
    setIsRecordModalOpen(false);
    setViewingVital(vital);

    const rawIdStr = String(vital.id ?? '').trim();
    const cleanVitalId =
      typeof vital.id === 'number'
        ? vital.id
        : /^\d+$/.test(rawIdStr)
        ? parseInt(rawIdStr, 10)
        : NaN;

    if (!Number.isFinite(cleanVitalId) || cleanVitalId <= 0) {
      setFetchingViewVital(false);
      return;
    }

    const reqId = ++viewVitalReqIdRef.current;
    setFetchingViewVital(true);
    try {
      const res = await getPatientVitalApi(cleanVitalId);
      if (reqId !== viewVitalReqIdRef.current) return;

      const data = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (data && typeof data === 'object' && (data.id || data.pulse_rate !== undefined || data.temperature !== undefined)) {
        const rawTemp = Number(data.temperature ?? vital.temperatureC ?? 0);
        const unitRaw = String(data.temperature_unit || '').toUpperCase();
        const isFahrenheit = unitRaw.includes('F') || rawTemp > 50;
        const tempC = isFahrenheit
          ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1))
          : parseFloat(rawTemp.toFixed(1));
        const tempF = isFahrenheit
          ? parseFloat(rawTemp.toFixed(1))
          : parseFloat(((rawTemp * 9 / 5) + 32).toFixed(1));
        const rawTs = data.recorded_at || data.created_at || vital.recordedAt || '';
        const bpStr =
          data.blood_pressure ||
          (data.systolic_bp && data.diastolic_bp ? `${data.systolic_bp}/${data.diastolic_bp}` : vital.bloodPressure);
        const heartRateVal = Number(data.pulse_rate ?? data.heart_rate ?? vital.heartRate ?? 0);
        const oxygenVal = Number(data.oxygen_saturation ?? data.oxygen_level ?? vital.oxygenLevel ?? 0);

        const freshVital: VitalRecord = {
          id: data.id ?? cleanVitalId,
          nurseId: data.nurse_id ?? vital.nurseId ?? '',
          nurseName:
            data.nurse_name ||
            data.nurseName ||
            data.nurse?.full_name ||
            data.nurse?.name ||
            vital.nurseName ||
            '',
          patientId: data.patient_id ?? vital.patientId,
          time: formatTimeDisplay(rawTs, vital.time),
          date: formatDateWithYear(rawTs, vital.date),
          heartRate: Number.isFinite(heartRateVal) ? heartRateVal : vital.heartRate,
          bloodPressure: String(bpStr || '—'),
          oxygenLevel: Number.isFinite(oxygenVal) ? oxygenVal : vital.oxygenLevel,
          temperatureC: tempC,
          temperatureF: tempF,
          temperature: tempC,
          temperatureUnit: data.temperature_unit || vital.temperatureUnit || '°C',
          notes: data.notes !== undefined && data.notes !== null ? String(data.notes) : vital.notes || '',
          recordedAt: rawTs,
          gender: data.gender ?? vital.gender ?? null,
          bloodGroup: data.blood_group ?? data.bloodGroup ?? vital.bloodGroup ?? null,
          createdAt: data.created_at ?? vital.createdAt,
          updatedAt: data.updated_at ?? vital.updatedAt,
        };

        setViewingVital(freshVital);
        setVitalsList(prev => prev.map(v => (String(v.id) === String(freshVital.id) ? freshVital : v)));
      }
    } catch (err) {
      console.warn('Error fetching patient vital details via GET /api/v1/nurses/patient-vitals/{vital_id}:', err);
    } finally {
      if (reqId === viewVitalReqIdRef.current) {
        setFetchingViewVital(false);
      }
    }
  };

  // Open Edit Modal for a vital record
  const handleOpenEditModal = async (vital: VitalRecord) => {
    setViewingVital(null);
    setIsRecordModalOpen(false);
    setEditingVital(vital);
    setEditTempUnit('C');
    setEditForm({
      temperature: vital.temperatureC > 0 ? vital.temperatureC.toFixed(1) : '',
      bloodPressure: vital.bloodPressure && vital.bloodPressure !== '—' ? vital.bloodPressure : '',
      heartRate: vital.heartRate > 0 ? String(vital.heartRate) : '',
      oxygenLevel: vital.oxygenLevel > 0 ? String(vital.oxygenLevel) : '',
      notes: vital.notes || '',
    });

    const cleanVitalId = typeof vital.id === 'number' ? vital.id : parseInt(String(vital.id).replace(/\D/g, ''), 10);
    if (cleanVitalId) {
      const reqId = ++editVitalReqIdRef.current;
      setFetchingEditVital(true);
      try {
        const res = await getPatientVitalApi(cleanVitalId);
        if (reqId !== editVitalReqIdRef.current) return;
        const data = (res as any)?.data?.data || (res as any)?.data || res;
        if (data && typeof data === 'object') {
          const rawTemp = Number(data.temperature);
          const unitRaw = String(data.temperature_unit || '').toUpperCase();
          const isFahrenheit = unitRaw.includes('F') || rawTemp > 50;
          const tempC =
            !isNaN(rawTemp) && rawTemp > 0
              ? isFahrenheit
                ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1))
                : rawTemp
              : NaN;
          const bpVal = data.blood_pressure || (data.systolic_bp && data.diastolic_bp ? `${data.systolic_bp}/${data.diastolic_bp}` : '');
          const pulseVal = data.pulse_rate;
          const spo2Val = data.oxygen_saturation ?? data.oxygen_level;
          const notesVal = data.notes;

          setEditForm(prev => ({
            ...prev,
            temperature: !isNaN(tempC) && tempC > 0 ? tempC.toFixed(1) : prev.temperature,
            bloodPressure: bpVal ? String(bpVal) : prev.bloodPressure,
            heartRate: pulseVal !== undefined && pulseVal !== null && !isNaN(Number(pulseVal)) ? String(pulseVal) : prev.heartRate,
            oxygenLevel: spo2Val !== undefined && spo2Val !== null && !isNaN(Number(spo2Val)) ? String(spo2Val) : prev.oxygenLevel,
            notes: notesVal !== undefined && notesVal !== null ? String(notesVal) : prev.notes,
          }));
        }
      } catch (fetchErr) {
        console.warn('Backend get vital API note:', fetchErr);
      } finally {
        if (reqId === editVitalReqIdRef.current) {
          setFetchingEditVital(false);
        }
      }
    }
  };

  // Handle Vital Update via PUT /api/v1/nurses/patient-vitals/{vital_id}
  const handleUpdateVital = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingVital) return;

    const vitalId = editingVital.id;
    const cleanVitalId = typeof vitalId === 'number' ? vitalId : parseInt(String(vitalId).replace(/\D/g, ''), 10);
    if (!cleanVitalId) {
      toast.error('Invalid vital record identifier.');
      return;
    }

    const bpTrimmed = editForm.bloodPressure.trim();
    if (!bpTrimmed) {
      toast.error('Blood Pressure is required (e.g. 120/80).');
      return;
    }

    const pulseNum = Math.round(Number(editForm.heartRate));
    if (isNaN(pulseNum) || pulseNum <= 0) {
      toast.error('Valid Pulse Rate is required (e.g. 72 bpm).');
      return;
    }

    const spo2Num = Number(editForm.oxygenLevel);
    if (isNaN(spo2Num) || spo2Num < 0 || spo2Num > 100) {
      toast.error('Oxygen Saturation must be between 0% and 100%.');
      return;
    }

    const rawTemp = parseFloat(editForm.temperature);
    if (isNaN(rawTemp) || rawTemp <= 0) {
      toast.error('Valid temperature reading is required.');
      return;
    }

    const tempCelsius = editTempUnit === 'F'
      ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1))
      : parseFloat(rawTemp.toFixed(1));

    const tempFahrenheit = editTempUnit === 'F'
      ? rawTemp
      : parseFloat(((rawTemp * 9 / 5) + 32).toFixed(1));

    const parts = bpTrimmed.split('/').map(p => parseInt(p.trim(), 10));
    const sys = !isNaN(parts[0]) && parts[0] > 0 ? parts[0] : 120;
    const dia = !isNaN(parts[1]) && parts[1] > 0 ? parts[1] : 80;

    const payload = {
      temperature: tempCelsius,
      systolic_bp: sys,
      diastolic_bp: dia,
      blood_pressure: `${sys}/${dia}`,
      pulse_rate: pulseNum,
      oxygen_level: spo2Num,
      oxygen_saturation: spo2Num,
      recorded_at: editingVital.recordedAt || new Date().toISOString(),
      notes: editForm.notes.trim(),
    };

    setIsUpdating(true);
    try {
      const res = await updatePatientVitalApi(cleanVitalId, payload);
      clearApiCache('/nurses/patient-vitals');
      clearApiCache(`/nurses/patients/${editingVital.patientId}/vitals`);
      const resData: any = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      const updatedIsAbnormal =
        checkVitalsAbnormal({
          heartRate: pulseNum,
          bloodPressure: `${sys}/${dia}`,
          oxygenLevel: spo2Num,
          temperature: tempFahrenheit,
        }).length > 0;
      const resolvedStatus =
        typeof resData?.status === 'string' && resData.status.trim()
          ? resData.status.trim()
          : (updatedIsAbnormal ? 'Abnormal' : 'Normal');

      toast.success('Patient vital record updated successfully!');

      // Update in vitalsList state
      setVitalsList(prev =>
        prev.map(v =>
          v.id === editingVital.id
            ? {
                ...v,
                heartRate: pulseNum,
                bloodPressure: `${sys}/${dia}`,
                oxygenLevel: spo2Num,
                temperatureC: tempCelsius,
                temperatureF: tempFahrenheit,
                temperature: tempCelsius,
                status: resolvedStatus,
                notes: editForm.notes.trim(),
              }
            : v
        )
      );

      // Synchronize currently viewed vital in detail drawer if applicable
      if (viewingVital && viewingVital.id === editingVital.id) {
        setViewingVital({
          ...viewingVital,
          heartRate: pulseNum,
          bloodPressure: `${sys}/${dia}`,
          oxygenLevel: spo2Num,
          temperatureC: tempCelsius,
          temperatureF: tempFahrenheit,
          temperature: tempCelsius,
          status: resolvedStatus,
          notes: editForm.notes.trim(),
        });
      }

      setEditingVital(null);
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to update patient vitals.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle Vital Delete via DELETE /api/v1/nurses/patient-vitals/{vital_id}
  const handleDeleteVital = async (vital: VitalRecord) => {
    const pat = resolvePatient(vital.patientId);
    const patName = pat?.name || (vital.patientId ? `Patient #${vital.patientId}` : 'Patient');
    if (!window.confirm(`Are you sure you want to delete this vital record (#${vital.id}) for ${patName}? This action cannot be undone.`)) {
      return;
    }

    setDeletingVitalId(vital.id);
    try {
      await deletePatientVitalApi(vital.id, vital.patientId);
      clearApiCache('/nurses/patient-vitals');
      clearApiCache(`/nurses/patients/${vital.patientId}/vitals`);

      setVitalsList(prev => prev.filter(v => v.id !== vital.id));
      if (viewingVital && viewingVital.id === vital.id) {
        setViewingVital(null);
      }
      toast.success(`Vital record #${vital.id} deleted successfully.`);
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to delete vital record.');
    } finally {
      setDeletingVitalId(null);
    }
  };

  return (
    <AppThemeProvider>
      <ResponsiveLayout
        className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
        fullWidth
        padding="none"
      >
      <PageHeader
        title={nt.vitals.pageTitle}
        subtitle={nt.vitals.pageSubtitle}
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={() => handleOpenRecordModal()}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 px-3.5 rounded-xl flex items-center gap-1.5 shadow-sm shadow-blue-600/20 cursor-pointer transition hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus size={14} />
              <span>{nt.vitals.recordVitals}</span>
            </Button>
            <RefreshButton
              onClick={handleRefresh}
              loading={refreshing || loadingVitals || loadingPatients}
              title={nt.common.refresh}
            />
          </div>
        }
      />

      {/* Summary KPI Cards Grid */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={nt.vitals.totalInpatients}
            value={loadingPatients ? '...' : kpiPatients.length}
            icon={Users}
            color="blue"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.vitals.assignedToYou}
            value={loadingPatients ? '...' : kpiPatients.filter(p => p.isAssigned).length}
            icon={CheckCircle2}
            color="emerald"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.vitals.recordedVitals}
            value={loadingPatients || loadingVitals ? '...' : vitalsList.length}
            hint={nt.vitals.recordedVitalsHint}
            icon={Activity}
            color="purple"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.vitals.telemetryAlerts}
            value={loadingPatients || loadingVitals ? '...' : vitalsList.filter(isVitalRecordAbnormal).length}
            hint={nt.vitals.telemetryAlertsHint}
            icon={ShieldAlert}
            color="rose"
            showAlertDot={!loadingPatients && !loadingVitals && vitalsList.some(isVitalRecordAbnormal)}
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
      </BentoGrid>

      {/* Navigation Tabs Bar */}
      <div className="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-neutral-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100/90 dark:bg-slate-800/80 rounded-xl border border-neutral-200/60 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setTab('record')}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer',
              tab === 'record'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 font-semibold'
            )}
          >
            <Activity size={15} />
            <span>{nt.vitals.tabPatientRoster}</span>
            <span
              className={cn(
                'ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all',
                tab === 'record'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                  : 'bg-neutral-200/90 dark:bg-slate-700 text-neutral-800 dark:text-slate-200'
              )}
            >
              {loadingPatients || loadingVitals ? '...' : filteredPatients.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer',
              tab === 'history'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 font-semibold'
            )}
          >
            <ClipboardList size={15} />
            <span>{nt.vitals.tabVitalsLog}</span>
            <span
              className={cn(
                'ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all',
                tab === 'history'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                  : 'bg-neutral-200/90 dark:bg-slate-700 text-neutral-800 dark:text-slate-200'
              )}
            >
              {loadingPatients || loadingVitals ? '...' : filteredVitals.length}
            </span>
          </button>
        </div>
      </div>

      {/* Abnormal Global Alert Banner */}
      {alerts.length > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 shadow-xs animate-in fade-in">
          <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
            <ShieldAlert size={20} />
          </div>
          <div className="flex-1">
            <p className="font-bold text-sm text-rose-900 dark:text-rose-200">Abnormal Clinical Vitals Detected</p>
            <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 font-medium">
              {alerts.join(' • ')} — An emergency alert has been broadcast to the ward telemetry log.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: RECORD VITALS TABLE (PATIENT ROSTER)                                */}
      {/* ========================================================================= */}
      {tab === 'record' && (
        <div className="space-y-4">
          {/* Search & Filter Bar */}
          <div className="p-3.5 rounded-2xl border border-neutral-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-slate-500" />
              <Input
                placeholder="Search by patient, BP, nurse, notes, or status..."
                value={patientSearch}
                onChange={e => setPatientSearch(e.target.value)}
                className="pl-9 h-9 text-xs bg-neutral-50/80 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Vital Status Filter */}
              <select
                value={vitalStatusFilter}
                onChange={(e) => setVitalStatusFilter(e.target.value as 'All' | 'Normal' | 'Abnormal')}
                className="h-8 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 text-xs text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                title="Filter by Vital Status"
                aria-label="Filter by Vital Status"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Normal">{nt.vitals.statusNormal}</option>
                <option value="Abnormal">{nt.vitals.statusAbnormal}</option>
              </select>

              {/* Vital Status Filter */}
              <select
                value={vitalStatusFilter}
                onChange={(e) => setVitalStatusFilter(e.target.value as 'All' | 'Normal' | 'Abnormal')}
                className="h-8 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 text-xs text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                title="Filter by Vital Status"
                aria-label="Filter by Vital Status"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Normal">{nt.vitals.statusNormal}</option>
                <option value="Abnormal">{nt.vitals.statusAbnormal}</option>
              </select>

              {/* Gender Filter */}
              <select
                value={patientGenderFilter}
                onChange={(e) => setPatientGenderFilter(e.target.value)}
                className="h-8 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 text-xs text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                title="Filter by Gender"
                aria-label="Filter by Gender"
              >
                <option value="All">{nt.common.allGenders}</option>
                <option value="Male">{nt.common.male}</option>
                <option value="Female">{nt.common.female}</option>
                <option value="Other">{nt.common.other}</option>
              </select>

              {/* Blood Group Filter */}
              <select
                value={patientBloodGroupFilter}
                onChange={(e) => setPatientBloodGroupFilter(e.target.value)}
                className="h-8 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 text-xs text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                title="Filter by Blood Group"
                aria-label="Filter by Blood Group"
              >
                <option value="All">{nt.common.allBloodGroups}</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>

              {(patientSearch || vitalStatusFilter !== 'All' || patientGenderFilter !== 'All' || patientBloodGroupFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setPatientSearch('');
                    setVitalStatusFilter('All');
                    setPatientGenderFilter('All');
                    setPatientBloodGroupFilter('All');
                  }}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-100 dark:bg-slate-800 text-xs font-semibold text-neutral-700 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  {nt.common.reset}
                </button>
              )}
            </div>
          </div>

          {/* Record Vitals Patient Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
                <Users size={16} className="text-blue-600" />
                <span>{nt.vitals.patientRosterTitle}</span>
              </h4>
              <span className="text-xs text-neutral-500">
                Daily vitals recorded today • Past dates are available in {nt.vitals.tabVitalsLog}
              </span>
            </div>

            <DataTable
              rows={filteredPatients}
              columns={[
                {
                  key: 'patient',
                  header: nt.vitals.thPatient,
                  render: p => (
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-neutral-900 dark:text-slate-100">{p.name}</span>
                        {p.isAssigned && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-0.5">
                            <Check size={10} /> Assigned
                          </span>
                        )}
                      </div>
                      {(p.gender || p.bloodGroup) && (
                        <div className="flex items-center gap-1.5 text-xs font-mono mt-0.5 flex-wrap">
                          {p.gender && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 font-medium">
                              {p.gender}
                            </span>
                          )}
                          {p.bloodGroup && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold border border-rose-500/20">
                              {p.bloodGroup}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: nt.vitals.thAdmissionStatus,
                  render: p => <StatusBadge status={p.status} />,
                },
                {
                  key: 'temperature',
                  header: nt.vitals.thTemperature,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return <span className="text-neutral-400 dark:text-slate-500 font-mono text-xs">--</span>;
                    }
                    const isAbnormal = getAbnormalVitalFlags(latest).temperature;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal temperature (normal: 36.0–37.5 °C)' : undefined}
                        className={cn(
                          'text-xs font-mono px-2 py-0.5 rounded-md inline-block',
                          isAbnormal
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200 bg-neutral-100/80 dark:bg-slate-800 border border-neutral-200/60 dark:border-slate-700'
                        )}
                      >
                        {latest.temperatureC.toFixed(1)} °C
                      </span>
                    );
                  },
                },
                {
                  key: 'bp',
                  header: nt.vitals.thBp,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return <span className="text-neutral-400 dark:text-slate-500 font-mono text-xs">--</span>;
                    }
                    const isAbnormal = getAbnormalVitalFlags(latest).bloodPressure;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal blood pressure (normal: 90–139 / 60–89 mmHg)' : undefined}
                        className={cn(
                          'text-xs font-mono px-2 py-0.5 rounded-md inline-block',
                          isAbnormal
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200 bg-neutral-100/80 dark:bg-slate-800 border border-neutral-200/60 dark:border-slate-700'
                        )}
                      >
                        {latest.bloodPressure}
                      </span>
                    );
                  },
                },
                {
                  key: 'pulse',
                  header: nt.vitals.thPulse,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return <span className="text-neutral-400 dark:text-slate-500 font-mono text-xs">--</span>;
                    }
                    const isAbnormal = getAbnormalVitalFlags(latest).heartRate;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal pulse rate (normal: 60–100 bpm)' : undefined}
                        className={cn(
                          'text-xs font-mono px-2 py-0.5 rounded-md inline-block',
                          isAbnormal
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200 bg-neutral-100/80 dark:bg-slate-800 border border-neutral-200/60 dark:border-slate-700'
                        )}
                      >
                        {latest.heartRate} bpm
                      </span>
                    );
                  },
                },
                {
                  key: 'spo2',
                  header: nt.vitals.thSpo2,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return <span className="text-neutral-400 dark:text-slate-500 font-mono text-xs">--</span>;
                    }
                    const isAbnormal = getAbnormalVitalFlags(latest).oxygenLevel;
                    return (
                      <span
                        title={isAbnormal ? 'Low SpO2 (normal: ≥95%)' : undefined}
                        className={cn(
                          'text-xs font-mono px-2 py-0.5 rounded-md inline-block',
                          isAbnormal
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200 bg-neutral-100/80 dark:bg-slate-800 border border-neutral-200/60 dark:border-slate-700'
                        )}
                      >
                        {latest.oxygenLevel}%
                      </span>
                    );
                  },
                },
                {
                  key: 'vitalStatus',
                  header: nt.vitals.thStatus,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return loadingVitals ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-neutral-100 dark:bg-slate-800 text-neutral-400 dark:text-slate-500">
                          ...
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-neutral-100 dark:bg-slate-800 text-neutral-500 dark:text-slate-400 border border-neutral-200 dark:border-slate-700">
                          {nt.vitals.statusPending}
                        </span>
                      );
                    }
                    return isVitalRecordAbnormal(latest) ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/80 text-rose-700 dark:text-rose-300 shadow-xs whitespace-nowrap">
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>{nt.vitals.statusAbnormal}</span>
                      </span>
                    ) : (
                      <StatusBadge status="Completed" label={nt.vitals.statusNormal} />
                    );
                  },
                },
                {
                  key: 'recordedAt',
                  header: nt.vitals.thRecordedAt,
                  className: 'whitespace-nowrap',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    if (!latest) {
                      return <span className="text-[11px] text-neutral-400 dark:text-slate-500 italic">No vitals today</span>;
                    }
                    return (
                      <div className="whitespace-nowrap">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-slate-100 font-mono">
                          {formatDateWithYear(latest.recordedAt, latest.date)}
                        </div>
                        <div className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                          {formatTimeDisplay(latest.recordedAt, latest.time)}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: 'actions',
                  header: nt.vitals.thOptionRecord,
                  className: 'text-right whitespace-nowrap w-20',
                  render: p => {
                    const latest = latestVitalsMap.get(String(p.id)) || latestVitalsMap.get(String(p.dbId));
                    return (
                      <div className="flex items-center justify-end whitespace-nowrap">
                        {latest ? (
                          <ViewActionButton
                            onClick={() => handleOpenViewModal(latest)}
                            title={`View ${p.name}'s Latest Vitals`}
                            size={14}
                          />
                        ) : (
                          <ViewActionButton
                            onClick={() => {}}
                            disabled
                            title="No vitals recorded yet"
                            size={14}
                            className="opacity-40 cursor-not-allowed"
                          />
                        )}
                      </div>
                    );
                  },
                },
              ]}
              emptyText={
                patientSearch.trim() !== '' ||
                vitalStatusFilter !== 'All' ||
                patientGenderFilter !== 'All' ||
                patientBloodGroupFilter !== 'All'
                  ? 'No recorded vitals found matching the selected filter.'
                  : 'No vitals recorded today.'
              }
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RECORDED VITALS LOG TABLE (WITH VIEW, UPDATE, DELETE OPTIONS)       */}
      {/* ========================================================================= */}
      {tab === 'history' && (
        <div className="space-y-4">
          {/* Search & Filter Bar */}
          <div className="p-3.5 rounded-2xl border border-neutral-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-slate-500" />
              <Input
                placeholder="Search vitals by notes, blood pressure, nurse, status..."
                value={vitalsSearch}
                onChange={e => setVitalsSearch(e.target.value)}
                className="pl-9 h-9 text-xs bg-neutral-50/80 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-neutral-500 dark:text-slate-400">{nt.common.status}:</span>
              <select
                value={vitalStatusFilter}
                onChange={(e) => setVitalStatusFilter(e.target.value as 'All' | 'Normal' | 'Abnormal')}
                className="h-8 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 text-xs text-neutral-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                title="Filter by Vital Status"
                aria-label="Filter by Vital Status"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Normal">{nt.vitals.statusNormal}</option>
                <option value="Abnormal">{nt.vitals.statusAbnormal}</option>
              </select>

              {(vitalsSearch || vitalStatusFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setVitalsSearch('');
                    setVitalStatusFilter('All');
                  }}
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-slate-700 bg-neutral-100 dark:bg-slate-800 text-xs font-semibold text-neutral-700 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  {nt.common.reset}
                </button>
              )}
            </div>
          </div>

          {/* Recorded Vitals Table with View, Update, and Delete Options */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
                <ClipboardList size={16} className="text-blue-600" />
                <span>{nt.vitals.vitalsHistoryTitle}</span>
              </h4>
              <span className="text-xs text-neutral-500">
                Options available: <strong>{nt.vitals.btnView}</strong>, <strong>{nt.vitals.btnUpdate}</strong>, and <strong>{nt.vitals.btnDelete}</strong>
              </span>
            </div>

            <DataTable
              rows={filteredVitals}
              columns={[
                {
                  key: 'patientId',
                  header: nt.vitals.thPatient,
                  render: r => {
                    const pat = resolvePatient(r.patientId);
                    const patName = pat?.name || 'Patient';
                    return (
                      <div>
                        <div className="font-semibold text-xs text-neutral-900 dark:text-slate-100">
                          {patName}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: 'nurseId',
                  header: nt.vitals.thDutyNurse,
                  render: r => {
                    const nurseName = resolveNurseName(r.nurseId, r.nurseName);
                    return (
                      <div className="flex flex-col">
                        <span className="font-semibold text-xs text-neutral-900 dark:text-slate-100">
                          {nurseName}
                        </span>
                      </div>
                    );
                  },
                },
                {
                  key: 'temp',
                  header: nt.vitals.thTemperature,
                  render: r => {
                    const isAbnormal = getAbnormalVitalFlags(r).temperature;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal temperature (normal: 36.0–37.5 °C)' : undefined}
                        className={cn(
                          'text-xs inline-block rounded-md whitespace-nowrap',
                          isAbnormal
                            ? 'px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-medium text-neutral-800 dark:text-slate-200'
                        )}
                      >
                        {r.temperatureC.toFixed(1)} °C{' '}
                        <span className={cn('text-[10px]', isAbnormal ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-neutral-400 dark:text-slate-500')}>
                          ({r.temperatureF.toFixed(1)} °F)
                        </span>
                      </span>
                    );
                  },
                },
                {
                  key: 'bp',
                  header: nt.vitals.thBp,
                  render: r => {
                    const isAbnormal = getAbnormalVitalFlags(r).bloodPressure;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal blood pressure (normal: 90–139 / 60–89 mmHg)' : undefined}
                        className={cn(
                          'font-mono text-xs inline-block rounded-md whitespace-nowrap',
                          isAbnormal
                            ? 'px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-medium text-neutral-800 dark:text-slate-200'
                        )}
                      >
                        {r.bloodPressure}
                      </span>
                    );
                  },
                },
                {
                  key: 'hr',
                  header: nt.vitals.thPulse,
                  render: r => {
                    const isAbnormal = getAbnormalVitalFlags(r).heartRate;
                    return (
                      <span
                        title={isAbnormal ? 'Abnormal pulse rate (normal: 60–100 bpm)' : undefined}
                        className={cn(
                          'font-mono text-xs inline-block rounded-md whitespace-nowrap',
                          isAbnormal
                            ? 'px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200'
                        )}
                      >
                        {r.heartRate}
                      </span>
                    );
                  },
                },
                {
                  key: 'spo2',
                  header: nt.vitals.thSpo2,
                  render: r => {
                    const isAbnormal = getAbnormalVitalFlags(r).oxygenLevel;
                    return (
                      <span
                        title={isAbnormal ? 'Low SpO2 (normal: ≥95%)' : undefined}
                        className={cn(
                          'font-mono text-xs inline-block rounded-md whitespace-nowrap',
                          isAbnormal
                            ? 'px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/80 font-bold'
                            : 'font-semibold text-neutral-800 dark:text-slate-200'
                        )}
                      >
                        {r.oxygenLevel}%
                      </span>
                    );
                  },
                },
                {
                  key: 'status',
                  header: nt.vitals.thStatus,
                  render: r => {
                    return isVitalRecordAbnormal(r) ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/80 text-rose-700 dark:text-rose-300 shadow-xs whitespace-nowrap">
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>{nt.vitals.statusAbnormal}</span>
                      </span>
                    ) : (
                      <StatusBadge status="Completed" label={nt.vitals.statusNormal} />
                    );
                  },
                },
                {
                  key: 'date',
                  header: nt.vitals.thRecordedAt,
                  render: r => (
                    <div className="whitespace-nowrap">
                      <div className="text-xs font-semibold text-neutral-900 dark:text-slate-100 font-mono">
                        {formatDateWithYear(r.recordedAt, r.date)}
                      </div>
                      <div className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                        {formatTimeDisplay(r.recordedAt, r.time)}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  header: nt.vitals.thActions,
                  className: 'text-right whitespace-nowrap min-w-[110px]',
                  render: r => (
                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {/* VIEW OPTION */}
                      <ViewActionButton
                        onClick={() => handleOpenViewModal(r)}
                        title="View Vital Record Details"
                        size={14}
                      />
                      {/* UPDATE OPTION */}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEditModal(r)}
                        className="h-7 w-7 p-0 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800/80 rounded-lg inline-flex items-center justify-center cursor-pointer transition shadow-2xs"
                        title={nt.vitals.btnUpdate}
                        aria-label={nt.vitals.btnUpdate}
                      >
                        <Edit size={13} className="text-amber-600 dark:text-amber-400" />
                      </Button>
                      {/* DELETE OPTION */}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteVital(r)}
                        disabled={deletingVitalId === r.id}
                        className="h-7 w-7 p-0 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/80 rounded-lg inline-flex items-center justify-center cursor-pointer transition shadow-2xs"
                        title={nt.vitals.btnDelete}
                        aria-label={nt.vitals.btnDelete}
                      >
                        {deletingVitalId === r.id ? (
                          <Loader2 size={13} className="animate-spin text-rose-600 dark:text-rose-400" />
                        ) : (
                          <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
                        )}
                      </Button>
                    </div>
                  ),
                },
              ]}
              emptyText="No vitals history recorded yet on the server."
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RECORD PATIENT VITALS MODAL DIALOG                                        */}
      {/* ========================================================================= */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 bg-neutral-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
                  <Activity size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">
                    {nt.vitals.modalTitle}
                  </h3>
                  <p className="text-sm font-bold text-neutral-800 mt-0.5">
                    {modalPatient ? (
                      <span className="flex items-center gap-1.5">
                        <span>{modalPatient.name}</span>
                      </span>
                    ) : (
                      'Enter bedside vital signs measurements'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 rounded-lg p-1 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSaveVitals} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Patient Selector */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                  <span>{nt.vitals.selectPatient} <span className="text-rose-500">*</span></span>
                </label>
                <select
                  className="w-full h-9 rounded-xl border border-neutral-300 bg-white text-neutral-900 text-xs px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-100 disabled:text-neutral-400"
                  value={modalPatient && modalPatient.isActive !== false ? modalPatient.id : selectedPatientId}
                  onChange={e => {
                    const p = activeModalPatients.find(pat => pat.id === e.target.value);
                    if (p) {
                      setModalPatient(p);
                      setSelectedPatientId(p.id);
                    }
                  }}
                  disabled={activeModalPatients.length === 0}
                  required
                >
                  {activeModalPatients.length === 0 ? (
                    <option value="">No active patients available</option>
                  ) : (
                    activeModalPatients.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.isAssigned ? '★ ' : ''}{p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Recording Nurse Section - Automatically defaults to logged-in nurse, no dropdown */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                  <span>Recording Nurse <span className="text-rose-500">*</span></span>
                </label>
                <div className="flex items-center justify-between h-9 px-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-800">
                  <span className="truncate flex items-center gap-1.5">
                    <User size={13} className="text-primary-600 shrink-0" />
                    <span>{loggedInNurseName}</span>
                    <span className="text-[10px] font-medium text-neutral-400">(Logged-in Nurse)</span>
                  </span>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[11px] text-neutral-500 font-medium mr-1 flex items-center gap-1">
                  <Sparkles size={12} className="text-amber-500" /> {nt.vitals.quickPresets}
                </span>
                <button
                  type="button"
                  onClick={() => applyPreset('zero')}
                  className="text-[11px] px-2 py-0.5 rounded-lg border border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold transition cursor-pointer"
                  title="Reset all vital fields to zero before recording"
                >
                  {nt.vitals.presetZero}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('normal')}
                  className="text-[11px] px-2 py-0.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 font-medium transition cursor-pointer"
                >
                  {nt.vitals.presetNormal}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('fever')}
                  className="text-[11px] px-2 py-0.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium transition cursor-pointer"
                >
                  {nt.vitals.presetFever}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('tachy')}
                  className="text-[11px] px-2 py-0.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-medium transition cursor-pointer"
                >
                  {nt.vitals.presetTachycardia}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('lowSpo2')}
                  className="text-[11px] px-2 py-0.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium transition cursor-pointer"
                >
                  {nt.vitals.presetLowSpo2}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-1">
                {/* Temperature with Unit Switcher */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                      <Thermometer size={12} className="text-amber-500" />
                      {nt.vitals.tempLabel} ({tempUnit === 'C' ? '°C' : '°F'}) <span className="text-rose-500">*</span>
                    </label>
                    <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          if (tempUnit !== 'C') {
                            const val = parseFloat(form.temperature);
                            if (!isNaN(val)) {
                              setForm(f => ({ ...f, temperature: val === 0 ? '0' : ((val - 32) * (5 / 9)).toFixed(1) }));
                            }
                            setTempUnit('C');
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${tempUnit === 'C' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        °C
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (tempUnit !== 'F') {
                            const val = parseFloat(form.temperature);
                            if (!isNaN(val)) {
                              setForm(f => ({ ...f, temperature: val === 0 ? '0' : ((val * 9 / 5) + 32).toFixed(1) }));
                            }
                            setTempUnit('F');
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${tempUnit === 'F' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        °F
                      </button>
                    </div>
                  </div>
                  <Input
                    placeholder="0"
                    value={form.temperature}
                    onChange={e => setForm(f => ({ ...f, temperature: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Blood Pressure */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Gauge size={12} className="text-purple-500" />
                    {nt.vitals.bpLabel} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    placeholder="0/0"
                    value={form.bloodPressure}
                    onChange={e => setForm(f => ({ ...f, bloodPressure: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Pulse Rate */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Heart size={12} className="text-rose-500" />
                    {nt.vitals.pulseLabel} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    placeholder="0"
                    type="number"
                    min="0"
                    max="300"
                    value={form.heartRate}
                    onChange={e => setForm(f => ({ ...f, heartRate: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Oxygen Saturation */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Wind size={12} className="text-sky-500" />
                    {nt.vitals.spo2Label} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    placeholder="0"
                    type="number"
                    min="0"
                    max="100"
                    value={form.oxygenLevel}
                    onChange={e => setForm(f => ({ ...f, oxygenLevel: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>
              </div>


              {/* Clinical Notes */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 block mb-1">{nt.vitals.notesLabel}</label>
                <Input
                  placeholder="e.g. Resting quietly post-medication, regular rhythm"
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  className="text-xs h-9"
                />
              </div>

              <div className="text-[11px] text-neutral-500 bg-neutral-50 p-2.5 rounded-xl border border-neutral-200/60">
                Hospital Reference: 36.5–37.5°C • BP 120/80 mmHg • HR 60–100 bpm • SpO2 ≥95%
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="text-neutral-600 hover:text-neutral-900"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    activeModalPatients.length === 0 ||
                    !(modalPatient && modalPatient.isActive !== false) ||
                    !form.nurseId.trim() ||
                    form.heartRate.trim() === '' ||
                    form.bloodPressure.trim() === '' ||
                    form.temperature.trim() === '' ||
                    form.oxygenLevel.trim() === '' ||
                    isSaving
                  }
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs h-9 px-4 flex items-center gap-1.5 shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      {nt.common.loading}
                    </>
                  ) : (
                    <>
                      <Activity size={13} />
                      {nt.vitals.saveVitals}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* UPDATE PATIENT VITAL MODAL DIALOG                                         */}
      {/* ========================================================================= */}
      {editingVital && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 bg-neutral-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                  <Edit size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-900">
                      {nt.vitals.btnUpdatePatientVitals}
                    </h3>
                    {fetchingEditVital && (
                      <span className="flex items-center text-[10px] text-amber-600 gap-1 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-semibold">
                        <Loader2 size={10} className="animate-spin" /> Fetching live...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 font-medium">
                    {resolvePatient(editingVital.patientId)?.name || 'Patient'} • {formatDateWithYear(editingVital.recordedAt, editingVital.date)}, {formatTimeDisplay(editingVital.recordedAt, editingVital.time)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingVital(null)}
                className="text-neutral-400 hover:text-neutral-700 rounded-lg p-1 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleUpdateVital} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Temperature with Unit Switcher */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                      <Thermometer size={12} className="text-amber-500" />
                      Temp ({editTempUnit === 'C' ? '°C' : '°F'})
                    </label>
                    <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          if (editTempUnit !== 'C') {
                            const val = parseFloat(editForm.temperature);
                            if (!isNaN(val)) {
                              setEditForm(f => ({ ...f, temperature: ((val - 32) * (5 / 9)).toFixed(1) }));
                            }
                            setEditTempUnit('C');
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${editTempUnit === 'C' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        °C
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editTempUnit !== 'F') {
                            const val = parseFloat(editForm.temperature);
                            if (!isNaN(val)) {
                              setEditForm(f => ({ ...f, temperature: ((val * 9 / 5) + 32).toFixed(1) }));
                            }
                            setEditTempUnit('F');
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${editTempUnit === 'F' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        °F
                      </button>
                    </div>
                  </div>
                  <Input
                    value={editForm.temperature}
                    onChange={e => setEditForm(f => ({ ...f, temperature: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Blood Pressure */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Gauge size={12} className="text-purple-500" />
                    Blood Pressure
                  </label>
                  <Input
                    value={editForm.bloodPressure}
                    onChange={e => setEditForm(f => ({ ...f, bloodPressure: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Pulse Rate */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Heart size={12} className="text-rose-500" />
                    Pulse Rate (bpm)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="300"
                    value={editForm.heartRate}
                    onChange={e => setEditForm(f => ({ ...f, heartRate: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>

                {/* Oxygen Level */}
                <div>
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Wind size={12} className="text-sky-500" />
                    Oxygen Saturation (%)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={editForm.oxygenLevel}
                    onChange={e => setEditForm(f => ({ ...f, oxygenLevel: e.target.value }))}
                    required
                    className="mt-1 text-xs font-medium h-9"
                  />
                </div>
              </div>

              {/* Clinical Notes */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">Clinical Notes</label>
                <Input
                  value={editForm.notes}
                  onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
                  className="mt-1 text-xs h-9"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingVital(null)}
                  className="text-neutral-600 hover:text-neutral-900"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isUpdating}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs h-9 px-4 flex items-center gap-1.5 shadow-sm shadow-amber-600/20 cursor-pointer"
                >
                  {isUpdating ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      {nt.common.loading}
                    </>
                  ) : (
                    <>
                      <Edit size={13} />
                      {nt.vitals.btnUpdateVitalRecord}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VITALS DETAIL DRAWER / SHEET                                              */}
      {/* ========================================================================= */}
      <Sheet
        open={!!viewingVital}
        onOpenChange={(val) => {
          if (!val) {
            viewVitalReqIdRef.current++;
            setFetchingViewVital(false);
            setViewingVital(null);
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-lg md:max-w-xl">
          <SheetHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-primary-50 text-primary-600 border border-primary-100">
                <Activity size={18} />
              </div>
              <div>
                <SheetTitle className="text-base font-bold text-neutral-900 flex items-center gap-2">
                  <span>Patient Vital Record Details</span>
                  {fetchingViewVital && <Loader2 size={14} className="animate-spin text-primary-600" />}
                </SheetTitle>
                <p className="text-xs text-neutral-500 font-medium font-mono">
                  {viewingVital
                    ? `${formatDateWithYear(viewingVital.recordedAt, viewingVital.date)} at ${formatTimeDisplay(viewingVital.recordedAt, viewingVital.time)}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {viewingVital && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (viewingVital) {
                        const target = viewingVital;
                        setViewingVital(null);
                        handleOpenEditModal(target);
                      }
                    }}
                    className="h-8 text-xs font-semibold flex items-center gap-1.5 border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                    title="Update this vital record"
                  >
                    <Edit size={13} className="text-amber-600" />
                    <span>{nt.vitals.btnUpdate}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (viewingVital) handleDeleteVital(viewingVital);
                    }}
                    className="h-8 text-xs font-semibold flex items-center gap-1.5 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                    title="Delete this vital record"
                  >
                    <Trash2 size={13} className="text-rose-600" />
                    <span>{nt.vitals.btnDelete}</span>
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>

          <SheetBody>
            {viewingVital && (() => {
              const abnormalIssues = checkVitalsAbnormal({
                heartRate: viewingVital.heartRate,
                bloodPressure: viewingVital.bloodPressure,
                oxygenLevel: viewingVital.oxygenLevel,
                temperature: viewingVital.temperatureF,
              });
              const isAbnormal = isVitalRecordAbnormal(viewingVital);
              const pat = resolvePatient(viewingVital.patientId);

              return (
                <DetailViewBody
                  onClose={() => {
                    viewVitalReqIdRef.current++;
                    setFetchingViewVital(false);
                    setViewingVital(null);
                  }}
                >
                  {/* Status Banner */}
                  <div
                    className={cn(
                      'p-4 rounded-2xl border flex items-start gap-3 transition-colors',
                      isAbnormal
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    )}
                  >
                    <div
                      className={cn(
                        'p-2 rounded-xl shrink-0 mt-0.5',
                        isAbnormal ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                      )}
                    >
                      {isAbnormal ? <ShieldAlert size={20} /> : <CheckCircle2 size={20} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">
                          {isAbnormal ? 'Abnormal Clinical Findings' : 'Vital Signs Stable'}
                        </span>
                        <span
                          className={cn(
                            'text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border',
                            isAbnormal
                              ? 'bg-rose-100 border-rose-300 text-rose-800'
                              : 'bg-emerald-100 border-emerald-300 text-emerald-800'
                          )}
                        >
                          {isAbnormal ? 'Critical' : 'Normal'}
                        </span>
                      </div>
                      <p className="text-xs mt-1 leading-relaxed opacity-90">
                        {isAbnormal
                          ? `Parameters requiring clinical review: ${abnormalIssues.join(' • ')}`
                          : 'All recorded vitals fall within standard hospital clinical reference ranges.'}
                      </p>
                    </div>
                  </div>

                  {/* Patient & Log Meta Information */}
                  <DetailViewGrid>
                    <DetailViewField
                      label="Patient Name"
                      value={pat?.name || 'Patient'}
                      fullWidth
                    />
                    <DetailViewField
                      label="Gender"
                      value={viewingVital.gender || pat?.gender || '—'}
                    />
                    <DetailViewField
                      label="Blood Group"
                      value={viewingVital.bloodGroup || pat?.bloodGroup || '—'}
                    />
                    <DetailViewField
                      label="Duty Nurse"
                      value={resolveNurseName(viewingVital.nurseId, viewingVital.nurseName)}
                      variant="highlight"
                    />
                    <DetailViewField
                      label="Date Recorded"
                      value={formatDateWithYear(viewingVital.recordedAt, viewingVital.date)}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Timestamp Recorded"
                      value={`${formatDateWithYear(viewingVital.recordedAt, viewingVital.date)}, ${formatTimeDisplay(viewingVital.recordedAt, viewingVital.time)}`}
                      variant="mono"
                    />
                  </DetailViewGrid>

                  {/* Key Vitals Parameters Visual Breakdown */}
                  <div>
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                      Vital Signs Parameters
                    </h5>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Heart Rate / Pulse */}
                      <div className="p-3.5 rounded-xl border border-neutral-200/80 bg-white shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-600 flex items-center gap-1.5">
                            <Heart size={14} className="text-rose-500" /> Pulse / Heart Rate
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-bold px-1.5 py-0.5 rounded-full border',
                              viewingVital.heartRate > 120 || viewingVital.heartRate < 50
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            )}
                          >
                            {viewingVital.heartRate > 100
                              ? 'Tachycardia'
                              : viewingVital.heartRate < 60
                              ? 'Bradycardia'
                              : 'Normal'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-bold font-mono text-neutral-900">
                            {viewingVital.heartRate}
                          </span>
                          <span className="text-xs text-neutral-500">bpm</span>
                        </div>
                        <p className="text-[10px] text-neutral-400">Normal range: 60–100 bpm</p>
                      </div>

                      {/* Blood Pressure */}
                      <div className="p-3.5 rounded-xl border border-neutral-200/80 bg-white shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-600 flex items-center gap-1.5">
                            <Gauge size={14} className="text-indigo-500" /> Blood Pressure
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-bold px-1.5 py-0.5 rounded-full border',
                              (() => {
                                const [sys] = viewingVital.bloodPressure.split('/').map(Number);
                                return sys > 160 || sys < 90
                                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700';
                              })()
                            )}
                          >
                            {(() => {
                              const [sys] = viewingVital.bloodPressure.split('/').map(Number);
                              if (sys >= 140) return 'High';
                              if (sys < 90) return 'Low';
                              return 'Optimal';
                            })()}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-bold font-mono text-neutral-900">
                            {viewingVital.bloodPressure}
                          </span>
                          <span className="text-xs text-neutral-500">mmHg</span>
                        </div>
                        <p className="text-[10px] text-neutral-400">Target range: 120/80 mmHg</p>
                      </div>

                      {/* Oxygen Saturation */}
                      <div className="p-3.5 rounded-xl border border-neutral-200/80 bg-white shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-600 flex items-center gap-1.5">
                            <Wind size={14} className="text-sky-500" /> Oxygen (SpO2)
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-bold px-1.5 py-0.5 rounded-full border',
                              viewingVital.oxygenLevel < 92
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : viewingVital.oxygenLevel < 95
                                ? 'bg-amber-50 border-amber-200 text-amber-700'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            )}
                          >
                            {viewingVital.oxygenLevel < 90
                              ? 'Critical'
                              : viewingVital.oxygenLevel < 95
                              ? 'Low'
                              : 'Normal'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-bold font-mono text-neutral-900">
                            {viewingVital.oxygenLevel}%
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-400">Target range: ≥95%</p>
                      </div>

                      {/* Body Temperature */}
                      <div className="p-3.5 rounded-xl border border-neutral-200/80 bg-white shadow-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-600 flex items-center gap-1.5">
                            <Thermometer size={14} className="text-amber-500" /> Temperature
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-bold px-1.5 py-0.5 rounded-full border',
                              viewingVital.temperatureF > 100.4 || viewingVital.temperatureF < 96
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            )}
                          >
                            {viewingVital.temperatureC > 38.0
                              ? 'Fever'
                              : viewingVital.temperatureC < 36.0
                              ? 'Hypothermic'
                              : 'Normal'}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xl font-bold font-mono text-neutral-900">
                            {viewingVital.temperatureC.toFixed(1)}°C
                          </span>
                          <span className="text-xs text-neutral-500 font-mono">
                            ({viewingVital.temperatureF.toFixed(1)}°F)
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-400">Reference: 36.5–37.5 °C</p>
                      </div>
                    </div>
                  </div>

                  {/* Clinical Notes & Observations */}
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                      Clinical Notes
                    </span>
                    <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/70 text-neutral-800 dark:text-slate-200 text-xs leading-relaxed">
                      {viewingVital.notes ? (
                        <p className="italic">{viewingVital.notes}</p>
                      ) : (
                        <p className="text-neutral-400 dark:text-slate-500 italic">No specific clinical notes were recorded for this reading.</p>
                      )}
                    </div>
                  </div>
                </DetailViewBody>
              );
            })()}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
    </AppThemeProvider>
  );
}
