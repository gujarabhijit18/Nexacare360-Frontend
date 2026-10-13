import type { VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface CheckInModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CheckInModal({
  open,
  visit,
  onConfirm,
  onClose,
  submitting,
}: CheckInModalProps) {
  return (
    <Dialog open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-neutral-100 dark:border-white/10">
          <DialogTitle className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Check-In Patient</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 pt-2">
          <p>
            Patient: <span className="font-bold text-neutral-900 dark:text-white">{visit?.patientName}</span>
          </p>
          <p>
            Appointment Time: <span className="font-bold text-neutral-900 dark:text-white">{visit?.appointmentTime}</span>
          </p>
          <p>
            Doctor: <span className="font-bold text-neutral-900 dark:text-white">{visit?.doctorName}</span>
          </p>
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
              disabled={submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 dark:hover:bg-emerald-500/30 px-3 py-2 text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Checking in...' : 'Confirm Check-In'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
