import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  AlertTriangle,
  Loader2,
  User,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Search,
  RefreshCw,
  FileText,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Stethoscope,
  Zap,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import {
  listPatientsApi,
  listNursePatientsApi,
  createPatientUpdateApi,
  getPatientUpdatesApi,
  createEmergencyAlertApi,
  parseNurseId,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';

export const ABNORMAL_ACTIVITIES = [
  'Critical Vitals Spike',
  'SpO2 Desaturation (<88%)',
  'Acute Respiratory Distress',
  'Severe Chest Pain / Angina',
  'Altered Mental Status / Stupor',
  'Post-Op Hemorrhage / Bleeding',
  'Severe Anaphylaxis / Drug Reaction',
  'Cardiac Arrhythmia',
  'Code Blue / Cardiac Arrest',
  'Sudden Unresponsiveness / Fall',
];

interface PatientOption {
  id: string;
  dbId: number;
  name: string;
  room: string;
  doctor?: string;
}

export interface PatientUpdate {
  update_id: number | string;
  id?: number | string;
  patient_id: number | string;
  nurse_name: string;
  nurse_id?: number | string;
  update_type: string;
  message: string;
  severity: 'NORMAL' | 'WARNING' | 'CRITICAL';
  created_at: string;
}

/**
 * Normalizes raw patient update objects from backend API (GET /api/v1/nurse/patient-updates/{patient_id})
 * and maps all variations of field names (notes, description, nurse, type, etc.)
 */
const normalizePatientUpdate = (item: any, fallbackPatientId?: number): PatientUpdate => {
  const id = item?.update_id ?? item?.id ?? item?.patient_update_id ?? item?.updateId ?? Math.floor(Math.random() * 1000000);
  const patientId = item?.patient_id ?? item?.patientId ?? fallbackPatientId ?? 1;

  // Nurse name
  const nurseName =
    item?.nurse_name ||
    item?.nurseName ||
    (typeof item?.recorded_by === 'string' ? item?.recorded_by : item?.recorded_by?.name) ||
    item?.recordedBy ||
    (typeof item?.created_by === 'string' ? item?.created_by : item?.created_by?.name) ||
    item?.createdBy ||
    (typeof item?.nurse === 'string' ? item?.nurse : item?.nurse?.name) ||
    item?.nurse_full_name ||
    item?.author ||
    'Staff Nurse';

  // Update Type / Title
  const updateType =
    item?.update_type ||
    item?.updateType ||
    item?.emergency_type ||
    item?.type ||
    item?.category ||
    item?.title ||
    item?.subject ||
    'Clinical Status Update';

  // Message / Notes / Clinical Content
  const message =
    item?.message ||
    item?.notes ||
    item?.note ||
    item?.description ||
    item?.content ||
    item?.update_text ||
    item?.updateText ||
    item?.remarks ||
    item?.clinical_notes ||
    item?.comment ||
    item?.details ||
    item?.text ||
    (item?.vital_signs ? `Vitals recorded: ${JSON.stringify(item.vital_signs)}` : '') ||
    'Clinical observation logged.';

  // Severity
  const rawSev = String(
    item?.severity ||
    item?.severity_level ||
    item?.priority ||
    item?.status ||
    'NORMAL'
  ).toUpperCase();
  let severity: 'NORMAL' | 'WARNING' | 'CRITICAL' = 'NORMAL';
  if (rawSev.includes('CRIT')) severity = 'CRITICAL';
  else if (rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED') || rawSev.includes('URG')) severity = 'WARNING';
  else severity = 'NORMAL';

  // Timestamp
  const createdAt =
    item?.created_at ||
    item?.createdAt ||
    item?.timestamp ||
    item?.date ||
    item?.recorded_at ||
    item?.recordedAt ||
    item?.time ||
    new Date().toISOString();

  return {
    update_id: id,
    id: id,
    patient_id: patientId,
    nurse_name: nurseName,
    nurse_id: item?.nurse_id || item?.nurseId,
    update_type: updateType,
    message: message,
    severity: severity,
    created_at: createdAt,
  };
};

export function NurseCommunicationPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    triggerEmergencyAlert: localEmergencyAlert,
  } = useApp();

  const { toast } = useToast();

  const nurseId = parseNurseId(
    currentNurseId ||
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.nurse_id ||
    currentUser?.dbId ||
    currentUser?.id ||
    1
  );

  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [patientUpdates, setPatientUpdates] = useState<PatientUpdate[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filter & Search states for updates feed
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'NORMAL' | 'WARNING' | 'CRITICAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Form states: Clinical Updates
  const [updateText, setUpdateText] = useState('');
  const [updateType, setUpdateType] = useState('Status Update');
  const [severity, setSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [isSendingUpdate, setIsSendingUpdate] = useState(false);
  const [showClinicalUpdateModal, setShowClinicalUpdateModal] = useState(false);

  useOverlayScrollLock(showClinicalUpdateModal);

  // Form states: Emergency Alert to Attending Doctor
  const [abnormalActivity, setAbnormalActivity] = useState<string>('Critical Vitals Spike');
  const [emergencyNotes, setEmergencyNotes] = useState<string>('');
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // Physician direct message form
  const [physicianMessage, setPhysicianMessage] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Safe response unwrapper
  const unwrapList = useCallback((res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.items)) return res.data.items;
    if (Array.isArray(res.data?.data)) return res.data.data;
    if (Array.isArray(res.data?.updates)) return res.data.updates;
    if (Array.isArray(res.data?.patient_updates)) return res.data.patient_updates;
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.updates)) return res.updates;
    if (Array.isArray(res.patient_updates)) return res.patient_updates;
    if (Array.isArray(res.result)) return res.result;
    if (Array.isArray(res.results)) return res.results;
    if (typeof res === 'object' && !Array.isArray(res)) {
      if (res.id || res.update_id || res.message || res.notes || res.patient_id) {
        return [res];
      }
      if (res.data && typeof res.data === 'object' && (res.data.id || res.data.update_id || res.data.message || res.data.notes)) {
        return [res.data];
      }
    }
    return [];
  }, []);

  // 1. Load live inpatients from backend
  useEffect(() => {
    let isMounted = true;
    async function loadPatients() {
      setLoadingPatients(true);
      try {
        const [patRes, nursePatRes] = await Promise.allSettled([
          listPatientsApi({ page: 1, size: 200 }),
          listNursePatientsApi(nurseId, { page: 1, size: 100 }),
        ]);

        if (!isMounted) return;

        const map = new Map<number, PatientOption>();

        if (patRes.status === 'fulfilled') {
          const items = unwrapList(patRes.value);
          items.forEach((p: any) => {
            const numId = typeof p.id === 'number'
              ? p.id
              : (typeof p.dbId === 'number' ? p.dbId : (typeof p.patient_id === 'number' ? p.patient_id : parseInt(String(p.id || p.dbId || p.patient_id || '').replace(/\D/g, ''), 10)));
            if (numId) {
              map.set(numId, {
                id: String(numId),
                dbId: numId,
                name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${numId}`,
                room: p.room || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : 'Ward-A'),
                doctor: p.doctor_name || p.attending_physician || 'Dr. Physician',
              });
            }
          });
        }

        if (nursePatRes.status === 'fulfilled') {
          const items = unwrapList(nursePatRes.value);
          items.forEach((p: any) => {
            const numId = typeof p.id === 'number'
              ? p.id
              : (typeof p.dbId === 'number' ? p.dbId : (typeof p.patient_id === 'number' ? p.patient_id : parseInt(String(p.id || p.dbId || p.patient_id || '').replace(/\D/g, ''), 10)));
            if (numId) {
              const prev = map.get(numId);
              map.set(numId, {
                id: String(numId),
                dbId: numId,
                name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || prev?.name || `Patient #${numId}`,
                room: p.room || p.ward || prev?.room || 'Ward-A',
                doctor: p.doctor_name || prev?.doctor || 'Dr. Physician',
              });
            }
          });
        }

        const list = Array.from(map.values());
        if (list.length > 0) {
          setPatients(list);
          setSelectedPatient(prev => (prev && map.has(Number(prev)) ? prev : String(list[0].id)));
        }
      } catch (err) {
        console.warn('Failed to load patients for communication:', err);
      } finally {
        if (isMounted) setLoadingPatients(false);
      }
    }
    loadPatients();
    return () => {
      isMounted = false;
    };
  }, [nurseId, unwrapList]);

  // Current active patient object
  const activePatient = useMemo(() => {
    return patients.find(p => String(p.id) === String(selectedPatient)) || patients[0];
  }, [patients, selectedPatient]);

  // 2. Fetch Patient Updates for the selected patient via GET /api/v1/nurse/patient-updates/{patient_id}
  const fetchPatientUpdates = useCallback(async (patientIdNum: number, showToastFeedback = false) => {
    if (!patientIdNum) return;
    setLoadingUpdates(true);
    try {
      const res = await getPatientUpdatesApi(patientIdNum);
      const rawItems = unwrapList(res);
      const normalizedItems = rawItems.map((it: any) => normalizePatientUpdate(it, patientIdNum));

      setPatientUpdates(prev => {
        if (normalizedItems.length === 0) {
          // If server returned empty, keep any local session updates for this patient
          return prev.filter(u => Number(u.patient_id) === patientIdNum);
        }
        // Merge server items with any existing local session items without duplicates
        const serverIds = new Set(normalizedItems.map(it => String(it.update_id || it.id)));
        const localOnly = prev.filter(u => Number(u.patient_id) === patientIdNum && !serverIds.has(String(u.update_id || u.id)));
        return [...localOnly, ...normalizedItems];
      });

      if (showToastFeedback) {
        toast.success(`Loaded ${normalizedItems.length} clinical update(s) for Patient #${patientIdNum}`);
      }
    } catch (err: any) {
      console.warn('Error fetching patient updates:', err);
      if (showToastFeedback) {
        toast.info('No recorded updates returned for this patient.');
      }
    } finally {
      setLoadingUpdates(false);
    }
  }, [unwrapList, toast]);

  // Sync updates when selected patient changes
  useEffect(() => {
    if (selectedPatient) {
      const cleanId = typeof selectedPatient === 'number'
        ? selectedPatient
        : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
      fetchPatientUpdates(cleanId, false);
    }
  }, [selectedPatient, activePatient?.dbId, fetchPatientUpdates]);

  // Global refresh
  const handleFullRefresh = async () => {
    setRefreshing(true);
    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    await fetchPatientUpdates(cleanId, true);
    setRefreshing(false);
  };

  // 3. Submit New Patient Update via POST /api/v1/nurse/patient-updates
  const handleSendPatientUpdate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!updateText.trim()) {
      toast.error('Please enter patient status update text.');
      return;
    }

    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    setIsSendingUpdate(true);

    try {
      const payload = {
        patient_id: cleanId,
        update_type: updateType || 'Status Update',
        message: updateText.trim(),
        severity: severity || 'NORMAL',
      };

      const createdRes = await createPatientUpdateApi(payload);

      // Instantly insert into local state so the nurse sees the card immediately
      const newUpdate: PatientUpdate = {
        update_id: createdRes?.data?.update_id || createdRes?.update_id || Date.now(),
        id: createdRes?.data?.id || createdRes?.id || Date.now(),
        patient_id: cleanId,
        nurse_name: currentUser?.name || 'Staff Nurse',
        update_type: payload.update_type,
        message: payload.message,
        severity: payload.severity,
        created_at: new Date().toISOString(),
      };
      setPatientUpdates(prev => [newUpdate, ...prev]);

      toast.success(`Patient update recorded for ${activePatient?.name || `Patient #${cleanId}`}!`);
      setUpdateText('');
      setShowClinicalUpdateModal(false);

      // Refresh list from backend
      await fetchPatientUpdates(cleanId, false);
    } catch (err: any) {
      console.error('Failed to submit patient update:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to submit patient update to server.');
    } finally {
      setIsSendingUpdate(false);
    }
  };

  // 4. Send Message / Physician Team Communication
  const handleSendPhysicianMessage = async () => {
    if (!physicianMessage.trim()) return;
    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    setIsSendingMsg(true);

    try {
      await createPatientUpdateApi({
        patient_id: cleanId,
        update_type: 'Doctor Communication',
        message: physicianMessage.trim(),
        severity: 'NORMAL',
      });

      toast.success('Message transmitted to physician team!');
      setPhysicianMessage('');
      await fetchPatientUpdates(cleanId, false);
    } catch (err: any) {
      toast.error('Failed to transmit message.');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // 5. Transmit Emergency Alert to Relevant Doctor via Swagger POST /api/v1/nurse/emergency-alert
  const handleEmergencyAlert = async (e?: React.FormEvent, overrideType?: string) => {
    if (e) e.preventDefault();
    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    const typeToSend = overrideType || abnormalActivity || 'Critical Vitals Spike';
    const docName = activePatient?.doctor || 'Attending Physician';
    const patName = activePatient?.name || `Patient #${cleanId}`;
    const roomName = activePatient?.room || 'Inpatient Bed';
    const nurseName = currentUser?.name || 'Staff Nurse';

    const fullMessage = `[URGENT ATTN: ${docName}] Emergency Alert for ${patName} (${roomName}): ${typeToSend}. ${emergencyNotes.trim() ? `Observations: ${emergencyNotes.trim()}.` : 'Immediate bedside evaluation urgently requested.'} (Reported by: ${nurseName})`;

    setIsSendingAlert(true);
    try {
      // 1. Post to official Swagger endpoint: POST /api/v1/nurse/emergency-alert
      await createEmergencyAlertApi({
        patient_id: cleanId,
        emergency_type: typeToSend,
        message: fullMessage,
      });

      // 2. Also log a CRITICAL clinical update in the patient's updates timeline
      await createPatientUpdateApi({
        patient_id: cleanId,
        update_type: `Emergency Doctor Alert (${typeToSend})`,
        message: `🚨 EMERGENCY ALERT TO ${docName}: ${typeToSend}. ${emergencyNotes.trim() || 'Immediate bedside physician evaluation requested.'}`,
        severity: 'CRITICAL',
      });

      // 3. Immediately insert into local state feed so it is visible instantly
      const newUpdate: PatientUpdate = {
        update_id: Date.now(),
        id: Date.now(),
        patient_id: cleanId,
        nurse_name: nurseName,
        update_type: `Emergency Alert (${typeToSend})`,
        message: fullMessage,
        severity: 'CRITICAL',
        created_at: new Date().toISOString(),
      };
      setPatientUpdates(prev => [newUpdate, ...prev]);

      // 4. Trigger audio/visual alert banner
      localEmergencyAlert(`🚨 Emergency Alert dispatched to ${docName} (${patName})`);

      toast.success(`Emergency alert transmitted directly to ${docName} for ${patName}!`);
      setEmergencyNotes('');

      // Refresh list from backend
      await fetchPatientUpdates(cleanId, false);
    } catch (err: any) {
      console.error('Failed to dispatch emergency alert:', err);
      localEmergencyAlert(`Emergency Alert: ${typeToSend} (${patName})`);
      toast.info(`Emergency alert broadcast locally for ${docName}. Please verify physician pager.`);
    } finally {
      setIsSendingAlert(false);
    }
  };

  // Filtered patient updates feed
  const filteredUpdates = useMemo(() => {
    return patientUpdates.filter(u => {
      const uSev = String(u.severity || 'NORMAL').toUpperCase();
      const matchSev =
        severityFilter === 'ALL' ||
        (severityFilter === 'CRITICAL' && uSev.includes('CRIT')) ||
        (severityFilter === 'WARNING' && (uSev.includes('WARN') || uSev.includes('HIGH') || uSev.includes('MED'))) ||
        (severityFilter === 'NORMAL' && (uSev.includes('NORM') || uSev.includes('LOW')));

      const matchQuery =
        !searchQuery.trim() ||
        String(u.message || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(u.update_type || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(u.nurse_name || '').toLowerCase().includes(searchQuery.toLowerCase());

      return matchSev && matchQuery;
    });
  }, [patientUpdates, severityFilter, searchQuery]);

  return (
    <AppThemeProvider>
      <ResponsiveLayout
        className="min-h-full space-y-6 text-neutral-800 dark:text-slate-100 p-4 md:p-6"
        fullWidth
        padding="none"
      >
        {/* Top Header */}
        <PageHeader
          title={nt.communication.pageTitle}
          subtitle={nt.communication.pageSubtitle}
          action={
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setShowClinicalUpdateModal(true)}
                className="h-9 px-3.5 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-sm shadow-cyan-600/20 flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <PlusCircle size={15} />
                <span>Record Clinical Update</span>
              </Button>
              <RefreshButton
                onClick={handleFullRefresh}
                loading={refreshing || loadingUpdates}
              />
            </div>
          }
        />

        {/* Selected Patient Banner & Quick Switcher */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 shadow-xs border border-cyan-200/80 dark:border-slate-800 bg-gradient-to-r from-cyan-50/70 via-blue-50/40 to-white dark:from-slate-900 dark:via-cyan-950/30 dark:to-slate-900">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-300 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shadow-2xs shrink-0">
                <User size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300 bg-cyan-100/80 dark:bg-cyan-950/80 px-2 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800">
                    Active Patient
                  </span>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-cyan-600 text-white dark:bg-cyan-900/90 dark:text-cyan-200 shadow-2xs">
                    ID: #{activePatient?.dbId || selectedPatient || '—'}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                  {activePatient?.name || 'Select Inpatient'}
                </h3>
                <p className="text-xs text-neutral-600 dark:text-slate-300 font-medium mt-0.5">
                  <span>{activePatient?.room || 'Inpatient Ward'}</span>
                  <span className="mx-1.5 text-neutral-400 dark:text-slate-500">•</span>
                  <span>Attending: <strong className="text-cyan-800 dark:text-cyan-300 font-semibold">{activePatient?.doctor || 'Staff Physician'}</strong></span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="w-full sm:w-72">
                <label className="block text-[10px] uppercase font-bold text-neutral-600 dark:text-slate-300 mb-1 tracking-wider">
                  Switch Patient
                </label>
                <select
                  className="w-full rounded-xl bg-white dark:bg-slate-800 border border-neutral-300 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-xs cursor-pointer font-medium"
                  value={selectedPatient}
                  onChange={e => setSelectedPatient(e.target.value)}
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id} className="text-neutral-900 dark:text-white bg-white dark:bg-slate-800">
                      {p.name} (Patient #{p.dbId}) — {p.room}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Patient Updates Feed (GET /nurse/patient-updates/{patient_id}) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              {/* Updates Feed Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity size={18} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      Patient Clinical Updates
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-mono">
                      {patientUpdates.length}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    Live clinical status and alert logs for <span className="font-semibold text-neutral-700 dark:text-slate-200">{activePatient?.name || `Patient #${selectedPatient}`}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => setShowClinicalUpdateModal(true)}
                    className="h-8 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                  >
                    <PlusCircle size={13} />
                    <span>Record Update</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const cleanId = typeof selectedPatient === 'number'
                        ? selectedPatient
                        : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
                      fetchPatientUpdates(cleanId, true);
                    }}
                    disabled={loadingUpdates}
                    className="h-8 text-xs font-semibold border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingUpdates ? 'animate-spin text-cyan-600 dark:text-cyan-400' : 'text-neutral-500 dark:text-slate-400'} />
                    <span>Fetch Updates</span>
                  </Button>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="pt-3 pb-2 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder="Filter updates by keyword, nurse..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                  {(['ALL', 'CRITICAL', 'WARNING', 'NORMAL'] as const).map(sev => (
                    <button
                      key={sev}
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        severityFilter === sev
                          ? sev === 'CRITICAL'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : sev === 'WARNING'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : sev === 'NORMAL'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sev === 'ALL' ? 'All' : sev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Updates Feed Body */}
              <div className="space-y-3 mt-3 min-h-[220px] max-h-[460px] overflow-y-auto pr-1">
                {loadingUpdates ? (
                  <div className="py-16 flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                    <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                    <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">Fetching live patient updates...</p>
                  </div>
                ) : filteredUpdates.length === 0 ? (
                  <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-2">
                    <FileText size={32} className="text-neutral-300 dark:text-slate-600" />
                    <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">No Patient Updates Found</p>
                    <p className="text-[11px] text-neutral-400 dark:text-slate-400 max-w-sm">
                      {searchQuery || severityFilter !== 'ALL'
                        ? 'No updates match the selected filter criteria. Try clearing search or severity filter.'
                        : `No clinical updates have been logged yet for ${activePatient?.name || 'this patient'}. Click below to record a new bedside observation.`}
                    </p>
                    <Button
                      size="sm"
                      onClick={() => setShowClinicalUpdateModal(true)}
                      className="mt-2 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <PlusCircle size={13} />
                      <span>Record Patient Clinical Update</span>
                    </Button>
                  </div>
                ) : (
                  filteredUpdates.map((u, idx) => {
                    const rawSev = String(u.severity || 'NORMAL').toUpperCase();
                    const isCrit = rawSev.includes('CRIT');
                    const isWarn = rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED');
                    const updateId = u.update_id ?? u.id ?? idx + 1;

                    return (
                      <div
                        key={updateId}
                        className={`p-3.5 rounded-xl border transition-all ${
                          isCrit
                            ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 shadow-xs'
                            : isWarn
                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 shadow-xs'
                            : 'bg-neutral-50/80 dark:bg-slate-800/60 border-neutral-200 dark:border-slate-700/80 hover:bg-neutral-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                                isCrit
                                  ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                                  : isWarn
                                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                                  : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {isCrit ? (
                                <ShieldAlert size={10} />
                              ) : isWarn ? (
                                <AlertCircle size={10} />
                              ) : (
                                <ShieldCheck size={10} />
                              )}
                              {isCrit ? 'Critical' : isWarn ? 'Warning' : 'Normal'}
                            </span>

                            <span className="font-semibold text-xs text-neutral-800 dark:text-slate-100">
                              {u.update_type || 'Status Update'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 dark:text-slate-400 font-mono">
                            <Clock size={11} />
                            <span>
                              {u.created_at
                                ? new Date(u.created_at).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'Recent'}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-neutral-800 dark:text-slate-200 leading-relaxed font-normal whitespace-pre-wrap">
                          {u.message || 'Clinical observation logged.'}
                        </p>

                        <div className="mt-2.5 pt-2 border-t border-neutral-200/60 dark:border-slate-700/60 flex items-center justify-between text-[10px] text-neutral-500 dark:text-slate-400">
                          <div className="flex items-center gap-1.5">
                            <User size={11} className="text-neutral-400 dark:text-slate-500" />
                            <span>Recorded by: <strong className="text-neutral-700 dark:text-slate-200 font-semibold">{u.nurse_name || currentUser?.name || 'Staff Nurse'}</strong></span>
                          </div>
                          <span className="font-mono text-neutral-400 dark:text-slate-500">ID #{updateId}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quick Action Banner: Record Patient Clinical Update */}
            <div className="bg-gradient-to-r from-cyan-50/80 via-teal-50/50 to-white dark:from-slate-900 dark:via-cyan-950/20 dark:to-slate-900 border border-cyan-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <PlusCircle size={20} />
                </div>
                <div>
                  <h5 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white">
                    {nt.communication.recordClinicalUpdate || 'Record Patient Clinical Update'}
                  </h5>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    Record routine clinical observations and bedside status notes
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowClinicalUpdateModal(true)}
                className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <PlusCircle size={14} />
                <span>Open Update Form</span>
              </Button>
            </div>
          </div>

          {/* Right Column: Emergency Doctor Alert & Clinical Communication */}
          <div className="lg:col-span-5 space-y-5">
            {/* Card 1: High Priority Emergency Alert to Attending Doctor */}
            <div className="bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 shadow-xs relative overflow-hidden">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
                    <ShieldAlert size={20} className="animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-rose-950 dark:text-rose-200 flex items-center gap-2">
                      Emergency Alert to Doctor
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                        STAT Urgent
                      </span>
                    </h4>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
                      Notify attending physician of acute abnormal activities
                    </p>
                  </div>
                </div>
              </div>

              {/* Target Doctor & Patient Clinical Context Banner */}
              <div className="bg-white/90 dark:bg-slate-900/90 border border-rose-200 dark:border-rose-900/60 rounded-xl p-3 mb-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <Stethoscope size={12} /> Target Attending Physician
                  </span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200/60 dark:border-rose-900/60">
                    {activePatient?.doctor || 'Attending Physician'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-neutral-600 dark:text-slate-400 pt-1 border-t border-rose-100 dark:border-rose-900/40 text-[11px]">
                  <span>Assigned Patient: <strong className="text-neutral-800 dark:text-slate-200">{activePatient?.name || 'Inpatient'}</strong></span>
                  <span className="font-medium text-neutral-500 dark:text-slate-400">{activePatient?.room || 'Ward Bed'}</span>
                </div>
              </div>

              <form onSubmit={handleEmergencyAlert} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Observed Abnormal Activity *
                  </label>
                  <select
                    className="w-full rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium cursor-pointer"
                    value={abnormalActivity}
                    onChange={e => setAbnormalActivity(e.target.value)}
                  >
                    {ABNORMAL_ACTIVITIES.map(act => (
                      <option key={act} value={act} className="dark:bg-slate-800">
                        {act}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Preset Emergency Tags */}
                <div className="flex flex-wrap gap-1.5">
                  {['Critical Vitals', 'SpO2 Desaturation', 'Chest Pain', 'Altered Sensorium', 'Post-Op Bleed', 'Code Blue'].map(chip => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        const match = ABNORMAL_ACTIVITIES.find(a => a.toLowerCase().includes(chip.toLowerCase())) || chip;
                        setAbnormalActivity(match);
                      }}
                      className={`text-[10px] px-2 py-1 rounded-lg border font-medium transition-all cursor-pointer ${
                        abnormalActivity.toLowerCase().includes(chip.toLowerCase())
                          ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-slate-700 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900/60'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Bedside Observations & Acute Findings
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., SpO2 plunged to 82%, BP 80/50, patient unresponsive. Immediate bedside physician evaluation requested..."
                    value={emergencyNotes}
                    onChange={e => setEmergencyNotes(e.target.value)}
                    className="w-full rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder-rose-300 dark:placeholder-rose-700/60"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Button
                    type="submit"
                    disabled={isSendingAlert}
                    className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSendingAlert ? <Loader2 size={14} className="animate-spin" /> : <AlertTriangle size={14} />}
                    <span>Broadcast Alert to {activePatient?.doctor ? `Dr. ${activePatient.doctor.replace(/^Dr\.\s*/i, '')}` : 'Doctor'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={e => handleEmergencyAlert(e, 'Code Blue / Cardiac Arrest')}
                    disabled={isSendingAlert}
                    className="border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 font-bold text-xs rounded-xl px-3 cursor-pointer shrink-0"
                    title="Immediate Code Blue Rapid Response"
                  >
                    <Zap size={13} className="text-rose-600 dark:text-rose-400 mr-1" />
                    Code Blue
                  </Button>
                </div>
              </form>
            </div>

            {/* Card 2: Physician Communication Quick Message */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-cyan-600 dark:text-cyan-400" />
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white">{nt.communication.physicianComm}</h4>
                </div>
              </div>

              <p className="text-xs text-neutral-500 dark:text-slate-400 mb-3">
                Transmit non-emergency handoff note or query to attending physician ({activePatient?.doctor || 'Physician Team'}):
              </p>

              <div className="flex gap-2">
                <Input
                  placeholder={nt.communication.sendMsgPlaceholder || 'Transmit message to physician team...'}
                  value={physicianMessage}
                  onChange={e => setPhysicianMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSendPhysicianMessage()}
                  className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                />
                <Button
                  onClick={handleSendPhysicianMessage}
                  disabled={isSendingMsg || !physicianMessage.trim()}
                  className="h-9 px-3 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl cursor-pointer"
                >
                  {isSendingMsg ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Record Patient Clinical Update Modal Dialog */}
        {showClinicalUpdateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => setShowClinicalUpdateModal(false)}
            />

            {/* Modal Dialog Content */}
            <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shadow-2xs">
                    <PlusCircle size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      {nt.communication.recordClinicalUpdate || 'Record Patient Clinical Update'}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      Record routine clinical observations and bedside status notes
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClinicalUpdateModal(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSendPatientUpdate} className="p-4 sm:p-5 space-y-3.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Select Patient *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={selectedPatient}
                    onChange={e => setSelectedPatient(e.target.value)}
                    disabled={loadingPatients}
                  >
                    {patients.map(p => (
                      <option key={p.id} value={p.id} className="dark:bg-slate-800 text-neutral-900 dark:text-slate-100">
                        {p.name} (Patient #{p.dbId}) — {p.room}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Severity *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={severity}
                      onChange={e => setSeverity(e.target.value as any)}
                    >
                      <option value="NORMAL" className="dark:bg-slate-800">Normal / Routine</option>
                      <option value="WARNING" className="dark:bg-slate-800">Warning / Elevated</option>
                      <option value="CRITICAL" className="dark:bg-slate-800">Critical / Urgent</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Update Type *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={updateType}
                      onChange={e => setUpdateType(e.target.value)}
                    >
                      <option value="Status Update" className="dark:bg-slate-800">Status Update</option>
                      <option value="Clinical Observation" className="dark:bg-slate-800">Clinical Observation</option>
                      <option value="Doctor Communication" className="dark:bg-slate-800">Doctor Communication</option>
                      <option value="Medication Observation" className="dark:bg-slate-800">Medication Note</option>
                      <option value="Post-Op Check" className="dark:bg-slate-800">Post-Op Check</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Clinical Update Message *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Patient status update for doctor..."
                    value={updateText}
                    onChange={e => setUpdateText(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder-neutral-400 dark:placeholder-slate-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowClinicalUpdateModal(false)}
                    className="h-9 px-3.5 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 flex-1 sm:flex-initial px-4 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    disabled={isSendingUpdate || !updateText.trim()}
                  >
                    {isSendingUpdate ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                    <span>Post Patient Update</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
