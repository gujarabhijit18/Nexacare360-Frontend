import type { VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface CheckOutConfirmModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CheckOutConfirmModal({ open, visit, onConfirm, onClose, submitting }: CheckOutConfirmModalProps) {
  return (
    <Dialog open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-[#0b0f19] border border-white/10 text-slate-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-white/10">
          <DialogTitle className="text-sm font-bold text-white uppercase tracking-wider">Confirm Check-Out</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-slate-300 pt-2">
          <p>
            Check out <span className="font-bold text-white">{visit?.patientName}</span>?
          </p>
          <p>
            Appointment Number: <span className="font-bold text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <p className="text-slate-400">
            This will mark the visit as complete and release the patient from the consultation flow.
          </p>
          <div className="flex gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 px-3 py-2 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Processing...' : 'Confirm Check-Out'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
