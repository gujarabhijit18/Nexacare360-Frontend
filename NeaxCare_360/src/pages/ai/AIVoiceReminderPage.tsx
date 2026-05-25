import { useEffect, useState } from 'react';
import { Phone, Play, RotateCcw } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  voiceKpis,
  liveCalls,
  callQueue,
  callAnalytics,
  voiceRecommendations,
  voiceActivity,
  voiceNotifications,
} from '@/data/aiVoice';

export function AIVoiceReminderPage() {
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(15).fill(8));
  const [queue, setQueue] = useState(callQueue);

  useEffect(() => {
    const timer = setInterval(() => {
      setWaveformBars((prev) => prev.map(() => Math.floor(Math.random() * 40) + 5));
    }, 120);
    return () => clearInterval(timer);
  }, []);

  const retry = (id: string) => {
    setQueue((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'Processing', retries: r.retries + 1 } : r))
    );
  };

  return (
    <AIModulePageShell
      title="AI Voice Call Reminder"
      subtitle="Appointment reminder calls, retry queue, and call analytics"
      icon={Phone}
      lastUpdated={new Date().toLocaleString()}
      quickActionLabel="Start Campaign"
      onQuickAction={() => {}}
      kpis={voiceKpis}
      main={
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {liveCalls.map((call) => (
              <div key={call.id} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-sm">{call.patientName}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${call.status === 'Connected' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'}`}>
                    {call.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{call.phone}</p>
                {call.status === 'Connected' && (
                  <div className="flex items-end gap-0.5 h-8 mt-3">
                    {waveformBars.map((h, i) => (
                      <div key={i} className="w-1 bg-indigo-500 rounded-full transition-all" style={{ height: `${h}%` }} />
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-slate-400 mt-2 font-mono">{call.duration}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Call Analytics</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={callAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Area type="monotone" dataKey="completed" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="failed" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Retry Queue</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b">
                  <th className="pb-2">Patient</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Time</th>
                  <th className="pb-2">Retries</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {queue.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100">
                    <td className="py-3 font-medium">{r.patientName}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${r.status === 'Failed' ? 'bg-rose-50 text-rose-700' : r.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-700'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-500">{r.time}</td>
                    <td className="py-3">{r.retries}</td>
                    <td className="py-3">
                      {r.status === 'Failed' && (
                        <button type="button" onClick={() => retry(r.id)} className="p-1 rounded bg-rose-50 text-rose-700 hover:bg-rose-100" title="Retry">
                          <RotateCcw size={14} />
                        </button>
                      )}
                      {r.status === 'Pending' && (
                        <button type="button" className="p-1 rounded bg-indigo-50 text-indigo-700" title="Dispatch">
                          <Play size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-2">Notifications</h3>
            {voiceNotifications.map((n) => (
              <p key={n.id} className="text-xs text-slate-600 p-2 rounded-lg bg-slate-50 border border-slate-100">
                {n.text} <span className="text-slate-400 block mt-1">{n.time}</span>
              </p>
            ))}
          </div>
          <AIRecommendationPanel recommendations={voiceRecommendations} />
          <AIActivityFeed items={voiceActivity} />
        </>
      }
    />
  );
}
