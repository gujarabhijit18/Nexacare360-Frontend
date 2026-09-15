import { useEffect } from 'react';
import { Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Appointment } from '../types';
import { patientDialogContent } from '../styles';

interface SuccessDialogProps {
  open: boolean;
  onClose: () => void;
  appointment: Appointment | null;
}

export function SuccessDialog({ open, onClose, appointment }: SuccessDialogProps) {
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(onClose, 1000);
    return () => clearTimeout(timer);
  }, [open, onClose]);

  if (!appointment) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900 text-center`}>
        <div className="flex justify-center mb-4">
          <div className="h-16 w-16 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center">
            <Check size={32} className="text-emerald-600" />
          </div>
        </div>
        <DialogHeader>
          <DialogTitle className="text-center text-slate-900">Appointment Booked!</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-slate-500">Your appointment has been confirmed successfully.</p>
        <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 text-left text-sm space-y-1 text-slate-700">
          <p><strong>ID:</strong> {appointment.id}</p>
          <p><strong>Doctor:</strong> {appointment.doctorName}</p>
          <p><strong>Department:</strong> {appointment.department}</p>
          <p><strong>Date:</strong> {appointment.date} at {appointment.time}</p>
          <p><strong>Hospital:</strong> {appointment.hospital}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
