import { ShieldCheck, AlertTriangle, CheckCircle, Clock, DollarSign } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const claimsKpis = [
  { title: 'Claims Processed', value: 156, trend: 'This month', icon: ShieldCheck, color: 'indigo' as const },
  { title: 'Approved', value: '89%', trend: '+3% vs last month', icon: CheckCircle, color: 'emerald' as const },
  { title: 'Under Review', value: 121, trend: 'AI verifying', icon: Clock, color: 'amber' as const },
  { title: 'Fraud Flags', value: 2, trend: 'Low risk', icon: AlertTriangle, color: 'rose' as const },
  { title: 'Total Value', value: '$284K', trend: 'Claims filed', icon: DollarSign, color: 'cyan' as const },
];

export const claimCards = [
  { id: 'CLM-901', patient: 'Eleanor Vance', provider: 'BlueCross', amount: 14500, status: 'Approved', risk: 'low' },
  { id: 'CLM-902', patient: 'Tony Starrk', provider: 'Aetna', amount: 42000, status: 'Under Review', risk: 'medium' },
  { id: 'CLM-903', patient: 'Bruce Banner', provider: 'UnitedHealth', amount: 3200, status: 'Pending', risk: 'low' },
  { id: 'CLM-904', patient: 'Unknown Provider', provider: 'QuickCare', amount: 89000, status: 'Rejected', risk: 'high' },
];

export const verificationChart = [
  { day: 'Mon', approved: 12, rejected: 1, pending: 3 },
  { day: 'Tue', approved: 15, rejected: 0, pending: 2 },
  { day: 'Wed', approved: 11, rejected: 2, pending: 4 },
  { day: 'Thu', approved: 14, rejected: 1, pending: 2 },
  { day: 'Fri', approved: 18, rejected: 0, pending: 1 },
];

export const approvalStats = { approved: 139, pending: 12, rejected: 5, avgDays: 2.4 };

export const claimsRecommendations: AIRecommendation[] = [
  { id: 'cr-1', title: 'Review high-risk claim', action: 'CLM-904 flagged — verify provider credentials', priority: 'high' },
  { id: 'cr-2', title: 'Batch approve', action: '8 low-risk claims ready for auto-approval', priority: 'medium' },
];

export const claimsActivity: ActivityItem[] = [
  { id: 'ca-1', title: 'Claim CLM-901 approved', time: '45 min ago', icon: CheckCircle, type: 'success' },
  { id: 'ca-2', title: 'Fraud check — CLM-904 flagged', time: '2 hrs ago', icon: AlertTriangle, type: 'warning' },
];
