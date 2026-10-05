import type { VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2 } from 'lucide-react';

interface CompleteVisitConfirmModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CompleteVisitConfirmModal({
  open,
  visit,
  onConfirm,
  onClose,
  submitting,
}: CompleteVisitConfirmModalProps) {
  return (
    <Dialog
      open={open && !!visit}
      onOpenChange={(val) => {
        if (!val) onClose();
      }}
    >
      <DialogContent className="bg-[#0b0f19] border border-white/10 text-neutral-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-white/10">
          <DialogTitle className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-400" />
            Confirm Complete Visit
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-neutral-300 pt-2">
          <p>
            Complete and finalize visit for <span className="font-bold text-white">{visit?.patientName}</span>?
          </p>
          <p>
            Appointment Number:{' '}
            <span className="font-bold text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <p className="text-neutral-400">
            This will mark the visit as officially Completed and finalize all reception workflows for this patient.
          </p>

          <div className="flex gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-neutral-300 hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-600 text-white hover:bg-emerald-700 px-3 py-2 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 size={14} />
              {submitting ? 'Completing...' : 'Confirm Complete'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
