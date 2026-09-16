import { Clock } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import type { LucideIcon } from 'lucide-react';

export interface ActivityItem {
  id: string;
  title: string;
  time: string;
  icon: LucideIcon;
  type?: 'info' | 'success' | 'warning';
}

export function AIActivityFeed({ items, title = 'Activity Feed' }: { items: ActivityItem[]; title?: string }) {
  return (
    <GlassCard>
      <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">{title}</h4>
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.id} className="flex gap-3">
            <div className="h-9 w-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0">
              <item.icon size={16} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{item.title}</p>
              <p className="text-xs text-neutral-500 flex items-center gap-1 mt-0.5"><Clock size={10} />{item.time}</p>
            </div>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
