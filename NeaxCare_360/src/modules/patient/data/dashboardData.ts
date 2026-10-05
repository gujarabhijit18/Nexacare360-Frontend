import type { ActivityItem, DashboardStats } from '../types';
import { initialAppointments } from './appointments';
import { initialLabReports } from './labReports';
import { initialPrescriptions } from './prescriptions';
import { initialRecords } from './records';
import { initialNotifications } from './notifications';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function computeDashboardStats(): DashboardStats {
  const upcoming = initialAppointments.filter(
    (a) => a.status === 'Upcoming' || a.status === 'Today'
  ).length;
  return {
    totalAppointments: initialAppointments.length,
    activePrescriptions: initialPrescriptions.filter((p) =>
      p.medicines.some((m) => m.duration === 'Ongoing')
    ).length || initialPrescriptions.length,
    pendingLabReports: initialLabReports.filter((r) => r.status === 'Pending').length,
    medicalRecords: initialRecords.length,
    unreadNotifications: initialNotifications.filter((n) => !n.read).length,
  };
}

export const recentActivity: ActivityItem[] = [
  {
    id: 'ACT-001',
    type: 'appointment',
    title: 'Appointment Booked',
    description: 'Endocrinology follow-up with Dr. Rajesh Kumar confirmed',
    timestamp: '2026-03-14T10:00:00',
  },
  {
    id: 'ACT-002',
    type: 'lab',
    title: 'Lab Report Ready',
    description: 'Complete Blood Count (CBC) report is available',
    timestamp: '2026-03-15T14:30:00',
  },
  {
    id: 'ACT-003',
    type: 'prescription',
    title: 'Prescription Added',
    description: 'New prescription from Dr. Priya Nair for fever treatment',
    timestamp: '2026-03-15T12:00:00',
  },
  {
    id: 'ACT-004',
    type: 'record',
    title: 'Doctor Updated Record',
    description: 'Dr. Rajesh Kumar updated diabetes management notes',
    timestamp: '2026-01-20T16:00:00',
  },
  {
    id: 'ACT-005',
    type: 'reminder',
    title: 'Reminder Notification',
    description: 'Cardiology appointment reminder sent for today',
    timestamp: '2026-03-21T08:00:00',
  },
];

export function getUpcomingAppointment() {
  const today = new Date().toISOString().split('T')[0];
  const upcoming = initialAppointments
    .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
    .sort((a, b) => {
      if (a.date === today && b.date !== today) return -1;
      if (b.date === today && a.date !== today) return 1;
      return a.date.localeCompare(b.date);
    });
  return upcoming[0] ?? null;
}
