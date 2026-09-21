export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low';
export type NotificationStatus = 'unread' | 'read' | 'acknowledged' | 'completed' | 'expired';

export type NotificationCategory =
  | 'critical'
  | 'medication'
  | 'doctor'
  | 'vitals'
  | 'patient'
  | 'tasks'
  | 'system';

export interface NurseNotification {
  id: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  status: NotificationStatus;
  title: string;
  description: string;
  timestamp: string;
  relativeTime: string;
  patient?: {
    name: string;
    id: string;
    photo: string;
    room: string;
  };
  medication?: {
    name: string;
    dosage: string;
    route: string;
    scheduledTime: string;
    remainingMinutes: number;
  };
  actions: NotificationAction[];
}

export interface NotificationAction {
  label: string;
  variant: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: string;
}

// Removed mock notifications
export const nurseNotifications: NurseNotification[] = [];

export const CATEGORY_CONFIG: Record<NotificationCategory, { label: string; color: string; bg: string; border: string; icon: string }> = {
  critical: { label: 'Critical Alerts', color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30', icon: 'Siren' },
  medication: { label: 'Medication', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: 'Pill' },
  doctor: { label: 'Doctor Orders', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30', icon: 'Stethoscope' },
  vitals: { label: 'Vitals', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: 'HeartPulse' },
  patient: { label: 'Patient Updates', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', icon: 'User' },
  tasks: { label: 'Tasks', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', icon: 'ClipboardList' },
  system: { label: 'System', color: 'text-neutral-400', bg: 'bg-neutral-500/10', border: 'border-neutral-500/30', icon: 'Server' },
};

export const PRIORITY_CONFIG: Record<NotificationPriority, { label: string; color: string; bg: string; dot: string }> = {
  critical: { label: 'Critical', color: 'text-rose-300', bg: 'bg-rose-500/20 border-rose-500/40', dot: 'bg-rose-500' },
  high: { label: 'High', color: 'text-orange-300', bg: 'bg-orange-500/20 border-orange-500/40', dot: 'bg-orange-500' },
  medium: { label: 'Medium', color: 'text-amber-300', bg: 'bg-amber-500/20 border-amber-500/40', dot: 'bg-amber-500' },
  low: { label: 'Low', color: 'text-neutral-400', bg: 'bg-neutral-500/20 border-neutral-500/40', dot: 'bg-neutral-500' },
};

export const STATUS_CONFIG: Record<NotificationStatus, { label: string; color: string }> = {
  unread: { label: 'Unread', color: 'text-blue-400' },
  read: { label: 'Read', color: 'text-neutral-400' },
  acknowledged: { label: 'Acknowledged', color: 'text-amber-400' },
  completed: { label: 'Completed', color: 'text-emerald-400' },
  expired: { label: 'Expired', color: 'text-neutral-500' },
};
