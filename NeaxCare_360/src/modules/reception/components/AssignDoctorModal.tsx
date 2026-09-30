import { Loader2 } from 'lucide-react';
import type { DoctorOption, VisitAppointment } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
    <Dialog open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-[#0b0f19] border border-white/10 text-neutral-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-white/10">
          <DialogTitle className="text-sm font-bold text-white uppercase tracking-wider">Assign Doctor</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-neutral-300 pt-2">
          <p>
            Patient: <span className="font-bold text-white">{visit?.patientName}</span>
          </p>
          <p>
            Appointment Number: <span className="font-bold text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <div>
            <label className="text-[10px] uppercase font-bold text-neutral-500 block mb-1">Select Doctor</label>
            {loadingDoctors ? (
              <div className="flex items-center gap-2 py-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading doctors...</span>
              </div>
            ) : (
              <select
                value={selectedDoctorId}
                onChange={(e) => onDoctorChange(e.target.value)}
                className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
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
              disabled={!selectedDoctorId || submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 hover:bg-indigo-500/20 px-3 py-2 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Assigning...' : 'Assign Doctor'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
