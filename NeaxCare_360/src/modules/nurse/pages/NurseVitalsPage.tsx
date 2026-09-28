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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { checkVitalsAbnormal } from '../data';
import { DataTable } from '@/modules/pharmacy/components/DataTable';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  listPatientsApi,
  listNursePatientsApi,
  listPatientVitalsApi,
  recordPatientVitalsApi,
  parseNurseId,
  type PatientVitalCreate,
} from '@/api/api';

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

    const payload: PatientVitalCreate = {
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
                  Nurse #{resolvedNurseId}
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

          <div className="flex items-center gap-2">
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
              {/* Nurse ID */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 flex items-center justify-between">
                  <span>Nurse ID</span>
                  <span className="text-primary-600 text-[10px]">active</span>
                </label>
                <Input
                  value={form.nurseId}
                  onChange={e => setForm(f => ({ ...f, nurseId: e.target.value }))}
                  placeholder="e.g. 1"
                  required
                  className="mt-1 font-mono text-xs font-semibold h-9"
                />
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
          <span className="text-xs text-neutral-500 font-medium">
            Showing records for {patient?.name || 'Selected Patient'}
          </span>
        </div>

        <DataTable
          rows={vitalsList}
          columns={[
            {
              key: 'patientId',
              header: 'Patient',
              render: () => (
                <div>
                  <div className="font-semibold text-xs text-neutral-900">
                    {patient?.name || `Patient #${selectedId}`}
                  </div>
                  <div className="text-[10px] text-neutral-500 font-mono">
                    {patient?.patientCode || `#${patient?.dbId || selectedId}`} • {patient?.room || 'Ward'}
                  </div>
                </div>
              ),
            },
            {
              key: 'nurseId',
              header: 'Recorded By',
              render: r => (
                <span className="font-mono text-xs font-semibold text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-200">
                  Nurse #{r.nurseId}
                </span>
              ),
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
                  <StatusBadge status="Completed" />
                );
              },
            },
          ]}
          emptyText="No vitals history recorded for this patient on the server."
        />
      </div>
    </ResponsiveLayout>
  );
}
