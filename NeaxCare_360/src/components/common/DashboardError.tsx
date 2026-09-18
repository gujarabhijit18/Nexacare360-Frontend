import React from 'react';
import { AlertTriangle, RefreshCw, Info } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';

interface DashboardErrorProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  onDismiss?: () => void;
  showFallbackNotice?: boolean;
  className?: string;
}

export const DashboardError: React.FC<DashboardErrorProps> = ({
  title = "Dashboard Error",
  message = "Failed to load dashboard data. Please check your network connection or try again.",
  onRetry,
  isRetrying = false,
  onDismiss,
  showFallbackNotice = true,
  className = "",
}) => {
  return (
    <GlassCard className={`p-5 border-rose-500/30 bg-rose-500/10 text-left relative overflow-hidden ${className}`}>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 shrink-0 border border-rose-500/30">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="text-sm font-bold text-white tracking-wide">{title}</h4>
            <p className="text-xs text-rose-200/90 leading-relaxed font-normal">{message}</p>
            {showFallbackNotice && (
              <div className="flex items-center gap-1.5 pt-1 text-[11px] text-rose-300/80">
                <Info size={13} className="shrink-0" />
                <span>Displaying cached or offline system data where available.</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          {onDismiss && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDismiss}
              className="text-xs border-rose-500/30 text-rose-200 hover:bg-rose-500/20"
            >
              Dismiss
            </Button>
          )}
          {onRetry && (
            <Button
              type="button"
              size="sm"
              onClick={onRetry}
              disabled={isRetrying}
              className="bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-md flex items-center gap-2 border border-rose-400/30 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
              {isRetrying ? 'Retrying...' : 'Retry Connection'}
            </Button>
          )}
        </div>
      </div>
    </GlassCard>
  );
};
