import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';

export interface ConfirmDeleteDialogProps {
  open: boolean;
  title?: string;
  description: string;
  itemLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting?: boolean;
}

export function ConfirmDeleteDialog({
  open,
  title = 'Confirm deletion',
  description,
  itemLabel,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  isDeleting = false,
}: ConfirmDeleteDialogProps) {
  useOverlayScrollLock(open);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs pointer-events-auto"
          onClick={(e) => {
            if (!isDeleting) onCancel();
          }}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            aria-describedby="confirm-delete-description"
            className="w-full max-w-sm bg-white dark:bg-[#0b0f19] border border-neutral-100 dark:border-white/10 rounded-3xl shadow-xl p-8 text-center max-h-[min(90dvh,calc(100vh-2rem))] overflow-y-auto"
            data-overlay-scrollable
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/10 mb-6 relative before:absolute before:inset-0 before:rounded-full before:bg-rose-100/50 dark:before:bg-rose-500/5 before:scale-125">
              <AlertCircle className="h-6 w-6 text-rose-500 dark:text-rose-400 relative z-10" />
            </div>

            <h3 id="confirm-delete-title" className="text-xl font-bold text-neutral-900 dark:text-white mb-2.5">
              {title}
            </h3>
            
            <p id="confirm-delete-description" className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed mb-1">
              {description}
            </p>
            {itemLabel && (
              <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 truncate px-2 mb-2">
                {itemLabel}
              </p>
            )}

            <div className="grid grid-cols-2 gap-4 mt-8">
              <Button
                type="button"
                variant="secondary"
                onClick={onCancel}
                disabled={isDeleting}
                className="w-full bg-neutral-100 dark:bg-white/5 hover:bg-neutral-200 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-300 font-semibold rounded-xl h-12 text-sm pointer-events-auto"
              >
                {cancelLabel}
              </Button>
              <Button
                type="button"
                onClick={onConfirm}
                disabled={isDeleting}
                className="w-full bg-[#ef4444] hover:bg-[#dc2626] text-white font-semibold rounded-xl h-12 text-sm pointer-events-auto"
              >
                {isDeleting ? 'Deleting...' : confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
