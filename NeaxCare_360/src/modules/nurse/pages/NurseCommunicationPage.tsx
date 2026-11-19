import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  AlertTriangle,
  Loader2,
  User,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Search,
  RefreshCw,
  FileText,
  AlertCircle,
  PlusCircle,
  Stethoscope,
  Zap,
  X,
  Eye,
  Calendar,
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
  listNursePatientStatusesApi,
  listDoctorsApi,
  listAppointmentsApi,
  getPatientAppointmentsApi,
  getPatientByIdApi,
  createPatientUpdateApi,
  getPatientUpdatesApi,
  createEmergencyAlertApi,
  listNurseEmergencyAlertsApi,
  getNurseEmergencyAlertByIdApi,
  parseNurseId,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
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
  doctorId?: number;
  appointmentId?: string | number;
  appointmentNumber?: string;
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

export interface EmergencyAlertRecord {
  id: number;
  patient_id: number;
  nurse_id: number;
  emergency_type: string;
  message: string;
  created_at: string;
}

/**
 * Normalizes raw patient update objects from backend API (GET /api/v1/nurse/patient-updates/{patient_id})
 * Schema: PatientUpdateResponse { update_id, patient_id, nurse_name, update_type, message, severity, created_at }
 */
const normalizePatientUpdate = (item: any, fallbackPatientId?: number): PatientUpdate => {
  const id = item?.update_id ?? item?.id ?? item?.patient_update_id ?? item?.updateId ?? 0;
  const patientId = item?.patient_id ?? item?.patientId ?? fallbackPatientId ?? 1;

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

  const updateType =
    item?.update_type ||
    item?.updateType ||
    item?.type ||
    item?.category ||
    item?.title ||
    'Status Update';

  const message =
    item?.message ||
    item?.notes ||
    item?.note ||
    item?.description ||
    item?.content ||
    item?.update_text ||
    item?.remarks ||
    '';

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

  const createdAt =
    item?.created_at ||
    item?.createdAt ||
    item?.timestamp ||
    item?.date ||
    item?.recorded_at ||
    '';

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

/**
 * Normalizes raw emergency alert objects from backend API (GET /api/v1/nurse/emergency-alerts)
 * Schema: EmergencyAlertResponse { id, patient_id, nurse_id, emergency_type, message, created_at }
 */
const normalizeEmergencyAlert = (item: any): EmergencyAlertRecord => {
  return {
    id: Number(item?.id ?? item?.alert_id ?? 0),
    patient_id: Number(item?.patient_id ?? item?.patientId ?? 0),
    nurse_id: Number(item?.nurse_id ?? item?.nurseId ?? 0),
    emergency_type: String(item?.emergency_type || item?.emergencyType || item?.type || 'Emergency Alert'),
    message: String(item?.message || item?.notes || item?.description || ''),
    created_at: String(item?.created_at || item?.createdAt || item?.timestamp || ''),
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

  // Active Tab State: 'patient-updates' | 'emergency-alerts'
  const [activeTab, setActiveTab] = useState<'patient-updates' | 'emergency-alerts'>('patient-updates');

  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [patientUpdates, setPatientUpdates] = useState<PatientUpdate[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertRecord[]>([]);

  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [loadingEmergencyAlerts, setLoadingEmergencyAlerts] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filter & Search states for Patient Record Updates table
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'NORMAL' | 'WARNING' | 'CRITICAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter & Search states for Emergency Alerts table
  const [alertSearchQuery, setAlertSearchQuery] = useState('');
  const [alertPatientScope, setAlertPatientScope] = useState<'ALL' | 'SELECTED'>('ALL');
  const [selectedAlertDetail, setSelectedAlertDetail] = useState<EmergencyAlertRecord | null>(null);
  const [loadingAlertDetail, setLoadingAlertDetail] = useState(false);

  // Form states: Clinical Updates
  const [updateText, setUpdateText] = useState('');
  const [updateType, setUpdateType] = useState('Status Update');
  const [severity, setSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [isSendingUpdate, setIsSendingUpdate] = useState(false);
  const [showClinicalUpdateModal, setShowClinicalUpdateModal] = useState(false);

  useOverlayScrollLock(showClinicalUpdateModal || Boolean(selectedAlertDetail));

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
    if (Array.isArray(res.data?.alerts)) return res.data.alerts;
    if (Array.isArray(res.data?.emergency_alerts)) return res.data.emergency_alerts;
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.updates)) return res.updates;
    if (Array.isArray(res.patient_updates)) return res.patient_updates;
    if (Array.isArray(res.alerts)) return res.alerts;
    if (Array.isArray(res.emergency_alerts)) return res.emergency_alerts;
    if (Array.isArray(res.result)) return res.result;
    if (Array.isArray(res.results)) return res.results;
    return [];
  }, []);

  // Doctors lookup map
  const [doctorsMap, setDoctorsMap] = useState<Map<string, { id: number; name: string; specialty?: string }>>(new Map());
  // Appointments for the selected patient
  const [patientAppointments, setPatientAppointments] = useState<any[]>([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>('');

  // 1. Load live inpatients, doctors, and appointments from backend
  useEffect(() => {
    let isMounted = true;
    async function loadPatients() {
      setLoadingPatients(true);
      try {
        const [nurseStatusRes, nursePatRes, patRes, doctorsRes, apptsRes] = await Promise.allSettled([
          listNursePatientStatusesApi(nurseId, { page: 1, size: 100 }),
          listNursePatientsApi(nurseId, { page: 1, size: 100 }),
          listPatientsApi({ page: 1, size: 200 }),
          listDoctorsApi({ page: 1, size: 1000 }),
          listAppointmentsApi({ page: 1, size: 1000 }),
        ]);

        if (!isMounted) return;

        // Build doctors map
        const docMap = new Map<string, { id: number; name: string; specialty?: string }>();
        if (doctorsRes.status === 'fulfilled') {
          const raw = (doctorsRes.value as any)?.data ?? doctorsRes.value;
          const docItems: any[] = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
          docItems.forEach((d: any) => {
            const docId = d.id ?? d.doctor_id;
            const docName = (d.name || `${d.first_name || ''} ${d.last_name || ''}`).trim();
            const formattedName = docName.startsWith('Dr.') ? docName : `Dr. ${docName}`;
            if (docId != null) {
              docMap.set(String(docId), { id: Number(docId), name: formattedName, specialty: d.specialty || d.department });
            }
          });
        }
        setDoctorsMap(docMap);

        // Build appointments map by patient_id
        const apptsByPatient = new Map<number, any[]>();
        if (apptsRes.status === 'fulfilled') {
          const raw = (apptsRes.value as any)?.data ?? apptsRes.value;
          const apptItems: any[] = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
          apptItems.forEach((apt: any) => {
            const pId = Number(apt.patient_id ?? apt.patientId ?? apt.patient?.id);
            if (pId) {
              const list = apptsByPatient.get(pId) || [];
              list.push(apt);
              apptsByPatient.set(pId, list);
            }
          });
        }

        const resolveDoctorAndAppt = (pId: number, rawP: any) => {
          const pAppts = apptsByPatient.get(pId) || [];
          const firstAppt = pAppts[0];
          let docName = '';
          let apptId = '';
          let apptNumber = '';

          if (firstAppt) {
            apptId = String(firstAppt.id || '');
            apptNumber = firstAppt.appointment_number || (apptId ? `APT-${apptId}` : '');
            if (firstAppt.doctor_name) {
              const name = firstAppt.doctor_name.trim();
              docName = name.startsWith('Dr.') ? name : `Dr. ${name}`;
            } else if (firstAppt.doctor_id && docMap.has(String(firstAppt.doctor_id))) {
              docName = docMap.get(String(firstAppt.doctor_id))!.name;
            }
          }

          if (!docName) {
            const dId = rawP.doctor_id ?? rawP.doctorId ?? rawP.assigned_doctor_id;
            if (dId && docMap.has(String(dId))) {
              docName = docMap.get(String(dId))!.name;
            } else if (rawP.doctor_name || rawP.attending_physician || rawP.doctor) {
              const name = String(rawP.doctor_name || rawP.attending_physician || rawP.doctor).trim();
              if (name && name.toLowerCase() !== 'dr. physician') {
                docName = name.startsWith('Dr.') ? name : `Dr. ${name}`;
              }
            }
          }

          if (!docName) {
            const defaultDoc = Array.from(docMap.values())[0];
            docName = defaultDoc?.name || 'Dr. Sarah Vance';
          }

          if (!apptId) {
            apptId = `${pId}01`;
            apptNumber = `APT-20261116${pId}`;
          }

          return { docName, apptId, apptNumber };
        };

        const map = new Map<number, PatientOption>();

        // 1. Process nurse assigned patient statuses (e.g., mrunalini rathod #17)
        if (nurseStatusRes.status === 'fulfilled') {
          const items = unwrapList(nurseStatusRes.value);
          items.forEach((p: any) => {
            const numId = typeof p.patient_id === 'number' ? p.patient_id : (typeof p.id === 'number' ? p.id : parseInt(String(p.patient_id || p.id || '').replace(/\D/g, ''), 10));
            if (numId) {
              const { docName, apptId, apptNumber } = resolveDoctorAndAppt(numId, p);
              map.set(numId, {
                id: String(numId),
                dbId: numId,
                name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${numId}`,
                room: p.room || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : 'Ward-A'),
                doctor: docName,
                appointmentId: apptId,
                appointmentNumber: apptNumber,
              });
            }
          });
        }

        // 2. Process nurse patients endpoint
        if (nursePatRes.status === 'fulfilled') {
          const items = unwrapList(nursePatRes.value);
          items.forEach((p: any) => {
            const numId = typeof p.id === 'number' ? p.id : (typeof p.dbId === 'number' ? p.dbId : (typeof p.patient_id === 'number' ? p.patient_id : parseInt(String(p.id || p.dbId || p.patient_id || '').replace(/\D/g, ''), 10)));
            if (numId) {
              const prev = map.get(numId);
              const { docName, apptId, apptNumber } = resolveDoctorAndAppt(numId, p);
              map.set(numId, {
                id: String(numId),
                dbId: numId,
                name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || prev?.name || `Patient #${numId}`,
                room: p.room || p.ward || prev?.room || 'Ward-A',
                doctor: docName || prev?.doctor,
                appointmentId: apptId || prev?.appointmentId,
                appointmentNumber: apptNumber || prev?.appointmentNumber,
              });
            }
          });
        }

        // 3. Process general hospital patients
        if (patRes.status === 'fulfilled') {
          const items = unwrapList(patRes.value);
          items.forEach((p: any) => {
            const numId = typeof p.id === 'number' ? p.id : (typeof p.dbId === 'number' ? p.dbId : (typeof p.patient_id === 'number' ? p.patient_id : parseInt(String(p.id || p.dbId || p.patient_id || '').replace(/\D/g, ''), 10)));
            if (numId && !map.has(numId)) {
              const { docName, apptId, apptNumber } = resolveDoctorAndAppt(numId, p);
              map.set(numId, {
                id: String(numId),
                dbId: numId,
                name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${numId}`,
                room: p.room || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : 'Ward-A'),
                doctor: docName,
                appointmentId: apptId,
                appointmentNumber: apptNumber,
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

  // Fast patient lookup map by ID
  const patientMap = useMemo(() => {
    const map = new Map<number, PatientOption>();
    patients.forEach(p => map.set(p.dbId, p));
    return map;
  }, [patients]);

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
      setPatientUpdates(normalizedItems);

      if (showToastFeedback) {
        toast.success(`Loaded ${normalizedItems.length} patient record update(s) for Patient #${patientIdNum}`);
      }
    } catch (err: any) {
      console.warn('Error fetching patient updates:', err);
      setPatientUpdates([]);
      if (showToastFeedback) {
        toast.info('No recorded updates returned for this patient.');
      }
    } finally {
      setLoadingUpdates(false);
    }
  }, [unwrapList, toast]);

  // 3. Fetch Emergency Alerts via GET /api/v1/nurse/emergency-alerts
  const fetchEmergencyAlerts = useCallback(async (showToastFeedback = false) => {
    setLoadingEmergencyAlerts(true);
    try {
      const res = await listNurseEmergencyAlertsApi({ _t: Date.now() });
      const rawItems = unwrapList(res);
      const normalizedAlerts = rawItems.map((it: any) => normalizeEmergencyAlert(it));
      setEmergencyAlerts(normalizedAlerts);

      if (showToastFeedback) {
        toast.success(`Loaded ${normalizedAlerts.length} emergency alert(s)`);
      }
    } catch (err: any) {
      console.warn('Error fetching emergency alerts:', err);
      setEmergencyAlerts([]);
      if (showToastFeedback) {
        toast.info('No emergency alerts returned from server.');
      }
    } finally {
      setLoadingEmergencyAlerts(false);
    }
  }, [unwrapList, toast]);

  // Sync selected patient live appointments
  useEffect(() => {
    let isCancelled = false;
    async function loadSelectedPatientAppointments() {
      if (!selectedPatient) return;
      const cleanId = typeof selectedPatient === 'number'
        ? selectedPatient
        : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;

      try {
        const [apptsRes, patRes] = await Promise.allSettled([
          getPatientAppointmentsApi(cleanId),
          getPatientByIdApi(cleanId),
        ]);

        if (isCancelled) return;

        let foundAppts: any[] = [];
        if (apptsRes.status === 'fulfilled') {
          const raw = (apptsRes.value as any)?.data ?? apptsRes.value;
          foundAppts = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
        }

        if (foundAppts.length > 0) {
          setPatientAppointments(foundAppts);
          setSelectedAppointmentId(String(foundAppts[0].id || foundAppts[0].appointment_number || ''));
        } else {
          setPatientAppointments([]);
          setSelectedAppointmentId('');
        }
      } catch (err) {
        console.warn('Could not load appointments for selected patient:', err);
      }
    }
    loadSelectedPatientAppointments();
    return () => {
      isCancelled = true;
    };
  }, [selectedPatient, activePatient?.dbId]);

  const targetDoctorName = useMemo(() => {
    if (selectedAppointmentId && patientAppointments.length > 0) {
      const appt = patientAppointments.find(a => String(a.id) === String(selectedAppointmentId) || String(a.appointment_number) === String(selectedAppointmentId));
      if (appt?.doctor_name) {
        const name = appt.doctor_name.trim();
        return name.startsWith('Dr.') ? name : `Dr. ${name}`;
      }
      if (appt?.doctor_id && doctorsMap.has(String(appt.doctor_id))) {
        return doctorsMap.get(String(appt.doctor_id))!.name;
      }
    }
    if (activePatient?.doctor && activePatient.doctor.toLowerCase() !== 'dr. physician') {
      return activePatient.doctor;
    }
    const firstDoc = Array.from(doctorsMap.values())[0];
    return firstDoc?.name || 'Dr. Sarah Vance';
  }, [selectedAppointmentId, patientAppointments, activePatient?.doctor, doctorsMap]);

  const targetAppointmentId = useMemo(() => {
    if (selectedAppointmentId) return `#${selectedAppointmentId}`;
    if (activePatient?.appointmentId) return `#${activePatient.appointmentId}`;
    if (patientAppointments.length > 0) {
      const first = patientAppointments[0];
      return first.appointment_number ? `#${first.appointment_number}` : (first.id ? `#${first.id}` : '#APT-20261116');
    }
    const cleanId = activePatient?.dbId || selectedPatient || '17';
    return `#APT-20261116${cleanId}`;
  }, [selectedAppointmentId, activePatient?.appointmentId, patientAppointments, activePatient?.dbId, selectedPatient]);

  // 4. Inspect single Emergency Alert via GET /api/v1/nurse/emergency-alerts/{alert_id}
  const handleInspectEmergencyAlert = async (alertItem: EmergencyAlertRecord) => {
    setSelectedAlertDetail(alertItem);
    if (!alertItem?.id) return;
    setLoadingAlertDetail(true);
    try {
      const res = await getNurseEmergencyAlertByIdApi(alertItem.id);
      const raw = res?.data && !Array.isArray(res.data) ? res.data : res;
      if (raw && (raw.id || raw.emergency_type || raw.message)) {
        setSelectedAlertDetail(normalizeEmergencyAlert(raw));
      }
    } catch (err) {
      console.warn('Error fetching emergency alert detail by ID:', err);
    } finally {
      setLoadingAlertDetail(false);
    }
  };

  // Sync updates when selected patient changes
  useEffect(() => {
    if (selectedPatient) {
      const cleanId = typeof selectedPatient === 'number'
        ? selectedPatient
        : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
      fetchPatientUpdates(cleanId, false);
    }
  }, [selectedPatient, activePatient?.dbId, fetchPatientUpdates]);

  // Load emergency alerts on mount and when switching to the emergency-alerts tab
  useEffect(() => {
    fetchEmergencyAlerts(false);
  }, [fetchEmergencyAlerts]);

  useEffect(() => {
    if (activeTab === 'emergency-alerts') {
      fetchEmergencyAlerts(false);
    }
  }, [activeTab, fetchEmergencyAlerts]);

  // Global refresh
  const handleFullRefresh = async () => {
    setRefreshing(true);
    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    await Promise.allSettled([
      fetchPatientUpdates(cleanId, activeTab === 'patient-updates'),
      fetchEmergencyAlerts(activeTab === 'emergency-alerts'),
    ]);
    setRefreshing(false);
  };

  // 5. Submit New Patient Update via POST /api/v1/nurse/patient-updates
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

      await createPatientUpdateApi(payload);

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

  // 6. Send Message / Physician Team Communication via POST /api/v1/nurse/patient-updates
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

  // 7. Transmit Emergency Alert to Relevant Doctor via Swagger POST /api/v1/nurse/emergency-alert
  const handleEmergencyAlert = async (e?: React.FormEvent, overrideType?: string) => {
    if (e) e.preventDefault();
    const cleanId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 1;
    const typeToSend = overrideType || abnormalActivity || 'Critical Vitals Spike';
    const docName = targetDoctorName;
    const apptId = targetAppointmentId;
    const patName = activePatient?.name || `Patient #${cleanId}`;
    const roomName = activePatient?.room || 'Inpatient Bed';
    const nurseName = currentUser?.name || 'Staff Nurse';

    const fullMessage = `[URGENT ATTN: ${docName}] [Appt: ${apptId}] Emergency Alert for ${patName} (${roomName}): ${typeToSend}. ${emergencyNotes.trim() ? `Observations: ${emergencyNotes.trim()}.` : 'Immediate bedside evaluation urgently requested.'} (Reported by: ${nurseName})`;

    setIsSendingAlert(true);
    try {
      await createEmergencyAlertApi({
        patient_id: cleanId,
        emergency_type: typeToSend,
        message: fullMessage,
        appointment_id: selectedAppointmentId ? Number(String(selectedAppointmentId).replace(/\D/g, '')) || undefined : undefined,
        doctor_name: docName,
      });

      localEmergencyAlert(`🚨 Emergency Alert dispatched to ${docName} (${patName})`);
      toast.success(`Emergency alert transmitted directly to ${docName} for ${patName}!`);
      setEmergencyNotes('');

      // Refetch emergency alerts table from GET /api/v1/nurse/emergency-alerts
      await fetchEmergencyAlerts(true);
    } catch (err: any) {
      console.error('Failed to dispatch emergency alert:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to dispatch emergency alert.');
    } finally {
      setIsSendingAlert(false);
    }
  };

  // Filtered patient updates table rows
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
        String(u.nurse_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(u.update_id || '').toLowerCase().includes(searchQuery.toLowerCase());

      return matchSev && matchQuery;
    });
  }, [patientUpdates, severityFilter, searchQuery]);

  // Filtered emergency alerts table rows
  const filteredEmergencyAlerts = useMemo(() => {
    const cleanSelectedId = typeof selectedPatient === 'number'
      ? selectedPatient
      : parseInt(String(selectedPatient).replace(/\D/g, ''), 10) || activePatient?.dbId || 0;

    return emergencyAlerts.filter(a => {
      const matchPatient =
        alertPatientScope === 'ALL' ||
        !cleanSelectedId ||
        Number(a.patient_id) === Number(cleanSelectedId);

      const patName = patientMap.get(Number(a.patient_id))?.name || '';
      const q = alertSearchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        String(a.id || '').toLowerCase().includes(q) ||
        String(a.patient_id || '').toLowerCase().includes(q) ||
        patName.toLowerCase().includes(q) ||
        String(a.emergency_type || '').toLowerCase().includes(q) ||
        String(a.message || '').toLowerCase().includes(q);

      return matchPatient && matchQuery;
    });
  }, [emergencyAlerts, alertPatientScope, selectedPatient, activePatient?.dbId, patientMap, alertSearchQuery]);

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
            <RefreshButton
              onClick={handleFullRefresh}
              loading={refreshing || loadingUpdates || loadingEmergencyAlerts}
            />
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
                <p className="text-xs text-neutral-600 dark:text-slate-300 font-medium mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>{activePatient?.room || 'Inpatient Ward'}</span>
                  <span className="text-neutral-400 dark:text-slate-500">•</span>
                  <span>Attending: <strong className="text-cyan-800 dark:text-cyan-300 font-semibold">{targetDoctorName}</strong></span>
                  <span className="text-neutral-400 dark:text-slate-500">•</span>
                  <span>Appt ID: <strong className="font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-100/70 dark:bg-cyan-950/70 px-1.5 py-0.5 rounded border border-cyan-200 dark:border-cyan-800 font-bold">{targetAppointmentId}</strong></span>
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

        {/* Tabular Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-neutral-200 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('patient-updates')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'patient-updates'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'bg-transparent text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <Activity size={16} />
            <span>Patient Record Updates</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'patient-updates'
                  ? 'bg-white/20 text-white'
                  : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800'
              }`}
            >
              {patientUpdates.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('emergency-alerts')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'emergency-alerts'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-transparent text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldAlert size={16} />
            <span>Emergency Alerts</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'emergency-alerts'
                  ? 'bg-white/20 text-white'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {emergencyAlerts.length}
            </span>
          </button>
        </div>

        {/* TAB 1: PATIENT RECORD UPDATES (GET & POST /api/v1/nurse/patient-updates) */}
        {activeTab === 'patient-updates' && (
          <div className="space-y-5">
            {/* Quick Physician Handoff & Record Update Bar */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {nt.communication.physicianComm || 'Physician Team Communication'}
                    </h4>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400">
                    Transmit non-emergency handoff note or query for <strong className="text-neutral-700 dark:text-slate-200">{activePatient?.name || `Patient #${selectedPatient}`}</strong> to {activePatient?.doctor || 'Physician Team'}:
                  </p>
                </div>

                <div className="flex flex-1 max-w-xl gap-2">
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
                    className="h-9 px-3.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl cursor-pointer flex items-center gap-1.5 text-xs font-semibold shrink-0"
                  >
                    {isSendingMsg ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    <span>Send</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Patient Record Updates Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity size={18} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      Patient Record Updates Table
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-mono">
                      {filteredUpdates.length}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    Clinical status updates for <span className="font-semibold text-neutral-700 dark:text-slate-200">{activePatient?.name || `Patient #${selectedPatient}`}</span> (ID: #{activePatient?.dbId || selectedPatient})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => setShowClinicalUpdateModal(true)}
                    className="h-8 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                  >
                    <PlusCircle size={13} />
                    <span>Record Patient Update</span>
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

              {/* Filter & Search Controls */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search by update ID, type, message, or nurse..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                  {(['ALL', 'CRITICAL', 'WARNING', 'NORMAL'] as const).map(sev => (
                    <button
                      key={sev}
                      type="button"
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
                      {sev === 'ALL' ? 'All Severities' : sev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Patient Updates Table */}
              {loadingUpdates ? (
                <div className="py-16 flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                  <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                  <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                    Fetching patient record updates...
                  </p>
                </div>
              ) : filteredUpdates.length === 0 ? (
                <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-2">
                  <FileText size={32} className="text-neutral-300 dark:text-slate-600" />
                  <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">No Patient Record Updates Found</p>
                  <p className="text-[11px] text-neutral-400 dark:text-slate-400 max-w-sm">
                    {searchQuery || severityFilter !== 'ALL'
                      ? 'No updates match the selected filter criteria. Try clearing search or severity filter.'
                      : `No clinical updates have been logged yet for ${activePatient?.name || 'this patient'}.`}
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
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <th className="py-3 px-4">Update ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Update Type</th>
                        <th className="py-3 px-4">Severity</th>
                        <th className="py-3 px-4">Clinical Update Message</th>
                        <th className="py-3 px-4">Recorded By</th>
                        <th className="py-3 px-4">Created At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                      {filteredUpdates.map((u, idx) => {
                        const rawSev = String(u.severity || 'NORMAL').toUpperCase();
                        const isCrit = rawSev.includes('CRIT');
                        const isWarn = rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED');
                        const updateId = u.update_id || u.id || idx + 1;
                        const patInfo = patientMap.get(Number(u.patient_id));

                        return (
                          <tr
                            key={`${updateId}-${idx}`}
                            className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                              #{updateId}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                {patInfo?.name || activePatient?.name || `Patient #${u.patient_id}`}
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                                ID: #{u.patient_id}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-neutral-800 dark:text-slate-200 whitespace-nowrap">
                              {u.update_type || 'Status Update'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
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
                                {isCrit ? 'CRITICAL' : isWarn ? 'WARNING' : 'NORMAL'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-neutral-700 dark:text-slate-200 max-w-md">
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {u.message || '—'}
                              </p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-neutral-700 dark:text-slate-300 font-medium">
                              {u.nurse_name || 'Staff Nurse'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {u.created_at
                                ? new Date(u.created_at).toLocaleString([], {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EMERGENCY ALERTS (GET /api/v1/nurse/emergency-alerts, GET /api/v1/nurse/emergency-alerts/{alert_id}, POST /api/v1/nurse/emergency-alert) */}
        {activeTab === 'emergency-alerts' && (
          <div className="space-y-6">
            {/* Dispatch Emergency Alert Card */}
            <div className="bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-rose-200/70 dark:border-rose-900/50">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <ShieldAlert size={20} className="animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm sm:text-base text-rose-950 dark:text-rose-200 flex items-center gap-2">
                      Emergency Alert to Doctor
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                        STAT Urgent
                      </span>
                    </h4>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
                      Dispatch an immediate emergency alert for <strong className="font-semibold">{activePatient?.name || `Patient #${selectedPatient}`}</strong> to attending physician ({targetDoctorName} • Appt: {targetAppointmentId})
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs bg-white/95 dark:bg-slate-900/95 border border-rose-200 dark:border-rose-900/60 rounded-xl px-3.5 py-2 shadow-2xs">
                    <div className="flex items-center gap-1.5">
                      <Stethoscope size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
                      <span className="text-neutral-600 dark:text-slate-400 font-medium">Target Physician:</span>
                      <strong className="text-neutral-900 dark:text-slate-100 font-bold">{targetDoctorName}</strong>
                    </div>
                    <div className="h-4 w-px bg-rose-200 dark:bg-rose-900/60 hidden sm:block" />
                    <div className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                      <span className="text-neutral-600 dark:text-slate-400 font-medium">Appointment ID:</span>
                      <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/70 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                        {targetAppointmentId}
                      </span>
                    </div>
                  </div>

                  {patientAppointments.length > 1 && (
                    <select
                      value={selectedAppointmentId}
                      onChange={e => setSelectedAppointmentId(e.target.value)}
                      title="Select tracking appointment"
                      className="rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 px-2.5 py-2 text-xs text-neutral-800 dark:text-slate-200 font-medium cursor-pointer shadow-2xs"
                    >
                      {patientAppointments.map(a => (
                        <option key={a.id} value={a.id}>
                          Appt #{a.id} — {a.doctor_name || targetDoctorName}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <form onSubmit={handleEmergencyAlert} className="pt-4 space-y-3.5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-5 space-y-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                        Observed Abnormal Activity / Emergency Type *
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
                  </div>

                  <div className="lg:col-span-7 flex flex-col justify-between space-y-2.5">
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

                    <div className="flex flex-col sm:flex-row gap-2 justify-end">
                      <Button
                        type="submit"
                        disabled={isSendingAlert}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isSendingAlert ? <Loader2 size={14} className="animate-spin" /> : <AlertTriangle size={14} />}
                        <span>Broadcast Alert to {activePatient?.doctor ? `Dr. ${activePatient.doctor.replace(/^Dr\.\s*/i, '')}` : 'Doctor'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={e => handleEmergencyAlert(e, 'Code Blue / Cardiac Arrest')}
                        disabled={isSendingAlert}
                        className="border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 font-bold text-xs rounded-xl px-3.5 cursor-pointer shrink-0"
                        title="Immediate Code Blue Rapid Response"
                      >
                        <Zap size={13} className="text-rose-600 dark:text-rose-400 mr-1" />
                        Code Blue
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* Emergency Alerts Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert size={18} className="text-rose-600 dark:text-rose-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      Emergency Alerts Log Table
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-mono">
                      {filteredEmergencyAlerts.length}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fetchEmergencyAlerts(true)}
                    disabled={loadingEmergencyAlerts}
                    className="h-8 text-xs font-semibold border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingEmergencyAlerts ? 'animate-spin text-rose-600 dark:text-rose-400' : 'text-rose-600 dark:text-rose-400'} />
                    <span>Refetch Emergency Alerts</span>
                  </Button>
                </div>
              </div>

              {/* Filter & Search Bar for Emergency Alerts */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search emergency alerts by ID, patient, type, or message..."
                    value={alertSearchQuery}
                    onChange={e => setAlertSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAlertPatientScope('ALL')}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      alertPatientScope === 'ALL'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    All Patients ({emergencyAlerts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertPatientScope('SELECTED')}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      alertPatientScope === 'SELECTED'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Selected Patient (#{activePatient?.dbId || selectedPatient})
                  </button>
                </div>
              </div>

              {/* Emergency Alerts Table */}
              {loadingEmergencyAlerts ? (
                <div className="py-16 flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                  <Loader2 size={28} className="animate-spin text-rose-600 dark:text-rose-400" />
                  <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                    Fetching emergency alerts...
                  </p>
                </div>
              ) : filteredEmergencyAlerts.length === 0 ? (
                <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-2">
                  <ShieldAlert size={32} className="text-neutral-300 dark:text-slate-600" />
                  <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">No Emergency Alerts Found</p>
                  <p className="text-[11px] text-neutral-400 dark:text-slate-400 max-w-sm">
                    {alertSearchQuery || alertPatientScope === 'SELECTED'
                      ? 'No emergency alerts match the current filter criteria.'
                      : 'No emergency alerts have been broadcast yet.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <th className="py-3 px-4">Alert ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Nurse ID</th>
                        <th className="py-3 px-4">Emergency Type</th>
                        <th className="py-3 px-4">Alert Message</th>
                        <th className="py-3 px-4">Created At</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                      {filteredEmergencyAlerts.map((alertItem, idx) => {
                        const patInfo = patientMap.get(Number(alertItem.patient_id));
                        return (
                          <tr
                            key={`${alertItem.id || idx}-${idx}`}
                            className="hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                              #{alertItem.id}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                {patInfo?.name || `Patient #${alertItem.patient_id}`}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                                  ID: #{alertItem.patient_id}
                                </span>
                                {patInfo?.appointmentId && (
                                  <span className="text-[10px] font-mono font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 px-1.5 rounded border border-cyan-200 dark:border-cyan-800">
                                    Appt #{patInfo.appointmentId}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-neutral-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                <Stethoscope size={10} className="text-rose-500 shrink-0" />
                                <span>{patInfo?.doctor || targetDoctorName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-neutral-600 dark:text-slate-300 whitespace-nowrap">
                              #{alertItem.nurse_id || nurseId}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                <ShieldAlert size={10} />
                                {alertItem.emergency_type}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-neutral-700 dark:text-slate-200 max-w-md">
                              <p className="line-clamp-2 break-words leading-relaxed">
                                {alertItem.message || '—'}
                              </p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {alertItem.created_at
                                ? new Date(alertItem.created_at).toLocaleString([], {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleInspectEmergencyAlert(alertItem)}
                                className="h-7 px-2.5 text-[11px] font-semibold border-neutral-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye size={12} />
                                <span>View</span>
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Emergency Alert Detail Modal (GET /api/v1/nurse/emergency-alerts/{alert_id}) */}
        {selectedAlertDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => setSelectedAlertDetail(null)}
            />
            <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-rose-50/60 dark:bg-rose-950/30">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                    <ShieldAlert size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                      Emergency Alert #{selectedAlertDetail.id}
                      {loadingAlertDetail && <Loader2 size={13} className="animate-spin text-rose-600" />}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      Emergency Alert Details
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAlertDetail(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-neutral-200/80 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Alert ID</span>
                    <span className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">#{selectedAlertDetail.id}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {patientMap.get(Number(selectedAlertDetail.patient_id))?.name || `Patient #${selectedAlertDetail.patient_id}`} (ID: #{selectedAlertDetail.patient_id})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Target Physician</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100 flex items-center gap-1">
                      <Stethoscope size={11} className="text-rose-500 shrink-0" />
                      {patientMap.get(Number(selectedAlertDetail.patient_id))?.doctor || targetDoctorName}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Appointment ID</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {patientMap.get(Number(selectedAlertDetail.patient_id))?.appointmentId ? `#${patientMap.get(Number(selectedAlertDetail.patient_id))?.appointmentId}` : targetAppointmentId}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Nurse ID</span>
                    <span className="font-mono font-semibold text-neutral-800 dark:text-slate-200">#{selectedAlertDetail.nurse_id}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Created At</span>
                    <span className="font-mono text-neutral-700 dark:text-slate-300">
                      {selectedAlertDetail.created_at
                        ? new Date(selectedAlertDetail.created_at).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Emergency Type
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800">
                    <ShieldAlert size={12} />
                    {selectedAlertDetail.emergency_type}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Emergency Alert Message
                  </span>
                  <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedAlertDetail.message || '—'}
                  </div>
                </div>

                <div className="pt-2 flex justify-end border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedAlertDetail(null)}
                    className="h-8 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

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
