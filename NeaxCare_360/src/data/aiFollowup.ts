import { UserCheck, Calendar, MessageSquare, CheckCircle, Clock } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const followupKpis = [
  { title: 'Active Follow-ups', value: 34, trend: '12 due today', icon: UserCheck, color: 'indigo' as const },
  { title: 'Responded', value: 28, trend: '82% response rate', icon: CheckCircle, color: 'emerald' as const },
  { title: 'Scheduled', value: 15, trend: 'Next 48 hours', icon: Calendar, color: 'blue' as const },
  { title: 'Pending Reply', value: 6, trend: 'Auto-reminder sent', icon: Clock, color: 'amber' as const },
  { title: 'Messages Sent', value: 89, trend: 'SMS + WhatsApp', icon: MessageSquare, color: 'cyan' as const },
];

export const followupQueue = [
  { id: 'FU-1', patient: 'Eleanor Vance', type: 'Post-op check', due: '2026-05-25', status: 'Scheduled', response: 'Confirmed' },
  { id: 'FU-2', patient: 'Arthur Dent', type: 'Lab results', due: '2026-05-24', status: 'Pending', response: 'No reply' },
  { id: 'FU-3', patient: 'Sarah Connor', type: 'Medication review', due: '2026-05-26', status: 'Scheduled', response: 'Confirmed' },
  { id: 'FU-4', patient: 'Bruce Banner', type: 'Wound care', due: '2026-05-24', status: 'Overdue', response: 'Escalated' },
];

export const followupTimeline = [
  { patient: 'Eleanor Vance', events: ['Appointment completed', '24h follow-up sent', 'Patient confirmed'] },
  { patient: 'Arthur Dent', events: ['Lab results ready', 'Reminder sent', 'Awaiting response'] },
];

export const scheduleStats = { today: 8, thisWeek: 34, completed: 28, overdue: 2 };

export const followupRecommendations: AIRecommendation[] = [
  { id: 'fr-1', title: 'Escalate overdue', action: '2 follow-ups past due — call patients', priority: 'high' },
  { id: 'fr-2', title: 'Batch SMS', action: 'Send lab result notifications to 5 patients', priority: 'medium' },
];

export const followupActivity: ActivityItem[] = [
  { id: 'fa-1', title: 'Follow-up confirmed — Eleanor Vance', time: '1 hr ago', icon: CheckCircle, type: 'success' },
  { id: 'fa-2', title: 'Reminder sent — Arthur Dent', time: '3 hrs ago', icon: MessageSquare, type: 'info' },
];
