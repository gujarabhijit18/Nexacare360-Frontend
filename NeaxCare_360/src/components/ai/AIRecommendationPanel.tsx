import { ArrowRight, Sparkles } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import type { AIRecommendation } from '@/data/aiInsights';

export function AIRecommendationPanel({ recommendations }: { recommendations: AIRecommendation[] }) {
  return (
    <GlassCard>
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="text-purple-400" size={18} />
        <h4 className="font-bold text-sm uppercase tracking-wider text-white">AI Recommendations</h4>
      </div>
      <ul className="space-y-3">
        {recommendations.map((r) => (
          <li key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:border-blue-500/30 transition-colors group cursor-pointer">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-white">{r.title}</span>
                <Badge variant={r.priority === 'high' ? 'destructive' : r.priority === 'medium' ? 'warning' : 'secondary'}>{r.priority}</Badge>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{r.action}</p>
            </div>
            <ArrowRight size={16} className="text-slate-500 group-hover:text-cyan-400 transition-colors" />
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
