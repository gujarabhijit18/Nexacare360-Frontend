import { useState, useEffect } from 'react';
import { AlertTriangle, Activity, Loader2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { PageHeader } from '@/components/layout/PageHeader';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { type VitalsReading } from '@/data/vitals';
import { checkVitalsAbnormal } from '../data';
import { DataTable } from '@/modules/pharmacy/components/DataTable';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function NurseVitalsPage() {
  const { patients, triggerEmergencyAlert, vitalsReadings, addVitalsReading } = useApp();
  const [selectedId, setSelectedId] = useState(patients[0]?.id || '');
  const [form, setForm] = useState({ temperature: '', bloodPressure: '', heartRate: '', oxygenLevel: '' });
  const [alerts, setAlerts] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const patient = patients.find(p => p.id === selectedId) || patients[0];
  const chartData = (vitalsReadings[selectedId] || []).map(r => ({
    time: r.time,
    'Heart Rate': r.heartRate,
    'SpO2': r.oxygenLevel,
    'Temp (°F)': r.temperature,
  }));

  const handleSave = async () => {
    const reading: VitalsReading = {
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      heartRate: Number(form.heartRate),
      bloodPressure: form.bloodPressure,
      oxygenLevel: Number(form.oxygenLevel),
      temperature: Number(form.temperature),
    };
    const abnormal = checkVitalsAbnormal(reading);
    setAlerts(abnormal);
    if (abnormal.length > 0) {
      triggerEmergencyAlert(`${patient?.name}: ${abnormal.join(', ')}`);
    }
    
    setIsSaving(true);
    try {
      await addVitalsReading(selectedId, reading);
      setToast({ message: 'Vitals successfully recorded on backend!', type: 'success' });
      setForm({ temperature: '', bloodPressure: '', heartRate: '', oxygenLevel: '' });
    } catch (err) {
      console.error(err);
      setToast({ message: 'Failed to save vitals to backend. Saved locally.', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader title="Vitals Monitoring" subtitle="Record vitals, view historical trends, and receive auto-alerts for abnormal values" />

      <div className="flex flex-col sm:flex-row gap-3">
        <select
          className="rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm text-white"
          value={selectedId}
          onChange={e => { setSelectedId(e.target.value); setAlerts([]); }}
        >
          {patients.filter(p => p.status !== 'Discharged').map(p => (
            <option key={p.id} value={p.id}>{p.name} — {p.room}</option>
          ))}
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
          <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
            <Activity size={16} /> Record Vitals — {patient?.name}
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase text-slate-500 font-bold">Temperature (°F)</label>
              <Input placeholder="98.6" value={form.temperature} onChange={e => setForm(f => ({ ...f, temperature: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-500 font-bold">Blood Pressure</label>
              <Input placeholder="120/80" value={form.bloodPressure} onChange={e => setForm(f => ({ ...f, bloodPressure: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-500 font-bold">Pulse Rate (bpm)</label>
              <Input placeholder="72" value={form.heartRate} onChange={e => setForm(f => ({ ...f, heartRate: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] uppercase text-slate-500 font-bold">Oxygen Level (%)</label>
              <Input placeholder="98" value={form.oxygenLevel} onChange={e => setForm(f => ({ ...f, oxygenLevel: e.target.value }))} className="mt-1" />
            </div>
          </div>
          <Button 
            className="w-full mt-4 flex items-center justify-center gap-1.5" 
            onClick={handleSave} 
            disabled={!form.heartRate || !form.bloodPressure || isSaving}
          >
            {isSaving && <Loader2 size={14} className="animate-spin" />}
            Save Vitals
          </Button>
        </GlassCard>

        <GlassCard>
          <h4 className="font-bold text-sm text-white mb-4">Historical Vitals Chart</h4>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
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
              <p className="text-slate-500 text-sm text-center py-16">No vitals recorded yet for this patient.</p>
            )}
          </div>
        </GlassCard>
      </div>

      <DataTable
        rows={vitalsReadings[selectedId] || []}
        columns={[
          { key: 'time', header: 'Time', render: r => r.time },
          { key: 'temp', header: 'Temp (°F)', render: r => r.temperature },
          { key: 'bp', header: 'Blood Pressure', render: r => r.bloodPressure },
          { key: 'hr', header: 'Pulse', render: r => `${r.heartRate} bpm` },
          { key: 'spo2', header: 'SpO2', render: r => `${r.oxygenLevel}%` },
          {
            key: 'status',
            header: 'Status',
            render: r => {
              const abnormal = checkVitalsAbnormal(r);
              return abnormal.length > 0 ? <StatusBadge status="Critical" /> : <StatusBadge status="Completed" />;
            },
          },
        ]}
        emptyText="No vitals history for this patient."
      />

      {toast && (
        <div className={`fixed bottom-6 right-6 z-[60] px-4 py-3 rounded-xl shadow-lg text-sm font-medium border ${
          toast.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-rose-50 text-rose-800 border-rose-200'
        }`}>
          {toast.message}
        </div>
      )}
    </ResponsiveLayout>
  );
}
