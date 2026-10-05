import type { NotificationItem } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const initialNotifications: NotificationItem[] = [
  // Rahul Sharma (PAT-NC-001) at Hosp 1 (HOSP-001)
  {
    id: 'NOTIF-001',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    category: 'Appointments',
    icon: 'calendar',
    title: 'Appointment Reminder',
    description: 'Your cardiology appointment with Dr. Ananya Mehta is today at 10:30 AM at NexaCare Hospital Pune.',
    date: '2026-07-26T08:00:00',
    read: false,
  },
  {
    id: 'NOTIF-002',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    category: 'Reports',
    icon: 'flask',
    title: 'Lab Sample Processing',
    description: 'Your HbA1c lab sample is currently being processed at NexaCare Pune Central Lab.',
    date: '2026-07-25T14:30:00',
    read: false,
  },
  {
    id: 'NOTIF-003',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-001',
    category: 'Medicines',
    icon: 'pill',
    title: 'Medication Refill Reminder',
    description: 'Time to refill Metformin 500mg prescription.',
    date: '2026-07-24T12:00:00',
    read: false,
  },

  // Priya Sharma (PAT-NC-002) at Hosp 1
  {
    id: 'NOTIF-004',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-002',
    category: 'Appointments',
    icon: 'calendar',
    title: 'Antenatal Checkup Reminder',
    description: 'Upcoming checkup with Dr. Priya Nair in 3 days.',
    date: '2026-07-25T09:00:00',
    read: false,
  },

  // Aarav Sharma (PAT-NC-003) at Hosp 1
  {
    id: 'NOTIF-005',
    hospitalId: 'HOSP-001',
    patientId: 'PAT-NC-003',
    category: 'General',
    icon: 'bell',
    title: 'Immunization Schedule',
    description: 'Aarav\'s booster dose immunization is scheduled for this week.',
    date: '2026-07-23T10:00:00',
    read: false,
  },
];
