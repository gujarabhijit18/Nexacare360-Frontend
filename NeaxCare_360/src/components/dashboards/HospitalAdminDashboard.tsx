import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { normalizeAppLanguage } from '@/i18n';
import type { LucideIcon } from 'lucide-react';
import { Users, UserCheck, Calendar, CalendarCheck, TrendingUp, Building2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList, Label } from 'recharts';
import { getAdminDashboardApi, getApiErrorMessage } from '@/api/api';
import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/cards/GlassCard';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { OfflineCachedDataNotice } from '@/components/common/OfflineCachedDataNotice';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import {
  OFFLINE_PAGE_IDS,
  readOfflineAppointments,
  readOfflinePageSnapshot,
  readOfflinePatients,
  saveOfflinePageSnapshot,
} from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';

import { StatCard } from '@/components/cards/StatCard';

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

function getDepartmentLabel(item: DepartmentStatistic, fallback: string) {
  return item.department_name ?? item.department ?? item.name ?? fallback;
}

function getDepartmentValue(item: DepartmentStatistic) {
  const value = item.count ?? item.total ?? item.appointments ?? item.patients;
  return value !== undefined ? String(value) : '—';
}

export function HospitalAdminDashboard() {
  const { t, i18n } = useTranslation();
  const dateLocale = useMemo(() => {
    const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
    if (lang === 'hi') return 'hi-IN';
    if (lang === 'mr') return 'mr-IN';
    return 'en-IN';
  }, [i18n.language, i18n.resolvedLanguage]);
  const navigate = useNavigate();
  const { activeRole } = useApp();
  const role = activeRole || 'admin';
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cacheNoticeAt, setCacheNoticeAt] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const { toast } = useToast();

  const goTo = (page: string) => navigate(`/${role}/${page}`);

  const goToAppointments = (filter: 'all' | 'today' = 'all') => {
    const params = new URLSearchParams({ view: 'list' });
    if (filter === 'today') {
      params.set('filter', 'today');
    }
    navigate(`/${role}/appointments?${params.toString()}`);
  };

  const applyCachedDashboard = useCallback(async (): Promise<boolean> => {
    const snapshot = readOfflinePageSnapshot<AdminDashboardData>(OFFLINE_PAGE_IDS.adminDashboard);
    if (snapshot?.data) {
      setDashboard(snapshot.data);
      setCacheNoticeAt(snapshot.savedAt);
      setLastUpdated(new Date(snapshot.savedAt));
      setError(null);
      return true;
    }

    const [cachedPatients, cachedAppointments] = await Promise.all([
      readOfflinePatients(),
      readOfflineAppointments(),
    ]);
    if (!cachedPatients.length && !cachedAppointments.length) return false;

    const today = new Date().toISOString().slice(0, 10);
    const derived: AdminDashboardData = {
      total_patients: cachedPatients.length,
      total_appointments: cachedAppointments.length,
      today_appointments: cachedAppointments.filter((row) => String(row.date || '').startsWith(today)).length,
      total_doctors: 0,
      revenue_summary: 0,
      department_statistics: [],
    };
    setDashboard(derived);
    setCacheNoticeAt(Date.now());
    setError(null);
    return true;
  }, []);

  const fetchDashboard = useCallback(async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);
    if (isBrowserOffline()) {
      const ok = await applyCachedDashboard();
      if (!ok) {
        setError(t('hospitalAdminDashboard.toasts.loadFailed'));
      }
      setLoading(false);
      return;
    }
    try {
      const response = await getAdminDashboardApi();

      if (response?.success && response?.data) {
        setDashboard(response.data);
        setCacheNoticeAt(null);
        setLastUpdated(new Date());
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.adminDashboard, response.data);
        if (isManualRefresh) {
          toast.success(t('hospitalAdminDashboard.toasts.refreshSuccess'));
        }
      } else if (response?.data) {
        setDashboard(response.data);
        setCacheNoticeAt(null);
        setLastUpdated(new Date());
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.adminDashboard, response.data);
        if (isManualRefresh) {
          toast.success(t('hospitalAdminDashboard.toasts.refreshSuccess'));
        }
      } else {
        const restored = await applyCachedDashboard();
        if (!restored) {
          const errMsg = response?.message || t('hospitalAdminDashboard.toasts.loadFailed');
          setError(errMsg);
          if (isManualRefresh) toast.error(errMsg);
        }
      }
    } catch (err) {
      const restored = isNetworkFailureError(err) || isBrowserOffline()
        ? await applyCachedDashboard()
        : false;
      if (!restored) {
        const errMsg = getApiErrorMessage(err);
        setError(errMsg);
        if (isManualRefresh) toast.error(errMsg);
      }
    } finally {
      setLoading(false);
    }
  }, [applyCachedDashboard, t, toast]);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const handleRefresh = useCallback(() => {
    return fetchDashboard(true);
  }, [fetchDashboard]);

  const metrics = useMemo(
    () =>
      dashboard
        ? [
          {
            id: 'totalPatients',
            title: t('hospitalAdminDashboard.kpis.totalPatients'),
            value: String(dashboard.total_patients ?? 0),
            icon: Users,
            color: 'blue' as const,
            page: 'patients',
          },
          {
            id: 'totalDoctors',
            title: t('hospitalAdminDashboard.kpis.totalDoctors'),
            value: String(dashboard.total_doctors ?? 0),
            icon: UserCheck,
            color: 'emerald' as const,
            page: 'doctor-management',
          },
          {
            id: 'appointments',
            title: t('hospitalAdminDashboard.kpis.appointments'),
            value: String(dashboard.total_appointments ?? 0),
            icon: Calendar,
            color: 'amber' as const,
            page: 'appointments',
            appointmentList: 'all' as const,
          },
          {
            id: 'todayAppts',
            title: t('hospitalAdminDashboard.kpis.todayAppts'),
            value: String(dashboard.today_appointments ?? 0),
            icon: CalendarCheck,
            color: 'cyan' as const,
            page: 'appointments',
            appointmentList: 'today' as const,
          },
          {
            id: 'revenue',
            title: t('hospitalAdminDashboard.kpis.revenue'),
            value: t('hospitalAdminDashboard.revenueValue', {
              amount: (dashboard.revenue_summary ?? 0).toLocaleString(dateLocale),
            }),
            icon: TrendingUp,
            color: 'purple' as const,
            page: 'reports',
          },
        ]
        : [],
    [dashboard, t, dateLocale]
  );

  const chartData = useMemo(() => {
    if (!dashboard?.department_statistics) return [];
    return dashboard.department_statistics.map(item => ({
      name: getDepartmentLabel(item, t('hospitalAdminDashboard.departmentStats.departmentFallback')),
      value: Number(getDepartmentValue(item)) || 0
    }));
  }, [dashboard?.department_statistics, t]);

  return (
    <ResponsiveLayout className="w-full space-y-3 sm:space-y-4" fullWidth padding="none" noOverflow>
      {/* Header Section */}
      <div className="w-full flex flex-col gap-3 pb-3 sm:pb-4 border-b border-white/15">
        <div className="flex flex-col sm:flex-row sm:items-start md:items-center sm:justify-between gap-2 sm:gap-4">
          <div className="min-w-0 flex-1 [&>div]:!mb-0">
            <PageHeader title={t('hospitalAdminDashboard.title')} />
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {lastUpdated && (
              <div className="hidden sm:flex flex-col text-right min-w-max">
                <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-medium">{t('hospitalAdminDashboard.lastUpdated')}</span>
                <span className="text-xs text-slate-900 dark:text-white font-semibold font-mono whitespace-nowrap">
                  {lastUpdated.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            )}
            <div className="flex-shrink-0 flex items-center gap-2">
              <RefreshButton
                onRefresh={handleRefresh}
                loading={loading}
                text={t('common.refresh')}
                refreshingText={t('common.refreshing')}
                title={t('common.refresh')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <BentoGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <BentoCell key={index}>
              <div className="bg-white dark:bg-[#0b0f19]/70 border border-neutral-200 dark:border-white/5 rounded-2xl p-5 shadow-xs flex items-center gap-4 animate-pulse">
                <div className="h-11 w-11 rounded-xl bg-neutral-100 dark:bg-white/10" />
                <div className="flex-1">
                  <div className="h-3 w-24 bg-neutral-100 dark:bg-white/10 rounded mb-2" />
                  <div className="h-6 w-12 bg-neutral-100 dark:bg-white/10 rounded" />
                </div>
              </div>
            </BentoCell>
          ))}
        </BentoGrid>
      )}

      {!loading && error && !dashboard && (
        <GlassCard hover={false} className="w-full py-3 sm:py-4 px-3 sm:px-4 border border-rose-500/30">
          <p className="text-xs sm:text-sm text-rose-600 break-words">{error}</p>
        </GlassCard>
      )}

      {!loading && cacheNoticeAt && dashboard && (
        <OfflineCachedDataNotice lastSyncedAt={cacheNoticeAt} entityLabel="dashboard" />
      )}

      {!loading && dashboard && (
        <div className="w-full space-y-3 sm:space-y-4">
          <BentoGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {metrics.map((metric) => (
              <BentoCell key={metric.id}>
                <StatCard
                  title={metric.title}
                  value={metric.value}
                  icon={metric.icon}
                  color={metric.color as any}
                  className="cursor-pointer hover:scale-[1.02] transition-all duration-200 h-full"
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if ('appointmentList' in metric && metric.appointmentList) {
                      goToAppointments(metric.appointmentList);
                    } else {
                      goTo(metric.page);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if ('appointmentList' in metric && metric.appointmentList) {
                        goToAppointments(metric.appointmentList);
                      } else {
                        goTo(metric.page);
                      }
                    }
                  }}
                />
              </BentoCell>
            ))}
          </BentoGrid>

          {/* Department Statistics Table */}
          <div className="w-full">
            <GlassCard hover={false} className="w-full transition-colors overflow-hidden p-0 sm:p-0">
              {/* Card Header */}
              <div className="flex items-center gap-2 px-3 sm:px-4 py-3 sm:py-4 pb-3 sm:pb-4 border-b border-neutral-200 dark:border-white/10 min-h-12">
                <div className="flex-shrink-0 p-1.5 xs:p-2 rounded-lg border border-blue-300 text-blue-600 bg-blue-50 dark:bg-blue-500/10 dark:border-blue-500/30 dark:text-blue-400">
                  <Building2 size={16} className="xs:w-5 xs:h-5" />
                </div>
                <h4 className="font-bold text-xs xs:text-sm sm:text-base text-slate-900 dark:text-white truncate flex-1">{t('hospitalAdminDashboard.departmentStats.title')}</h4>
              </div>

              {/* Table Content */}
              <div className="w-full px-0">
                {!dashboard.department_statistics || dashboard.department_statistics.length === 0 ? (
                  <div className="w-full py-8 sm:py-12 px-3 sm:px-4">
                    <p className="text-xs sm:text-sm text-neutral-400 text-center">{t('hospitalAdminDashboard.departmentStats.empty')}</p>
                  </div>
                ) : (
                  <div
                    className="w-full mt-4 p-2 sm:p-4 pb-0 text-slate-800 dark:text-white"
                    style={{ height: `${Math.max(350, chartData.length * 42)}px` }}
                  >
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 20, right: 50, left: 5, bottom: 40 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-neutral-200 dark:stroke-white/10" />
                        <XAxis
                          type="number"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#64748b', fontSize: 12 }}
                          allowDecimals={false}
                        >
                          <Label
                            value={t('hospitalAdminDashboard.departmentStats.appointmentsColumn')}
                            position="insideBottom"
                            offset={-20}
                            style={{ textAnchor: 'middle', fill: 'currentColor', fontSize: 13, fontWeight: 600 }}
                            className="fill-slate-600 dark:fill-white"
                          />
                        </XAxis>
                        <YAxis
                          dataKey="name"
                          type="category"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: 'currentColor', fontSize: 13, fontWeight: 600 }}
                          width={180}
                        />
                        <Tooltip
                          cursor={{ fill: 'transparent' }}
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            borderRadius: '12px',
                            border: '1px solid hsl(var(--border))',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            color: 'hsl(var(--card-foreground))'
                          }}
                          itemStyle={{ color: 'hsl(var(--card-foreground))', fontWeight: 'bold' }}
                        />
                        <Bar
                          dataKey="value"
                          name={t('hospitalAdminDashboard.departmentStats.appointmentsColumn')}
                          radius={[0, 4, 4, 0]}
                          maxBarSize={40}
                        >
                          <LabelList
                            dataKey="value"
                            position="right"
                            fill="currentColor"
                            fontSize={12}
                            fontWeight="bold"
                          />
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill="currentColor" className="text-cyan-500" />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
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