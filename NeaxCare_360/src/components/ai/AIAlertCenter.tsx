import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';

export interface AlertItem {
  id: string;
  title: string;
  message: string;
  severity: 'critical' | 'warning' | 'info';
}

const iconMap = { critical: AlertTriangle, warning: AlertCircle, info: Info };
const colorMap = { critical: 'border-red-600 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800/30', warning: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300', info: 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-300' };

export function AIAlertCenter({ alerts, compact }: { alerts: AlertItem[]; compact?: boolean }) {
  const content = (
    <ul className={`space-y-2 ${compact ? '' : 'max-h-64 overflow-y-auto'}`}>
      {alerts.map((a) => {
        const Icon = iconMap[a.severity];
        return (
          <li key={a.id} className={`p-3 rounded-xl border ${colorMap[a.severity]}`}>
            <div className="flex gap-2">
              <Icon size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">{a.title}</p>
                <p className="text-xs opacity-80 mt-0.5">{a.message}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
  if (compact) return content;
  return (
    <GlassCard>
      <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">AI Alert Center</h4>
      {content}
    </GlassCard>
  );
}
