import { useState, useEffect, useCallback, useMemo } from 'react';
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
  User,
  ShieldAlert,
  ClipboardList,
  Eye,
  Edit,
  X,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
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
  listPatientsApi,
  listNursePatientsApi,
  listPatientVitalsApi,
  getPatientVitalApi,
  recordPatientVitalsApi,
  updatePatientVitalApi,
  parseNurseId,
  listNursesApi,
} from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PatientOption {
  id: string;
  dbId: number;
  patientCode: string;
  name: string;
  room: string;
  status: string;
  isAssigned: boolean;
}

interface VitalRecord {
  id: number | string;
  nurseId: number | string;
  patientId: number | string;
  time: string;
  date: string;
  heartRate: number;
  bloodPressure: string;
  oxygenLevel: number;
  temperatureC: number;
  temperatureF: number;
  temperature: number;
  notes: string;
  recordedAt: string;
}

export function NurseVitalsPage() {
  const {
    currentUser,
    currentNurseId,
    resolveNurseId,
    triggerEmergencyAlert,
  } = useApp();
  const { toast } = useToast();

  // Strictly resolve nurse ID as integer
  const resolvedNurseId = useMemo(() => {
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      (currentUser as any)?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
    );
  }, [currentNurseId, currentUser]);

  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [vitalsList, setVitalsList] = useState<VitalRecord[]>([]);
  const [loadingVitals, setLoadingVitals] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [viewingVital, setViewingVital] = useState<VitalRecord | null>(null);

  // Temperature unit selection (°C is the native unit for Swagger / API schema)
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>('C');

  // Form state
  const [form, setForm] = useState({
    nurseId: String(resolvedNurseId),
    temperature: '37.0',
    bloodPressure: '120/80',
    heartRate: '72',
    oxygenLevel: '98',
    notes: '',
  });

  const [alerts, setAlerts] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Edit / Update Vital state (connected to PUT /api/v1/nurses/patient-vitals/{vital_id})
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

  const [availableNurses, setAvailableNurses] = useState<any[]>([]);

  // Load registered nurses from database to display real nurse names
  useEffect(() => {
    let isMounted = true;
    async function loadNurses() {
      try {
        const res = await listNursesApi({ page: 1, size: 50 });
        const dataObj: any = (res as any)?.data ?? res;
        const items: any[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj?.data?.items)
          ? dataObj.data.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted && items.length > 0) {
          const mapped = items.map((n: any) => ({
            id: Number(n.id),
            nurse_code: n.nurse_code || n.code || `NUR-${n.id}`,
            user_id: n.user_id,
            name: n.name || n.full_name || (n.first_name ? `${n.first_name} ${n.last_name || ''}`.trim() : `Nurse #${n.id}`),
            department_id: n.department_id,
            shift: n.shift,
          }));
          setAvailableNurses(mapped);
        }
      } catch (err) {
        console.warn('Failed to load registered nurses:', err);
      }
    }
    loadNurses();
    return () => {
      isMounted = false;
    };
  }, []);

  // Helper to resolve nurse name from ID
  const resolveNurseName = useCallback((nId: string | number | undefined | null) => {
    if (!nId) return currentUser?.name || 'Nurse Clara Oswald';
    const numId = Number(String(nId).replace(/\D/g, ''));

    // 1. Check current logged-in user
    if (
      String(nId) === String(resolvedNurseId) ||
      (currentUser?.dbId && numId === Number(currentUser.dbId)) ||
      (currentUser?.id && String(nId) === String(currentUser.id)) ||
      ((currentUser as any)?.nurseId && String(nId) === String((currentUser as any)?.nurseId))
    ) {
      return currentUser?.name || 'Nurse Clara Oswald';
    }

    // 2. Check loaded nurses list
    const found = availableNurses.find(
      n => Number(n.id) === numId || String(n.id) === String(nId) || String(n.nurse_code) === String(nId)
    );
    if (found && found.name) {
      return found.name;
    }

    // 3. Fallback based on user or standard name
    if (currentUser?.name && (numId === 1 || numId === 14 || numId === resolvedNurseId)) {
      return currentUser.name;
    }
    return `Nurse Clara Oswald`;
  }, [availableNurses, currentUser, resolvedNurseId]);

  // Sync resolved nurseId with form
  useEffect(() => {
    if (resolvedNurseId && (!form.nurseId || form.nurseId === '1')) {
      setForm(f => ({ ...f, nurseId: String(resolvedNurseId) }));
    }
  }, [resolvedNurseId, form.nurseId]);

  // Load patients prioritizing nurse's assigned patients from GET /api/v1/nurses/{nurse_id}/patients
  const loadPatients = useCallback(async () => {
    try {
      const [assignedRes, allRes] = await Promise.allSettled([
        listNursePatientsApi(resolvedNurseId, { page: 1, size: 100 }),
        listPatientsApi({ page: 1, size: 200 }),
      ]);

      const assignedList: PatientOption[] = [];
      const assignedIdsSet = new Set<string>();

      if (assignedRes.status === 'fulfilled') {
        const rawAssigned: any = (assignedRes.value as any)?.data ?? assignedRes.value;
        const items = Array.isArray(rawAssigned?.items)
          ? rawAssigned.items
          : Array.isArray(rawAssigned?.data?.items)
          ? rawAssigned.data.items
          : Array.isArray(rawAssigned)
          ? rawAssigned
          : [];

        items.forEach((p: any) => {
          const idStr = String(p.id || p.dbId);
          assignedIdsSet.add(idStr);
          assignedList.push({
            id: idStr,
            dbId: Number(p.id || p.dbId),
            patientCode: p.patient_code || `P-${idStr}`,
            name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${idStr}`,
            room: p.bed_allocation?.bed_number || p.room || p.ward || 'General Ward',
            status: p.status || 'Inpatient',
            isAssigned: true,
          });
        });
      }

      let allList: PatientOption[] = [];
      if (allRes.status === 'fulfilled') {
        const rawAll: any = (allRes.value as any)?.data ?? allRes.value;
        const items = Array.isArray(rawAll?.items)
          ? rawAll.items
          : Array.isArray(rawAll?.data?.items)
          ? rawAll.data.items
          : Array.isArray(rawAll)
          ? rawAll
          : [];

        allList = items.map((p: any) => {
          const idStr = String(p.id || p.dbId);
          return {
            id: idStr,
            dbId: Number(p.id || p.dbId),
            patientCode: p.patient_code || `P-${idStr}`,
            name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${idStr}`,
            room: p.bed_allocation?.bed_number || p.room || p.ward || 'General Ward',
            status: p.status || 'Inpatient',
            isAssigned: assignedIdsSet.has(idStr),
          };
        });
      }

      // Prioritize assigned patients at the top of the list
      const combined = [...assignedList];
      allList.forEach(p => {
        if (!combined.some(c => c.id === p.id)) {
          combined.push(p);
        }
      });

      setPatients(combined);
      if (combined.length > 0) {
        setSelectedId(prev => (prev && combined.some(c => c.id === prev) ? prev : combined[0].id));
      }
    } catch (err) {
      console.warn('Failed to load patients for vitals:', err);
    }
  }, [resolvedNurseId]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  // Fetch live vitals for the selected patient from GET /api/v1/nurses/patients/{patient_id}/vitals
  const fetchVitals = useCallback(async (pId: string | number) => {
    if (!pId) return;
    const cleanId = typeof pId === 'number' ? pId : parseInt(String(pId).replace(/\D/g, ''), 10);
    if (!cleanId) return;

    setLoadingVitals(true);
    try {
      const res = await listPatientVitalsApi(cleanId);
      const rawData: any = (res as any)?.data ?? res;
      const items: any[] = Array.isArray(rawData?.items)
        ? rawData.items
        : Array.isArray(rawData?.data?.items)
        ? rawData.data.items
        : Array.isArray(rawData)
        ? rawData
        : [];

      const mapped: VitalRecord[] = items.map((r: any, idx: number) => {
        const rawTemp = Number(r.temperature || 0);
        // Normalize: if stored > 50, it was recorded in Fahrenheit; otherwise Celsius
        const tempC = rawTemp > 50 ? parseFloat(((rawTemp - 32) * (5 / 9)).toFixed(1)) : rawTemp;
        const tempF = rawTemp > 50 ? rawTemp : parseFloat(((rawTemp * 9 / 5) + 32).toFixed(1));

        return {
          id: r.id || idx + 1,
          nurseId: r.nurse_id || resolvedNurseId || '1',
          patientId: r.patient_id || cleanId,
          time: r.recorded_at
            ? new Date(r.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          date: r.recorded_at
            ? new Date(r.recorded_at).toLocaleDateString([], { month: 'short', day: 'numeric' })
            : new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
          heartRate: Number(r.pulse_rate || r.heart_rate || r.heartRate || 0),
          bloodPressure: r.blood_pressure || r.bloodPressure || '—',
          oxygenLevel: Number(r.oxygen_saturation || r.oxygen_level || r.oxygenLevel || 0),
          temperatureC: tempC,
          temperatureF: tempF,
          temperature: tempC,
          notes: r.notes || '',
          recordedAt: r.recorded_at || r.created_at || new Date().toISOString(),
        };
      });

      // Sort newest first
      mapped.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

      setVitalsList(mapped);
    } catch (err: any) {
      console.warn('Backend list patient vitals API note:', err?.message || err);
      setVitalsList([]);
    } finally {
      setLoadingVitals(false);
    }
  }, [resolvedNurseId]);

  useEffect(() => {
    if (selectedId) {
      fetchVitals(selectedId);
    }
  }, [selectedId, fetchVitals]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadPatients();
      if (selectedId) {
        await fetchVitals(selectedId);
      }
      toast.success('Patient vitals refreshed.');
    } finally {
      setRefreshing(false);
    }
  };

  const patient = patients.find(p => p.id === selectedId) || patients[0];

  const viewingPatient = useMemo(() => {
    if (!viewingVital) return null;
    return (
      patients.find(
        p =>
          String(p.id) === String(viewingVital.patientId) ||
          String(p.dbId) === String(viewingVital.patientId) ||
          p.patientCode === String(viewingVital.patientId)
      ) || patient
    );
  }, [viewingVital, patients, patient]);

  // Helper to resolve patient by ID or code
  const resolvePatient = useCallback((pId: string | number | undefined | null) => {
    if (!pId) return patient;
    const strId = String(pId);
    const numId = Number(String(pId).replace(/\D/g, ''));
    return (
      patients.find(
        p =>
          p.id === strId ||
          p.dbId === numId ||
          String(p.patientCode) === strId ||
          String(p.dbId) === strId
      ) || (strId === selectedId ? patient : undefined)
    );
  }, [patients, selectedId, patient]);

  // Chart data sorted chronologically
  const chartData = useMemo(() => {
    const sorted = [...vitalsList].reverse();
    return sorted.map(r => ({
      time: `${r.date} ${r.time}`,
      'Heart Rate': r.heartRate,
      'SpO2 (%)': r.oxygenLevel,
      'Temp (°C)': r.temperatureC,
      'Temp (°F)': r.temperatureF,
    }));
  }, [vitalsList]);

  // Quick preset helper
  const applyPreset = (type: 'normal' | 'fever' | 'tachy' | 'lowSpo2') => {
    if (type === 'normal') {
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

  // Record Patient Vitals via POST /api/v1/nurses/{nurse_id}/patients/{patient_id}/vitals
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const activeNurseId = parseNurseId(form.nurseId || resolvedNurseId);
    if (!activeNurseId) {
      toast.error('Valid Nurse ID is required to record vitals.');
      return;
    }

    const currentPatient = patients.find(p => p.id === selectedId) || patients[0];
    const cleanPatientId = currentPatient?.dbId || Number(String(selectedId).replace(/\D/g, '')) || 1;

    // Validate inputs
    const bpTrimmed = form.bloodPressure.trim();
    if (!bpTrimmed) {
      toast.error('Blood Pressure is required (e.g. 120/80).');
      return;
    }
    const pulseNum = Math.round(Number(form.heartRate));
    if (isNaN(pulseNum) || pulseNum <= 0) {
      toast.error('Valid Pulse Rate is required (e.g. 72 bpm).');
      return;
    }
    const spo2Num = Number(form.oxygenLevel);
    if (isNaN(spo2Num) || spo2Num < 0 || spo2Num > 100) {
      toast.error('Oxygen Saturation must be between 0% and 100%.');
      return;
    }
    const rawTempInput = parseFloat(form.temperature);
    if (isNaN(rawTempInput) || rawTempInput <= 0) {
      toast.error('Valid temperature reading is required.');
      return;
    }

    // Convert temperature to Celsius for backend schema as defined in Swagger
    const tempCelsius = tempUnit === 'F'
      ? parseFloat(((rawTempInput - 32) * (5 / 9)).toFixed(1))
      : parseFloat(rawTempInput.toFixed(1));

    const tempFahrenheit = tempUnit === 'F'
      ? rawTempInput
      : parseFloat(((rawTempInput * 9 / 5) + 32).toFixed(1));

    const payload: any = {
      temperature: tempCelsius,
      blood_pressure: bpTrimmed,
      pulse_rate: pulseNum,
      oxygen_saturation: spo2Num,
      recorded_at: new Date().toISOString(),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
    };

    // Check for abnormal vitals and trigger emergency alerts if necessary
    const abnormal = checkVitalsAbnormal({
      heartRate: pulseNum,
      bloodPressure: bpTrimmed,
      oxygenLevel: spo2Num,
      temperature: tempFahrenheit,
    });
    setAlerts(abnormal);
    if (abnormal.length > 0) {
      triggerEmergencyAlert(`${currentPatient?.name || 'Patient'}: ${abnormal.join(', ')}`);
    }

    setIsSaving(true);
    try {
      await recordPatientVitalsApi(activeNurseId, cleanPatientId, payload);
      toast.success(`Vitals recorded successfully for ${currentPatient?.name || `Patient #${cleanPatientId}`}!`);
      setForm(f => ({
        ...f,
        temperature: tempUnit === 'C' ? '37.0' : '98.6',
        bloodPressure: '120/80',
        heartRate: '72',
        oxygenLevel: '98',
        notes: '',
      }));
      await fetchVitals(selectedId);
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to save patient vitals to backend.');
    } finally {
      setIsSaving(false);
    }
  };

  // Open Edit Modal for a particular vital record, fetching latest live record from Swagger API
  const [fetchingEditVital, setFetchingEditVital] = useState<boolean>(false);

  const handleOpenEditModal = async (vital: VitalRecord) => {
    setEditingVital(vital);
    setEditTempUnit('C');
    setEditForm({
      temperature: vital.temperatureC > 0 ? vital.temperatureC.toFixed(1) : '37.0',
      bloodPressure: vital.bloodPressure && vital.bloodPressure !== '—' ? vital.bloodPressure : '120/80',
      heartRate: vital.heartRate > 0 ? String(vital.heartRate) : '72',
      oxygenLevel: vital.oxygenLevel > 0 ? String(vital.oxygenLevel) : '98',
      notes: vital.notes || '',
    });

    const cleanVitalId = typeof vital.id === 'number' ? vital.id : parseInt(String(vital.id).replace(/\D/g, ''), 10);
    if (cleanVitalId) {
      setFetchingEditVital(true);
      try {
        const res = await getPatientVitalApi(cleanVitalId);
        const data = res?.data?.data || res?.data || res;
        if (data && typeof data === 'object') {
          const rawTemp = Number(data.temperature);
          const bpVal = data.blood_pressure || (data.systolic_bp && data.diastolic_bp ? `${data.systolic_bp}/${data.diastolic_bp}` : '');
          const pulseVal = data.pulse_rate;
          const spo2Val = data.oxygen_saturation ?? data.oxygen_level;
          const notesVal = data.notes;

          setEditForm(prev => ({
            ...prev,
            temperature: !isNaN(rawTemp) && rawTemp > 0 ? rawTemp.toFixed(1) : prev.temperature,
            bloodPressure: bpVal ? String(bpVal) : prev.bloodPressure,
            heartRate: pulseVal !== undefined && pulseVal !== null && !isNaN(Number(pulseVal)) ? String(pulseVal) : prev.heartRate,
            oxygenLevel: spo2Val !== undefined && spo2Val !== null && !isNaN(Number(spo2Val)) ? String(spo2Val) : prev.oxygenLevel,
            notes: notesVal !== undefined && notesVal !== null ? String(notesVal) : prev.notes,
          }));
        }
      } catch (fetchErr) {
        console.warn('Backend get vital API note:', fetchErr);
      } finally {
        setFetchingEditVital(false);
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
      await updatePatientVitalApi(cleanVitalId, payload);
      toast.success('Patient vital record updated successfully!');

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
          notes: editForm.notes.trim(),
        });
      }

      setEditingVital(null);

      // Refresh vitals list strictly from backend API
      if (selectedId) {
        await fetchVitals(selectedId);
      }
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to update patient vitals.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title="Vitals Monitoring"
        subtitle="Record patient vitals, view historical bedside trends, and monitor clinical parameters"
        action={
          <RefreshButton
            onClick={handleRefresh}
            loading={refreshing || loadingVitals}
            title="Refresh vitals and patient list"
          />
        }
      />

      {/* Summary KPI Cards Grid matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title="Total Inpatients"
            value={patients.length}
            hint="Active ward register"
            icon={Users}
            color="blue"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title="Assigned To You"
            value={patients.filter(p => p.isAssigned).length}
            hint="Under direct clinical care"
            icon={CheckCircle2}
            color="emerald"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title="Vitals Logs"
            value={vitalsList.length}
            hint="Readings logged today"
            icon={Activity}
            color="purple"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title="Telemetry Alerts"
            value={alerts.length}
            hint="Abnormal clinical readings"
            icon={ShieldAlert}
            color="rose"
            showAlertDot={alerts.length > 0}
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
      </BentoGrid>

      {/* Patient Selector Bar */}
      <div className="p-4 rounded-2xl border border-neutral-200/80 bg-white shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 border border-primary-100">
              <Users size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-neutral-900">
                  Select Patient
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-primary-50 text-primary-700 border border-primary-200">
                  Duty Nurse: {resolveNurseName(resolvedNurseId)}
                </span>
                {patient?.isAssigned && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 size={11} /> Assigned Patient
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-500 mt-0.5 font-medium">
                {patient
                  ? `${patient.name} (${patient.patientCode}) • Room: ${patient.room} • Status: ${patient.status}`
                  : 'Select an assigned patient to log or inspect vitals'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="h-10 rounded-xl border border-neutral-300 bg-white text-neutral-900 text-xs px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-xs min-w-[240px]"
              value={selectedId}
              onChange={e => {
                setSelectedId(e.target.value);
                setAlerts([]);
              }}
            >
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.isAssigned ? '★ ' : ''}{p.name} ({p.patientCode}) — {p.room}
                </option>
              ))}
            </select>

            {vitalsList.length > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setViewingVital(vitalsList[0])}
                className="h-10 text-xs font-semibold flex items-center gap-1.5 border-neutral-300 text-neutral-700 hover:bg-neutral-50 hover:text-primary-600 transition cursor-pointer"
                title="View most recent vitals in full detail"
              >
                <Eye size={14} />
                <span>View Latest Vitals</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Abnormal Alert Banner */}
      {alerts.length > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 shadow-xs animate-in fade-in">
          <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
            <ShieldAlert size={20} />
          </div>
          <div className="flex-1">
            <p className="font-bold text-sm text-rose-900">Abnormal Clinical Vitals Detected</p>
            <p className="text-xs text-rose-700 mt-0.5 font-medium">
              {alerts.join(' • ')} — An emergency alert has been broadcast to the ward telemetry log.
            </p>
          </div>
        </div>
      )}

      {/* Two Column Grid: Record Vitals Form & Historical Trends Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form Card */}
        <div className="p-5 rounded-2xl border border-neutral-200/80 bg-white shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
              <Activity size={17} className="text-primary-600" />
              Record Patient Vitals
            </h4>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-neutral-500 font-medium">Patient:</span>
              <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-lg border border-primary-200">
                {patient?.patientCode || `#${patient?.dbId || patient?.id || ''}`}
              </span>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-neutral-500 font-medium mr-1 flex items-center gap-1">
              <Sparkles size={12} className="text-amber-500" /> Quick Presets:
            </span>
            <button
              type="button"
              onClick={() => applyPreset('normal')}
              className="text-[11px] px-2 py-1 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 font-medium transition"
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => applyPreset('fever')}
              className="text-[11px] px-2 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium transition"
            >
              Fever (38.8°C)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('tachy')}
              className="text-[11px] px-2 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-medium transition"
            >
              Tachycardia
            </button>
            <button
              type="button"
              onClick={() => applyPreset('lowSpo2')}
              className="text-[11px] px-2 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-medium transition"
            >
              Low SpO2 (89%)
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {/* Nurse Name */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 flex items-center justify-between">
                  <span>Duty Nurse</span>
                  <span className="text-primary-600 text-[10px] font-semibold">Active On Duty</span>
                </label>
                {availableNurses.length > 1 ? (
                  <select
                    value={form.nurseId}
                    onChange={e => setForm(f => ({ ...f, nurseId: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  >
                    {availableNurses.map((n: any) => (
                      <option key={n.id} value={String(n.id)}>
                        {n.name || `Nurse #${n.id}`} (ID #{n.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1 flex items-center justify-between h-9 px-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-800">
                    <span className="truncate">{resolveNurseName(form.nurseId)}</span>
                    <span className="text-[10px] font-mono text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded border border-primary-200 shrink-0 ml-1">
                      ID #{form.nurseId}
                    </span>
                  </div>
                )}
              </div>

              {/* Temperature with Unit Switcher */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                    <Thermometer size={12} className="text-amber-500" />
                    Temp ({tempUnit === 'C' ? '°C' : '°F'})
                  </label>
                  <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        if (tempUnit !== 'C') {
                          const val = parseFloat(form.temperature);
                          if (!isNaN(val)) {
                            setForm(f => ({ ...f, temperature: ((val - 32) * (5 / 9)).toFixed(1) }));
                          }
                          setTempUnit('C');
                        }
                      }}
                      className={`px-1.5 py-0.5 rounded ${tempUnit === 'C' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                    >
                      °C
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (tempUnit !== 'F') {
                          const val = parseFloat(form.temperature);
                          if (!isNaN(val)) {
                            setForm(f => ({ ...f, temperature: ((val * 9 / 5) + 32).toFixed(1) }));
                          }
                          setTempUnit('F');
                        }
                      }}
                      className={`px-1.5 py-0.5 rounded ${tempUnit === 'F' ? 'bg-primary-600 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                    >
                      °F
                    </button>
                  </div>
                </div>
                <Input
                  placeholder={tempUnit === 'C' ? '37.0' : '98.6'}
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
                  Blood Pressure
                </label>
                <Input
                  placeholder="120/80"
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
                  Pulse Rate (bpm)
                </label>
                <Input
                  placeholder="72"
                  type="number"
                  min="1"
                  max="300"
                  value={form.heartRate}
                  onChange={e => setForm(f => ({ ...f, heartRate: e.target.value }))}
                  required
                  className="mt-1 text-xs font-medium h-9"
                />
              </div>

              {/* Oxygen Level */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 flex items-center gap-1">
                  <Wind size={12} className="text-sky-500" />
                  Oxygen Saturation (SpO2 %)
                </label>
                <Input
                  placeholder="98"
                  type="number"
                  min="0"
                  max="100"
                  value={form.oxygenLevel}
                  onChange={e => setForm(f => ({ ...f, oxygenLevel: e.target.value }))}
                  required
                  className="mt-1 text-xs font-medium h-9"
                />
              </div>

              {/* Patient Bed/Room */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">Bed / Room</label>
                <Input
                  value={patient?.room || 'General Ward'}
                  readOnly
                  disabled
                  className="mt-1 text-xs bg-neutral-100 text-neutral-600 h-9"
                />
              </div>

              {/* Clinical Notes */}
              <div className="col-span-2">
                <label className="text-[11px] font-semibold text-neutral-600">Clinical Notes (Optional)</label>
                <Input
                  placeholder="e.g. Resting quietly post-medication, regular rhythm"
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  className="mt-1 text-xs h-9"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={
                !form.nurseId.trim() ||
                !form.heartRate ||
                !form.bloodPressure ||
                !form.temperature ||
                !form.oxygenLevel ||
                isSaving
              }
              className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium text-xs h-10 flex items-center justify-center gap-1.5 shadow-sm shadow-primary-500/20"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Recording Patient Vitals...
                </>
              ) : (
                <>
                  <Activity size={14} />
                  Record Patient Vitals
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Historical Vitals Chart */}
        <div className="p-5 rounded-2xl border border-neutral-200/80 bg-white shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
                <Activity size={17} className="text-emerald-600" />
                Historical Vitals Trends
              </h4>
              <span className="text-xs text-neutral-500 font-medium">
                {vitalsList.length} {vitalsList.length === 1 ? 'Reading' : 'Readings'}
              </span>
            </div>

            <div className="h-64 w-full">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '0.75rem',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        fontSize: '11px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="Heart Rate"
                      stroke="#0284c7"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="SpO2 (%)"
                      stroke="#059669"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Temp (°C)"
                      stroke="#d97706"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-12 text-neutral-400">
                  <ClipboardList size={32} className="mb-2 text-neutral-300" />
                  <p className="text-xs font-medium text-neutral-500">
                    No vitals recordings found for this patient yet.
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Use the form on the left to record the initial baseline vitals.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
            <span>Normal Parameters: 36.5–37.5°C • BP 120/80 • HR 60–100 • SpO2 ≥95%</span>
            <span className="font-semibold text-neutral-700">{patient?.name}</span>
          </div>
        </div>
      </div>

      {/* Historical Records Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-neutral-900 flex items-center gap-2">
            <ClipboardList size={16} className="text-primary-600" />
            Patient Vitals History Log
          </h4>
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-500 font-medium">
              Showing records for {patient?.name || 'Selected Patient'}
            </span>
            {vitalsList.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewingVital(vitalsList[0])}
                className="h-7 text-xs font-semibold flex items-center gap-1.5 border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:text-primary-600 cursor-pointer"
                title="View most recent vital record details"
              >
                <Eye size={12} />
                <span>View Latest</span>
              </Button>
            )}
          </div>
        </div>

        <DataTable
          rows={vitalsList}
          columns={[
            {
              key: 'patientId',
              header: 'Patient Name',
              render: r => {
                const pat = resolvePatient(r.patientId);
                const patName = pat?.name || (r.patientId ? `Patient #${r.patientId}` : (patient?.name || 'Patient'));
                const patCode = pat?.patientCode || `#${r.patientId}`;
                const patRoom = pat?.room || patient?.room || 'Ward';
                return (
                  <div>
                    <div className="font-semibold text-xs text-neutral-900">
                      {patName}
                    </div>
                    <div className="text-[10px] text-neutral-500 font-mono">
                      {patCode} • {patRoom}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'nurseId',
              header: 'Nurse Name',
              render: r => {
                const nurseName = resolveNurseName(r.nurseId);
                return (
                  <div className="flex flex-col">
                    <span className="font-semibold text-xs text-neutral-900">
                      {nurseName}
                    </span>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      ID #{r.nurseId}
                    </span>
                  </div>
                );
              },
            },
            {
              key: 'date',
              header: 'Date & Time',
              render: r => (
                <div>
                  <div className="text-xs font-medium text-neutral-900">{r.time}</div>
                  <div className="text-[10px] text-neutral-500">{r.date}</div>
                </div>
              ),
            },
            {
              key: 'temp',
              header: 'Temperature',
              render: r => (
                <span className="text-xs font-medium text-neutral-800">
                  {r.temperatureC.toFixed(1)} °C{' '}
                  <span className="text-neutral-400 text-[10px]">({r.temperatureF.toFixed(1)} °F)</span>
                </span>
              ),
            },
            {
              key: 'bp',
              header: 'Blood Pressure',
              render: r => (
                <span className="font-mono text-xs font-medium text-neutral-800">
                  {r.bloodPressure}
                </span>
              ),
            },
            {
              key: 'hr',
              header: 'Pulse Rate',
              render: r => (
                <span className="text-xs font-semibold text-neutral-800">
                  {r.heartRate} <span className="text-neutral-400 text-[10px] font-normal">bpm</span>
                </span>
              ),
            },
            {
              key: 'spo2',
              header: 'Oxygen (SpO2)',
              render: r => (
                <span className="text-xs font-semibold text-neutral-800">
                  {r.oxygenLevel}%
                </span>
              ),
            },
            {
              key: 'notes',
              header: 'Clinical Notes',
              render: r => (
                <span className="text-xs text-neutral-600 max-w-[200px] truncate block" title={r.notes}>
                  {r.notes || '—'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Clinical Status',
              render: r => {
                const abnormal = checkVitalsAbnormal({
                  heartRate: r.heartRate,
                  bloodPressure: r.bloodPressure,
                  oxygenLevel: r.oxygenLevel,
                  temperature: r.temperatureF,
                });
                return abnormal.length > 0 ? (
                  <StatusBadge status="Critical" />
                ) : (
                  <StatusBadge status="Completed" label="Normal" />
                );
              },
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'text-right sticky right-0 bg-white/95 backdrop-blur-xs z-10 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.05)] border-l border-neutral-100 whitespace-nowrap',
              render: r => (
                <div className="flex items-center justify-end gap-1.5">
                  <ViewActionButton
                    onClick={() => setViewingVital(r)}
                    title="View Vital Record Details"
                    size={14}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenEditModal(r)}
                    className="h-7 px-2.5 text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg flex items-center gap-1 cursor-pointer transition shadow-2xs"
                    title="Update recorded vital information"
                  >
                    <Edit size={12} className="text-amber-600" />
                    <span>Update</span>
                  </Button>
                </div>
              ),
            },
          ]}
          emptyText="No vitals history recorded for this patient on the server."
        />
      </div>

      {/* Vitals Detail Drawer / Modal */}
      <Sheet open={!!viewingVital} onOpenChange={(val) => { if (!val) setViewingVital(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg md:max-w-xl">
          <SheetHeader>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-primary-50 text-primary-600 border border-primary-100">
                <Activity size={18} />
              </div>
              <div>
                <SheetTitle className="text-base font-bold text-neutral-900">
                  Patient Vital Record Details
                </SheetTitle>
                <p className="text-xs text-neutral-500 font-medium">
                  {viewingVital ? `${viewingVital.date} at ${viewingVital.time}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (viewingVital) handleOpenEditModal(viewingVital);
                }}
                className="h-8 text-xs font-semibold flex items-center gap-1.5 border-neutral-200 text-neutral-700 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-300 cursor-pointer"
                title="Edit this vital record"
              >
                <Edit size={13} className="text-amber-600" />
                <span>Edit Vitals</span>
              </Button>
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
              const isAbnormal = abnormalIssues.length > 0;

              return (
                <DetailViewBody onClose={() => setViewingVital(null)}>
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
                      value={resolvePatient(viewingVital.patientId)?.name || viewingPatient?.name || (viewingVital.patientId ? `Patient #${viewingVital.patientId}` : 'Patient')}
                      fullWidth
                    />
                    <DetailViewField
                      label="Patient Code"
                      value={resolvePatient(viewingVital.patientId)?.patientCode || viewingPatient?.patientCode || `#${viewingVital.patientId}`}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Bed / Room"
                      value={resolvePatient(viewingVital.patientId)?.room || viewingPatient?.room || 'General Ward'}
                    />
                    <DetailViewField
                      label="Nurse Name"
                      value={`${resolveNurseName(viewingVital.nurseId)} (ID #${viewingVital.nurseId})`}
                      variant="highlight"
                    />
                    <DetailViewField
                      label="Record ID"
                      value={`#${viewingVital.id}`}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Date Recorded"
                      value={viewingVital.date}
                    />
                    <DetailViewField
                      label="Time Recorded"
                      value={viewingVital.time}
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
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Nurse Clinical Observations & Notes
                    </span>
                    <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-800 text-xs leading-relaxed">
                      {viewingVital.notes ? (
                        <p className="italic">{viewingVital.notes}</p>
                      ) : (
                        <p className="text-neutral-400 italic">No specific clinical notes were recorded for this reading.</p>
                      )}
                    </div>
                  </div>
                </DetailViewBody>
              );
            })()}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Update Patient Vital Modal Dialog */}
      {editingVital && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 bg-neutral-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                  <Activity size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-900">
                      Update Patient Vitals
                    </h3>
                    {fetchingEditVital && (
                      <span className="flex items-center text-[10px] text-amber-600 gap-1 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-semibold">
                        <Loader2 size={10} className="animate-spin" /> Fetching live record...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 font-medium">
                    {patient?.name || `Patient #${selectedId}`} • Record #{editingVital.id}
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
                    placeholder={editTempUnit === 'C' ? '37.0' : '98.6'}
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
                    placeholder="120/80"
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
                    placeholder="72"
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
                    Oxygen Saturation (SpO2 %)
                  </label>
                  <Input
                    placeholder="98"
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

              {/* Notes */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">
                  Clinical Notes & Observations
                </label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Clinical observation, changes in patient vitals, responses to treatment..."
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white p-2.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingVital(null)}
                  disabled={isUpdating}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isUpdating}
                  className="h-9 px-4 text-xs font-semibold bg-primary-600 hover:bg-primary-700 text-white flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {isUpdating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Updating Vitals...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      <span>Update Vital Record</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
