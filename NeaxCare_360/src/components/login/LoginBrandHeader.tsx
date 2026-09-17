import { Activity } from 'lucide-react';

interface LoginBrandHeaderProps {
  compact?: boolean;
}

export function LoginBrandHeader({ compact = false }: LoginBrandHeaderProps) {
  return (
    <div className={`flex items-center gap-3 ${compact ? 'justify-center' : ''}`}>
      <div
        className={`flex items-center justify-center rounded-full bg-[#5B2D6E] text-white shrink-0 ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        }`}
      >
        <Activity size={compact ? 18 : 22} />
      </div>
      {!compact && (
        <div>
          <p className="text-base font-bold tracking-wide text-neutral-900 uppercase">NexaCare AI 360</p>
          <p className="text-[10px] font-medium tracking-[0.2em] text-neutral-500 uppercase mt-0.5">
            Intelligent Healthcare Management
          </p>
        </div>
      )}
    </div>
  );
}
