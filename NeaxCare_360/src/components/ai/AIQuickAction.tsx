import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface QuickAction {
  id: string;
  label: string;
  icon: LucideIcon;
}

export function AIQuickAction({ actions, onAction }: { actions: QuickAction[]; onAction?: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button key={a.id} variant="secondary" size="sm" onClick={() => onAction?.(a.id)} className="gap-2">
          <a.icon size={14} />
          {a.label}
        </Button>
      ))}
    </div>
  );
}
