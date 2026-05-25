import { MessageCircle, Send, CheckCircle, Clock, Users } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const whatsappKpis = [
  { title: 'Messages Sent', value: 342, trend: 'Today', icon: Send, color: 'emerald' as const },
  { title: 'Delivered', value: '98%', trend: 'Delivery rate', icon: CheckCircle, color: 'cyan' as const },
  { title: 'Auto-Replies', value: 128, trend: 'AI handled', icon: MessageCircle, color: 'indigo' as const },
  { title: 'Templates', value: 12, trend: 'Active', icon: Clock, color: 'blue' as const },
  { title: 'Patients', value: 89, trend: 'Engaged today', icon: Users, color: 'purple' as const },
];

export const chatPreviews = [
  { id: 'WA-1', patient: 'Eleanor Vance', lastMessage: 'Your appointment is confirmed for May 25 at 10:00 AM.', time: '10:30 AM', unread: false },
  { id: 'WA-2', patient: 'Arthur Dent', lastMessage: 'Reply YES to confirm or RESCHEDULE to change.', time: '9:15 AM', unread: true },
  { id: 'WA-3', patient: 'Tony Stark', lastMessage: 'Lab results are ready. View at patient portal.', time: '8:00 AM', unread: false },
];

export const messageTemplates = [
  { id: 'T-1', name: 'Appointment Reminder 24h', preview: 'Hi {name}, reminder: appointment tomorrow at {time}.' },
  { id: 'T-2', name: 'Payment Reminder', preview: 'Hi {name}, your balance of ${amount} is due.' },
  { id: 'T-3', name: 'Lab Results Ready', preview: 'Hi {name}, your lab results are available.' },
];

export const deliveryAnalytics = [
  { day: 'Mon', sent: 120, delivered: 118, read: 96 },
  { day: 'Tue', sent: 135, delivered: 132, read: 108 },
  { day: 'Wed', sent: 128, delivered: 126, read: 102 },
];

export const whatsappRecommendations: AIRecommendation[] = [
  { id: 'wa-1', title: 'Enable 1h reminder', action: 'Reduce no-shows by 15% — activate template T-1', priority: 'medium' },
];

export const whatsappActivity: ActivityItem[] = [
  { id: 'waa-1', title: 'Auto-reply sent — Arthur Dent', time: '15 min ago', icon: MessageCircle, type: 'success' },
];
