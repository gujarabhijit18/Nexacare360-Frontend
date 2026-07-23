import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  PatientPageHeader,
  FilterTabs,
  AppointmentCard,
  EmptyState,
  SkeletonList,
} from '../components';

const FILTERS = ['All', 'Upcoming', 'Completed', 'Cancelled', 'Today', 'This Month'];

export function PatientAppointmentsPage() {
  const { appointments, isLoading } = usePatientPortal();
  const [filter, setFilter] = useState('All');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = today.slice(0, 7);
    return appointments.filter((a) => {
      if (filter === 'All') return true;
      if (filter === 'Upcoming') return a.status === 'Upcoming' || a.status === 'Today';
      if (filter === 'Completed') return a.status === 'Completed';
      if (filter === 'Cancelled') return a.status === 'Cancelled';
      if (filter === 'Today') return a.date === today || a.status === 'Today';
      if (filter === 'This Month') return a.date.startsWith(thisMonth);
      return true;
    });
  }, [appointments, filter]);

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <div className="space-y-6">
      <PatientPageHeader title="My Appointments" subtitle="View and manage your appointments" />
      <FilterTabs tabs={FILTERS} active={filter} onChange={setFilter} />
      {filtered.length === 0 ? (
        <EmptyState
          title="No appointments found"
          message="No appointments match your current filter."
          actionLabel="Book Appointment"
          onAction={() => navigate('/patient/book')}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((appt) => (
            <AppointmentCard key={appt.id} appointment={appt} />
          ))}
        </div>
      )}
    </div>
  );
}
