import type { ReactNode, ElementType, CSSProperties } from 'react';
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
  | '8xl'
  | 'full';

type Padding = 'none' | 'sm' | 'default' | 'lg' | 'xl';

interface ResponsiveLayoutProps {
  children: ReactNode;
  className?: string;
  maxWidth?: MaxWidth;
  padding?: Padding;
  fullWidth?: boolean;
  centered?: boolean;
  /** Scale the max-width up on ultrawide / 4K viewports so content doesn't look stretched. */
  fluid?: boolean;
  /**
   * Guard against unintended horizontal page scrolling (overflow-x-clip + min-w-0).
   * Defaults to true. Set to false only when a page intentionally renders
   * elements that must escape its horizontal bounds.
   */
  noOverflow?: boolean;
  id?: string;
  as?: ElementType;
  style?: CSSProperties;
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
  '8xl': 'max-w-[96rem]',
  full: 'max-w-full',
};

const fluidMaxWidthClasses: Record<MaxWidth, string> = {
  ...maxWidthClasses,
  '6xl': 'max-w-6xl 2xl:max-w-[88rem]',
  '7xl': 'max-w-7xl 2xl:max-w-[112rem]',
  '8xl': 'max-w-[96rem] 2xl:max-w-[128rem]',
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
  fluid = false,
  noOverflow = true,
  id,
  as: Tag = 'div',
  style,
}: ResponsiveLayoutProps) {
  const outerClassName = cn(
    'w-full min-w-0',
    noOverflow && 'overflow-x-clip',
    paddingClasses[padding],
    className,
  );

  if (fullWidth) {
    return (
      <Tag id={id} style={style} className={outerClassName}>
        {children}
      </Tag>
    );
  }

  const innerClassName = cn(
    'min-w-0',
    fluid ? fluidMaxWidthClasses[maxWidth] : maxWidthClasses[maxWidth],
    { 'mx-auto': centered },
  );

  return (
    <Tag id={id} style={style} className={outerClassName}>
      <div className={innerClassName}>{children}</div>
    </Tag>
  );
}