import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  FileSpreadsheet,
  FileText,
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart2,
  RefreshCw,
} from 'lucide-react';
import { monthlyFinancials, departmentEarnings } from '../data/revenue';
import { systemHospitals } from '../data/users';
import { PageHeader } from '@/components/layout/PageHeader';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { getDepartmentBarData } from '@/utils/chartData';

// ── Period types ───────────────────────────────────────────────────────────────

type ReportPeriod = 'daily' | 'monthly' | 'yearly';

// ── Daily data (last 7 days derived from monthly totals, day-distributed) ─────

const DAILY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Derive daily figures by distributing current-month totals across 7 weekdays
const currentMonth = monthlyFinancials[monthlyFinancials.length - 1];
const dailyBaseRevenue = Math.round(currentMonth.revenue / 26); // ~working days
const dailyBaseExpenses = Math.round(currentMonth.expenses / 26);

const dailyFinancials = DAILY_LABELS.map((day, i) => {
  // Slight variation to make the chart feel realistic
  const factor = [1.05, 0.95, 1.10, 1.00, 1.15, 0.80, 0.60][i];
  const revenue = Math.round(dailyBaseRevenue * factor);
  const expenses = Math.round(dailyBaseExpenses * factor);
  return { period: day, revenue, expenses, profit: revenue - expenses };
});

// ── Yearly data (extrapolate 3 prior years + current) ────────────────────────

const currentYearRevenue = monthlyFinancials.reduce((s, m) => s + m.revenue, 0);
const currentYearExpenses = monthlyFinancials.reduce((s, m) => s + m.expenses, 0);

const yearlyFinancials = [
  { period: '2023', revenue: Math.round(currentYearRevenue * 0.68), expenses: Math.round(currentYearExpenses * 0.72), profit: 0 },
  { period: '2024', revenue: Math.round(currentYearRevenue * 0.82), expenses: Math.round(currentYearExpenses * 0.85), profit: 0 },
  { period: '2025', revenue: Math.round(currentYearRevenue * 0.93), expenses: Math.round(currentYearExpenses * 0.96), profit: 0 },
  { period: '2026', revenue: currentYearRevenue, expenses: currentYearExpenses, profit: 0 },
].map((y) => ({ ...y, profit: y.revenue - y.expenses }));

// ── Monthly data re-shaped to use the same key as daily/yearly ────────────────

const monthlyReshaped = monthlyFinancials.map((m) => ({
  period: m.month,
  revenue: m.revenue,
  expenses: m.expenses,
  profit: m.profit,
}));

// ── Department data scaled per period ────────────────────────────────────────

function scaleDeptEarnings(factor: number) {
  return departmentEarnings.map((d) => ({ ...d, value: Math.round(d.value * factor) }));
}

const DEPT_BY_PERIOD: Record<ReportPeriod, typeof departmentEarnings> = {
  daily: scaleDeptEarnings(1 / 26),
  monthly: departmentEarnings,
  yearly: scaleDeptEarnings(6), // 6 months in current year data
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  daily: 'Daily (Last 7 Days)',
  monthly: 'Monthly (Current Year)',
  yearly: 'Year-over-Year',
};

// ── Component ─────────────────────────────────────────────────────────────────

export const ReportsPage: React.FC = () => {
  const [period, setPeriod] = useState<ReportPeriod>('monthly');

  // Resolve active dataset
  const periodData = useMemo(() => {
    if (period === 'daily') return dailyFinancials;
    if (period === 'yearly') return yearlyFinancials;
    return monthlyReshaped;
  }, [period]);

  const activeDeptEarnings = DEPT_BY_PERIOD[period];

  const pieData = useMemo(
    () => activeDeptEarnings.map((d) => ({ name: d.name, value: d.value, color: d.color })),
    [activeDeptEarnings]
  );
  const deptBarData = useMemo(() => getDepartmentBarData(activeDeptEarnings), [activeDeptEarnings]);

  // KPI aggregates
  const totalRevenue = useMemo(() => periodData.reduce((s, d) => s + d.revenue, 0), [periodData]);
  const totalExpenses = useMemo(() => periodData.reduce((s, d) => s + d.expenses, 0), [periodData]);
  const totalProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';

  // YoY growth (only meaningful for yearly period)
  const yoyRevGrowth = useMemo(() => {
    if (period !== 'yearly' || yearlyFinancials.length < 2) return null;
    const cur = yearlyFinancials[yearlyFinancials.length - 1].revenue;
    const prev = yearlyFinancials[yearlyFinancials.length - 2].revenue;
    return (((cur - prev) / prev) * 100).toFixed(1);
  }, [period]);

  const [loading, setLoading] = useState(false);
  const handleRefresh = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
    }, 600);
  };

  const handleDownload = (format: string) => {
    alert(`Generating ${PERIOD_LABELS[period]} financial report in ${format} format...`);
  };

  return (
    <div className="space-y-6 text-left relative">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <PageHeader title="Reports & Analytics" subtitle="AI smart reports & hospital KPI dashboards" />
        </div>
        <div className="flex gap-2 items-center">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-bold text-slate-200 transition-all cursor-pointer shadow-inner disabled:opacity-50"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={() => handleDownload('PDF')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-bold text-slate-200 transition-all cursor-pointer shadow-inner"
          >
            <FileText size={14} className="text-indigo-400" />
            PDF Report
          </button>
          <button
            onClick={() => handleDownload('CSV')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-bold text-slate-200 transition-all cursor-pointer shadow-inner"
          >
            <FileSpreadsheet size={14} className="text-emerald-400" />
            CSV Data Sheet
          </button>
        </div>
      </div>

      {/* ── Period Switcher ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10 w-full md:w-fit">
        {(['daily', 'monthly', 'yearly'] as ReportPeriod[]).map((p) => (
          <button
            key={p}
            id={`reports-period-${p}`}
            onClick={() => setPeriod(p)}
            className={`flex-1 md:flex-initial px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${period === p
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
          >
            {p === 'daily' ? 'Daily' : p === 'monthly' ? 'Monthly' : 'Yearly'}
          </button>
        ))}
      </div>

      {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={period}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {[
            {
              label: period === 'daily' ? 'Total Daily Revenue' : period === 'yearly' ? 'Total Annual Revenue' : 'Total Revenue (YTD)',
              value: fmt(totalRevenue),
              icon: <DollarSign size={18} />,
              color: 'text-indigo-400',
              bg: 'bg-indigo-500/10',
              sub: period === 'yearly' && yoyRevGrowth ? `+${yoyRevGrowth}% YoY` : PERIOD_LABELS[period],
            },
            {
              label: period === 'daily' ? 'Total Daily Expenses' : period === 'yearly' ? 'Total Annual Expenses' : 'Total Expenses (YTD)',
              value: fmt(totalExpenses),
              icon: <TrendingDown size={18} />,
              color: 'text-amber-400',
              bg: 'bg-amber-500/10',
              sub: `${((totalExpenses / totalRevenue) * 100).toFixed(1)}% of revenue`,
            },
            {
              label: period === 'daily' ? 'Daily Profit / Loss' : period === 'yearly' ? 'Annual Net Profit' : 'Net Profit (YTD)',
              value: fmt(totalProfit),
              icon: <TrendingUp size={18} />,
              color: totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400',
              bg: totalProfit >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
              sub: `${profitMargin}% margin`,
            },
            {
              label: 'Dept. Revenue Sources',
              value: String(activeDeptEarnings.length),
              icon: <BarChart2 size={18} />,
              color: 'text-purple-400',
              bg: 'bg-purple-500/10',
              sub: 'Active departments',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="p-5 rounded-2xl border border-white/5 bg-[#0b0f19]/70 flex items-center justify-between"
            >
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{kpi.label}</p>
                <h3 className={`text-lg font-bold tracking-tight font-mono ${kpi.color}`}>{kpi.value}</h3>
                <p className="text-[10px] text-slate-500">{kpi.sub}</p>
              </div>
              <div className={`p-3 rounded-xl ${kpi.bg} ${kpi.color}`}>{kpi.icon}</div>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>

      {/* ── Main Charts ─────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`charts-${period}`}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="lg:col-span-2"
          >
            <ChartCardShell
              title={
                period === 'daily'
                  ? 'Daily Revenue vs Expenses'
                  : period === 'yearly'
                    ? 'Year-over-Year Revenue & Expenses'
                    : 'Aggregated Network Earnings'
              }
              subtitle={
                period === 'daily'
                  ? 'Revenue and expense trends for the last 7 working days'
                  : period === 'yearly'
                    ? 'Annual revenue and expense comparison across years'
                    : 'Monthly performance detailing patient receipt incomes and operational overheads'
              }
              variant="dark"
              height="large"
              isEmpty={periodData.length === 0}
            >
              <AreaAnalyticsChart
                data={periodData}
                xKey="period"
                areas={[
                  { dataKey: 'revenue', name: 'Revenue', color: '#6366f1' },
                  { dataKey: 'expenses', name: 'Expenses', color: '#10b981' },
                ]}
                variant="dark"
                gradientIdPrefix={`reports-${period}`}
              />
            </ChartCardShell>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
          >
            <ChartCardShell
              title="Departmental Yield Allocation"
              subtitle="Receivables distribution across major medical wings"
              variant="dark"
              isEmpty={pieData.length === 0}
            >
              <PieAnalyticsChart data={pieData} variant="dark" donut showLegend={false} />
            </ChartCardShell>
            <div className="grid grid-cols-2 gap-3 mt-3 px-1">
              {activeDeptEarnings.map((d) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="text-[10px] text-slate-400 font-semibold truncate">{d.name}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* ── Department Bar Chart ─────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`bar-${period}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.15 }}
        >
          <ChartCardShell
            title="Department Revenue Comparison"
            subtitle={`Earnings by medical department — ${PERIOD_LABELS[period]}`}
            variant="dark"
            isEmpty={deptBarData.length === 0}
          >
            <BarAnalyticsChart
              data={deptBarData}
              xKey="department"
              bars={[{ dataKey: 'revenue', name: 'Revenue', color: '#6366f1' }]}
              variant="dark"
              showLegend={false}
              yTickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
            />
          </ChartCardShell>
        </motion.div>
      </AnimatePresence>

      {/* ── Profit / Loss Summary Table (dynamic per period) ─────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`summary-${period}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ delay: 0.2 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5"
        >
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">
            {period === 'daily'
              ? 'Daily Financial Summary'
              : period === 'yearly'
                ? 'Year-over-Year Financial Summary'
                : 'Monthly Financial Summary'}
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-4">
                    {period === 'daily' ? 'Day' : period === 'yearly' ? 'Year' : 'Month'}
                  </th>
                  <th className="py-3 px-4">Revenue</th>
                  <th className="py-3 px-4">Expenses</th>
                  <th className="py-3 px-4">Net Profit</th>
                  <th className="py-3 px-4 text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {periodData.map((row) => {
                  const margin = row.revenue > 0 ? ((row.profit / row.revenue) * 100).toFixed(1) : '0.0';
                  const isPositive = row.profit >= 0;
                  return (
                    <tr key={row.period} className="hover:bg-white/[0.01]">
                      <td className="py-3.5 px-4 font-bold text-white">{row.period}</td>
                      <td className="py-3.5 px-4 font-mono text-indigo-400 font-bold">{fmt(row.revenue)}</td>
                      <td className="py-3.5 px-4 font-mono text-amber-400">{fmt(row.expenses)}</td>
                      <td className={`py-3.5 px-4 font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {fmt(row.profit)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${isPositive
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                            }`}
                        >
                          {isPositive ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                          {margin}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* ── Node Metrics Table (preserved exactly) ───────────────────────────── */}
      <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5">
        <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Distributed Node Metrics &amp; SLA</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                <th className="py-3 px-4">Node Facility</th>
                <th className="py-3 px-4">City Cluster</th>
                <th className="py-3 px-4">Staff Doctors</th>
                <th className="py-3 px-4">Total Patient Files</th>
                <th className="py-3 px-4">Earnings Yield</th>
                <th className="py-3 px-4">System SLA</th>
                <th className="py-3 px-4 text-right">Node State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {systemHospitals.map((h) => (
                <tr key={h.id} className="hover:bg-white/[0.01]">
                  <td className="py-3.5 px-4 font-bold text-white">{h.name}</td>
                  <td className="py-3.5 px-4 text-slate-400">{h.city}</td>
                  <td className="py-3.5 px-4 font-mono font-semibold text-indigo-400">{h.doctorsCount}</td>
                  <td className="py-3.5 px-4 text-slate-400">{h.patientsCount} active</td>
                  <td className="py-3.5 px-4 font-mono text-emerald-400 font-bold">{h.revenue}</td>
                  <td className="py-3.5 px-4 font-mono text-emerald-400 font-bold">{h.safetyScore}</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border bg-emerald-500/10 border-emerald-500/20 text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Active Node
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
