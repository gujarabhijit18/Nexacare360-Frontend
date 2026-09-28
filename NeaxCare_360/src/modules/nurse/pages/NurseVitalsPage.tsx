import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Activity, Loader2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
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
  listPatientVitalsApi,
  recordPatientVitalsApi,
} from '@/api/api';

export function NurseVitalsPage() {
  const {
    currentUser,
    currentNurseId,
    resolveNurseId,
    triggerEmergencyAlert,
  } = useApp();
  const { toast } = useToast();

  const [patients, setPatients] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [vitalsList, setVitalsList] = useState<any[]>([]);
  const [loadingVitals, setLoadingVitals] = useState<boolean>(false);

  const [form, setForm] = useState({
    nurseId: '',
    temperature: '',
    bloodPressure: '',
    heartRate: '',
    oxygenLevel: '',
    notes: '',
  });
  const [alerts, setAlerts] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize nurse ID
  useEffect(() => {
    let isMounted = true;
    const initDefaultNurseId = async () => {
      const candidate = currentNurseId || (currentUser as any)?.nurseId || (currentUser as any)?.userCode || currentUser?.dbId;
      if (candidate) {
        if (isMounted) setForm(f => ({ ...f, nurseId: String(candidate) }));
        return;
      }
      const saved = localStorage.getItem('nexacare_current_nurse_id');
      if (saved) {
        if (isMounted) setForm(f => ({ ...f, nurseId: saved }));
        return;
      }
      try {
        const resolved = await resolveNurseId();
        if (resolved && isMounted) {
          setForm(f => ({ ...f, nurseId: String(resolved) }));
        }
      } catch (err) {
        if (isMounted) {
          setForm(f => ({ ...f, nurseId: '1' }));
        }
      }
    };

    initDefaultNurseId();
    return () => {
      isMounted = false;
    };
  }, [currentNurseId, currentUser, resolveNurseId]);

  // Fetch live patients from backend
  useEffect(() => {
    let isMounted = true;
    async function loadPatients() {
      try {
        const res = await listPatientsApi({ page: 1, size: 100 });
        const dataObj: any = (res as any)?.data ?? res;
        const items: any[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted && items.length > 0) {
          const mapped = items.map((item: any) => ({
            id: String(item.id),
            dbId: item.id,
            name: `${item.first_name || ''} ${item.last_name || ''}`.trim() || item.name || `Patient #${item.id}`,
            room: item.room || item.ward || 'Ward-A1',
            status: item.status || 'Inpatient',
          }));
          setPatients(mapped);
          setSelectedId(mapped[0]?.id || '');
        }
      } catch (err) {
        console.warn('Failed to fetch patients for vitals:', err);
      }
    }
    loadPatients();
    return () => {
      isMounted = false;
    };
  }, []);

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
        : Array.isArray(rawData)
        ? rawData
        : [];

      const mapped = items.map((r: any, idx: number) => ({
        id: r.id || idx + 1,
        nurseId: r.nurse_id || form.nurseId || '1',
        patientId: r.patient_id || cleanId,
        time: r.recorded_at
          ? new Date(r.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
          : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        heartRate: Number(r.pulse_rate || r.heart_rate || r.heartRate || 0),
        bloodPressure: r.blood_pressure || r.bloodPressure || '',
        oxygenLevel: Number(r.oxygen_saturation || r.oxygen_level || r.oxygenLevel || 0),
        temperature: Number(r.temperature || 0),
        notes: r.notes || '',
        recordedAt: r.recorded_at || r.created_at,
      }));

      setVitalsList(mapped);
    } catch (err: any) {
      console.warn('Backend list patient vitals API note:', err?.message || err);
      setVitalsList([]);
    } finally {
      setLoadingVitals(false);
    }
  }, [form.nurseId]);

  useEffect(() => {
    if (selectedId) {
      fetchVitals(selectedId);
    }
  }, [selectedId, fetchVitals]);

  const patient = patients.find(p => p.id === selectedId) || patients[0];

  const chartData = vitalsList.map(r => ({
    time: r.time,
    'Heart Rate': r.heartRate,
    'SpO2': r.oxygenLevel,
    'Temp (°F)': r.temperature,
  }));

  const handleSave = async () => {
    if (!form.nurseId.trim()) {
      toast.error('Nurse ID is required to record vitals.');
      return;
    }
    const cleanPatientId = Number(String(selectedId).replace(/\D/g, '')) || 1;

    const payload = {
      temperature: Number(form.temperature),
      blood_pressure: form.bloodPressure,
      pulse_rate: Number(form.heartRate),
      oxygen_saturation: Number(form.oxygenLevel),
      recorded_at: new Date().toISOString(),
    };

    const abnormal = checkVitalsAbnormal({
      heartRate: Number(form.heartRate),
      bloodPressure: form.bloodPressure,
      oxygenLevel: Number(form.oxygenLevel),
      temperature: Number(form.temperature),
    });
    setAlerts(abnormal);
    if (abnormal.length > 0) {
      triggerEmergencyAlert(`${patient?.name || 'Patient'}: ${abnormal.join(', ')}`);
    }

    setIsSaving(true);
    try {
      await recordPatientVitalsApi(form.nurseId, cleanPatientId, payload);
      toast.success('Vitals successfully recorded on backend!');
      setForm(f => ({ ...f, temperature: '', bloodPressure: '', heartRate: '', oxygenLevel: '', notes: '' }));
      await fetchVitals(selectedId);
    } catch (err) {
      console.error(err);
      showApiError(err, 'Failed to save vitals to backend.');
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
        subtitle="Record vitals, view historical trends, and receive auto-alerts for abnormal values"
        action={<RefreshButton />}
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <select
          className="rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm text-white font-medium"
          value={selectedId}
          onChange={e => { setSelectedId(e.target.value); setAlerts([]); }}
        >
          {patients.filter(p => p.status !== 'Discharged').map(p => {
            const displayId = p.dbId ? `#${p.dbId}` : (p.id.startsWith('P-') ? p.id : `#${p.id}`);
            return (
              <option key={p.id} value={p.id}>
                {p.name} (Patient ID: {displayId}) — {p.room}
              </option>
            );
          })}
        </select>
      </div>

      {alerts.length > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
          <AlertTriangle size={20} />
          <div>
            <p className="font-semibold text-sm">Abnormal Vitals Detected</p>
            <p className="text-xs">{alerts.join(' • ')} — Emergency alert sent</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard>
          <h4 className="font-bold text-sm text-white mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Activity size={16} /> Record Vitals — {patient?.name}
            </span>
            <span className="text-xs text-cyan-400 font-mono font-semibold bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              Patient ID: #{patient?.dbId || patient?.id}
            </span>
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Patient ID</label>
              <Input
                value={`#${patient?.dbId || patient?.id || ''}`}
                readOnly
                disabled
                className="mt-1 bg-white/5 font-mono text-cyan-400 font-bold border-cyan-500/20"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold flex items-center justify-between">
                <span>Nurse ID</span>
                <span className="text-rose-400 font-semibold text-[9px] lowercase">*required</span>
              </label>
              <Input
                placeholder="e.g. 1 or NUR-101"
                value={form.nurseId}
                onChange={e => setForm(f => ({ ...f, nurseId: e.target.value }))}
                className="mt-1 font-mono text-cyan-400 font-semibold border-cyan-500/20"
                required
              />
            </div>
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Temperature (°F)</label>
              <Input placeholder="98.6" value={form.temperature} onChange={e => setForm(f => ({ ...f, temperature: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Blood Pressure</label>
              <Input placeholder="120/80" value={form.bloodPressure} onChange={e => setForm(f => ({ ...f, bloodPressure: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Pulse Rate (bpm)</label>
              <Input placeholder="72" value={form.heartRate} onChange={e => setForm(f => ({ ...f, heartRate: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Oxygen Level (%)</label>
              <Input placeholder="98" value={form.oxygenLevel} onChange={e => setForm(f => ({ ...f, oxygenLevel: e.target.value }))} className="mt-1" />
            </div>
            <div className="col-span-2">
              <label className="text-[10px] uppercase text-neutral-500 font-bold">Notes (Optional)</label>
              <Input placeholder="Patient resting comfortably..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="mt-1" />
            </div>
          </div>
          <Button 
            className="w-full mt-4 flex items-center justify-center gap-1.5" 
            onClick={handleSave} 
            disabled={!form.nurseId.trim() || !form.heartRate || !form.bloodPressure || !form.temperature || !form.oxygenLevel || isSaving}
          >
            {isSaving && <Loader2 size={14} className="animate-spin" />}
            Save Vitals
          </Button>
        </GlassCard>

        <GlassCard>
          <h4 className="font-bold text-sm text-white mb-4">Historical Vitals Chart</h4>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: '#0b0f19', border: '1px solid rgba(255,255,255,0.1)' }} />
                  <Legend />
                  <Line type="monotone" dataKey="Heart Rate" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="SpO2" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Temp (°F)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-neutral-500 text-sm text-center py-16">No vitals recorded yet for this patient.</p>
            )}
          </div>
        </GlassCard>
      </div>

      <DataTable
        rows={vitalsList}
        columns={[
          { key: 'patientId', header: 'Patient ID', render: () => `#${patient?.dbId || patient?.id}` },
          {
            key: 'nurseId',
            header: 'Nurse Id',
            render: r => {
              const displayId = r.nurseId || form.nurseId || currentNurseId || currentUser?.dbId || currentUser?.id || '1';
              return (
                <span className="font-mono text-cyan-400 font-bold">
                  {String(displayId).startsWith('#') ? displayId : `#${displayId}`}
                </span>
              );
            },
          },
          { key: 'time', header: 'Time', render: r => r.time },
          { key: 'temp', header: 'Temp (°F)', render: r => r.temperature },
          { key: 'bp', header: 'Blood Pressure', render: r => r.bloodPressure },
          { key: 'hr', header: 'Pulse', render: r => `${r.heartRate} bpm` },
          { key: 'spo2', header: 'SpO2', render: r => `${r.oxygenLevel}%` },
          { key: 'notes', header: 'Notes', render: r => r.notes || '-' },
          {
            key: 'status',
            header: 'Status',
            render: r => {
              const abnormal = checkVitalsAbnormal(r);
              return abnormal.length > 0 ? <StatusBadge status="Critical" /> : <StatusBadge status="Completed" />;
            },
          },
        ]}
        emptyText="No vitals history recorded for this patient on the server."
      />
    </ResponsiveLayout>
  );
}
