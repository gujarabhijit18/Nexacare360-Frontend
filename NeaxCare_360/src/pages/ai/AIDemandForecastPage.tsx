import { TrendingUp } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  forecastKpis,
  medicineDemand,
  inventoryForecastData,
  appointmentForecastData,
  predictionIndicators,
  forecastRecommendations,
  forecastActivity,
} from '@/data/aiForecast';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIDemandForecastPage() {
  return (
    <AIModulePageShell
      title="AI Demand Forecasting"
      subtitle="Medicine demand, appointment traffic, and inventory analytics"
      icon={TrendingUp}
      lastUpdated={new Date().toLocaleString()}
      kpis={forecastKpis}
      main={
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {medicineDemand.map((m) => (
              <div key={m.item} className="p-4 rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <p className="font-bold text-sm">{m.item}</p>
                <p className="text-2xl font-black text-indigo-600 mt-1">{m.change}</p>
                <p className="text-xs text-neutral-500">Predicted: {m.predicted} units</p>
              </div>
            ))}
          </div>
          <ChartCardShell title="Inventory Demand" subtitle="Stock vs predicted demand" variant="light" isEmpty={inventoryForecastData.length === 0}>
            <BarAnalyticsChart
              data={inventoryForecastData}
              xKey="week"
              bars={[
                { dataKey: 'stock', name: 'Stock', color: '#6366f1' },
                { dataKey: 'demand', name: 'Demand', color: '#f59e0b' },
              ]}
              variant="light"
            />
          </ChartCardShell>
          <ChartCardShell title="Appointment Traffic" subtitle="Scheduled vs completed" variant="light" isEmpty={appointmentForecastData.length === 0}>
            <LineAnalyticsChart
              data={appointmentForecastData}
              xKey="day"
              lines={[
                { dataKey: 'scheduled', name: 'Scheduled', color: '#6366f1' },
                { dataKey: 'completed', name: 'Completed', color: '#10b981' },
              ]}
              variant="light"
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-2">Prediction Indicators</h3>
            {predictionIndicators.map((p) => (
              <div key={p.label} className="flex justify-between p-2 rounded-lg bg-neutral-50 text-sm">
                <span>{p.label}</span>
                <span className="font-bold text-indigo-600">{p.value}</span>
              </div>
            ))}
          </div>
          <AIRecommendationPanel recommendations={forecastRecommendations} />
          <AIActivityFeed items={forecastActivity} />
        </>
      }
    />
  );
}
