import { Loader2 } from 'lucide-react';
import type { DoctorOption, VisitAppointment } from '../types';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';

interface AssignDoctorModalProps {
  open: boolean;
  visit: VisitAppointment | null;
  doctors: DoctorOption[];
  loadingDoctors: boolean;
  selectedDoctorId: string;
  onDoctorChange: (id: string) => void;
  onConfirm: () => void;
  onClose: () => void;
  submitting: boolean;
}

export function AssignDoctorModal({
  open,
  visit,
  doctors,
  loadingDoctors,
  selectedDoctorId,
  onDoctorChange,
  onConfirm,
  onClose,
  submitting,
}: AssignDoctorModalProps) {
  return (
    <Sheet open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent className="bg-[#0b0f19] border-white/10">
        <SheetHeader className="border-white/10">
          <SheetTitle className="text-sm font-bold text-white uppercase tracking-wider">Assign Doctor</SheetTitle>
          <SheetCloseButton className="text-slate-300 hover:bg-white/5" />
        </SheetHeader>
        <SheetBody>
          <div className="space-y-3 text-xs text-slate-300">
          <p>
            Patient: <span className="font-bold text-white">{visit?.patientName}</span>
          </p>
          <p>
            Appointment Number: <span className="text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <div>
            <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Select Doctor</label>
            {loadingDoctors ? (
              <div className="flex items-center gap-2 py-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading doctors...</span>
              </div>
            ) : (
              <select
                value={selectedDoctorId}
                onChange={(e) => onDoctorChange(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">Select a doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialization}
                  </option>
                ))}
              </select>
            )}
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
              disabled={!selectedDoctorId || submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 px-3 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Assigning...' : 'Assign Doctor'}
            </button>
          </div>
        </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
