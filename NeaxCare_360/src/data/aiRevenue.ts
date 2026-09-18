import { LineChart, DollarSign, TrendingUp, PieChart, AlertCircle } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';
import { revenueForecast } from './forecast';
import { monthlyFinancials } from './revenue';

export const revenueKpis = [
  { title: 'June Forecast', value: '$268K', trend: '+8.2% growth', icon: LineChart, color: 'emerald' as const },
  { title: 'YTD Revenue', value: '$1.37M', trend: 'On target', icon: DollarSign, color: 'indigo' as const },
  { title: 'Growth Rate', value: '8.2%', trend: 'AI confidence 94%', icon: TrendingUp, color: 'cyan' as const },
  { title: 'Expenses', value: '$155K', trend: 'May actual', icon: PieChart, color: 'amber' as const },
  { title: 'Variance', value: '-2.1%', trend: 'Within tolerance', icon: AlertCircle, color: 'neutral' as const },
];

export const revenueForecastData = revenueForecast;
export const monthlyData = monthlyFinancials;

export const growthIndicators = [
  { label: 'Outpatient', value: '+12.4%', positive: true },
  { label: 'Inpatient', value: '+6.8%', positive: true },
  { label: 'Pharmacy', value: '+9.2%', positive: true },
  { label: 'Lab', value: '-1.2%', positive: false },
];

export const expenseBreakdown = [
  { category: 'Staff', amount: 85000 },
  { category: 'Supplies', amount: 32000 },
  { category: 'Equipment', amount: 18000 },
  { category: 'Utilities', amount: 12000 },
];

export const revenueRecommendations: AIRecommendation[] = [
  { id: 'rev-1', title: 'Optimize OR scheduling', action: 'Block OR-3 Thursday 2PM — projected +$12K', priority: 'medium' },
];

export const revenueActivity: ActivityItem[] = [
  { id: 'rea-1', title: 'Revenue forecast updated — June $268K', time: '1 hr ago', icon: LineChart, type: 'info' },
];
