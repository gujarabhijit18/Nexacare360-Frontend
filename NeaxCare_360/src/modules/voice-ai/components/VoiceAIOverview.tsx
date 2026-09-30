import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  CheckCircle2,
  Languages,
  Phone,
  PhoneCall,
  Radio,
} from 'lucide-react';
import { StatCard, StatColor } from '@/components/cards/StatCard';
import type { VoiceAiOverviewStats } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface OverviewCard {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  color: StatColor;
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
      color: stats.aiStatus === 'Active' ? 'emerald' : 'amber',
    },
    {
      label: 'Provider',
      value: stats.provider,
      hint: 'Telephony provider',
      icon: PhoneCall,
      color: 'indigo',
    },
    {
      label: 'Default Language',
      value: stats.defaultLanguage,
      hint: 'Caller preferred language',
      icon: Languages,
      color: 'sky',
    },
    {
      label: 'Reception Number',
      value: stats.receptionNumber,
      hint: 'Primary inbound line',
      icon: Phone,
      color: 'violet',
    },
    {
      label: "Today's Calls",
      value: String(stats.todaysCalls),
      hint: 'Inbound + outbound',
      icon: Activity,
      color: 'blue',
    },
    {
      label: 'Success Rate',
      value: `${stats.successRate}%`,
      hint: 'Completed without fallback',
      icon: CheckCircle2,
      color: stats.successRate >= 90 ? 'emerald' : 'amber',
    },
  ];

  return (
    <section aria-label="Voice AI status overview" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card) => (
        <StatCard
          key={card.label}
          title={card.label}
          value={card.value}
          hint={card.hint}
          icon={card.icon}
          color={card.color}
        />
      ))}
    </section>
  );
}
