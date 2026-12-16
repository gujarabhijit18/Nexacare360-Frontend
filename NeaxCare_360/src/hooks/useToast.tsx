import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createHmrSafeContext } from '@/lib/createHmrSafeContext';
import { ToastStack } from '@/components/ui/ToastStack';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
}

export interface ToastOptions {
  duration?: number;
}

const DEFAULT_DURATION = 4000;
const MAX_VISIBLE_TOASTS = 5;

interface ToastContextValue {
  toasts: ToastItem[];
  toast: {
    success: (message: string, options?: ToastOptions) => string;
    error: (message: string, options?: ToastOptions) => string;
    warning: (message: string, options?: ToastOptions) => string;
    info: (message: string, options?: ToastOptions) => string;
  };
  dismissToast: (id: string) => void;
}

const ToastContext = createHmrSafeContext<ToastContextValue | null>('ToastContext', null);

type PushToastFn = (message: string, type: ToastType, options?: ToastOptions) => string;

const toastBus: { push: PushToastFn | null } = { push: null };

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    toastBus.push?.(message, 'success', options) ?? '',
  error: (message: string, options?: ToastOptions) =>
    toastBus.push?.(message, 'error', options) ?? '',
  warning: (message: string, options?: ToastOptions) =>
    toastBus.push?.(message, 'warning', options) ?? '',
  info: (message: string, options?: ToastOptions) =>
    toastBus.push?.(message, 'info', options) ?? '',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const queueRef = useRef<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length < MAX_VISIBLE_TOASTS && queueRef.current.length > 0) {
        const [head, ...rest] = queueRef.current;
        queueRef.current = rest;
        return [...next, head];
      }
      return next;
    });
  }, []);

  const pushToast = useCallback(
    (message: string, type: ToastType = 'success', options?: ToastOptions): string => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const item: ToastItem = {
        id,
        message,
        type,
        duration: options?.duration ?? DEFAULT_DURATION,
      };

      setToasts((prev) => {
        if (prev.length >= MAX_VISIBLE_TOASTS) {
          queueRef.current = [...queueRef.current, item];
          return prev;
        }
        return [...prev, item];
      });

      return id;
    },
    []
  );

  const toastApi = useMemo(
    () => ({
      success: (message: string, options?: ToastOptions) => pushToast(message, 'success', options),
      error: (message: string, options?: ToastOptions) => pushToast(message, 'error', options),
      warning: (message: string, options?: ToastOptions) => pushToast(message, 'warning', options),
      info: (message: string, options?: ToastOptions) => pushToast(message, 'info', options),
    }),
    [pushToast]
  );

  useEffect(() => {
    toastBus.push = pushToast;
    return () => {
      toastBus.push = null;
    };
  }, [pushToast]);

  const value = useMemo(
    () => ({ toasts, toast: toastApi, dismissToast }),
    [toasts, toastApi, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

