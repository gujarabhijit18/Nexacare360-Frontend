import { useCallback, useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Users, UserCheck, Calendar, CalendarCheck, TrendingUp, Building2 } from 'lucide-react';
import api, { getApiErrorMessage } from '@/api/api';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/cards/GlassCard';

const kpiIconColorMap = {
  blue: 'text-blue-600 bg-blue-50 border-blue-200',
  cyan: 'text-cyan-600 bg-cyan-50 border-cyan-200',
  emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  rose: 'text-rose-600 bg-rose-50 border-rose-200',
} as const;

interface DepartmentStatistic {
  department?: string;
  department_name?: string;
  name?: string;
  count?: number;
  total?: number;
  appointments?: number;
  patients?: number;
  [key: string]: string | number | undefined;
}

interface AdminDashboardData {
  total_patients: number;
  total_doctors: number;
  total_appointments: number;
  today_appointments: number;
  revenue_summary: number;
  department_statistics: DepartmentStatistic[];
}

function AdminKpiStatCard({
  title,
  value,
  icon: Icon,
  color = 'blue',
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  color?: keyof typeof kpiIconColorMap;
}) {
  return (
    <GlassCard className="relative h-full" hover={false}>
      <div className="flex justify-between items-start">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <h3 className="text-2xl font-bold tracking-tight text-black">{value}</h3>
        </div>
        <div className={cn('p-3 rounded-xl border', kpiIconColorMap[color])}>
          <Icon size={20} />
        </div>
      </div>
    </GlassCard>
  );
}

function getDepartmentLabel(item: DepartmentStatistic) {
  return item.department_name ?? item.department ?? item.name ?? 'Department';
}

function getDepartmentValue(item: DepartmentStatistic) {
  const value = item.count ?? item.total ?? item.appointments ?? item.patients;
  return value !== undefined ? String(value) : '—';
}

export function HospitalAdminDashboard() {
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/dashboard/admin');
      if (response.data?.success && response.data?.data) {
        setDashboard(response.data.data);
      } else {
        setError(response.data?.message || 'Failed to load dashboard data');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const metrics = dashboard
    ? [
        {
          title: 'Total Patients',
          value: String(dashboard.total_patients),
          icon: Users,
          color: 'rose' as const,
        },
        {
          title: 'Total Doctors',
          value: String(dashboard.total_doctors),
          icon: UserCheck,
          color: 'blue' as const,
        },
        {
          title: 'Total Appointments',
          value: String(dashboard.total_appointments),
          icon: Calendar,
          color: 'cyan' as const,
        },
        {
          title: "Today's Appointments",
          value: String(dashboard.today_appointments),
          icon: CalendarCheck,
          color: 'blue' as const,
        },
        {
          title: 'Revenue Summary',
          value: `Rs. ${dashboard.revenue_summary.toLocaleString()}`,
          icon: TrendingUp,
          color: 'emerald' as const,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white">Hospital Operations</h1>
        <p className="text-slate-400 text-sm mt-1">Admin dashboard overview</p>
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <GlassCard key={index} className="h-28 animate-pulse" hover={false}>
              <div className="h-4 w-24 bg-slate-200 rounded mb-4" />
              <div className="h-8 w-16 bg-slate-200 rounded" />
            </GlassCard>
          ))}
        </div>
      )}

      {!loading && error && (
        <GlassCard hover={false}>
          <p className="text-sm text-rose-600">{error}</p>
        </GlassCard>
      )}

      {!loading && !error && dashboard && (
        <BentoGrid>
          {metrics.map((metric) => (
            <BentoCell key={metric.title}>
              <AdminKpiStatCard {...metric} />
            </BentoCell>
          ))}

          <BentoCell span={2}>
            <GlassCard className="h-full" hover={false}>
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 rounded-lg border text-blue-600 bg-blue-50 border-blue-200">
                  <Building2 size={18} />
                </div>
                <h4 className="font-bold text-sm text-white">Department Statistics</h4>
              </div>

              {dashboard.department_statistics.length === 0 ? (
                <p className="text-sm text-slate-400">No department data available.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-slate-400">
                        <th className="py-2 pr-4 font-medium">Department</th>
                        <th className="py-2 font-medium">Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.department_statistics.map((item, index) => (
                        <tr key={index} className="border-b border-white/5">
                          <td className="py-3 pr-4 text-white">{getDepartmentLabel(item)}</td>
                          <td className="py-3 text-cyan-400 font-semibold">{getDepartmentValue(item)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </GlassCard>
          </BentoCell>
        </BentoGrid>
      )}
    </div>
  );
}
