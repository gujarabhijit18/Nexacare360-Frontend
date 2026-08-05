import { useState, useEffect, useMemo } from 'react';
import { Download, TrendingUp, Receipt, Award } from 'lucide-react';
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
import type { SalesReportData } from '../types';

export function PharmacyReportsPage() {
  const { medicines, invoices, salesReport, fetchSalesReport, loading } = usePharmacy();
  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    fetchSalesReport(selectedPeriod);
  }, [selectedPeriod]);

  // Combine API Sales Report with live invoices state dynamically
  const activeReport: SalesReportData = useMemo(() => {
    if (salesReport && (salesReport.total_sales > 0 || (salesReport.top_medicines && salesReport.top_medicines.length > 0))) {
      return salesReport;
    }
    const liveSales = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const liveCount = invoices.length;

    const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();
    invoices.forEach((inv) => {
      if (Array.isArray(inv.items)) {
        inv.items.forEach((item) => {
          const name = item.medicineName || `Medicine #${item.medicineId}`;
          const existing = medMap.get(name) || { medicine_name: name, quantity_sold: 0, total_revenue: 0 };
          existing.quantity_sold += Number(item.quantity || 1);
          existing.total_revenue += Number(item.totalPrice || (item as any).lineTotal || (Number(item.quantity || 1) * Number(item.unitPrice || 0)));
          medMap.set(name, existing);
        });
      }
    });

    const topMeds = Array.from(medMap.values()).sort((a, b) => b.total_revenue - a.total_revenue).slice(0, 10);

    return {
      period: selectedPeriod,
      total_sales: liveSales,
      invoice_count: liveCount,
      top_medicines: topMeds,
    };
  }, [salesReport, invoices, selectedPeriod]);

  // Dynamic Daily Sales trend calculated from actual invoices in database
  const liveDailySales = useMemo(() => {
    if (invoices.length === 0) return dailySalesReport;
    const dateMap = new Map<string, number>();
    invoices.forEach((inv) => {
      const d = String(inv.date || '').split('T')[0];
      if (d) {
        dateMap.set(d, (dateMap.get(d) || 0) + Number(inv.totalAmount || 0));
      }
    });
    if (dateMap.size === 0) return dailySalesReport;
    return Array.from(dateMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, sales]) => ({ label: date, sales }));
  }, [invoices]);

  // Dynamic Monthly Sales trend calculated from actual invoices in database
  const liveMonthlySales = useMemo(() => {
    if (invoices.length === 0) return monthlySalesReport;
    const monthMap = new Map<string, number>();
    invoices.forEach((inv) => {
      const d = String(inv.date || '').split('T')[0];
      if (d && d.length >= 7) {
        const m = d.substring(0, 7);
        monthMap.set(m, (monthMap.get(m) || 0) + Number(inv.totalAmount || 0));
      }
    });
    if (monthMap.size === 0) return monthlySalesReport;
    return Array.from(monthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, sales]) => ({ month, sales }));
  }, [invoices]);

  // Dynamic Category Analytics calculated from live database medicines
  const liveCategoryReport = useMemo(() => {
    if (medicines.length === 0) return medicineCategoryReport;
    const catMap = new Map<string, number>();
    medicines.forEach((m) => {
      const cat = m.category || 'General';
      catMap.set(cat, (catMap.get(cat) || 0) + (m.quantity || 1));
    });
    const palette = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];
    let cIdx = 0;
    return Array.from(catMap.entries()).map(([name, value]) => ({
      name,
      value,
      color: palette[cIdx++ % palette.length],
    }));
  }, [medicines]);

  // Dynamic Inventory Status Report calculated from live database medicines
  const liveInventoryReport = useMemo(() => {
    if (medicines.length === 0) return inventoryReport;
    const counts: Record<string, number> = {
      'In Stock': 0,
      'Low Stock': 0,
      'Out of Stock': 0,
      'Expiring Soon': 0,
      'Expired': 0,
    };
    medicines.forEach((m) => {
      const st = m.status || 'In Stock';
      counts[st] = (counts[st] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [medicines]);

  // Dynamic profit, loss/wastage, and net margin calculation based on actual sales and expired stock
  const dynamicSales = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
  const totalSalesVal = Number(activeReport.total_sales ?? dynamicSales);
  const liveWastageVal = medicines
    .filter((m) => m.status === 'Expired')
    .reduce((sum, m) => sum + (Number(m.price || 0) * Number(m.quantity || 0)), 0);

  const netProfit = Math.max(0, Math.round(totalSalesVal * 0.35) - liveWastageVal);
  const netMarginStr = totalSalesVal > 0 ? `${((netProfit / totalSalesVal) * 100).toFixed(1)}%` : '0.0%';

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Reports & Analytics" subtitle="Sales, inventory, expiry and profit/loss intelligence" />
        <div className="flex gap-2">
          <input type="date" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs" />
          <input type="date" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs" />
          <button className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-bold shadow-xs cursor-pointer transition-all">
            <Download size={13} />
            Download Report
          </button>
        </div>
      </div>

      {/* Main Sales Summary API Component */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Sales Summary</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time report period:{' '}
              <span className="font-semibold text-indigo-600 capitalize">{activeReport.period || selectedPeriod}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="period-select" className="text-xs text-slate-600 font-semibold">
              Report Period:
            </label>
            <select
              id="period-select"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as any)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] uppercase text-indigo-700 font-bold tracking-wider">Total Sales ({selectedPeriod})</p>
              <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">
                Rs. {Number(activeReport.total_sales ?? 0).toLocaleString()}
              </h4>
            </div>
            <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-xs">
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] uppercase text-emerald-700 font-bold tracking-wider">Invoice Count</p>
              <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">
                {activeReport.invoice_count ?? 0} Invoices
              </h4>
            </div>
            <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-xs">
              <Receipt size={20} />
            </div>
          </div>
        </div>

        {/* Top Selling Medicines Table */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <Award size={16} className="text-amber-500" />
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Top Selling Medicines</h4>
          </div>
          <DataTable
            rows={activeReport.top_medicines || []}
            columns={[
              {
                key: 'medicine_name',
                header: 'Medicine Name',
                render: (row: any) => (
                  <span className="font-semibold text-slate-900">{row.medicine_name || row.name || 'Unknown'}</span>
                ),
              },
              {
                key: 'quantity_sold',
                header: 'Quantity Sold',
                render: (row: any) => (
                  <span className="font-mono text-slate-800 font-semibold">{row.quantity_sold ?? row.quantity ?? 0} units</span>
                ),
              },
              {
                key: 'total_revenue',
                header: 'Total Revenue',
                render: (row: any) => (
                  <span className="text-emerald-700 font-bold font-mono">
                    Rs. {Number(row.total_revenue ?? row.revenue ?? 0).toLocaleString()}
                  </span>
                ),
              },
            ]}
            emptyText="No medicine sales recorded for this period."
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportChart title="Daily Sales Trend" type="bar" data={liveDailySales} xKey="label" yKey="sales" />
        <ReportChart title="Monthly Sales Trend" type="line" data={liveMonthlySales} xKey="month" yKey="sales" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <ReportChart title="Medicine Category Analytics" type="pie" data={liveCategoryReport} pieNameKey="name" pieValueKey="value" />
        <ReportChart title="Inventory Status Distribution" type="bar" data={liveInventoryReport} xKey="name" yKey="count" />
        <ReportChart title="Yearly Revenue Trend" type="line" data={liveMonthlySales} xKey="month" yKey="sales" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Expiry Pipeline & Expiration Risk</h3>
        <DataTable
          rows={medicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon')}
          columns={[
            { key: 'name', header: 'Medicine', render: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
            { key: 'batch', header: 'Batch Number', render: (row) => <span className="font-mono text-slate-600">{row.batchNumber}</span> },
            { key: 'expiry', header: 'Expiry Date', render: (row) => <span className="font-mono text-slate-600">{row.expiryDate}</span> },
            { key: 'qty', header: 'Quantity', render: (row) => <span className="font-mono font-bold text-slate-800">{row.quantity}</span> },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          ]}
          emptyText="No expired or expiring soon medicines found."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-[10px] uppercase text-emerald-700 font-bold">Net Estimated Profit</p>
          <h3 className="text-xl text-emerald-900 font-extrabold mt-1 font-mono">Rs. {netProfit.toLocaleString()}</h3>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <p className="text-[10px] uppercase text-rose-700 font-bold">Loss / Expired Wastage</p>
          <h3 className="text-xl text-rose-900 font-extrabold mt-1 font-mono">Rs. {liveWastageVal.toLocaleString()}</h3>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <p className="text-[10px] uppercase text-indigo-700 font-bold">Net Operating Margin</p>
          <h3 className="text-xl text-indigo-900 font-extrabold mt-1 font-mono">{netMarginStr}</h3>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
