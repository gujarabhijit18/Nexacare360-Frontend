import { useState } from 'react';
import { Calendar, Eye, MapPin, RefreshCw, X, Clock, Stethoscope, Video, UserCheck } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { getInitials } from '../services/patientPortalApi';
import { patientCardHover, patientDialogContent, patientInput } from '../styles';
import type { Appointment } from '../types';
import { StatusBadge } from './StatusBadge';

interface AppointmentCardProps {
  appointment: Appointment;
}

export function AppointmentCard({ appointment }: AppointmentCardProps) {
  const { cancelAppointment, rescheduleAppointment } = usePatientPortal();
  const [viewOpen, setViewOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newDate, setNewDate] = useState(appointment.date);
  const [newTime, setNewTime] = useState(appointment.time);

  const canModify = appointment.status === 'Upcoming' || appointment.status === 'Today';

  const handleReschedule = async () => {
    if (!newDate || !newTime) return;
    setSubmitting(true);
    try {
      await rescheduleAppointment(appointment.id, newDate, newTime);
      setRescheduleOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      await cancelAppointment(appointment.id);
      setCancelOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className={`p-5 ${patientCardHover}`}>
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          {appointment.doctorPhoto ? (
            <img
              src={appointment.doctorPhoto}
              alt={appointment.doctorName}
              className="h-14 w-14 rounded-2xl object-cover border border-slate-200 shrink-0 shadow-xs"
            />
          ) : (
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-50 to-indigo-100/70 border border-indigo-200/60 text-indigo-700 font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
              {getInitials(appointment.doctorName)}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <StatusBadge status={appointment.status} />
              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                #{appointment.id}
              </span>
              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                {appointment.consultationType === 'Video' ? <Video size={11} /> : <UserCheck size={11} />}
                {appointment.consultationType}
              </span>
            </div>

            <h4 className="font-bold text-slate-900 text-base">{appointment.doctorName}</h4>
            <p className="text-xs text-indigo-600 font-medium flex items-center gap-1 mt-0.5">
              <Stethoscope size={12} />
              {appointment.department}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs text-slate-600 font-medium">
              <span className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/60 px-2.5 py-1 rounded-lg">
                <Calendar size={13} className="text-indigo-500" />
                {appointment.date}
              </span>
              <span className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/60 px-2.5 py-1 rounded-lg">
                <Clock size={13} className="text-indigo-500" />
                {appointment.time}
              </span>
              <span className="flex items-center gap-1 text-slate-500">
                <MapPin size={13} className="text-slate-400" />
                {appointment.hospital}
              </span>
            </div>

            {appointment.symptoms && (
              <p className="text-xs text-slate-500 mt-2 line-clamp-1">
                <span className="font-semibold text-slate-700">Symptoms:</span> {appointment.symptoms}
              </p>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0 self-start sm:self-center">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl"
              onClick={() => setViewOpen(true)}
            >
              <Eye size={13} className="mr-1" /> View
            </Button>
            {canModify && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-indigo-200/80 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-xl"
                  onClick={() => setRescheduleOpen(true)}
                >
                  <RefreshCw size={12} className="mr-1" /> Reschedule
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="rounded-xl text-xs font-semibold"
                  onClick={() => setCancelOpen(true)}
                >
                  <X size={12} className="mr-1" /> Cancel
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* View Appointment Modal */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>Appointment #{appointment.id}</span>
              <StatusBadge status={appointment.status} />
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs sm:text-sm text-slate-700 mt-2">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
              <p><strong>Doctor:</strong> {appointment.doctorName}</p>
              <p><strong>Department:</strong> {appointment.department}</p>
              <p><strong>Hospital:</strong> {appointment.hospital}</p>
              <p><strong>Schedule:</strong> {appointment.date} at {appointment.time}</p>
              <p><strong>Type:</strong> {appointment.consultationType}</p>
            </div>
            {appointment.symptoms && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Symptoms</p>
                <p>{appointment.symptoms}</p>
              </div>
            )}
            {appointment.notes && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Doctor Notes</p>
                <ExpandableText text={appointment.notes} maxLength={60} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Reschedule Modal */}
      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">Reschedule Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-xs sm:text-sm mt-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">New Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className={patientInput}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">New Time</label>
              <input
                type="text"
                placeholder="e.g. 10:30 AM"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className={patientInput}
              />
            </div>
          </div>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => setRescheduleOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={handleReschedule} disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
              {submitting ? 'Updating...' : 'Confirm Reschedule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Modal */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600">Cancel Appointment</DialogTitle>
          </DialogHeader>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            Are you sure you want to cancel your appointment with <strong>{appointment.doctorName}</strong> on {appointment.date} at {appointment.time}?
          </p>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => setCancelOpen(false)} className="rounded-xl">Keep Appointment</Button>
            <Button variant="destructive" onClick={handleCancel} disabled={submitting} className="rounded-xl">
              {submitting ? 'Cancelling...' : 'Yes, Cancel Appointment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
