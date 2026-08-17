import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface QuickAction {
  id: string;
  label: string;
  icon: LucideIcon;
}

export function AIQuickAction({ actions, onAction }: { actions: QuickAction[]; onAction?: (id: string) => void }) {
  return (
    <div className="flex flex-nowrap items-center gap-2 shrink-0">
      {actions.map((a) => (
        <Button
          key={a.id}
          variant="secondary"
          size="sm"
          onClick={() => onAction?.(a.id)}
          className="gap-2 shrink-0"
          aria-label={a.label}
        >
          <a.icon size={14} />
          <span className="hidden xl:inline">{a.label}</span>
        </Button>
      ))}
    </div>
  );
}
