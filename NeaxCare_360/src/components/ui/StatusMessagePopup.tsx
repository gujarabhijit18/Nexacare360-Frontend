import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Calendar, Check } from 'lucide-react';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';

export interface StatusMessagePopupProps {
  open: boolean;
  onClose: () => void;
  type: 'success' | 'error' | 'info';
  text: string;
  title?: string;
  subtitle?: string;
  /** Auto-close popup. Defaults to true for success messages. */
  autoDismiss?: boolean;
  /** Auto-close delay in ms. Defaults to 1000. */
  dismissMs?: number;
}

export function StatusMessagePopup({
  open,
  onClose,
  type,
  text,
  title,
  subtitle,
  autoDismiss,
  dismissMs = 1000,
}: StatusMessagePopupProps) {
  const shouldAutoDismiss = autoDismiss ?? type === 'success';
  useOverlayScrollLock(open);

  useEffect(() => {
    if (!open || !shouldAutoDismiss) return;
    const timer = setTimeout(onClose, dismissMs);
    return () => clearTimeout(timer);
  }, [open, shouldAutoDismiss, dismissMs, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={shouldAutoDismiss ? undefined : onClose}
            className="fixed inset-0 bg-neutral-900/40 z-[80] backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit max-h-[min(90dvh,calc(100vh-2rem))] overflow-y-auto border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-800 dark:text-neutral-100 rounded-2xl p-6 z-[90] shadow-2xl"
            data-overlay-scrollable
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                  type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : type === 'info'
                      ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                      : 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400'
                }`}
              >
                {type === 'success' ? (
                  <Check className="h-5 w-5" />
                ) : type === 'info' ? (
                  <Calendar className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div>
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900 dark:text-white">
                  {title || (type === 'success' ? 'Success' : type === 'info' ? 'Notice' : 'Error')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {subtitle ||
                    (type === 'success' ? 'Operation completed.' : type === 'info' ? 'Information' : 'Operation failed.')}
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-700 dark:text-neutral-300 font-medium">{text}</p>

            {!shouldAutoDismiss && (
              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-6 py-2 rounded-xl text-white font-bold text-xs cursor-pointer shadow-md transition-all ${
                    type === 'success'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                      : type === 'info'
                        ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'
                        : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                  }`}
                >
                  OK
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
