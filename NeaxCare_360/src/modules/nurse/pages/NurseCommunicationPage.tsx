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
  Filter,
  Stethoscope,
  Bell,
  Zap,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import {
  listPatientsApi,
  listNursePatientsApi,
  createPatientUpdateApi,
  getPatientUpdatesApi,
  createEmergencyAlertApi,
  parseNurseId,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';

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

interface PatientUpdate {
  update_id?: number | string;
  id?: number | string;
  patient_id?: number | string;
  nurse_name?: string;
  update_type?: string;
  message?: string;
  severity?: string;
  created_at?: string;
}

export function NurseCommunicationPage() {
  const { nt, t } = useNurseTranslation();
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
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.result)) return res.result;
    if (Array.isArray(res.results)) return res.results;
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
            const numId = Number(p.id || p.dbId || p.patient_id);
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
            const numId = Number(p.id || p.dbId || p.patient_id);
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
      const items = unwrapList(res);
      setPatientUpdates(prev => {
        if (items.length === 0) {
          // If server returned empty or 500 fallback, keep any local session updates for this patient
          return prev.filter(u => Number(u.patient_id) === patientIdNum);
        }
        // Merge server items with any existing local session items
        const serverIds = new Set(items.map((it: any) => it.update_id || it.id));
        const localOnly = prev.filter(u => Number(u.patient_id) === patientIdNum && !serverIds.has(u.update_id));
        return [...localOnly, ...items];
      });
      if (showToastFeedback) {
        toast.success(`Loaded ${items.length} clinical update(s) for Patient #${patientIdNum}`);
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
      const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
      fetchPatientUpdates(cleanId, false);
    }
  }, [selectedPatient, fetchPatientUpdates]);

  // Global refresh
  const handleFullRefresh = async () => {
    setRefreshing(true);
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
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

    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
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

      // Refresh list from backend if available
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
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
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
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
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

      // Refresh list from backend if available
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
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      {/* Top Header */}
      <PageHeader
        title={nt.communication.pageTitle}
        subtitle={nt.communication.pageSubtitle}
        action={
          <div className="flex items-center gap-2">
            <RefreshButton
              onClick={handleFullRefresh}
              loading={refreshing || loadingUpdates}
            />
          </div>
        }
      />

      {/* Selected Patient Banner & Quick Switcher */}
      <div className="bg-gradient-to-r from-cyan-900 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-cyan-800/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
              <User size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">Active Patient</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/10 text-white/80">
                  ID: #{activePatient?.dbId || selectedPatient || '—'}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {activePatient?.name || 'Select Inpatient'}
              </h3>
              <p className="text-xs text-neutral-300">
                {activePatient?.room || 'Inpatient Ward'} • Attending: {activePatient?.doctor || 'Staff Physician'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-full sm:w-64">
              <label className="block text-[10px] uppercase font-bold text-cyan-200 mb-1">
                Switch Patient
              </label>
              <select
                className="w-full rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-400 cursor-pointer"
                value={selectedPatient}
                onChange={e => setSelectedPatient(e.target.value)}
              >
                {patients.map(p => (
                  <option key={p.id} value={p.id} className="text-neutral-900 bg-white">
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
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs">
            {/* Updates Feed Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100">
              <div>
                <div className="flex items-center gap-2">
                  <Activity size={18} className="text-cyan-600" />
                  <h4 className="font-bold text-sm text-neutral-900">
                    Patient Clinical Updates
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200 font-mono">
                    {patientUpdates.length}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Live clinical status and alert logs for <span className="font-semibold text-neutral-700">{activePatient?.name || `Patient #${selectedPatient}`}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fetchPatientUpdates(Number(selectedPatient), true)}
                  disabled={loadingUpdates}
                  className="h-8 text-xs font-semibold border-neutral-200 hover:bg-neutral-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={12} className={loadingUpdates ? 'animate-spin text-cyan-600' : 'text-neutral-500'} />
                  <span>Fetch Updates</span>
                </Button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="pt-3 pb-2 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-2.5 text-neutral-400" />
                <Input
                  placeholder="Filter updates by keyword, nurse..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-8 text-xs h-8 bg-neutral-50 border-neutral-200 rounded-xl"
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
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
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
                <div className="py-16 flex flex-col items-center justify-center text-neutral-400 space-y-2">
                  <Loader2 size={28} className="animate-spin text-cyan-600" />
                  <p className="text-xs font-semibold text-neutral-600">Fetching live patient updates...</p>
                </div>
              ) : filteredUpdates.length === 0 ? (
                <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50/50 flex flex-col items-center justify-center text-center space-y-2">
                  <FileText size={32} className="text-neutral-300" />
                  <p className="text-xs font-bold text-neutral-700">No Patient Updates Found</p>
                  <p className="text-[11px] text-neutral-400 max-w-sm">
                    {searchQuery || severityFilter !== 'ALL'
                      ? 'No updates match the selected filter criteria. Try clearing search or severity filter.'
                      : `No clinical updates have been logged yet for ${activePatient?.name || 'this patient'}. Use the clinical update form below to record an observation.`}
                  </p>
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
                          ? 'bg-rose-50/50 border-rose-200 shadow-xs'
                          : isWarn
                          ? 'bg-amber-50/50 border-amber-200 shadow-xs'
                          : 'bg-neutral-50/70 border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                              isCrit
                                ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                : isWarn
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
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

                          <span className="font-semibold text-xs text-neutral-800">
                            {u.update_type || 'Status Update'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 font-mono">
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

                      <p className="text-xs text-neutral-800 leading-relaxed font-normal whitespace-pre-wrap">
                        {u.message}
                      </p>

                      <div className="mt-2.5 pt-2 border-t border-neutral-200/60 flex items-center justify-between text-[10px] text-neutral-500">
                        <div className="flex items-center gap-1.5">
                          <User size={11} className="text-neutral-400" />
                          <span>Recorded by: <strong className="text-neutral-700 font-semibold">{u.nurse_name || currentUser?.name || 'Staff Nurse'}</strong></span>
                        </div>
                        <span className="font-mono text-neutral-400">ID #{updateId}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Card 2: Record Patient Clinical Update (Moved from Right Column) */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <PlusCircle size={17} className="text-cyan-600" />
              <div>
                <h4 className="font-bold text-sm text-neutral-900">
                  {nt.communication.recordClinicalUpdate}
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Record routine clinical observations and bedside status notes
                </p>
              </div>
            </div>

            <form onSubmit={handleSendPatientUpdate} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Select Patient *
                </label>
                <select
                  className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                  value={selectedPatient}
                  onChange={e => setSelectedPatient(e.target.value)}
                  disabled={loadingPatients}
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Patient #{p.dbId}) — {p.room}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Severity *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={severity}
                    onChange={e => setSeverity(e.target.value as any)}
                  >
                    <option value="NORMAL">Normal / Routine</option>
                    <option value="WARNING">Warning / Elevated</option>
                    <option value="CRITICAL">Critical / Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                    Update Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={updateType}
                    onChange={e => setUpdateType(e.target.value)}
                  >
                    <option value="Status Update">Status Update</option>
                    <option value="Clinical Observation">Clinical Observation</option>
                    <option value="Doctor Communication">Doctor Communication</option>
                    <option value="Medication Observation">Medication Note</option>
                    <option value="Post-Op Check">Post-Op Check</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  Clinical Update Message *
                </label>
                <textarea
                  rows={3}
                  placeholder={nt.communication.updatePlaceholder || 'e.g., patient reported mild dizziness post-dose...'}
                  value={updateText}
                  onChange={e => setUpdateText(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 border border-neutral-200 p-2.5 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder-neutral-400"
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                disabled={isSendingUpdate || !updateText.trim()}
              >
                {isSendingUpdate ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                <span>{nt.communication.btnSendUpdate}</span>
              </Button>
            </form>
          </div>
        </div>

        {/* Right Column: Emergency Doctor Alert & Clinical Communication */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 1: High Priority Emergency Alert to Attending Doctor */}
          <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-5 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
                  <ShieldAlert size={20} className="animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-rose-950 flex items-center gap-2">
                    Emergency Alert to Doctor
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-200/80 text-rose-800">
                      STAT Urgent
                    </span>
                  </h4>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    Notify attending physician of acute abnormal activities
                  </p>
                </div>
              </div>
            </div>

            {/* Target Doctor & Patient Clinical Context Banner */}
            <div className="bg-white/90 border border-rose-200 rounded-xl p-3 mb-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 flex items-center gap-1">
                  <Stethoscope size={12} /> Target Attending Physician
                </span>
                <span className="font-semibold text-neutral-900 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60">
                  {activePatient?.doctor || 'Attending Physician'}
                </span>
              </div>
              <div className="flex items-center justify-between text-neutral-600 pt-1 border-t border-rose-100 text-[11px]">
                <span>Assigned Patient: <strong className="text-neutral-800">{activePatient?.name || 'Inpatient'}</strong></span>
                <span className="font-medium text-neutral-500">{activePatient?.room || 'Ward Bed'}</span>
              </div>
            </div>

            <form onSubmit={handleEmergencyAlert} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 mb-1">
                  Observed Abnormal Activity *
                </label>
                <select
                  className="w-full rounded-xl bg-white border border-rose-200 px-3 py-2 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium cursor-pointer"
                  value={abnormalActivity}
                  onChange={e => setAbnormalActivity(e.target.value)}
                >
                  {ABNORMAL_ACTIVITIES.map(act => (
                    <option key={act} value={act}>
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
                        : 'bg-white hover:bg-rose-100 text-rose-800 border-rose-200'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 mb-1">
                  Bedside Observations & Acute Findings
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., SpO2 plunged to 82%, BP 80/50, patient unresponsive. Immediate bedside physician evaluation requested..."
                  value={emergencyNotes}
                  onChange={e => setEmergencyNotes(e.target.value)}
                  className="w-full rounded-xl bg-white border border-rose-200 p-2.5 text-xs text-neutral-900 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder-rose-300"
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
                  className="border-rose-300 text-rose-700 hover:bg-rose-100 font-bold text-xs rounded-xl px-3 cursor-pointer shrink-0"
                  title="Immediate Code Blue Rapid Response"
                >
                  <Zap size={13} className="text-rose-600 mr-1" />
                  Code Blue
                </Button>
              </div>
            </form>
          </div>

          {/* Card 2: Physician Communication Quick Message */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare size={16} className="text-cyan-600" />
                <h4 className="font-bold text-sm text-neutral-900">{nt.communication.physicianComm}</h4>
              </div>
            </div>

            <p className="text-xs text-neutral-500 mb-3">
              Transmit non-emergency handoff note or query to attending physician ({activePatient?.doctor || 'Physician Team'}):
            </p>

            <div className="flex gap-2">
              <Input
                placeholder={nt.communication.sendMsgPlaceholder || 'Transmit message to physician team...'}
                value={physicianMessage}
                onChange={e => setPhysicianMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendPhysicianMessage()}
                className="text-xs h-9 bg-neutral-50 border-neutral-200 rounded-xl"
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
    </ResponsiveLayout>
  );
}
