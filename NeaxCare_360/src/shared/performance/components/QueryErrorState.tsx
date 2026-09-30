import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface QueryErrorStateProps {
  error: Error | null | unknown;
  onRetry?: () => void;
  message?: string;
}

export function QueryErrorState({ error, onRetry, message = 'Something went wrong' }: QueryErrorStateProps) {
  const errorMessage = error instanceof Error ? error.message : typeof error === 'string' ? error : 'An unexpected error occurred while fetching data.';

  return (
    <div className="flex flex-col items-center justify-center p-8 bg-destructive/10 border border-destructive/20 rounded-lg text-center h-full min-h-[300px]">
      <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
      <h3 className="text-lg font-semibold text-destructive mb-2">{message}</h3>
      <p className="text-sm text-muted-foreground mb-6 max-w-md">
        {errorMessage}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center space-x-2 bg-background hover:bg-muted text-foreground border border-border px-4 py-2 rounded-md transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Try Again</span>
        </button>
      )}
    </div>
  );
}
