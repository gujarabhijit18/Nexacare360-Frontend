import { cn } from '@/lib/utils';

export function BentoGrid({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6', className)}>
      {children}
    </div>
  );
}

export function BentoCell({
  span = 1,
  className,
  children,
}: {
  span?: 1 | 2 | 3 | 4;
  className?: string;
  children: React.ReactNode;
}) {
  const spanClass =
    span === 4 ? 'md:col-span-2 lg:col-span-4' :
    span === 3 ? 'md:col-span-2 lg:col-span-3' :
    span === 2 ? 'md:col-span-2 lg:col-span-2' : 'lg:col-span-1';
  return <div className={cn('min-w-0', spanClass, className)}>{children}</div>;
}
