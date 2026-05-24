import { useState } from 'react';
import { Calendar, FileText, Users, Activity } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIHealthMonitor } from '@/components/ai/AIHealthMonitor';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIReportWidget } from '@/components/ai/AIReportWidget';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { demoLabReports } from '@/data/labReports';
import { ocrMockResult } from '@/data/prescriptions';

export function DoctorDashboard() {
  const { appointments, patients, updateAppointmentStatus } = useApp();
  const [ocrDone, setOcrDone] = useState(false);
  const docAppts = appointments.filter(a => a.doctorName.includes('Alexander') || a.doctorName.includes('Ross'));
  const today = docAppts.filter(a => a.status !== 'Completed' && a.status !== 'Cancelled');
  const p = patients[0];
  const insights = getInsightsForRole('doctor');
  const recs = getRecommendationsForRole('doctor');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Doctor Workspace</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="Today's Patients" value={`${today.length}`} change={`${docAppts.filter(a => a.status === 'Completed').length} completed`} icon={Calendar} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Upcoming" value={`${docAppts.length}`} change="This week" icon={Users} color="cyan" /></BentoCell>
        <BentoCell><KpiCard title="Lab Pending" value="2" change="1 critical" icon={Activity} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="Prescriptions" value="8" change="3 AI digitized" icon={FileText} color="purple" /></BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={2}>
          {p && <AIHealthMonitor heartRate={p.vitals.heartRate} bloodPressure={p.vitals.bloodPressure} oxygenLevel={p.vitals.oxygenLevel} temperature={p.vitals.temperature} />}
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4">Today's Appointments</h4>
            <ul className="space-y-2 max-h-48 overflow-y-auto">
              {docAppts.slice(0, 5).map(a => (
                <li key={a.id} className="flex justify-between items-center p-3 rounded-xl bg-white/[0.03] border border-white/5">
                  <div>
                    <p className="font-semibold text-sm text-white">{a.patientName}</p>
                    <p className="text-xs text-slate-400">{a.time} — {a.type}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => updateAppointmentStatus(a.id, 'Completed')}>Complete</Button>
                </li>
              ))}
            </ul>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <AIReportWidget title="Prescription OCR Scanner" summary={ocrDone ? `Digitized: ${ocrMockResult.medications.join(', ')}` : 'Upload handwritten prescription for AI digitization'} confidence={ocrMockResult.confidence} showOcr onScan={() => setOcrDone(true)} />
        </BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="Lab Reports" columns={[
            { key: 'patientName', label: 'Patient' },
            { key: 'testType', label: 'Test' },
            { key: 'status', label: 'Status' },
          ]} data={demoLabReports} aiBadgeKey="critical" />
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">New Prescription</h4>
            <form className="grid grid-cols-2 gap-2" onSubmit={e => e.preventDefault()}>
              <Input placeholder="Medication" />
              <Input placeholder="Dosage" />
              <Button className="col-span-2" size="sm">AI Digitize & Save</Button>
            </form>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}><AIRecommendationPanel recommendations={recs} /></BentoCell>
      </BentoGrid>
    </div>
  );
}
