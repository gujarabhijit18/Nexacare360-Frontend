import { FlaskConical, AlertTriangle, Clock, FileText } from 'lucide-react';
import { useState } from 'react';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIReportWidget } from '@/components/ai/AIReportWidget';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { demoLabReports, demoTestOrders } from '@/data/labReports';

export function LabDashboard() {
  const [scanned, setScanned] = useState(false);
  const insights = getInsightsForRole('lab');
  const critical = demoLabReports.filter(r => r.critical);
  const alerts = critical.map(r => ({
    id: r.id,
    title: r.testType,
    message: `${r.patientName}: ${r.result || 'Pending'}`,
    severity: 'critical' as const,
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Laboratory AI Hub</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="Pending Tests" value="8" change="3 STAT" icon={Clock} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Critical" value={`${critical.length}`} change="Immediate review" icon={AlertTriangle} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="Completed Today" value="24" change="AI OCR enabled" icon={FlaskConical} color="cyan" /></BentoCell>
        <BentoCell><KpiCard title="Reports Shared" value="18" change="Auto-distributed" icon={FileText} color="blue" /></BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={2}>
          <AIReportWidget title="AI OCR Scanner" summary={scanned ? 'Report digitized — Troponin I: 2.8 ng/mL flagged critical' : 'Upload lab slip or handwritten order'} confidence={scanned ? 97 : 0} showOcr onScan={() => setScanned(true)} />
        </BentoCell>
        <BentoCell span={2}><AIAlertCenter alerts={alerts} /></BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="Test Processing Tracker" columns={[
            { key: 'patientName', label: 'Patient' },
            { key: 'testType', label: 'Test' },
            { key: 'priority', label: 'Priority' },
            { key: 'eta', label: 'ETA' },
          ]} data={demoTestOrders} />
        </BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="All Lab Reports" columns={[
            { key: 'patientName', label: 'Patient' },
            { key: 'testType', label: 'Test' },
            { key: 'status', label: 'Status' },
          ]} data={demoLabReports} aiBadgeKey="critical" />
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Sample Collection Pipeline</h4>
            <div className="flex gap-2 flex-wrap">
              {['Ordered', 'Collected', 'Processing', 'Review', 'Released'].map((s, i) => (
                <div key={s} className={`flex-1 min-w-[80px] p-3 rounded-xl text-center border ${i <= 2 ? 'border-cyan-500/40 bg-cyan-500/10' : 'border-white/5 opacity-50'}`}>
                  <p className="text-[10px] text-slate-400">{s}</p>
                  <p className="text-lg font-bold text-white">{i === 2 ? '3' : i < 2 ? '5' : '—'}</p>
                </div>
              ))}
            </div>
            <Button className="mt-4" size="sm">Generate AI Summary Report</Button>
          </GlassCard>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
