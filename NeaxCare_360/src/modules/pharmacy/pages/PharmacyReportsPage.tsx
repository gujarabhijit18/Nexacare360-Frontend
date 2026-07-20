import { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { ReportChart, DataTable, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import {
  dailySalesReport,
  inventoryReport,
  medicineCategoryReport,
  monthlySalesReport,
  yearlySalesReport,
} from '../data';

export function PharmacyReportsPage() {
  const { medicines, invoices, salesReport, fetchSalesReport } = usePharmacy();
  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    fetchSalesReport(selectedPeriod);
  }, [selectedPeriod]);

  // Dynamic profit calculation (simulated based YTD baseline + dynamic invoices sales)
  const dynamicSales = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const baseProfit = 241210;
  const netProfit = baseProfit + Math.round(dynamicSales * 0.18); // 18% margin on sales

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Reports & Analytics" subtitle="Sales, inventory, expiry and profit/loss intelligence" />
        <div className="flex gap-2">
          <input type="date" className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200" />
          <input type="date" className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200" />
          <button className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-bold">
            <Download size={13} />
            Download Report
          </button>
        </div>
      </div>

      {salesReport && (
        <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-white">Sales Summary (API)</h3>
              <p className="text-xs text-slate-400">Real-time reports for the selected period: <span className="font-semibold text-indigo-400 capitalize">{salesReport.period || selectedPeriod}</span></p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="period-select" className="text-xs text-slate-300 font-medium">Report Period:</label>
              <select
                id="period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4 flex flex-col justify-between">
              <p className="text-[10px] uppercase text-indigo-300 font-bold tracking-wider">Total Sales (Period)</p>
              <h4 className="text-xl text-white font-extrabold mt-2">
                Rs. {Number(salesReport.total_sales ?? 0).toLocaleString()}
              </h4>
            </div>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 flex flex-col justify-between">
              <p className="text-[10px] uppercase text-emerald-300 font-bold tracking-wider">Invoice Count</p>
              <h4 className="text-xl text-white font-extrabold mt-2">
                {salesReport.invoice_count ?? 0} Invoices
              </h4>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white">Top Selling Medicines</h4>
            <DataTable
              rows={salesReport.top_medicines || []}
              columns={[
                {
                  key: 'medicine_name',
                  header: 'Medicine',
                  render: (row: any) => <span className="font-semibold text-white">{row.medicine_name || row.name || 'Unknown'}</span>
                },
                {
                  key: 'quantity_sold',
                  header: 'Quantity Sold',
                  render: (row: any) => <span className="text-slate-350">{row.quantity_sold ?? row.quantity ?? 0}</span>
                },
                {
                  key: 'total_revenue',
                  header: 'Total Revenue',
                  render: (row: any) => <span className="text-emerald-400 font-medium">Rs. {Number(row.total_revenue ?? row.revenue ?? 0).toLocaleString()}</span>
                }
              ]}
              emptyText="No medicine sales recorded for this period."
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportChart title="Daily Sales" type="bar" data={dailySalesReport} xKey="label" yKey="sales" />
        <ReportChart title="Monthly Sales" type="line" data={monthlySalesReport} xKey="month" yKey="sales" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <ReportChart title="Medicine Category Analytics" type="pie" data={medicineCategoryReport} pieNameKey="name" pieValueKey="value" />
        <ReportChart title="Inventory Report" type="bar" data={inventoryReport} xKey="name" yKey="count" />
        <ReportChart title="Yearly Revenue" type="line" data={yearlySalesReport} xKey="year" yKey="revenue" />
      </div>

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-3">
        <h3 className="text-sm font-bold text-white">Expiry Reports</h3>
        <DataTable
          rows={medicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon')}
          columns={[
            { key: 'name', header: 'Medicine', render: (row) => <span className="font-semibold text-white">{row.name}</span> },
            { key: 'batch', header: 'Batch Number', render: (row) => row.batchNumber },
            { key: 'expiry', header: 'Expiry Date', render: (row) => row.expiryDate },
            { key: 'qty', header: 'Quantity', render: (row) => row.quantity },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          ]}
          emptyText="No expired or expiring soon medicines found."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
          <p className="text-[10px] uppercase text-emerald-300 font-bold">Profit (YTD)</p>
          <h3 className="text-xl text-emerald-200 font-bold mt-1">Rs. {netProfit.toLocaleString()}</h3>
        </div>
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4">
          <p className="text-[10px] uppercase text-rose-300 font-bold">Loss/Wastage</p>
          <h3 className="text-xl text-rose-200 font-bold mt-1">Rs. 64,000</h3>
        </div>
        <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/10 p-4">
          <p className="text-[10px] uppercase text-indigo-300 font-bold">Net Margin</p>
          <h3 className="text-xl text-indigo-200 font-bold mt-1">18.3%</h3>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
