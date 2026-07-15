import type { VisitAppointment } from '../types';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';

interface CheckOutConfirmModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CheckOutConfirmModal({ open, visit, onConfirm, onClose, submitting }: CheckOutConfirmModalProps) {
  return (
    <Sheet open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent className="bg-[#0b0f19] border-white/10">
        <SheetHeader className="border-white/10">
          <SheetTitle className="text-sm font-bold text-white uppercase tracking-wider">Confirm Check-Out</SheetTitle>
          <SheetCloseButton className="text-slate-300 hover:bg-white/5" />
        </SheetHeader>
        <SheetBody>
          <div className="space-y-3 text-xs text-slate-300">
          <p>
            Check out <span className="font-bold text-white">{visit?.patientName}</span>?
          </p>
          <p>
            Appointment Number: <span className="text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <p className="text-slate-400">
            This will mark the visit as complete and release the patient from the consultation flow.
          </p>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-300 px-3 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Processing...' : 'Confirm Check-Out'}
            </button>
          </div>
        </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
