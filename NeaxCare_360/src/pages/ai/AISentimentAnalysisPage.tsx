import { Smile } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  sentimentKpis,
  sentimentDistribution,
  satisfactionCards,
  complaintAnalytics,
  sentimentRecommendations,
  sentimentActivity,
} from '@/data/aiSentiment';

export function AISentimentAnalysisPage() {
  return (
    <AIModulePageShell
      title="AI Sentiment Analysis"
      subtitle="Patient sentiment tracking and satisfaction monitoring"
      icon={Smile}
      lastUpdated={new Date().toLocaleString()}
      kpis={sentimentKpis}
      main={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Sentiment Distribution</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={sentimentDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {sentimentDistribution.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {satisfactionCards.map((s) => (
              <div key={s.department} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm text-center">
                <p className="text-[10px] uppercase font-bold text-slate-500">{s.department}</p>
                <p className="text-3xl font-black text-emerald-600 mt-1">{s.score}</p>
                <p className="text-xs text-slate-500 capitalize">{s.trend}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Complaint Analytics</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b">
                  <th className="pb-2">Topic</th>
                  <th className="pb-2">Count</th>
                  <th className="pb-2">Sentiment</th>
                </tr>
              </thead>
              <tbody>
                {complaintAnalytics.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100">
                    <td className="py-3 font-medium">{c.topic}</td>
                    <td className="py-3">{c.count}</td>
                    <td className="py-3 capitalize">{c.sentiment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      sidebar={
        <>
          <AIRecommendationPanel recommendations={sentimentRecommendations} />
          <AIActivityFeed items={sentimentActivity} />
        </>
      }
    />
  );
}
