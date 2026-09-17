import { cn } from '@/lib/utils';

interface DeviceBadgeProps {
  connected?: boolean;
  className?: string;
}

export function DeviceBadge({ connected = true, className }: DeviceBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md border',
        connected
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-neutral-50 text-neutral-500 border-neutral-200',
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-neutral-400')} />
      {connected ? 'Connected' : 'Disconnected'}
    </span>
  );
}
