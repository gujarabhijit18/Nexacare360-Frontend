import React from 'react';
import { Database, Plus } from 'lucide-react';

interface EmptyDataStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyDataState({ 
  title = 'No Data Found', 
  description = 'There is currently no data available to display in this section.',
  actionLabel,
  onAction,
  icon
}: EmptyDataStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 bg-background border border-dashed border-border rounded-lg text-center h-full min-h-[300px]">
      <div className="bg-muted p-4 rounded-full mb-4">
        {icon || <Database className="h-8 w-8 text-muted-foreground" />}
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground mb-6 max-w-md">
        {description}
      </p>
      {onAction && actionLabel && (
        <button
          onClick={onAction}
          className="flex items-center space-x-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-md transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
