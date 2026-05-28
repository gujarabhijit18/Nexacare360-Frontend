import { DollarSign, CreditCard, AlertCircle, TrendingUp, Clock } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const billingKpis = [
  { title: 'Revenue Today', value: '$12.4K', trend: '+12% vs yesterday', icon: DollarSign, color: 'emerald' as const },
  { title: 'Pending Payments', value: 18, trend: '$8.2K outstanding', icon: Clock, color: 'amber' as const },
  { title: 'AI Suggestions', value: 7, trend: 'Actionable insights', icon: TrendingUp, color: 'indigo' as const },
  { title: 'Collection Rate', value: '94%', trend: '+2% this week', icon: CreditCard, color: 'cyan' as const },
  { title: 'Overdue', value: 4, trend: 'Follow-up recommended', icon: AlertCircle, color: 'rose' as const },
];

export const billingSuggestions = [
  { id: 'BS-1', patient: 'Eleanor Vance', amount: 1450, suggestion: 'Offer payment plan — 3 installments', confidence: 92 },
  { id: 'BS-2', patient: 'Arthur Dent', amount: 320, suggestion: 'Send WhatsApp payment reminder', confidence: 88 },
  { id: 'BS-3', patient: 'Tony Stark', amount: 8900, suggestion: 'Insurance pre-auth likely approved', confidence: 95 },
];

export const revenueChartData = [
  { month: 'Jan', revenue: 185000, predicted: 190000 },
  { month: 'Feb', revenue: 198000, predicted: 205000 },
  { month: 'Mar', revenue: 212000, predicted: 218000 },
  { month: 'Apr', revenue: 225000, predicted: 235000 },
  { month: 'May', revenue: 240000, predicted: 252000 },
];

export const pendingPayments = [
  { id: 'PP-1', patient: 'Bruce Banner', amount: 450, dueDate: '2026-05-24', status: 'Pending' },
  { id: 'PP-2', patient: 'Diana Prince', amount: 1200, dueDate: '2026-05-25', status: 'Overdue' },
  { id: 'PP-3', patient: 'Clark Kent', amount: 180, dueDate: '2026-05-26', status: 'Pending' },
];

export const paymentTrend = [
  { week: 'W1', collected: 42000, predicted: 45000 },
  { week: 'W2', collected: 48000, predicted: 47000 },
  { week: 'W3', collected: 51000, predicted: 52000 },
  { week: 'W4', collected: 44000, predicted: 49000 },
];

export const billingRecommendations: AIRecommendation[] = [
  { id: 'br-1', title: 'Batch reminders', action: 'Send payment reminders to 4 overdue accounts', priority: 'high' },
  { id: 'br-2', title: 'Insurance follow-up', action: 'Verify 2 pending claims for faster collection', priority: 'medium' },
];

export const billingActivity: ActivityItem[] = [
  { id: 'ba-1', title: 'Payment received — Eleanor Vance $1,450', time: '10 min ago', icon: DollarSign, type: 'success' },
  { id: 'ba-2', title: 'AI suggested payment plan — Arthur Dent', time: '1 hr ago', icon: TrendingUp, type: 'info' },
];
