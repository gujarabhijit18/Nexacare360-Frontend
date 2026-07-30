import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '@/hooks/useToast';

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss?: (id: string) => void;
}

const styles: Record<ToastItem['type'], string> = {
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950 dark:text-emerald-200',
  error:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-950 dark:text-rose-200',
  warning:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950 dark:text-amber-200',
  info: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-950 dark:text-blue-200',
};

const progressStyles: Record<ToastItem['type'], string> = {
  success: 'bg-emerald-500',
  error: 'bg-rose-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-500',
};

const icons: Record<ToastItem['type'], typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss?: (id: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const [remaining, setRemaining] = useState(toast.duration);
  const remainingRef = useRef(toast.duration);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTickRef = useRef(Date.now());

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleDismiss = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      onDismiss?.(toast.id);
    }, remainingRef.current);
  }, [clearTimer, onDismiss, toast.id]);

  useEffect(() => {
    remainingRef.current = toast.duration;
    setRemaining(toast.duration);
    scheduleDismiss();
    return clearTimer;
  }, [toast.id, toast.duration, scheduleDismiss, clearTimer]);

  useEffect(() => {
    if (paused) {
      clearTimer();
      return;
    }

    lastTickRef.current = Date.now();
    scheduleDismiss();

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      setRemaining(remainingRef.current);
    }, 50);

    return () => clearInterval(interval);
  }, [paused, scheduleDismiss, clearTimer]);

  const Icon = icons[toast.type];
  const progress = toast.duration > 0 ? (remaining / toast.duration) * 100 : 0;

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto relative overflow-hidden rounded-xl border shadow-lg text-sm font-semibold animate-in slide-in-from-right-full fade-in duration-300 ${styles[toast.type]}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex items-start gap-2 px-4 py-3">
        <Icon className="h-4 w-4 shrink-0 mt-0.5" />
        <span className="flex-1">{toast.message}</span>
        {onDismiss && (
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="shrink-0 opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="h-0.5 w-full bg-black/5 dark:bg-white/10">
        <div
          className={`h-full transition-[width] duration-75 ease-linear ${progressStyles[toast.type]}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return createPortal(
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto z-[99999] flex flex-col gap-2 sm:max-w-sm pointer-events-none"
      role="region"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body
  );
}
