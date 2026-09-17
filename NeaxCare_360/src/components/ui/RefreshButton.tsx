import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface RefreshButtonProps {
  /** Refresh callback invoked when the button is clicked */
  onRefresh?: () => void | Promise<void>;
  /** Alias for onRefresh handler */
  onClick?: () => void | Promise<void>;
  /** External loading indicator */
  loading?: boolean;
  /** Alias for loading indicator */
  isRefreshing?: boolean;
  /** Accessible title and tooltip text */
  title?: string;
  /** Icon size in pixels */
  size?: number;
  /** Whether to render label text alongside the icon */
  showText?: boolean;
  /** Custom button text when showText is true */
  text?: string;
  /** Label shown while refresh is in progress */
  refreshingText?: string;
  /** Additional custom Tailwind CSS classes */
  className?: string;
  /** Whether the button is disabled */
  disabled?: boolean;
}

/**
 * Reusable RefreshButton Component
 * Renders a rounded light-blue bordered button with a refresh icon and optional label.
 * Supports smooth spinning loading animation during API data re-fetching.
 * Default text is driven by i18n (common.refresh / common.refreshing) but can be
 * overridden per-call-site via the `text`, `refreshingText`, and `title` props.
 */
export function RefreshButton({
  onRefresh,
  onClick,
  loading,
  isRefreshing,
  title,
  size = 18,
  showText = true,
  text,
  refreshingText,
  className,
  disabled = false,
}: RefreshButtonProps) {
  const { t } = useTranslation();
  const [internalLoading, setInternalLoading] = useState(false);

  // Fall back to locale strings when caller does not supply explicit text
  const resolvedTitle = title ?? t('common.refresh');
  const resolvedText = text ?? t('common.refresh');
  const resolvedRefreshingText = refreshingText ?? t('common.refreshing');

  const isSpinning = Boolean(loading || isRefreshing || internalLoading);

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (isSpinning || disabled) return;

    const handler = onRefresh || onClick || (() => window.location.reload());

    try {
      setInternalLoading(true);
      await handler();
    } catch (error) {
      console.error('Refresh error:', error);
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || isSpinning}
      title={resolvedTitle}
      aria-label={resolvedTitle}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 min-h-10 py-2.5 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50/60 active:bg-indigo-100 text-indigo-600 shadow-xs transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white',
        showText ? 'px-3.5 sm:px-4' : 'min-w-10 px-3',
        className
      )}
    >
      <RefreshCw
        size={size}
        className={cn(
          'text-indigo-600 transition-transform shrink-0',
          isSpinning && 'animate-spin'
        )}
      />
      {showText && (
        <span className="font-bold text-xs sm:text-sm text-indigo-600 select-none whitespace-nowrap">
          {isSpinning ? resolvedRefreshingText : resolvedText}
        </span>
      )}
    </button>
  );
}

export default RefreshButton;
