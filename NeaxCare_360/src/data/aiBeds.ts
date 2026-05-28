import { BedDouble, Heart, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';
import { occupancyForecast } from './forecast';

export const bedsKpis = [
  { title: 'Total Beds', value: 120, trend: 'All wards', icon: BedDouble, color: 'indigo' as const },
  { title: 'Occupied', value: 98, trend: '82% occupancy', icon: TrendingUp, color: 'amber' as const },
  { title: 'ICU', value: '18/20', trend: '90% — high', icon: Heart, color: 'rose' as const },
  { title: 'Available', value: 22, trend: 'Next 24h forecast', icon: CheckCircle, color: 'emerald' as const },
  { title: 'Predicted Peak', value: '92%', trend: 'Friday forecast', icon: AlertCircle, color: 'purple' as const },
];

export const bedWards = [
  { ward: 'ICU-A', occupied: 9, total: 10, level: 'critical' },
  { ward: 'ICU-B', occupied: 9, total: 10, level: 'critical' },
  { ward: 'General-1', occupied: 42, total: 50, level: 'high' },
  { ward: 'General-2', occupied: 28, total: 30, level: 'medium' },
  { ward: 'Pediatrics', occupied: 10, total: 20, level: 'low' },
];

export const bedCards = [
  { id: 'B-101', room: 'ICU-A-01', patient: 'Eleanor Vance', status: 'Occupied', predictedDischarge: '2026-05-26' },
  { id: 'B-102', room: 'ICU-A-02', patient: '—', status: 'Available', predictedDischarge: '—' },
  { id: 'B-201', room: 'GEN-1-15', patient: 'Arthur Dent', status: 'Occupied', predictedDischarge: '2026-05-25' },
];

export const icuChartData = occupancyForecast;

export const heatmapLevels = ['low', 'medium', 'high', 'critical', 'high', 'medium', 'low', 'high', 'critical', 'medium', 'low', 'high'];

export const bedsRecommendations: AIRecommendation[] = [
  { id: 'br-1', title: 'Open overflow ward', action: 'Prepare Ward C for 12 beds by Friday', priority: 'high' },
];

export const bedsActivity: ActivityItem[] = [
  { id: 'ba-1', title: 'ICU occupancy alert — 90%', time: '1 hr ago', icon: Heart, type: 'warning' },
  { id: 'ba-2', title: 'Bed B-102 now available', time: '2 hrs ago', icon: BedDouble, type: 'success' },
];
