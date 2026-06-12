import type { VisitAppointment } from '../types';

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
  if (!open || !visit) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose} />
      <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Check-In Patient</h3>
        <div className="space-y-3 text-xs text-slate-300">
          <p>
            Patient: <span className="font-bold text-white">{visit.patientName}</span>
          </p>
          <p>
            Appointment Time: <span className="text-white">{visit.appointmentTime}</span>
          </p>
          <p>
            Doctor: <span className="text-white">{visit.doctorName}</span>
          </p>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Check-In Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              rows={3}
              placeholder="Any arrival notes..."
              className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>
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
              className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 px-3 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Checking in...' : 'Confirm Check-In'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
