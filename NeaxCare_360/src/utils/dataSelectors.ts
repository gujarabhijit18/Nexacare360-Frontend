import type { UserRole } from '@/data/roles';
import { roleInsights, roleRecommendations } from '@/data/aiInsights';
import { demoPatients } from '@/data/patients';
import { demoAppointments } from '@/data/appointments';
import { recentTransactions } from '@/data/revenue';
import { demoInventory } from '@/data/inventory';

export function getInsightsForRole(role: UserRole) {
  return roleInsights[role] ?? [];
}

export function getRecommendationsForRole(role: UserRole) {
  return roleRecommendations[role] ?? [];
}

export function getDashboardMetrics(role: UserRole) {
  const base = {
    patients: demoPatients.length,
    appointments: demoAppointments.filter(a => a.status !== 'Cancelled').length,
    revenue: recentTransactions.reduce((s, t) => s + t.amount, 0),
    lowStock: demoInventory.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').length,
  };

  switch (role) {
    case 'admin':
      return { ...base, occupancy: 84.2, staffOnDuty: 142, bedsAvailable: 34 };
    case 'doctor':
      return { ...base, todayPatients: 12, pendingRx: 3, labPending: 2 };
    case 'nurse':
      return { ...base, assignedPatients: 8, criticalAlerts: 2, medsDue: 4 };
    case 'reception':
      return { ...base, queueLength: 18, tokensToday: 45, checkIns: 32 };
    case 'accountant':
      return { ...base, pendingPayments: 12, claimsPending: 5, monthlyRevenue: 240000 };
    case 'pharmacy':
      return { ...base, lowStock: 5, expiringSoon: 8, dispensedToday: 124 };
    case 'lab':
      return { ...base, pendingTests: 8, criticalReports: 2, completedToday: 24 };
    default:
      return base;
  }
}
