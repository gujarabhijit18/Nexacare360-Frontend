import { Smile, Frown, Meh, TrendingUp, MessageSquare } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const sentimentKpis = [
  { title: 'Avg Score', value: '4.6/5', trend: '+0.2 this week', icon: Smile, color: 'emerald' as const },
  { title: 'Satisfied', value: '72%', trend: 'Positive sentiment', icon: Smile, color: 'emerald' as const },
  { title: 'Neutral', value: '18%', trend: 'Stable', icon: Meh, color: 'blue' as const },
  { title: 'Frustrated', value: '8%', trend: '-2% vs last week', icon: Frown, color: 'amber' as const },
  { title: 'Reviews', value: 156, trend: 'This month', icon: MessageSquare, color: 'indigo' as const },
];

export const sentimentDistribution = [
  { name: 'Satisfied', value: 72, color: '#10b981' },
  { name: 'Neutral', value: 18, color: '#3b82f6' },
  { name: 'Frustrated', value: 7, color: '#f59e0b' },
  { name: 'Angry', value: 3, color: '#f43f5e' },
];

export const satisfactionCards = [
  { department: 'Cardiology', score: 4.8, trend: 'up' },
  { department: 'Emergency', score: 4.2, trend: 'stable' },
  { department: 'Pediatrics', score: 4.9, trend: 'up' },
];

export const complaintAnalytics = [
  { id: 'C-1', topic: 'Wait times', count: 12, sentiment: 'frustrated' },
  { id: 'C-2', topic: 'Billing clarity', count: 5, sentiment: 'neutral' },
  { id: 'C-3', topic: 'Staff courtesy', count: 2, sentiment: 'satisfied' },
];

export const sentimentRecommendations: AIRecommendation[] = [
  { id: 'sr-1', title: 'Address wait times', action: 'ER feedback trending negative — add express lane', priority: 'high' },
];

export const sentimentActivity: ActivityItem[] = [
  { id: 'sa-1', title: 'Positive review — Pediatrics 5★', time: '1 hr ago', icon: Smile, type: 'success' },
  { id: 'sa-2', title: 'Complaint logged — ER wait time', time: '3 hrs ago', icon: Frown, type: 'warning' },
];
