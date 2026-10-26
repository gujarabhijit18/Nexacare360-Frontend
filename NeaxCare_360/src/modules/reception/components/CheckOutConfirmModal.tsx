import type { VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { isAppointmentBeforeScheduledTime } from '../services/checkInService';
import { AlertCircle } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface CheckOutConfirmModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CheckOutConfirmModal({ open, visit, onConfirm, onClose, submitting }: CheckOutConfirmModalProps) {
  const isBeforeTime = visit ? isAppointmentBeforeScheduledTime(visit.appointmentDate, visit.appointmentTime) : false;

  return (
    <Dialog open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-neutral-100 dark:border-white/10">
          <DialogTitle className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Confirm Check-Out</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 pt-2">
          <p>
            Check out <span className="font-bold text-neutral-900 dark:text-white">{visit?.patientName}</span>?
          </p>
          <p>
            Appointment Number: <span className="font-bold text-neutral-900 dark:text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <p className="text-neutral-500 dark:text-neutral-400">
            This will record check-out for the patient. The visit can then be finalized via the Complete button.
          </p>

          {isBeforeTime && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300 font-medium">
              <AlertCircle size={14} className="shrink-0 text-amber-500 dark:text-amber-400" />
              <span>
                Appointment cannot complete before scheduled time ({visit?.appointmentTime || 'scheduled time'}).
              </span>
            </div>
          )}

          <div className="flex gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-neutral-300 dark:border-white/10 px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/5 hover:bg-neutral-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || isBeforeTime}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-500/30 px-3 py-2 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? 'Processing...' : 'Confirm Check-Out'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
