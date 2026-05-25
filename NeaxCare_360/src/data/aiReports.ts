import { FileText, Download, BarChart3, Users, Building2 } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const reportsKpis = [
  { title: 'Reports Generated', value: 24, trend: 'This week', icon: FileText, color: 'indigo' as const },
  { title: 'Auto-Exports', value: 8, trend: 'PDF + CSV', icon: Download, color: 'cyan' as const },
  { title: 'Departments', value: 6, trend: 'Full coverage', icon: Building2, color: 'blue' as const },
  { title: 'Doctor Reports', value: 12, trend: 'Performance tracked', icon: Users, color: 'purple' as const },
  { title: 'AI Accuracy', value: '96%', trend: 'Summary quality', icon: BarChart3, color: 'emerald' as const },
];

export const reportCards = [
  { id: 'RPT-1', title: 'Hospital Operations Summary', type: 'Weekly', generated: '2026-05-24', pages: 12 },
  { id: 'RPT-2', title: 'Doctor Performance Q2', type: 'Quarterly', generated: '2026-05-23', pages: 8 },
  { id: 'RPT-3', title: 'Emergency Department Analytics', type: 'Daily', generated: '2026-05-24', pages: 4 },
  { id: 'RPT-4', title: 'Pharmacy Inventory Report', type: 'Monthly', generated: '2026-05-20', pages: 6 },
];

export const departmentReportData = [
  { name: 'Emergency', value: 28, color: '#ef4444' },
  { name: 'Cardiology', value: 22, color: '#6366f1' },
  { name: 'Pediatrics', value: 18, color: '#10b981' },
  { name: 'Surgery', value: 20, color: '#a855f7' },
  { name: 'Lab', value: 12, color: '#3b82f6' },
];

export const aiSummaries = [
  'Outpatient volume increased 12% week-over-week. ER wait times improved by 8 minutes average.',
  'Top-performing department: Cardiology (94% patient satisfaction). Pharmacy stock turnover optimal.',
];

export const reportsActivity: ActivityItem[] = [
  { id: 'ra-1', title: 'Weekly ops report generated', time: '30 min ago', icon: FileText, type: 'success' },
  { id: 'ra-2', title: 'ER analytics exported to PDF', time: '2 hrs ago', icon: Download, type: 'info' },
];

export const reportsRecommendations: AIRecommendation[] = [
  { id: 'rr-1', title: 'Schedule monthly board report', action: 'Auto-generate first Monday each month', priority: 'medium' },
];
