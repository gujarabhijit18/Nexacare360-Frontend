import { Sparkles, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/cards/GlassCard';

interface AIInsightCardProps {
  title: string | any;
  description: string | any;
  confidence: number;
  trend?: 'up' | 'down' | 'stable';
}

export function AIInsightCard({ title, description, confidence, trend = 'stable' }: AIInsightCardProps) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;

  const displayTitle = typeof title === 'object' && title !== null
    ? (title.title || title.name || 'Insight')
    : String(title || '');

  const displayDescription = typeof description === 'object' && description !== null
    ? (description.text || description.description || description.summary || description.message || '')
    : String(description || '');

  return (
    <GlassCard glow="purple" className="dark:border-purple-500/20" hover={false}>
      <div className="flex items-start justify-between gap-3">
        <div className="p-2 rounded-lg bg-purple-50 text-[#5B2D6E] dark:bg-purple-500/10 dark:text-purple-400">
          <Sparkles size={18} />
        </div>
        <Badge variant="ai">{confidence}% AI</Badge>
      </div>
      <h4 className="font-bold text-neutral-900 dark:text-white mt-4">{displayTitle}</h4>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{displayDescription}</p>
      <div className="flex items-center gap-2 mt-4 text-xs text-neutral-500">
        <TrendIcon
          size={14}
          className={
            trend === 'up'
              ? 'text-emerald-600 dark:text-emerald-400'
              : trend === 'down'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-neutral-400'
          }
        />
        <span>
          {trend === 'up' ? 'Trending up' : trend === 'down' ? 'Attention needed' : 'Stable'}
        </span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-neutral-100 dark:bg-white/10 overflow-hidden">
        <div
          className="h-full bg-[#5B2D6E] dark:bg-gradient-to-r dark:from-purple-500 dark:to-cyan-500 rounded-full"
          style={{ width: `${confidence}%` }}
        />
      </div>
    </GlassCard>
  );
}

