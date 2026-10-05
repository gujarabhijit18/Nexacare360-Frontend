import { BedDouble } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { ICUDeviceList } from '@/components/icu-devices/ICUDeviceList';
import {
  bedsKpis,
  bedWards,
  bedCards,
  icuChartData,
  heatmapLevels,
  bedsRecommendations,
  bedsActivity,
} from '@/data/aiBeds';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const levelColors: Record<string, string> = {
  low: 'bg-emerald-200',
  medium: 'bg-amber-200',
  high: 'bg-orange-300',
  critical: 'bg-rose-400',
};

export function AIBedOccupancyPage() {
  return (
    <AIModulePageShell
      title="AI Bed Occupancy Prediction"
      subtitle="Bed prediction analytics and ICU occupancy tracking"
      icon={BedDouble}
      lastUpdated={new Date().toLocaleString()}
      kpis={bedsKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Occupancy Heatmap</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {heatmapLevels.map((level, i) => (
                <div key={i} className={`aspect-square rounded-lg ${levelColors[level]} flex items-center justify-center text-[10px] font-bold text-neutral-700`}>
                  {i + 1}
                </div>
              ))}
            </div>
          </div>

          <ICUDeviceList />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bedCards.map((b) => (
              <div key={b.id} className="p-4 rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <p className="font-bold text-sm">{b.room}</p>
                <p className="text-xs text-neutral-500">{b.patient}</p>
                <span className={`inline-block mt-2 px-2 py-0.5 rounded text-xs font-bold ${b.status === 'Available' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>
                  {b.status}
                </span>
              </div>
            ))}
          </div>
          <ChartCardShell title="ICU Forecast" subtitle="Predicted vs actual occupancy" variant="light" isEmpty={icuChartData.length === 0}>
            <LineAnalyticsChart
              data={icuChartData}
              xKey="day"
              lines={[
                { dataKey: 'predicted', name: 'Predicted', color: '#6366f1' },
                { dataKey: 'actual', name: 'Actual', color: '#10b981', strokeDasharray: '4 4' },
              ]}
              variant="light"
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-2">Ward Availability</h3>
            {bedWards.map((w) => (
              <div key={w.ward} className="flex justify-between items-center p-2 rounded-lg bg-neutral-50">
                <span className="text-xs font-semibold">{w.ward}</span>
                <span className="text-xs font-bold">{w.occupied}/{w.total}</span>
              </div>
            ))}
          </div>
          <AIRecommendationPanel recommendations={bedsRecommendations} />
          <AIActivityFeed items={bedsActivity} />
        </>
      }
    />
  );
}
