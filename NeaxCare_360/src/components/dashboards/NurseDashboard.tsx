import { useState } from 'react';
import { Users, Bell, Heart, ClipboardCheck, Clock, Activity, Pill, FlaskConical, MessageSquare, Calendar } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIHealthMonitor } from '@/components/ai/AIHealthMonitor';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { bedMonitoring } from '@/data/vitals';
import { getPatientNurseStatus } from '@/modules/nurse/data';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const STATUS_COLORS: Record<string, string> = {
  Critical: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
  Stable: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  Discharged: 'bg-neutral-500/10 border-neutral-500/30 text-neutral-400',
};

export function NurseDashboard() {
  const {
    patients,
    triggerEmergencyAlert,
    currentUser,
    notifications,
    nurseTasks,
    nurseMeds,
    doctorInstructions,
  } = useApp();
  const { goTo } = useRoleNav();
  const [selectedId, setSelectedId] = useState(patients[0]?.id || '');
  const patient = patients.find(p => p.id === selectedId) || patients[0];
  const assignedPatients = patients.filter(p => p.status !== 'Discharged');
  const insights = getInsightsForRole('nurse');
  const criticalCount = assignedPatients.filter(p => getPatientNurseStatus(p.status, p.aiRiskLevel) === 'Critical').length;
  const medsDue = nurseMeds.filter(m => !m.administered && !m.missed).length;
  const pendingTasks = nurseTasks.filter(t => t.status === 'Pending').length;
  const unreadAlerts = notifications.filter(n => !n.read && (!n.roleScope || n.roleScope.includes('nurse'))).length;
  const pendingInstructions = doctorInstructions.filter(i => !i.acknowledged).length;

  const alerts = [
    ...(criticalCount > 0 ? [{ id: 'a1', title: 'Critical Patients', message: `${criticalCount} patient(s) require immediate attention`, severity: 'critical' as const }] : []),
    ...(medsDue > 0 ? [{ id: 'a2', title: 'Medication Due', message: `${medsDue} doses due soon`, severity: 'warning' as const }] : []),
    ...(pendingInstructions > 0 ? [{ id: 'a3', title: 'Doctor Instructions', message: `${pendingInstructions} unacknowledged instruction(s)`, severity: 'warning' as const }] : []),
  ];

  const quickLinks = [
    { label: 'Medications', page: 'nurse-medications' as const, icon: Pill },
    { label: 'Tasks', page: 'nurse-tasks' as const, icon: ClipboardCheck },
    { label: 'Lab & Reports', page: 'nurse-lab' as const, icon: FlaskConical },
    { label: 'Communication', page: 'nurse-communication' as const, icon: MessageSquare },
    { label: 'Shifts', page: 'nurse-shifts' as const, icon: Calendar },
  ];

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Nurse Station</h1>
        <Button variant="destructive" size="sm" onClick={() => triggerEmergencyAlert('Code Blue — AI Critical Patient Alert')}>
          Emergency Alert
        </Button>
      </div>

      <BentoGrid>
        <BentoCell><KpiCard title="Assigned Patients" value={`${assignedPatients.length}`} change={`${criticalCount} critical`} icon={Users} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Meds Due" value={`${medsDue}`} change="Next 30 min" icon={ClipboardCheck} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Critical Alerts" value={`${unreadAlerts}`} change="Unread" icon={Bell} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="Pending Tasks" value={`${pendingTasks}`} change={currentUser?.shift?.split('(')[0]?.trim() || 'Day shift'} icon={Heart} color="emerald" /></BentoCell>

        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3 flex items-center gap-2"><Clock size={14} /> Shift Details</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><p className="text-neutral-500">Nurse</p><p className="text-white font-semibold">{currentUser?.name}</p></div>
              <div><p className="text-neutral-500">Shift</p><p className="text-white font-semibold">{currentUser?.shift || 'Day Shift (07:00 AM - 07:00 PM)'}</p></div>
              <div><p className="text-neutral-500">Hospital</p><p className="text-white font-semibold">{currentUser?.hospitalName}</p></div>
              <div><p className="text-neutral-500">Ward</p><p className="text-white font-semibold">ICU & General</p></div>
            </div>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('nurse-shifts')}>View Shift Schedule</Button>
          </GlassCard>
        </BentoCell>

        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Assigned Patients</h4>
            <ul className="space-y-2 max-h-40 overflow-y-auto">
              {assignedPatients.map(p => {
                const status = getPatientNurseStatus(p.status, p.aiRiskLevel);
                return (
                  <li key={p.id} className="flex justify-between items-center p-2 rounded-xl border border-white/5 bg-white/[0.02]">
                    <div>
                      <p className="text-sm font-semibold text-white">{p.name}</p>
                      <p className="text-[10px] text-neutral-500">{p.room} · {p.primaryDoctor}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_COLORS[status]}`}>{status}</span>
                  </li>
                );
              })}
            </ul>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('patients')}>View All Patients</Button>
          </GlassCard>
        </BentoCell>

        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}

        <BentoCell span={2}>
          {patient && (
            <>
              <select className="mb-3 w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm text-white" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
                {assignedPatients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.room}</option>)}
              </select>
              <AIHealthMonitor {...patient.vitals} temperature={patient.vitals.temperature} />
            </>
          )}
        </BentoCell>

        <BentoCell span={2}><AIAlertCenter alerts={alerts} /></BentoCell>

        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Quick Access</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {quickLinks.map(link => (
                <Button key={link.page} variant="secondary" size="sm" className="justify-start" onClick={() => goTo(link.page)}>
                  <link.icon size={14} className="mr-2" />{link.label}
                </Button>
              ))}
            </div>
          </GlassCard>
        </BentoCell>

        <BentoCell span={2}>
          <AIPredictionChart title="Bed Monitoring" data={bedMonitoring.map(b => ({ label: b.ward, actual: b.occupied, predicted: b.total }))} labelKey="label" />
        </BentoCell>
      </BentoGrid>
    </ResponsiveLayout>
  );
}
