import { useState } from 'react';
import { Calendar, MapPin, Eye, X, RefreshCw, Download } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { Appointment } from '../types';
import { StatusBadge } from './StatusBadge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { patientCardHover, patientInput, patientDialogContent } from '../styles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface AppointmentCardProps {
  appointment: Appointment;
}

export function AppointmentCard({ appointment }: AppointmentCardProps) {
  const { cancelAppointment, rescheduleAppointment, showToast } = usePatientPortal();
  const [viewOpen, setViewOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [newDate, setNewDate] = useState(appointment.date);
  const [newTime, setNewTime] = useState(appointment.time);

  const canModify = appointment.status === 'Upcoming' || appointment.status === 'Today';

  return (
    <>
      <div className={`p-5 ${patientCardHover}`}>
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <img
            src={appointment.doctorPhoto}
            alt=""
            className="h-14 w-14 rounded-xl object-cover border border-neutral-200"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <StatusBadge status={appointment.status} />
              <span className="text-[10px] font-mono text-neutral-400">{appointment.id}</span>
            </div>
            <h4 className="font-bold text-neutral-900">{appointment.doctorName}</h4>
            <p className="text-xs text-indigo-600">{appointment.department}</p>
            <div className="flex flex-wrap gap-3 mt-2 text-xs text-neutral-500">
              <span className="flex items-center gap-1"><MapPin size={12} />{appointment.hospital}</span>
              <span className="flex items-center gap-1"><Calendar size={12} />{appointment.date} · {appointment.time}</span>
            </div>
            <p className="text-xs text-neutral-500 mt-2"><strong>Type:</strong> {appointment.consultationType}</p>
            {appointment.symptoms && <p className="text-xs text-neutral-500 mt-1"><strong>Symptoms:</strong> {appointment.symptoms}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setViewOpen(true)}><Eye size={12} /> View</Button>
            {canModify && (
              <>
                <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setRescheduleOpen(true)}><RefreshCw size={12} /> Reschedule</Button>
                <Button variant="destructive" size="sm" onClick={() => setCancelOpen(true)}><X size={12} /> Cancel</Button>
              </>
            )}
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => showToast('Appointment slip downloaded (demo)')}>
              <Download size={12} /> Slip
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">{appointment.id}</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm text-neutral-700">
            <p><strong>Doctor:</strong> {appointment.doctorName}</p>
            <p><strong>Department:</strong> {appointment.department}</p>
            <p><strong>Hospital:</strong> {appointment.hospital}</p>
            <p><strong>Date:</strong> {appointment.date} at {appointment.time}</p>
            <p><strong>Status:</strong> {appointment.status}</p>
            <p><strong>Consultation:</strong> {appointment.consultationType}</p>
            <p><strong>Symptoms:</strong> {appointment.symptoms}</p>
            <p><strong>Notes:</strong> <ExpandableText text={appointment.notes} maxLength={50} /></p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">Reschedule Appointment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-neutral-600">New Date</label>
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className={patientInput} />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-600">New Time</label>
              <input value={newTime} onChange={(e) => setNewTime(e.target.value)} placeholder="10:00 AM" className={patientInput} />
            </div>
            <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={() => { rescheduleAppointment(appointment.id, newDate, newTime); setRescheduleOpen(false); }}>
              Confirm Reschedule
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">Cancel Appointment?</DialogTitle></DialogHeader>
          <p className="text-sm text-neutral-500">Are you sure you want to cancel this appointment?</p>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" className="border-neutral-200" onClick={() => setCancelOpen(false)}>Keep</Button>
            <Button variant="destructive" onClick={() => { cancelAppointment(appointment.id); setCancelOpen(false); }}>Cancel Appointment</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
