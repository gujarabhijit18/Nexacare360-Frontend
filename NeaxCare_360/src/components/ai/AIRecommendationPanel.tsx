import { ArrowRight, Sparkles } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import type { AIRecommendation } from '@/data/aiInsights';

export function AIRecommendationPanel({ recommendations }: { recommendations: AIRecommendation[] }) {
  return (
    <GlassCard>
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="text-purple-600 dark:text-purple-400" size={18} />
        <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-white">AI Recommendations</h4>
      </div>
      <ul className="space-y-3">
        {recommendations.map((r) => (
          <li
            key={r.id}
            className="flex items-center justify-between p-3.5 rounded-xl bg-neutral-50/80 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/5 hover:border-blue-200 dark:hover:border-blue-500/30 transition-colors group cursor-pointer"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-neutral-900 dark:text-white">{r.title}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  r.priority === 'high'
                    ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30'
                    : r.priority === 'medium'
                    ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30'
                    : 'bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-white/5 dark:text-neutral-300 dark:border-white/10'
                }`}>
                  {r.priority}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{r.action}</p>
            </div>
            <ArrowRight size={16} className="text-neutral-400 group-hover:text-cyan-500 dark:text-neutral-500 dark:group-hover:text-cyan-400 transition-colors" />
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}

