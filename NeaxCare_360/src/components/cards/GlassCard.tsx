import { cn } from '@/lib/utils';

interface GlassCardProps {
  className?: string;
  children: React.ReactNode;
  glow?: 'blue' | 'cyan' | 'purple' | 'none';
  hover?: boolean;
  onClick?: () => void;
}

export function GlassCard({ className, children, glow = 'none', hover = false, onClick }: GlassCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl p-6 border transition-colors',
        'bg-white border-neutral-200 shadow-sm',
        'dark:bg-[#0b0f19]/80 dark:backdrop-blur-[20px] dark:bento-shadow dark:border-white/10',
        glow === 'blue' && 'dark:neon-glow-blue',
        hover && 'hover:border-neutral-300 dark:hover:border-white/10',
        className
      )}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
    >
      {children}
    </div>
  );
}
