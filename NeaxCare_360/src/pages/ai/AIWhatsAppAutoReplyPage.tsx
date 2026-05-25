import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  whatsappKpis,
  chatPreviews,
  messageTemplates,
  deliveryAnalytics,
  whatsappRecommendations,
  whatsappActivity,
} from '@/data/aiWhatsapp';

export function AIWhatsAppAutoReplyPage() {
  const [autoReply, setAutoReply] = useState(true);
  const [selected, setSelected] = useState(chatPreviews[0]);

  return (
    <AIModulePageShell
      title="AI WhatsApp Auto Reply"
      subtitle="Automated patient messaging and delivery analytics"
      icon={MessageCircle}
      lastUpdated={new Date().toLocaleString()}
      kpis={whatsappKpis}
      main={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Chat Preview</h3>
            <div className="flex gap-2 mb-4 overflow-x-auto">
              {chatPreviews.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${selected.id === c.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  {c.patient}
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-[#e5ddd5] p-4 min-h-[200px]">
              <div className="max-w-[85%] ml-auto bg-[#dcf8c6] rounded-lg p-3 shadow-sm text-sm text-slate-800">
                {selected.lastMessage}
              </div>
              <p className="text-[10px] text-slate-500 mt-2 text-right">{selected.time}</p>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Message Templates</h3>
            <div className="space-y-2">
              {messageTemplates.map((t) => (
                <div key={t.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50">
                  <p className="font-bold text-xs text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-600 mt-1">{t.preview}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Delivery Analytics</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deliveryAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="sent" fill="#25D366" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="read" fill="#128C7E" radius={[4, 4, 0, 0]} opacity={0.8} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Auto-Reply Settings</h3>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm font-medium text-slate-700">Enable auto-reply</span>
              <input type="checkbox" checked={autoReply} onChange={(e) => setAutoReply(e.target.checked)} className="rounded" />
            </label>
            <p className="text-xs text-slate-500 mt-3">AI responds to common queries within 1.2s average.</p>
          </div>
          <AIRecommendationPanel recommendations={whatsappRecommendations} />
          <AIActivityFeed items={whatsappActivity} />
        </>
      }
    />
  );
}
