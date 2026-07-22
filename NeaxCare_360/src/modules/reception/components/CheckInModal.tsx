import type { VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface CheckInModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  notes: string;
  onNotesChange: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function CheckInModal({
  open,
  visit,
  notes,
  onNotesChange,
  onConfirm,
  onClose,
  submitting,
}: CheckInModalProps) {
  return (
    <Dialog open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-[#0b0f19] border border-white/10 text-slate-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-white/10">
          <DialogTitle className="text-sm font-bold text-white uppercase tracking-wider">Check-In Patient</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-slate-300 pt-2">
          <p>
            Patient: <span className="font-bold text-white">{visit?.patientName}</span>
          </p>
          <p>
            Appointment Time: <span className="font-bold text-white">{visit?.appointmentTime}</span>
          </p>
          <p>
            Doctor: <span className="font-bold text-white">{visit?.doctorName}</span>
          </p>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Check-In Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              rows={3}
              placeholder="Any arrival notes..."
              className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>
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
              className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 px-3 py-2 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Checking in...' : 'Confirm Check-In'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
