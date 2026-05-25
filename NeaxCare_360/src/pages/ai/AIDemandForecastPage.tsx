import { TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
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
              <div key={m.item} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <p className="font-bold text-sm">{m.item}</p>
                <p className="text-2xl font-black text-indigo-600 mt-1">{m.change}</p>
                <p className="text-xs text-slate-500">Predicted: {m.predicted} units</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Inventory Demand</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={inventoryForecastData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="stock" fill="#6366f1" />
                  <Bar dataKey="demand" fill="#f59e0b" opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Appointment Traffic</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={appointmentForecastData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Line type="monotone" dataKey="scheduled" stroke="#6366f1" strokeWidth={2} />
                  <Line type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-2">Prediction Indicators</h3>
            {predictionIndicators.map((p) => (
              <div key={p.label} className="flex justify-between p-2 rounded-lg bg-slate-50 text-sm">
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
