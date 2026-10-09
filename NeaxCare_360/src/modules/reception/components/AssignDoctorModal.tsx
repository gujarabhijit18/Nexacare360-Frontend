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
      <DialogContent className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 sm:max-w-md p-6">
        <DialogHeader className="pb-2 border-b border-neutral-100 dark:border-white/10">
          <DialogTitle className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Assign Doctor</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 pt-2">
          <p>
            Patient: <span className="font-bold text-neutral-900 dark:text-white">{visit?.patientName}</span>
          </p>
          <p>
            Appointment Number: <span className="font-bold text-neutral-900 dark:text-white">{visit?.appointmentNumber || visit?.appointmentId}</span>
          </p>
          <div>
            <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">Select Doctor</label>
            {loadingDoctors ? (
              <div className="flex items-center gap-2 py-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                <span>Loading doctors...</span>
              </div>
            ) : (
              <select
                value={selectedDoctorId}
                onChange={(e) => onDoctorChange(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-slate-900 text-neutral-800 dark:text-neutral-200">Select a doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id} className="bg-white dark:bg-slate-900 text-neutral-800 dark:text-neutral-200">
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
              className="flex-1 rounded-xl border border-neutral-300 dark:border-white/10 px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/5 hover:bg-neutral-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedDoctorId || submitting}
              onClick={onConfirm}
              className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Assigning...' : 'Assign Doctor'}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
