import { Users, Clock, Calendar, Phone } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIChatWidget } from '@/components/ai/AIChatWidget';
import { GlassCard } from '@/components/cards/GlassCard';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { queuePatients } from '@/data/appointments';

export function ReceptionDashboard() {
  const { appointments } = useApp();
  const insights = getInsightsForRole('reception');
  const tokens = queuePatients.map((q) => ({
    token: q.queueNo,
    patient: q.patientName,
    doctor: q.doctor,
    wait: q.waitTime,
    status: q.status,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Reception Desk</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="Queue Length" value="18" change="Avg wait 22 min" icon={Users} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Tokens Today" value="45" change="AI optimized" icon={Clock} color="cyan" /></BentoCell>
        <BentoCell><KpiCard title="Check-ins" value="32" change="12 pending" icon={Calendar} color="emerald" /></BentoCell>
        <BentoCell><KpiCard title="Appointments" value={`${appointments.length}`} change="Today" icon={Phone} color="purple" /></BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={4}>
          <AISmartTable title="Smart Queue Board" columns={[
            { key: 'token', label: 'Token' },
            { key: 'patient', label: 'Patient' },
            { key: 'doctor', label: 'Doctor' },
            { key: 'wait', label: 'Wait' },
            { key: 'status', label: 'Status' },
          ]} data={tokens} />
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">AI Appointment Assistant</h4>
            <p className="text-xs text-slate-400 mb-3">Optimizer suggests 2 doctors for peak 12PM slot</p>
            <AIChatWidget compact />
          </GlassCard>
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">Voice Reminder</h4>
            <p className="text-xs text-slate-400">3 calls scheduled — demo UI</p>
            <p className="text-cyan-400 text-sm mt-2">Eleanor Vance — 2:00 PM</p>
          </GlassCard>
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">WhatsApp Auto Reply</h4>
            <p className="text-xs text-emerald-400">Active — 12 auto-replies today</p>
          </GlassCard>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
