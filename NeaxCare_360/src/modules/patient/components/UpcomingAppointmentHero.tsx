import { useState } from 'react';
import { Calendar, Eye, MapPin, Clock, Stethoscope, ArrowRight, ShieldCheck } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getInitials } from '../services/patientPortalApi';
import { patientDialogContent } from '../styles';
import type { Appointment } from '../types';
import { StatusBadge } from './StatusBadge';

export function UpcomingAppointmentHero({ appointment }: { appointment: Appointment | null }) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!appointment) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-200/90 bg-white/70 p-6 sm:p-8 text-center backdrop-blur-sm">
        <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto mb-3 text-indigo-600">
          <Calendar size={20} />
        </div>
        <h4 className="text-sm font-bold text-slate-800">No Upcoming Appointments</h4>
        <p className="text-xs text-slate-500 mt-1">
          You have no appointments scheduled at this moment. You can book an appointment anytime.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 p-6 sm:p-7 text-white shadow-xl shadow-indigo-950/15">
        {/* Subtle decorative background circles */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="pointer-events-none absolute -left-12 -bottom-12 h-56 w-56 rounded-full bg-cyan-500/10 blur-2xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5 min-w-0">
            {appointment.doctorPhoto ? (
              <img
                src={appointment.doctorPhoto}
                alt={appointment.doctorName}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-2 border-white/20 shadow-lg object-cover shrink-0"
              />
            ) : (
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-2 border-white/20 shadow-lg bg-gradient-to-tr from-indigo-500 to-cyan-400 text-white font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0">
                {getInitials(appointment.doctorName)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-300/30 text-[10px] font-bold text-indigo-200 uppercase tracking-wider backdrop-blur-sm">
                  Next Scheduled Visit
                </span>
                <StatusBadge status={appointment.status} />
                <span className="text-[10px] text-indigo-200/80 font-mono">
                  #{appointment.id}
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                {appointment.doctorName}
              </h3>
              <p className="text-xs sm:text-sm text-cyan-200 font-semibold flex items-center gap-1.5 mt-0.5">
                <Stethoscope size={14} className="shrink-0 text-cyan-300" />
                {appointment.department}
                <span className="text-white/40">•</span>
                <span className="text-indigo-200 font-normal">{appointment.consultationType}</span>
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-indigo-100/90 font-medium">
                <span className="flex items-center gap-1.5 bg-white/10 backdrop-blur-sm px-3 py-1 rounded-xl border border-white/10">
                  <Calendar size={13} className="text-cyan-300" />
                  {appointment.date}
                </span>
                <span className="flex items-center gap-1.5 bg-white/10 backdrop-blur-sm px-3 py-1 rounded-xl border border-white/10">
                  <Clock size={13} className="text-cyan-300" />
                  {appointment.time}
                </span>
                <span className="flex items-center gap-1.5 text-white/80">
                  <MapPin size={13} className="text-indigo-300" />
                  {appointment.hospital}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
            <Button
              onClick={() => setDetailsOpen(true)}
              className="bg-white hover:bg-slate-100 text-indigo-900 font-bold text-xs rounded-xl shadow-md h-10 px-4 transition-all"
            >
              <Eye size={14} className="mr-1.5" />
              View Details
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="text-indigo-600" size={18} />
              Appointment Details
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3.5 text-xs sm:text-sm text-slate-700 mt-2">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Appointment ID</span>
                <span className="font-mono font-bold text-slate-900">{appointment.id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Status</span>
                <StatusBadge status={appointment.status} />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Doctor</span>
                <span className="font-bold text-slate-900">{appointment.doctorName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Department</span>
                <span className="font-semibold text-indigo-600">{appointment.department}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Hospital</span>
                <span className="font-medium text-slate-900">{appointment.hospital}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Date & Time</span>
                <span className="font-bold text-slate-900">{appointment.date} at {appointment.time}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-medium">Consultation Type</span>
                <span className="font-semibold text-slate-900">{appointment.consultationType}</span>
              </div>
            </div>

            {appointment.symptoms && (
              <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/60">
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Reported Symptoms</p>
                <p className="font-medium text-slate-800">{appointment.symptoms}</p>
              </div>
            )}
            {appointment.notes && (
              <div className="rounded-xl border border-slate-100 p-3 bg-slate-50/60">
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Doctor / Clinic Notes</p>
                <ExpandableText text={appointment.notes} maxLength={60} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
