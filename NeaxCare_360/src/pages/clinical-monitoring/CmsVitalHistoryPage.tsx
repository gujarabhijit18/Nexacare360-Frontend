import { useState } from 'react';
import { History } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { cmsPatients, vitalHistoryDaily, vitalHistoryWeekly, vitalHistoryKpis } from '@/data/cms';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


type TrendRange = 'daily' | 'weekly' | 'monthly';

export function CmsVitalHistoryPage() {
  const [selectedPatientId, setSelectedPatientId] = useState(cmsPatients[0]?.id ?? '');
  const [range, setRange] = useState<TrendRange>('daily');

  const selected = cmsPatients.find((p) => p.id === selectedPatientId) ?? cmsPatients[0];

  return (
    <AIModulePageShell
      title="Vital History"
      subtitle="Historical patient vital records — daily, weekly, and monthly trends"
      icon={History}
      statusLabel="Records Synced"
      lastUpdated={new Date().toLocaleString()}
      kpis={vitalHistoryKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Patient History</h3>
              <select
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm bg-white"
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
              >
                {cmsPatients.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {p.bedNumber}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 mb-4">
              {(['daily', 'weekly', 'monthly'] as TrendRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
                    range === r
                      ? 'bg-[#5B2D6E] text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {selected && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs mb-4">
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                  <p className="text-neutral-500 font-semibold">Admission</p>
                  <p className="font-bold text-neutral-900 mt-1">{selected.admissionDate}</p>
                </div>
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                  <p className="text-neutral-500 font-semibold">Ward / Bed</p>
                  <p className="font-bold text-neutral-900 mt-1">{selected.ward} · {selected.bedNumber}</p>
                </div>
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-100">
                  <p className="text-neutral-500 font-semibold">Doctor</p>
                  <p className="font-bold text-neutral-900 mt-1">{selected.primaryDoctor}</p>
                </div>
              </div>
            )}
          </div>

          <ChartCardShell title="Heart Rate & SpO₂ Trends" subtitle={`${range} view — ${selected?.name}`} variant="light">
            {range === 'daily' ? (
              <LineAnalyticsChart
                data={vitalHistoryDaily}
                xKey="time"
                lines={[
                  { dataKey: 'heartRate', name: 'Heart Rate', color: '#e11d48' },
                  { dataKey: 'spo2', name: 'SpO₂', color: '#0891b2' },
                ]}
                variant="light"
              />
            ) : (
              <BarAnalyticsChart
                data={vitalHistoryWeekly}
                xKey="day"
                bars={[
                  { dataKey: 'avgHr', name: 'Avg HR', color: '#e11d48' },
                  { dataKey: 'avgSpo2', name: 'Avg SpO₂', color: '#0891b2' },
                ]}
                variant="light"
              />
            )}
          </ChartCardShell>

          <ChartCardShell title="Blood Pressure Comparison" subtitle="Systolic vs diastolic — daily" variant="light">
            <LineAnalyticsChart
              data={vitalHistoryDaily}
              xKey="time"
              lines={[
                { dataKey: 'systolicBp', name: 'Systolic', color: '#7c3aed' },
                { dataKey: 'diastolicBp', name: 'Diastolic', color: '#6366f1' },
              ]}
              variant="light"
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">Vital Comparison</h3>
          <p className="text-xs text-neutral-500 mb-3">Current vs 24h ago</p>
          {selected && (
            <div className="space-y-2 text-xs">
              {[
                { label: 'Heart Rate', current: selected.vitals.heartRate, prior: vitalHistoryDaily[0].heartRate, unit: 'bpm' },
                { label: 'SpO₂', current: selected.vitals.spo2, prior: vitalHistoryDaily[0].spo2, unit: '%' },
                { label: 'Temperature', current: selected.vitals.temperature, prior: vitalHistoryDaily[0].temperature, unit: '°C' },
              ].map((row) => {
                const diff = row.current - row.prior;
                return (
                  <ResponsiveLayout
                    className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6 flex justify-between items-center p-2 rounded-lg bg-neutral-50"
                    fullWidth
                    padding="none"
                  >
                    <span className="font-semibold text-neutral-700">{row.label}</span>
                    <span className={`font-bold ${diff > 0 ? 'text-rose-600' : diff < 0 ? 'text-emerald-600' : 'text-neutral-600'}`}>
                      {diff > 0 ? '+' : ''}{diff} {row.unit}
                    </span>
                  </ResponsiveLayout>
                );
              })}
            </div>
          )}
        </div>
      }
    />
  );
}
