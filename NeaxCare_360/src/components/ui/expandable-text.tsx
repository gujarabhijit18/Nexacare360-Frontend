import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';

interface ExpandableTextProps {
  text: string | number | null | undefined;
  maxLength?: number;
  className?: string;
  buttonClassName?: string;
  /** Optional heading shown inside the floating panel */
  popoverTitle?: string;
}

let activePopoverId: string | null = null;
const popoverListeners = new Set<() => void>();

function subscribeToPopoverStore(listener: () => void) {
  popoverListeners.add(listener);
  return () => popoverListeners.delete(listener);
}

function getPopoverSnapshot() {
  return activePopoverId;
}

function openPopover(id: string) {
  activePopoverId = id;
  popoverListeners.forEach((listener) => listener());
}

function closePopover(id?: string) {
  if (id === undefined || activePopoverId === id) {
    activePopoverId = null;
    popoverListeners.forEach((listener) => listener());
  }
}

const DEFAULT_BUTTON_CLASS =
  'inline-flex shrink-0 items-center text-inherit text-xs leading-snug font-semibold text-[#6366F1] dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 focus-visible:ring-offset-1 rounded select-none cursor-pointer';

export const ExpandableText: React.FC<ExpandableTextProps> = ({
  text,
  maxLength = 30,
  className = '',
  buttonClassName = DEFAULT_BUTTON_CLASS,
  popoverTitle,
}) => {
  const instanceId = useId();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number; maxWidth: number } | null>(
    null,
  );

  const activeId = useSyncExternalStore(
    subscribeToPopoverStore,
    getPopoverSnapshot,
    getPopoverSnapshot,
  );
  const isOpen = activeId === instanceId;
  useOverlayScrollLock(isOpen);

  const str =
    text === null || text === undefined || text === '' ? '' : String(text);
  const isTruncated = str.length > maxLength;
  const collapsedText = isTruncated ? `${str.slice(0, maxLength)}...` : str;

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const popoverHeight = popover?.offsetHeight ?? 160;
    const popoverWidth = popover?.offsetWidth ?? 360;
    const maxWidth = Math.min(360, window.innerWidth - 32);
    const gap = 8;

    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeAbove = spaceAbove >= popoverHeight + gap || spaceAbove >= spaceBelow;

    let top = placeAbove ? rect.top - popoverHeight - gap : rect.bottom + gap;
    
    // Position the right side of the popover with the right side of the "more" button
    let left = rect.right - popoverWidth;

    if (left < 16) {
      left = 16;
    }
    if (left + maxWidth > window.innerWidth - 16) {
      left = window.innerWidth - maxWidth - 16;
    }

    if (placeAbove && top < gap) {
      top = gap;
    }
    if (!placeAbove && top + popoverHeight > window.innerHeight - gap) {
      top = Math.max(gap, window.innerHeight - popoverHeight - gap);
    }

    setPosition({ top, left, maxWidth });
  }, []);

  const handleOpen = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      openPopover(instanceId);
    },
    [instanceId],
  );

  const handleClose = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      closePopover(instanceId);
    },
    [instanceId],
  );

  useEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }

    updatePosition();
    const raf = requestAnimationFrame(updatePosition);

    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, str, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePopover(instanceId);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, instanceId]);

  if (!str) return null;

  if (!isTruncated) {
    return (
      <span className={cn('block min-w-0 truncate text-sm leading-snug', className)} title={str}>
        {str}
      </span>
    );
  }

  return (
    <>
      <span
        className={cn('flex min-w-0 w-full max-w-full items-baseline gap-1 overflow-hidden text-sm leading-snug', className)}
      >
        <span className="min-w-0 truncate leading-snug" title={str}>
          {collapsedText}
        </span>
        <button ref={anchorRef} type="button" onClick={handleOpen} className={buttonClassName} aria-expanded={isOpen}>
          more
        </button>
      </span>

      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998]"
              aria-hidden="true"
              onClick={handleClose}
            />
            <div
              ref={popoverRef}
              role="dialog"
              aria-modal="true"
              aria-label={popoverTitle ?? 'Expanded text'}
              className={cn(
                'fixed z-[9999] rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-4 shadow-xl max-h-[min(70dvh,calc(100vh-2rem))] overflow-y-auto',
                !position && 'invisible pointer-events-none',
              )}
              data-overlay-scrollable
              style={
                position
                  ? {
                      top: position.top,
                      left: position.left,
                      maxWidth: position.maxWidth,
                      width: 'max-content',
                    }
                  : { top: 0, left: 0, maxWidth: 360 }
              }
              onClick={(e) => e.stopPropagation()}
            >
              {popoverTitle && (
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                  {popoverTitle}
                </p>
              )}
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                {str}
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-3 text-sm font-semibold text-[#6366F1] dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline focus:outline-none rounded"
              >
                less
              </button>
            </div>
          </>,
          document.body,
        )}
    </>
  );
};
