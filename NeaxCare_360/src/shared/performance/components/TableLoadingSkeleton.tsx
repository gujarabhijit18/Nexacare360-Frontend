import React from 'react';

interface TableLoadingSkeletonProps {
  rows?: number;
  columns?: number;
}

export function TableLoadingSkeleton({ rows = 5, columns = 4 }: TableLoadingSkeletonProps) {
  return (
    <div className="w-full rounded-md border border-border bg-background overflow-hidden animate-pulse">
      {/* Header */}
      <div className="flex bg-muted/50 p-4 border-b border-border">
        {Array.from({ length: columns }).map((_, i) => (
          <div key={`header-${i}`} className="h-4 bg-muted-foreground/20 rounded w-1/4 mx-2" />
        ))}
      </div>
      
      {/* Body */}
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={`row-${rowIndex}`} className="flex p-4 items-center">
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div key={`cell-${rowIndex}-${colIndex}`} className="h-4 bg-muted/60 rounded w-1/4 mx-2" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
