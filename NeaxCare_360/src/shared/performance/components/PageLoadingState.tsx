import React from 'react';
import { Loader2 } from 'lucide-react';

interface PageLoadingStateProps {
  message?: string;
  fullScreen?: boolean;
}

export function PageLoadingState({ message = 'Loading...', fullScreen = false }: PageLoadingStateProps) {
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm'
    : 'flex flex-col items-center justify-center w-full h-full min-h-[400px] bg-background rounded-lg border border-border/50 shadow-sm';

  return (
    <div className={containerClasses}>
      <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
      <p className="text-lg font-medium text-foreground">{message}</p>
      <p className="text-sm text-muted-foreground mt-2">Please wait while we fetch the required data.</p>
    </div>
  );
}
