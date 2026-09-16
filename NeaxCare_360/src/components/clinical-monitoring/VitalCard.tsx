import { memo, type ComponentType } from 'react';
import type { VitalStatus } from '@/data/cms';
import { statusStyles } from '@/data/cms';

interface VitalCardProps {
  label: string;
  value: string | number;
  unit?: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  status: VitalStatus;
}

export const VitalCard = memo(function VitalCard({
  label,
  value,
  unit,
  icon: Icon,
  status,
}: VitalCardProps) {
  const style = statusStyles[status];

  return (
    <div className={`p-4 rounded-xl border ${style.border} ${style.bg}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} className={style.text} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">{label}</span>
      </div>
      <p className={`text-2xl font-black ${style.text}`}>
        {value}
        {unit && <span className="text-sm font-semibold ml-1">{unit}</span>}
      </p>
    </div>
  );
});
