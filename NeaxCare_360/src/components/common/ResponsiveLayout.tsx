import type { ReactNode, ElementType } from 'react';
import { cn } from '@/lib/utils';

type MaxWidth =
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | '3xl'
  | '4xl'
  | '5xl'
  | '6xl'
  | '7xl'
  | 'full';

type Padding = 'none' | 'sm' | 'default' | 'lg' | 'xl';

interface ResponsiveLayoutProps {
  children: ReactNode;
  className?: string;
  maxWidth?: MaxWidth;
  padding?: Padding;
  fullWidth?: boolean;
  centered?: boolean;
  id?: string;
  as?: ElementType;
}

const maxWidthClasses: Record<MaxWidth, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full',
};

const paddingClasses: Record<Padding, string> = {
  none: '',
  sm: 'px-3 py-3 md:px-4 md:py-4',
  default: 'px-4 py-4 md:px-6 md:py-6 lg:px-8 lg:py-8',
  lg: 'px-5 py-5 md:px-8 md:py-8 lg:px-10 lg:py-10',
  xl: 'px-6 py-6 md:px-10 md:py-10 lg:px-12 lg:py-12',
};

export function ResponsiveLayout({
  children,
  className,
  maxWidth = '7xl',
  padding = 'default',
  fullWidth = false,
  centered = true,
  id,
  as: Tag = 'div',
}: ResponsiveLayoutProps) {
  const outerClassName = cn('w-full', paddingClasses[padding], className);

  if (fullWidth) {
    return (
      <Tag id={id} className={outerClassName}>
        {children}
      </Tag>
    );
  }

  const innerClassName = cn(
    maxWidthClasses[maxWidth],
    { 'mx-auto': centered },
  );

  return (
    <Tag id={id} className={outerClassName}>
      <div className={innerClassName}>{children}</div>
    </Tag>
  );
}
