import { BedDouble } from 'lucide-react';
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  bedsKpis,
  bedWards,
  bedCards,
  icuChartData,
  heatmapLevels,
  bedsRecommendations,
  bedsActivity,
} from '@/data/aiBeds';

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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Occupancy Heatmap</h3>
            <div className="grid grid-cols-6 gap-2">
              {heatmapLevels.map((level, i) => (
                <div key={i} className={`aspect-square rounded-lg ${levelColors[level]} flex items-center justify-center text-[10px] font-bold text-slate-700`}>
                  {i + 1}
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bedCards.map((b) => (
              <div key={b.id} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <p className="font-bold text-sm">{b.room}</p>
                <p className="text-xs text-slate-500">{b.patient}</p>
                <span className={`inline-block mt-2 px-2 py-0.5 rounded text-xs font-bold ${b.status === 'Available' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>
                  {b.status}
                </span>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">ICU Forecast</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={icuChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Line type="monotone" dataKey="predicted" stroke="#6366f1" strokeWidth={2} />
                  <Line type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2} strokeDasharray="4 4" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-2">Ward Availability</h3>
            {bedWards.map((w) => (
              <div key={w.ward} className="flex justify-between items-center p-2 rounded-lg bg-slate-50">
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
