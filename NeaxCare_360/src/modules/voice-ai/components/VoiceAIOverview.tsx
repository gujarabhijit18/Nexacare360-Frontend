import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  CheckCircle2,
  Languages,
  Phone,
  PhoneCall,
  Radio,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { VoiceAiOverviewStats } from '../types';

interface OverviewCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  statusDot?: 'success' | 'warning' | 'danger';
}

interface VoiceAIOverviewProps {
  stats: VoiceAiOverviewStats;
}

export function VoiceAIOverview({ stats }: VoiceAIOverviewProps) {
  const cards: OverviewCard[] = [
    {
      label: 'AI Status',
      value: stats.aiStatus,
      hint: stats.aiStatus === 'Active' ? 'Assistant online' : 'Assistant paused',
      icon: Radio,
      statusDot: stats.aiStatus === 'Active' ? 'success' : 'warning',
    },
    {
      label: 'Provider',
      value: stats.provider,
      hint: 'Telephony provider',
      icon: PhoneCall,
    },
    {
      label: 'Default Language',
      value: stats.defaultLanguage,
      hint: 'Caller preferred language',
      icon: Languages,
    },
    {
      label: 'Reception Number',
      value: stats.receptionNumber,
      hint: 'Primary inbound line',
      icon: Phone,
    },
    {
      label: "Today's Calls",
      value: String(stats.todaysCalls),
      hint: 'Inbound + outbound',
      icon: Activity,
    },
    {
      label: 'Success Rate',
      value: `${stats.successRate}%`,
      hint: 'Completed without fallback',
      icon: CheckCircle2,
      statusDot: stats.successRate >= 90 ? 'success' : 'warning',
    },
  ];

  return (
    <section aria-label="Voice AI status overview" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-bold text-neutral-500 truncate">
                  {card.label}
                </p>
                <div className="mt-2 flex items-center gap-2 min-w-0">
                  {card.statusDot && (
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full shrink-0',
                        card.statusDot === 'success' && 'bg-emerald-500',
                        card.statusDot === 'warning' && 'bg-amber-500',
                        card.statusDot === 'danger' && 'bg-rose-500'
                      )}
                      aria-hidden
                    />
                  )}
                  <p className="text-lg font-black text-neutral-900 truncate tracking-tight">{card.value}</p>
                </div>
                <p className="text-[11px] mt-1 text-neutral-500">{card.hint}</p>
              </div>
              <div className="h-9 w-9 rounded-xl bg-neutral-50 border border-neutral-100 text-indigo-600 flex items-center justify-center shrink-0">
                <Icon size={16} aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
