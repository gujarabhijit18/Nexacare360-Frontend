import { useCallback, useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Users, UserCheck, Calendar, CalendarCheck, TrendingUp, Building2 } from 'lucide-react';
import { getAdminDashboardApi, getApiErrorMessage } from '@/api/api';
import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/cards/GlassCard';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';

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
  total_patients?: number;
  total_doctors?: number;
  total_appointments?: number;
  today_appointments?: number;
  revenue_summary?: number;
  department_statistics?: DepartmentStatistic[];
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
    <GlassCard className="relative w-full min-w-0 min-h-[70px] h-full p-1.5 sm:p-2 border border-white/10 hover:border-white/20 transition-colors flex flex-col justify-between" hover={false}>
      <div className="flex justify-between items-start gap-1.5 min-w-0">
        <div className="flex-1 min-w-0">
          <p className="text-[8px] sm:text-[9px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            {title}
          </p>
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-black mt-0.5 break-words">
            {value}
          </h3>
        </div>
        <div className={cn('p-1 sm:p-1.5 rounded-md border flex-shrink-0', kpiIconColorMap[color])}>
          <Icon size={14} className="sm:w-4 sm:h-4" />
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
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const { toast } = useToast();

  const fetchDashboard = useCallback(async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      console.log('Fetching admin dashboard...');
      const response = await getAdminDashboardApi();
      console.log('Admin dashboard response:', response);
      
      if (response?.success && response?.data) {
        setDashboard(response.data);
        setLastUpdated(new Date());
        if (isManualRefresh) {
          toast.success('Admin dashboard refreshed successfully');
        }
      } else if (response?.data) {
        // Handle case where response.data exists but success flag is not set
        setDashboard(response.data);
        setLastUpdated(new Date());
        if (isManualRefresh) {
          toast.success('Admin dashboard refreshed successfully');
        }
      } else {
        const errMsg = response?.message || 'Failed to load dashboard data';
        setError(errMsg);
        console.error('Dashboard error:', errMsg);
        if (isManualRefresh) {
          toast.error(errMsg);
        }
      }
    } catch (err) {
      const errMsg = getApiErrorMessage(err);
      setError(errMsg);
      console.error('Dashboard fetch error:', err);
      if (isManualRefresh) {
        toast.error(errMsg);
      }
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      if (isMounted) {
        await fetchDashboard(false);
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [fetchDashboard]);

  const handleRefresh = useCallback(() => {
    return fetchDashboard(true);
  }, [fetchDashboard]);

  const metrics = dashboard
    ? [
        {
          title: 'Total Patients',
          value: String(dashboard.total_patients ?? 0),
          icon: Users,
          color: 'rose' as const,
        },
        {
          title: 'Total Doctors',
          value: String(dashboard.total_doctors ?? 0),
          icon: UserCheck,
          color: 'blue' as const,
        },
        {
          title: 'Total Appointments',
          value: String(dashboard.total_appointments ?? 0),
          icon: Calendar,
          color: 'cyan' as const,
        },
        {
          title: "Today's Appointments",
          value: String(dashboard.today_appointments ?? 0),
          icon: CalendarCheck,
          color: 'blue' as const,
        },
        {
          title: 'Revenue Summary',
          value: `Rs. ${(dashboard.revenue_summary ?? 0).toLocaleString()}`,
          icon: TrendingUp,
          color: 'emerald' as const,
        },
      ]
    : [];

  return (
    <ResponsiveLayout className="w-full space-y-3 sm:space-y-4" fullWidth padding="none" noOverflow>
      {/* Header Section */}
      <div className="w-full flex flex-col gap-3 pb-3 sm:pb-4 border-b border-white/15">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl xs:text-2xl sm:text-3xl font-bold text-white break-words">Dashboard Overview</h1>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {lastUpdated && (
              <div className="hidden sm:flex flex-col text-right min-w-max">
                <span className="text-[10px] text-slate-400 font-medium">Last updated</span>
                <span className="text-xs text-slate-300 font-semibold font-mono whitespace-nowrap">
                  {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            )}
            <div className="flex-shrink-0">
              <RefreshButton
                onRefresh={handleRefresh}
                loading={loading}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="w-full min-w-0 grid grid-cols-5 gap-1.5 sm:gap-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <GlassCard key={index} className="min-w-0 min-h-[70px] animate-pulse border border-white/10" hover={false}>
              <div className="h-2 w-14 bg-slate-200 rounded mb-1.5" />
              <div className="h-5 w-10 bg-slate-200 rounded" />
            </GlassCard>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <GlassCard hover={false} className="w-full py-3 sm:py-4 px-3 sm:px-4 border border-rose-500/30">
          <p className="text-xs sm:text-sm text-rose-600 break-words">{error}</p>
        </GlassCard>
      )}

      {/* Main Content */}
      {!loading && !error && dashboard && (
        <div className="w-full space-y-3 sm:space-y-4">
          {/* KPI Cards Grid */}
          <div className="w-full min-w-0 grid grid-cols-5 gap-1.5 sm:gap-2">
            {metrics.map((metric) => (
              <AdminKpiStatCard key={metric.title} {...metric} />
            ))}
          </div>

          {/* Department Statistics Table */}
          <div className="w-full">
            <GlassCard hover={false} className="w-full border border-white/15 hover:border-white/25 transition-colors overflow-hidden">
              {/* Card Header */}
              <div className="flex items-center gap-2 px-3 sm:px-4 py-3 sm:py-4 pb-3 sm:pb-4 border-b border-white/10 min-h-12">
                <div className="flex-shrink-0 p-1.5 xs:p-2 rounded-lg border border-blue-300 text-blue-600 bg-blue-50">
                  <Building2 size={16} className="xs:w-5 xs:h-5" />
                </div>
                <h4 className="font-bold text-xs xs:text-sm sm:text-base text-white truncate flex-1">Department Statistics</h4>
              </div>

              {/* Table Content */}
              <div className="w-full px-0">
                {!dashboard.department_statistics || dashboard.department_statistics.length === 0 ? (
                  <div className="w-full py-8 sm:py-12 px-3 sm:px-4">
                    <p className="text-xs sm:text-sm text-slate-400 text-center">No department data available.</p>
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-0 table-fixed text-sm">
                      <thead>
                        <tr className="border-b border-white/20">
                          <th className="text-left py-2 sm:py-3 px-3 sm:px-4 font-semibold text-slate-300 text-xs uppercase tracking-wider whitespace-nowrap">
                            Department
                          </th>
                          <th className="text-right py-2 sm:py-3 px-3 sm:px-4 font-semibold text-slate-300 text-xs uppercase tracking-wider whitespace-nowrap">
                            Appointments
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.department_statistics.map((item, index) => (
                          <tr key={index} className="border-b border-white/10 hover:bg-white/5 transition-colors">
                            <td className="min-w-0 py-2 sm:py-3 px-3 sm:px-4 text-white font-medium text-xs sm:text-sm break-words">
                              {getDepartmentLabel(item)}
                            </td>
                            <td className="py-2 sm:py-3 px-3 sm:px-4 text-right flex-shrink-0">
                              <span className="inline-block bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap">
                                {getDepartmentValue(item)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
