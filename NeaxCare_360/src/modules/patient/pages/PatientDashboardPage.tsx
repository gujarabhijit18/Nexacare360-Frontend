import { useMemo } from 'react';
import {
  Calendar,
  ClipboardList,
  Pill,
  FlaskConical,
  FileText,
  Bell,
  CalendarPlus,
  Download,
  User,
} from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { recentActivity } from '../data/dashboardData';
import {
  PatientPageHeader,
  StatCard,
  UpcomingAppointmentHero,
  QuickActionButton,
  RecentActivityList,
  SkeletonCard,
} from '../components';

export function PatientDashboardPage() {
  const { patient, appointments, dashboardStats, isLoading } = usePatientPortal();

  const upcoming = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return appointments
      .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
      .sort((a, b) => {
        if (a.date === today && b.date !== today) return -1;
        if (b.date === today && a.date !== today) return 1;
        return a.date.localeCompare(b.date);
      })[0] ?? null;
  }, [appointments]);

  const upcomingCount = appointments.filter((a) => a.status === 'Upcoming' || a.status === 'Today').length;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Welcome back, {patient.firstName}!</h2>
        <p className="text-slate-600 text-sm mt-1">Here&apos;s your health overview for today.</p>
      </div>

      <PatientPageHeader title="Dashboard" subtitle="Your healthcare at a glance" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Upcoming Appointments" value={upcomingCount} hint="Scheduled visits" icon={Calendar} accent="indigo" />
        <StatCard title="Total Appointments" value={dashboardStats.totalAppointments} hint="All time" icon={ClipboardList} accent="cyan" />
        <StatCard title="Active Prescriptions" value={dashboardStats.activePrescriptions} hint="Current medications" icon={Pill} accent="emerald" />
        <StatCard title="Pending Lab Reports" value={dashboardStats.pendingLabReports} hint="Awaiting results" icon={FlaskConical} accent="amber" />
        <StatCard title="Medical Records" value={dashboardStats.medicalRecords} hint="Visit history" icon={FileText} accent="violet" />
        <StatCard title="Notifications" value={dashboardStats.unreadNotifications} hint="Unread alerts" icon={Bell} accent="rose" />
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-3">Next Appointment</h3>
        <UpcomingAppointmentHero appointment={upcoming} />
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <QuickActionButton label="Book Appointment" icon={CalendarPlus} to="/patient/book" color="indigo" />
          <QuickActionButton label="View Appointments" icon={Calendar} to="/patient/appointments" color="cyan" />
          <QuickActionButton label="Medical Records" icon={FileText} to="/patient/records" color="emerald" />
          <QuickActionButton label="Lab Reports" icon={FlaskConical} to="/patient/lab-reports" color="amber" />
          <QuickActionButton label="Prescriptions" icon={Download} to="/patient/prescriptions" color="violet" />
          <QuickActionButton label="Update Profile" icon={User} to="/patient/profile" color="rose" />
        </div>
      </div>

      <RecentActivityList items={recentActivity} />
    </div>
  );
}
