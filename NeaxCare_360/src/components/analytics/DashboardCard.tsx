import { memo } from 'react';
import type { LucideIcon } from 'lucide-react';
import { StatCard, StatColor } from '@/components/cards/StatCard';

interface DashboardCardProps {
  title: string;
  value: string;
  subtitle?: string;
  Icon: LucideIcon;
  iconClassName: string;
  iconContainerClassName: string;
  showAlertDot?: boolean;
}

function DashboardCardComponent({
  title,
  value,
  subtitle,
  Icon,
  iconClassName,
  showAlertDot = false,
}: DashboardCardProps) {
  
  const getBorderColor = (className: string): StatColor => {
    if (className.includes('indigo')) return 'indigo';
    if (className.includes('cyan')) return 'cyan';
    if (className.includes('emerald')) return 'emerald';
    if (className.includes('amber')) return 'amber';
    if (className.includes('rose')) return 'rose';
    if (className.includes('violet')) return 'violet';
    if (className.includes('fuchsia')) return 'fuchsia';
    if (className.includes('sky')) return 'sky';
    if (className.includes('green')) return 'green';
    if (className.includes('blue')) return 'blue';
    if (className.includes('teal')) return 'teal';
    if (className.includes('neutral') || className.includes('gray')) return 'neutral';
    if (className.includes('purple')) return 'purple';
    return 'indigo';
  };

  const color = getBorderColor(iconClassName);

  return (
    <StatCard
      title={title}
      value={value}
      hint={subtitle}
      icon={Icon}
      color={color}
      showAlertDot={showAlertDot}
    />
  );
}

export const DashboardCard = memo(DashboardCardComponent);
