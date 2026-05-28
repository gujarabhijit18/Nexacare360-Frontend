import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { monthlyFinancials, departmentEarnings } from '../data/revenue';
import { systemHospitals } from '../data/users';
import { PageHeader } from '@/components/layout/PageHeader';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { getDepartmentBarData } from '@/utils/chartData';

export const ReportsPage: React.FC = () => {
  const pieData = useMemo(
    () => departmentEarnings.map((d) => ({ name: d.name, value: d.value, color: d.color })),
    []
  );
  const deptBarData = useMemo(() => getDepartmentBarData(departmentEarnings), []);

  const handleDownload = (format: string) => {
    alert(`Generating aggregated network telemetry report in ${format} format...`);
  };

  return (
    <div className="space-y-6 text-left relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <PageHeader title="Reports & Analytics" subtitle="AI smart reports & hospital KPI dashboards" />
        </div>
        <div className="flex gap-2">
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="lg:col-span-2"
        >
          <ChartCardShell
            title="Aggregated Network Earnings"
            subtitle="Monthly performance detailing patient receipt incomes and operational overheads"
            variant="dark"
            height="large"
            isEmpty={monthlyFinancials.length === 0}
          >
            <AreaAnalyticsChart
              data={monthlyFinancials}
              xKey="month"
              areas={[
                { dataKey: 'revenue', name: 'Network Revenues', color: '#6366f1' },
                { dataKey: 'expenses', name: 'Network Expenditures', color: '#10b981' },
              ]}
              variant="dark"
              gradientIdPrefix="reports"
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
            {departmentEarnings.map((d) => (
              <div key={d.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                <span className="text-[10px] text-slate-400 font-semibold truncate">{d.name}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <ChartCardShell
          title="Department Revenue Comparison"
          subtitle="Earnings by medical department"
          variant="dark"
          isEmpty={deptBarData.length === 0}
        >
          <BarAnalyticsChart
            data={deptBarData}
            xKey="department"
            bars={[{ dataKey: 'revenue', name: 'Revenue', color: '#6366f1' }]}
            variant="dark"
            showLegend={false}
            yTickFormatter={(v) => `Rs${(v / 1000).toFixed(0)}k`}
          />
        </ChartCardShell>
      </motion.div>

      <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5">
        <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Distributed Node Metrics & SLA</h4>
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
