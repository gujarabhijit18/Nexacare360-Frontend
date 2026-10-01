import * as React from 'react';
import { cn } from '@/lib/utils';

export type TypographyVariant = 'title' | 'subtitle' | 'info';

type TypographyElement = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'label' | 'div';

const defaultElement: Record<TypographyVariant, TypographyElement> = {
  title: 'h1',
  subtitle: 'p',
  info: 'span',
};

const variantStyles: Record<TypographyVariant, string> = {
  title: 'text-2xl sm:text-3xl font-bold font-heading text-neutral-900 dark:text-white',
  subtitle: 'text-base sm:text-lg font-medium text-neutral-500 dark:text-neutral-400',
  info: 'text-sm sm:text-base text-neutral-500 dark:text-neutral-400',
};

export interface TypographyProps extends React.HTMLAttributes<HTMLElement> {
  variant: TypographyVariant;
  as?: TypographyElement;
  className?: string;
  children: React.ReactNode;
}

export function Typography({
  variant,
  as,
  className,
  children,
  ...props
}: TypographyProps) {
  const Component = as ?? defaultElement[variant];
  return (
    <Component className={cn(variantStyles[variant], className)} {...props}>
      {children}
    </Component>
  );
}

export interface PageTitleBlockProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  info?: string;
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  infoClassName?: string;
}

export function PageTitleBlock({
  title,
  subtitle,
  info,
  className,
  titleClassName,
  subtitleClassName,
  infoClassName,
}: PageTitleBlockProps) {
  return (
    <div className={cn('space-y-1', className)}>
      <Typography variant="title" as="h1" className={titleClassName}>
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="subtitle" className={cn('mt-1', subtitleClassName)}>
          {subtitle}
        </Typography>
      )}
      {info && (
        <Typography variant="info" className={cn('mt-1 font-mono', infoClassName)}>
          {info}
        </Typography>
      )}
    </div>
  );
}
