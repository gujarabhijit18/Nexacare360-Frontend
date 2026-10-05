import type React from 'react';
import { PageTitleBlock } from '@/components/ui/typography';

export function PageHeader({ title, subtitle, action }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <PageTitleBlock title={title} subtitle={subtitle} />
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

