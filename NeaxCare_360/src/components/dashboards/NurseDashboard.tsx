import { useState } from 'react';
import { Users, Bell, Heart, ClipboardCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIHealthMonitor } from '@/components/ai/AIHealthMonitor';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIChatWidget } from '@/components/ai/AIChatWidget';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { bedMonitoring } from '@/data/vitals';
import { shiftAnalytics } from '@/data/staff';

export function NurseDashboard() {
  const { patients, triggerEmergencyAlert } = useApp();
  const [selectedId, setSelectedId] = useState(patients[0]?.id || '');
  const patient = patients.find(p => p.id === selectedId) || patients[0];
  const [meds, setMeds] = useState([
    { id: '1', name: 'Eleanor Vance', med: 'Metoprolol 25mg', time: '18:00', done: false },
    { id: '2', name: 'Arthur Dent', med: 'Saline IV', time: '18:30', done: false },
  ]);
  const insights = getInsightsForRole('nurse');
  const alerts = [
    { id: '1', title: 'Critical SpO2', message: 'Eleanor Vance — ICU-B3', severity: 'critical' as const },
    { id: '2', title: 'Medication Due', message: '4 doses in 30 min', severity: 'warning' as const },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Nurse Station</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="Assigned Patients" value="8" change="2 ICU" icon={Users} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Meds Due" value="4" change="Next 30 min" icon={ClipboardCheck} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Critical Alerts" value="2" change="AI monitored" icon={Bell} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="Shift Coverage" value="98%" change="Day shift" icon={Heart} color="emerald" /></BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={2}>
          {patient && (
            <>
              <select className="mb-3 w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <AIHealthMonitor {...patient.vitals} temperature={patient.vitals.temperature} />
            </>
          )}
        </BentoCell>
        <BentoCell span={2}><AIAlertCenter alerts={alerts} /></BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Medication Schedule</h4>
            <ul className="space-y-2">
              {meds.map(m => (
                <li key={m.id} className="flex justify-between items-center p-3 rounded-xl border border-white/5">
                  <div>
                    <p className="text-sm font-semibold text-white">{m.name}</p>
                    <p className="text-xs text-slate-400">{m.med} — {m.time}</p>
                  </div>
                  <Button size="sm" variant={m.done ? 'secondary' : 'default'} onClick={() => setMeds(prev => prev.map(x => x.id === m.id ? { ...x, done: !x.done } : x))}>{m.done ? 'Done' : 'Give'}</Button>
                </li>
              ))}
            </ul>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <AIPredictionChart title="Bed Monitoring" data={bedMonitoring.map(b => ({ label: b.ward, actual: b.occupied, predicted: b.total }))} labelKey="label" />
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">Update Vitals</h4>
            <Input placeholder="Heart rate" className="mb-2" />
            <Button size="sm" className="w-full">Save Vitals</Button>
          </GlassCard>
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <Button variant="destructive" className="w-full" onClick={() => triggerEmergencyAlert('Code Blue — AI Critical Patient Alert')}>Emergency Alert</Button>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">AI FAQ Support</h4>
            <AIChatWidget compact />
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <AIPredictionChart title="Shift Analytics" data={shiftAnalytics.map(s => ({ label: s.shift, actual: s.staff, predicted: s.coverage }))} labelKey="label" />
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
