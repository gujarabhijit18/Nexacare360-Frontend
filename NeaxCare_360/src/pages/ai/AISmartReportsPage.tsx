import { FileText, Download } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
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
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
              <div key={r.id} className="p-4 rounded-2xl border border-neutral-200 bg-white shadow-sm flex justify-between items-start">
                <div>
                  <p className="font-bold text-sm text-neutral-900">{r.title}</p>
                  <p className="text-xs text-neutral-500 mt-1">{r.type} · {r.pages} pages · {r.generated}</p>
                </div>
                <button type="button" onClick={() => exportReport(r.id)} className="p-2 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100" title="Export">
                  <Download size={16} />
                </button>
              </div>
            ))}
          </div>
          <ChartCardShell title="Department Analytics" subtitle="Report distribution by department" variant="light" isEmpty={departmentReportData.length === 0}>
            <PieAnalyticsChart
              data={departmentReportData.map((e) => ({ name: e.name, value: e.value, color: e.color }))}
              variant="light"
              donut
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">AI Summaries</h3>
            {aiSummaries.map((s, i) => (
              <p key={i} className="text-xs text-neutral-600 p-3 rounded-lg bg-neutral-50 border border-neutral-100">{s}</p>
            ))}
          </div>
          <AIRecommendationPanel recommendations={reportsRecommendations} />
          <AIActivityFeed items={reportsActivity} />
        </>
      }
    />
  );
}
