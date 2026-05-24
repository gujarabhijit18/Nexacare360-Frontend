import React from 'react';
import { useApp } from '../context/AppContext';
import { motion } from 'framer-motion';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend
} from 'recharts';
import { 
  Building2, 
  Coins, 
  Activity, 
  ShieldCheck, 
  TrendingUp, 
  BarChart3, 
  Download, 
  FileSpreadsheet, 
  FileText 
} from 'lucide-react';
import { monthlyFinancials, departmentEarnings } from '../data/revenue';
import { systemHospitals } from '../data/users';
import { PageHeader } from '@/components/layout/PageHeader';

export const ReportsPage: React.FC = () => {
  const { theme } = useApp();

  const handleDownload = (format: string) => {
    alert(`Generating aggregated network telemetry report in ${format} format...`);
  };

  return (
    <div className="space-y-6 text-left relative">
      
      {/* Header */}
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

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Gross Revenue Area Chart report */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="lg:col-span-2 p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5"
        >
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-2">Aggregated Network Earnings</h4>
          <p className="text-xs text-slate-400 mb-6 font-sans">Monthly performance detailing patient receipt incomes and operational overheads</p>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyFinancials} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#0b0f19', 
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px'
                  }} 
                />
                <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="revenue" name="Network Revenues" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
                <Area type="monotone" dataKey="expenses" name="Network Expenditures" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorExp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Right Pie shares report */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 flex flex-col justify-between"
        >
          <div>
            <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-2">Departmental Yield Allocation</h4>
            <p className="text-xs text-slate-400 mb-6 font-sans">Receivables distribution across major medical wings</p>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={departmentEarnings}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {departmentEarnings.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0b0f19', 
                      borderColor: 'rgba(255,255,255,0.08)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px'
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/5">
            {departmentEarnings.map((d) => (
              <div key={d.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                <span className="text-[10px] text-slate-400 font-semibold truncate">{d.name}</span>
              </div>
            ))}
          </div>
        </motion.div>

      </div>

      {/* Hospital Node SLA table report */}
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
