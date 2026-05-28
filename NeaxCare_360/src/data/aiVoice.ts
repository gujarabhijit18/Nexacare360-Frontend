import { Phone, CheckCircle, Clock, RotateCcw, Volume2 } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const voiceKpis = [
  { title: 'Calls Today', value: 42, trend: '+8% vs yesterday', icon: Phone, color: 'blue' as const },
  { title: 'Success Rate', value: '87%', trend: 'Target: 85%', icon: CheckCircle, color: 'emerald' as const },
  { title: 'In Queue', value: 6, trend: 'Processing hourly', icon: Clock, color: 'amber' as const },
  { title: 'Retries', value: 3, trend: 'Auto-retry enabled', icon: RotateCcw, color: 'rose' as const },
  { title: 'Avg Duration', value: '45s', trend: 'Voice bot active', icon: Volume2, color: 'purple' as const },
];

export const liveCalls = [
  { id: 'CALL-01', patientName: 'Eleanor Vance', phone: '+1 555-0101', status: 'Connected', duration: '0:32' },
  { id: 'CALL-02', patientName: 'Arthur Dent', phone: '+1 555-0102', status: 'Ringing', duration: '0:08' },
  { id: 'CALL-03', patientName: 'Tony Stark', phone: '+1 555-0103', status: 'Queued', duration: '—' },
];

export const callQueue = [
  { id: 'REM-V01', patientName: 'Sarah Connor', channel: 'Voice Call', status: 'Pending', time: '10:30 AM', retries: 0 },
  { id: 'REM-V02', patientName: 'Bruce Banner', channel: 'Voice Call', status: 'Failed', time: '09:15 AM', retries: 2 },
  { id: 'REM-V03', patientName: 'Diana Prince', channel: 'Voice Call', status: 'Confirmed', time: '08:00 AM', retries: 0 },
  { id: 'REM-V04', patientName: 'Clark Kent', channel: 'Voice Call', status: 'Processing', time: '11:00 AM', retries: 1 },
];

export const callAnalytics = [
  { day: 'Mon', completed: 38, failed: 4 },
  { day: 'Tue', completed: 42, failed: 3 },
  { day: 'Wed', completed: 45, failed: 5 },
  { day: 'Thu', completed: 40, failed: 2 },
  { day: 'Fri', completed: 48, failed: 4 },
  { day: 'Sat', completed: 22, failed: 1 },
  { day: 'Sun', completed: 18, failed: 2 },
];

export const voiceRecommendations: AIRecommendation[] = [
  { id: 'vr-1', title: 'Retry failed calls', action: '3 patients missed — schedule 2h retry', priority: 'high' },
  { id: 'vr-2', title: 'Peak hour staffing', action: 'Add voice bot capacity 9–11 AM', priority: 'medium' },
];

export const voiceActivity: ActivityItem[] = [
  { id: 'va-1', title: 'Call confirmed — Eleanor Vance', time: '2 min ago', icon: Phone, type: 'success' },
  { id: 'va-2', title: 'Retry dispatched — Bruce Banner', time: '15 min ago', icon: RotateCcw, type: 'warning' },
  { id: 'va-3', title: 'Voice bot session started', time: '1 hr ago', icon: Volume2, type: 'info' },
];

export const voiceNotifications = [
  { id: 'vn-1', text: '3 calls failed in last hour — auto-retry scheduled', time: '5 min ago' },
  { id: 'vn-2', text: 'Peak call volume expected 10–11 AM', time: '30 min ago' },
];
