import { Inbox, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: typeof Inbox;
}

export function EmptyState({
  title = 'No records found',
  message = 'There is nothing to display here yet.',
  actionLabel,
  onAction,
  icon: Icon = Inbox,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-6 text-center rounded-3xl border border-dashed border-slate-200/90 bg-gradient-to-b from-white to-slate-50/50 min-w-0 w-full shadow-xs">
      <div className="relative mb-4">
        <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-50 to-indigo-100/60 border border-indigo-100 flex items-center justify-center shadow-inner">
          <Icon size={26} className="text-indigo-600/80" />
        </div>
        <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-white shadow-xs border border-indigo-100 flex items-center justify-center text-indigo-500">
          <Sparkles size={11} />
        </div>
      </div>
      <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight break-words">{title}</h3>
      <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm font-normal break-words [overflow-wrap:anywhere]">
        {message}
      </p>
      {actionLabel && onAction && (
        <Button
          className="mt-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md shadow-indigo-600/20 text-xs font-semibold px-4 py-2"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
