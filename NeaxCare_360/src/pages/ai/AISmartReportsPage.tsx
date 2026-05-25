import { FileText, Download } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import {
  reportsKpis,
  reportCards,
  departmentReportData,
  aiSummaries,
  reportsActivity,
  reportsRecommendations,
} from '@/data/aiReports';

export function AISmartReportsPage() {
  const exportReport = (id: string) => {
    console.log(`Export report ${id}`);
  };

  return (
    <AIModulePageShell
      title="AI Smart Reports"
      subtitle="Auto-generated hospital analytics and department reports"
      icon={FileText}
      lastUpdated={new Date().toLocaleString()}
      kpis={reportsKpis}
      main={
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reportCards.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm flex justify-between items-start">
                <div>
                  <p className="font-bold text-sm text-slate-900">{r.title}</p>
                  <p className="text-xs text-slate-500 mt-1">{r.type} · {r.pages} pages · {r.generated}</p>
                </div>
                <button type="button" onClick={() => exportReport(r.id)} className="p-2 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100" title="Export">
                  <Download size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Department Analytics</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={departmentReportData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {departmentReportData.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">AI Summaries</h3>
            {aiSummaries.map((s, i) => (
              <p key={i} className="text-xs text-slate-600 p-3 rounded-lg bg-slate-50 border border-slate-100">{s}</p>
            ))}
          </div>
          <AIRecommendationPanel recommendations={reportsRecommendations} />
          <AIActivityFeed items={reportsActivity} />
        </>
      }
    />
  );
}
