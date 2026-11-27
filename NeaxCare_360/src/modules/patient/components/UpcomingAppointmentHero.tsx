import { useState } from 'react';
import { Calendar, Eye, MapPin } from 'lucide-react';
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
      <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center">
        <p className="text-neutral-500">No upcoming appointments</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          {appointment.doctorPhoto ? (
            <img
              src={appointment.doctorPhoto}
              alt={appointment.doctorName}
              className="h-20 w-20 rounded-2xl border-2 border-white shadow-md object-cover shrink-0"
            />
          ) : (
            <div className="h-20 w-20 rounded-2xl border-2 border-white shadow-md bg-indigo-100 text-indigo-700 font-extrabold text-xl flex items-center justify-center shrink-0">
              {getInitials(appointment.doctorName)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge status={appointment.status} />
              <span className="text-[10px] text-neutral-500 font-mono">{appointment.id}</span>
            </div>
            <h3 className="text-xl font-bold text-neutral-900">{appointment.doctorName}</h3>
            <p className="text-sm text-indigo-600 font-medium">{appointment.department}</p>
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-neutral-600">
              <span className="flex items-center gap-1">
                <MapPin size={14} />
                {appointment.hospital}
              </span>
              <span className="flex items-center gap-1">
                <Calendar size={14} />
                {appointment.date} · {appointment.time}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="border-neutral-200 bg-white"
              onClick={() => setDetailsOpen(true)}
            >
              <Eye size={14} /> View Details
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">Appointment Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-neutral-700">
            <p>
              <strong>ID:</strong> {appointment.id}
            </p>
            <p>
              <strong>Doctor:</strong> {appointment.doctorName}
            </p>
            <p>
              <strong>Department:</strong> {appointment.department}
            </p>
            <p>
              <strong>Hospital:</strong> {appointment.hospital}
            </p>
            <p>
              <strong>Date &amp; Time:</strong> {appointment.date} at {appointment.time}
            </p>
            <p>
              <strong>Type:</strong> {appointment.consultationType}
            </p>
            {appointment.symptoms && (
              <p>
                <strong>Symptoms:</strong> {appointment.symptoms}
              </p>
            )}
            {appointment.notes && (
              <p>
                <strong>Notes:</strong> <ExpandableText text={appointment.notes} maxLength={50} />
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
