import type { ChartThemeVariant } from './chartTheme';
import { cn } from '@/lib/utils';

interface ChartLoadingStateProps {
  variant?: ChartThemeVariant;
}

export function ChartLoadingState({ variant = 'light' }: ChartLoadingStateProps) {
  return (
    <div className="flex flex-col gap-3 h-full min-h-[160px] justify-end p-2">
      {[60, 85, 45, 70, 90, 55, 75].map((h, i) => (
        <div
          key={i}
          className={cn(
            'flex-1 rounded-t-md animate-pulse',
            variant === 'light' ? 'bg-neutral-200' : 'bg-white/10'
          )}
          style={{ height: `${h}%`, maxHeight: 24 }}
        />
      ))}
      <div className="flex gap-2 justify-between mt-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'h-2 flex-1 rounded animate-pulse',
              variant === 'light' ? 'bg-neutral-100' : 'bg-white/5'
            )}
          />
        ))}
      </div>
    </div>
  );
}
