import { useState } from 'react';
import { HelpCircle, Send } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { faqKpis, suggestedQuestions, queryAnalytics, faqActivity, faqCannedResponses } from '@/data/aiFaq';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIFAQSupportBotPage() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    { role: 'assistant', text: faqCannedResponses[0].text },
  ]);
  const [input, setInput] = useState('');

  const send = (text?: string) => {
    const msg = (text || input).trim();
    if (!msg) return;
    setMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setInput('');
    setTimeout(() => {
      const reply = faqCannedResponses[Math.floor(Math.random() * faqCannedResponses.length)].text;
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    }, 800);
  };

  return (
    <AIModulePageShell
      title="AI FAQ Support Bot"
      subtitle="Intelligent FAQ assistant and query analytics"
      icon={HelpCircle}
      lastUpdated={new Date().toLocaleString()}
      kpis={faqKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm flex flex-col min-h-[320px]">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">FAQ Chat</h3>
            <div className="flex-1 space-y-3 overflow-y-auto max-h-64 mb-4">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] px-3 py-2 rounded-xl text-sm ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-neutral-100 text-neutral-800 border border-neutral-200'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder="Ask a question..."
                className="flex-1 border border-neutral-200 rounded-xl px-3 py-2 text-sm"
              />
              <button type="button" onClick={() => send()} className="p-2 rounded-xl bg-indigo-600 text-white">
                <Send size={16} />
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">Suggested Questions</h3>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-100 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Query Analytics</h3>
            <ul className="space-y-2">
              {queryAnalytics.map((q) => (
                <li key={q.topic} className="flex justify-between text-sm">
                  <span className="text-neutral-700">{q.topic}</span>
                  <span className="font-bold text-indigo-600">{q.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
          <AIActivityFeed items={faqActivity} />
        </>
      }
    />
  );
}
