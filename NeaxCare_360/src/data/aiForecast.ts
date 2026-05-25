import { TrendingUp, Pill, Calendar, Package, BarChart3 } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';
import { inventoryForecast, appointmentTrends } from './forecast';

export const forecastKpis = [
  { title: 'Medicine Demand', value: '+22%', trend: 'Metoprolol next week', icon: Pill, color: 'purple' as const },
  { title: 'Appointments', value: 248, trend: 'Predicted next week', icon: Calendar, color: 'blue' as const },
  { title: 'Inventory Alert', value: 5, trend: 'Below reorder point', icon: Package, color: 'amber' as const },
  { title: 'Traffic Peak', value: '12PM', trend: '45 min wait predicted', icon: BarChart3, color: 'rose' as const },
  { title: 'Accuracy', value: '91%', trend: 'Model confidence', icon: TrendingUp, color: 'emerald' as const },
];

export const medicineDemand = [
  { item: 'Metoprolol', current: 420, predicted: 512, change: '+22%' },
  { item: 'Insulin', current: 180, predicted: 210, change: '+17%' },
  { item: 'Amoxicillin', current: 340, predicted: 380, change: '+12%' },
];

export const inventoryForecastData = inventoryForecast;
export const appointmentForecastData = appointmentTrends;

export const predictionIndicators = [
  { label: 'ER surge', value: 'Medium', trend: 'up' },
  { label: 'Pharmacy restock', value: 'High', trend: 'up' },
  { label: 'Outpatient', value: 'Stable', trend: 'stable' },
];

export const forecastRecommendations: AIRecommendation[] = [
  { id: 'fr-1', title: 'Reorder Metoprolol', action: 'PO for 500 units — demand spike predicted', priority: 'high' },
];

export const forecastActivity: ActivityItem[] = [
  { id: 'fa-1', title: 'Demand forecast updated', time: '30 min ago', icon: TrendingUp, type: 'info' },
];
