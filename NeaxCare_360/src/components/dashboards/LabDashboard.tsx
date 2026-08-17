import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FlaskConical, AlertTriangle, Clock, FileText, CheckCircle, Beaker,
  ClipboardList, ShieldAlert, ArrowRight, TestTube2,
  Activity, Send, Filter, Loader2, Inbox, TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, PieChart, Pie, Cell,
} from 'recharts';
import { GlassCard } from '@/components/cards/GlassCard';
import { KpiCard } from '@/components/cards/KpiCard';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useLab } from '@/modules/lab/context/LabContext';
import { useApp } from '@/context/AppContext';
import type {
  LabDashboardData,
  LabDashboardRecentOrder,
  LabDashboardCriticalAlert,
  LabDashboardPendingApproval,
} from '@/api/api';

type TimeFilter = 'today' | 'week' | 'month' | 'overall';

const FILTER_OPTIONS: { id: TimeFilter; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'overall', label: 'Overall' },
];

const CHART_COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#06b6d4', '#f43f5e'];

function formatRelativeTime(iso: string): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function priorityClass(priority: string) {
  const p = priority?.toLowerCase() ?? '';
  if (p.includes('critical') || p.includes('stat')) return 'bg-rose-500/10 text-rose-400 border-rose-500/25';
  if (p.includes('urgent') || p.includes('high')) return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
  return 'bg-blue-500/10 text-blue-400 border-blue-500/25';
}

function statusClass(status: string) {
  const s = status?.toLowerCase() ?? '';
  if (s.includes('approved') || s.includes('completed') || s.includes('delivered')) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
  if (s.includes('progress') || s.includes('processing')) return 'bg-blue-500/10 text-blue-400 border-blue-500/25';
  if (s.includes('pending') || s.includes('awaiting')) return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
  if (s.includes('reject')) return 'bg-rose-500/10 text-rose-400 border-rose-500/25';
  return 'bg-slate-500/10 text-slate-400 border-slate-500/25';
}

function KpiSkeleton() {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-6 animate-pulse">
      <div className="flex justify-between">
        <div className="space-y-2">
          <div className="h-3 w-24 bg-white/5 rounded" />
          <div className="h-8 w-16 bg-white/5 rounded" />
        </div>
        <div className="h-12 w-12 bg-white/5 rounded-xl" />
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex gap-3 p-3 rounded-xl border border-white/5 animate-pulse">
          <div className="h-10 w-10 bg-white/5 rounded-lg shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/4 bg-white/5 rounded" />
            <div className="h-2 w-1/2 bg-white/5 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyList({ message, icon: Icon = Inbox }: { message: string; icon?: React.ElementType }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="h-14 w-14 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-3">
        <Icon size={24} className="text-slate-600" />
      </div>
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}

function SectionHeader({
  title, subtitle, badge, action,
}: {
  title: string; subtitle?: string; badge?: number; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
      <div className="flex items-center gap-2">
        <h4 className="font-bold text-sm text-white">{title}</h4>
        {badge != null && badge > 0 && (
          <span className="h-5 min-w-5 px-1.5 bg-rose-500 text-[10px] font-bold text-white rounded-full flex items-center justify-center">
            {badge}
          </span>
        )}
        {subtitle && <span className="text-[10px] text-slate-500 hidden sm:inline">· {subtitle}</span>}
      </div>
      {action}
    </div>
  );
}

function RecentOrderRow({ order }: { order: LabDashboardRecentOrder }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
          <TestTube2 size={16} className="text-blue-400" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-bold text-white truncate">{order.patient_name}</p>
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase border ${priorityClass(order.priority)}`}>
              {order.priority}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 truncate mt-0.5">
            {order.test_name} · {order.order_number}
          </p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className={`text-[10px] px-2 py-0.5 rounded-lg font-semibold border ${statusClass(order.status)}`}>
          {order.status}
        </span>
        <p className="text-[9px] text-slate-500 mt-1">{formatRelativeTime(order.ordered_at)}</p>
      </div>
    </div>
  );
}

function CriticalAlertRow({ alert }: { alert: LabDashboardCriticalAlert }) {
  return (
    <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/[0.04] hover:bg-rose-500/[0.07] transition-colors">
      <div className="flex gap-3">
        <div className="h-9 w-9 rounded-lg bg-rose-500/10 border border-rose-500/25 flex items-center justify-center shrink-0 animate-pulse">
          <ShieldAlert size={16} className="text-rose-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-white">{alert.patient_name}</p>
            <span className="text-[9px] text-slate-500 shrink-0">{formatRelativeTime(alert.entered_at)}</span>
          </div>
          <p className="text-[10px] text-rose-300/80 mt-0.5 font-semibold">{alert.parameter_name}</p>
          <div className="flex items-center gap-3 mt-1.5 text-[10px]">
            <span className="text-rose-400 font-bold">{alert.result_value}</span>
            <span className="text-slate-500">Normal: {alert.normal_range}</span>
          </div>
          <p className="text-[9px] text-slate-500 mt-1">Order: {alert.order_number}</p>
        </div>
      </div>
    </div>
  );
}

function PendingApprovalRow({ report }: { report: LabDashboardPendingApproval }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-amber-500/15 bg-amber-500/[0.03] hover:bg-amber-500/[0.06] transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
          <FileText size={16} className="text-amber-400" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">{report.patient_name}</p>
          <p className="text-[10px] text-slate-400 truncate mt-0.5">
            {report.test_name} · {report.report_number}
          </p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className="text-[10px] px-2 py-0.5 rounded-lg font-semibold border bg-amber-500/10 text-amber-400 border-amber-500/25">
          Pending
        </span>
        <p className="text-[9px] text-slate-500 mt-1">{formatRelativeTime(report.generated_at)}</p>
      </div>
    </div>
  );
}

export function LabDashboard() {
  const navigate = useNavigate();
  const { activeRole } = useApp();
  const { getLabDashboard } = useLab();

  const [data, setData] = useState<LabDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('today');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const role = activeRole || 'lab';

  const fetchDashboard = useCallback(async (filter: TimeFilter = timeFilter) => {
    setLoading(true);
    setError(null);
    try {
      const result = await getLabDashboard(filter);
      if (result) {
        setData(result);
        setLastUpdated(new Date());
      } else {
        setData(null);
        setError('Unable to load dashboard data. Please check your connection and try again.');
      }
    } catch {
      setError('Failed to fetch lab dashboard. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [getLabDashboard, timeFilter]);

  useEffect(() => {
    fetchDashboard(timeFilter);
  }, [timeFilter, fetchDashboard]);

  const pipelineChart = useMemo(() => {
    if (!data) return [];
    return [
      { stage: 'Pending', count: data.pending_tests, color: '#f59e0b' },
      { stage: 'In Progress', count: data.tests_in_progress, color: '#3b82f6' },
      { stage: 'Completed', count: data.completed_tests, color: '#10b981' },
      { stage: 'Awaiting Approval', count: data.reports_pending_approval, color: '#8b5cf6' },
      { stage: 'Approved', count: data.approved_reports, color: '#06b6d4' },
      { stage: 'Delivered', count: data.reports_delivered, color: '#64748b' },
    ];
  }, [data]);

  const statusPie = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Pending', value: data.pending_tests },
      { name: 'In Progress', value: data.tests_in_progress },
      { name: 'Completed', value: data.completed_tests },
      { name: 'Approved', value: data.approved_reports },
    ].filter((d) => d.value > 0);
  }, [data]);

  const goTo = (page: string) => navigate(`/${role}/${page}`);

  const filterLabel = FILTER_OPTIONS.find((f) => f.id === timeFilter)?.label ?? 'Today';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <FlaskConical size={20} className="text-cyan-400" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Laboratory Dashboard</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Real-time test pipeline, critical alerts, and report approvals
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Time filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/5">
            <Filter size={13} className="text-slate-500 ml-2" />
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTimeFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  timeFilter === opt.id
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <RefreshButton
            onRefresh={() => fetchDashboard(timeFilter)}
            loading={loading}
            className="!border-white/10 !bg-white/[0.03] hover:!bg-white/[0.06] !text-slate-300"
          />

          {lastUpdated && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 px-2">
              <Clock size={11} />
              Updated {formatRelativeTime(lastUpdated.toISOString())}
            </div>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && !loading && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-rose-500/25 bg-rose-500/5">
          <div className="flex items-center gap-2 text-sm text-rose-300">
            <AlertTriangle size={16} />
            {error}
          </div>
          <button
            onClick={() => fetchDashboard(timeFilter)}
            className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Grid — Row 1: Primary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : (
          <>
            <KpiCard title="Total Tests" value={data?.total_tests ?? 0} icon={ClipboardList} color="blue"
              change={`${filterLabel} registrations`} />
            <KpiCard title="Pending Tests" value={data?.pending_tests ?? 0} icon={Clock} color="amber"
              change="Awaiting sample collection" />
            <KpiCard title="In Progress" value={data?.tests_in_progress ?? 0} icon={Activity} color="cyan"
              change="Currently being processed" />
            <KpiCard title="Completed Tests" value={data?.completed_tests ?? 0} icon={CheckCircle} color="emerald"
              change="Results entered" />
          </>
        )}
      </div>

      {/* KPI Grid — Row 2: Secondary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : (
          <>
            <KpiCard title="Samples Collected" value={data?.samples_collected ?? 0} icon={Beaker} color="purple"
              change="Specimens collected" />
            <KpiCard title="Pending Approval" value={data?.reports_pending_approval ?? 0} icon={FileText} color="amber"
              change="Reports awaiting review" />
            <KpiCard title="Approved Reports" value={data?.approved_reports ?? 0} icon={CheckCircle} color="emerald"
              change="Validated reports" />
            <KpiCard title="Critical Reports" value={data?.critical_reports ?? 0} icon={ShieldAlert} color="rose"
              change="Abnormal values detected" />
            <KpiCard title="Reports Delivered" value={data?.reports_delivered ?? 0} icon={Send} color="blue"
              change="Shared with patients" />
          </>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline bar chart */}
        <GlassCard hover={false} className="lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h4 className="font-bold text-sm text-white">Test Pipeline Overview</h4>
              <p className="text-[10px] text-slate-500 mt-0.5">End-to-end workflow status · {filterLabel}</p>
            </div>
            <TrendingUp size={16} className="text-cyan-400" />
          </div>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 size={24} className="text-slate-600 animate-spin" />
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="stage" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b0f19', borderColor: 'rgba(255,255,255,0.1)',
                      borderRadius: '12px', fontSize: '11px', color: '#fff',
                    }}
                    formatter={(value) => [value, 'Count']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {pipelineChart.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        {/* Status distribution pie */}
        <GlassCard hover={false}>
          <div className="flex justify-between items-center mb-4">
            <div>
              <h4 className="font-bold text-sm text-white">Status Distribution</h4>
              <p className="text-[10px] text-slate-500 mt-0.5">Active test orders</p>
            </div>
          </div>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Loader2 size={24} className="text-slate-600 animate-spin" />
            </div>
          ) : statusPie.length === 0 ? (
            <EmptyList message="No test data for this period" icon={FlaskConical} />
          ) : (
            <div className="h-64 flex flex-col">
              <div className="flex-1 min-h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPie}
                      cx="50%" cy="50%"
                      innerRadius={50} outerRadius={72}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {statusPie.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b0f19', borderColor: 'rgba(255,255,255,0.1)',
                        borderRadius: '12px', fontSize: '11px', color: '#fff',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {statusPie.map((item, i) => (
                  <div key={item.name} className="flex items-center gap-1.5 text-[10px]">
                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-slate-400 truncate">{item.name}</span>
                    <span className="text-white font-bold ml-auto">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Test Orders', page: 'lab-test-orders', icon: ClipboardList, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
          { label: 'Sample Collection', page: 'lab-samples', icon: Beaker, color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
          { label: 'Report Approval', page: 'lab-report-approval', icon: FileText, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
          { label: 'Analytics', page: 'lab-analytics', icon: TrendingUp, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
        ].map((action) => (
          <button
            key={action.page}
            onClick={() => goTo(action.page)}
            className={`flex items-center gap-2.5 p-3 rounded-xl border transition-all hover:scale-[1.02] cursor-pointer ${action.color}`}
          >
            <action.icon size={16} />
            <span className="text-xs font-semibold text-white">{action.label}</span>
            <ArrowRight size={12} className="ml-auto opacity-50" />
          </button>
        ))}
      </div>

      {/* Data panels — 3 columns */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Test Orders */}
        <GlassCard hover={false}>
          <SectionHeader
            title="Recent Test Orders"
            subtitle="Latest registrations"
            action={
              <button onClick={() => goTo('lab-test-orders')} className="text-[10px] text-cyan-400 hover:underline cursor-pointer flex items-center gap-1">
                View all <ArrowRight size={10} />
              </button>
            }
          />
          {loading ? <ListSkeleton /> : !data?.recent_test_orders?.length ? (
            <EmptyList message="No test orders for this period" />
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.recent_test_orders.map((order) => (
                <motion.div key={order.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                  <RecentOrderRow order={order} />
                </motion.div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Critical Alerts */}
        <GlassCard hover={false} className={data?.critical_alerts?.length ? 'border-rose-500/15' : ''}>
          <SectionHeader
            title="Critical Alerts"
            subtitle="Abnormal results"
            badge={data?.critical_alerts?.length}
            action={
              <button onClick={() => goTo('lab-processing')} className="text-[10px] text-rose-400 hover:underline cursor-pointer flex items-center gap-1">
                Review <ArrowRight size={10} />
              </button>
            }
          />
          {loading ? <ListSkeleton /> : !data?.critical_alerts?.length ? (
            <EmptyList message="No critical alerts — all values normal" icon={CheckCircle} />
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.critical_alerts.map((alert) => (
                <motion.div key={alert.result_id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                  <CriticalAlertRow alert={alert} />
                </motion.div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Pending Report Approvals */}
        <GlassCard hover={false}>
          <SectionHeader
            title="Pending Approvals"
            subtitle="Reports awaiting sign-off"
            badge={data?.pending_report_approvals?.length}
            action={
              <button onClick={() => goTo('lab-report-approval')} className="text-[10px] text-amber-400 hover:underline cursor-pointer flex items-center gap-1">
                Approve <ArrowRight size={10} />
              </button>
            }
          />
          {loading ? <ListSkeleton /> : !data?.pending_report_approvals?.length ? (
            <EmptyList message="No reports pending approval" icon={CheckCircle} />
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.pending_report_approvals.map((report) => (
                <motion.div key={report.report_id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                  <PendingApprovalRow report={report} />
                </motion.div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
