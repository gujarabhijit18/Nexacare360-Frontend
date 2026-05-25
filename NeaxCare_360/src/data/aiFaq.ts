import { HelpCircle, MessageSquare, TrendingUp, Users, Clock } from 'lucide-react';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const faqKpis = [
  { title: 'Queries Today', value: 89, trend: '+18% vs yesterday', icon: MessageSquare, color: 'indigo' as const },
  { title: 'Resolved', value: '94%', trend: 'Auto-answered', icon: HelpCircle, color: 'emerald' as const },
  { title: 'Avg Response', value: '1.2s', trend: 'AI latency', icon: Clock, color: 'cyan' as const },
  { title: 'Top Topic', value: 'Hours', trend: '32% of queries', icon: TrendingUp, color: 'blue' as const },
  { title: 'Escalations', value: 5, trend: 'To human staff', icon: Users, color: 'amber' as const },
];

export const suggestedQuestions = [
  'What are your visiting hours?',
  'How do I reschedule an appointment?',
  'Where is the emergency entrance?',
  'What insurance do you accept?',
  'How do I get my lab results?',
];

export const queryAnalytics = [
  { topic: 'Visiting hours', count: 28, pct: 32 },
  { topic: 'Appointments', count: 22, pct: 25 },
  { topic: 'Insurance', count: 15, pct: 17 },
  { topic: 'Billing', count: 12, pct: 13 },
  { topic: 'Other', count: 12, pct: 13 },
];

export const faqActivity: ActivityItem[] = [
  { id: 'fa-1', title: '42 queries resolved in last hour', time: 'Just now', icon: HelpCircle, type: 'success' },
];

export const faqCannedResponses = [
  { role: 'assistant' as const, text: 'Our visiting hours are 8 AM – 8 PM daily. ICU has restricted hours.' },
  { role: 'assistant' as const, text: 'To reschedule, reply to your appointment reminder or call reception.' },
  { role: 'assistant' as const, text: 'We accept most major insurance providers including BlueCross, Aetna, and UnitedHealth.' },
];
