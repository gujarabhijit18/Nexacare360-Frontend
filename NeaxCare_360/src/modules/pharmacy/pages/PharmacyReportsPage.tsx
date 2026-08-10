import { useState, useEffect, useMemo } from 'react';
import { Download, TrendingUp, Receipt, Award, RefreshCw, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { ReportChart, DataTable, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import * as ApiModule from '@/api/api';
const apiAny = ApiModule as any;
const getPharmacyInventoryReportApi = apiAny.getPharmacyInventoryReportApi || apiAny.get_pharmacy_inventory_api_v1_reports_pharmacy_inventory_get || (async () => null);
const getPharmacySalesReportApi = apiAny.getPharmacySalesReportApi || apiAny.get_pharmacy_sales_api_v1_reports_pharmacy_sales_get || apiAny.getSalesReportsApi || (async () => null);
const getPharmacyExpiryReportApi = apiAny.getPharmacyExpiryReportApi || apiAny.get_pharmacy_expiry_api_v1_reports_pharmacy_expiry_get || (async () => null);
const getPharmacyProfitLossReportApi = apiAny.getPharmacyProfitLossReportApi || apiAny.get_pharmacy_profit_loss_api_v1_reports_pharmacy_profit_loss_get || (async () => null);
import {
  dailySalesReport,
  inventoryReport,
  medicineCategoryReport,
  monthlySalesReport,
  yearlySalesReport,
} from '../data';
import type { SalesReportData } from '../types';

export function PharmacyReportsPage() {
  const { medicines, invoices, salesReport, fetchSalesReport, loading: contextLoading } = usePharmacy();
  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [salesApiData, setSalesApiData] = useState<any>(null);
  const [inventoryApiData, setInventoryApiData] = useState<any>(null);
  const [expiryApiData, setExpiryApiData] = useState<any>(null);
  const [profitLossApiData, setProfitLossApiData] = useState<any>(null);

  // Fetch all 4 report APIs from backend
  const fetchAllPharmacyReports = async () => {
    setApiLoading(true);
    setApiError(null);

    const params: Record<string, any> = { period: selectedPeriod };
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;

    try {
      const [salesRes, invRes, expiryRes, plRes] = await Promise.allSettled([
        getPharmacySalesReportApi(params),
        getPharmacyInventoryReportApi(params),
        getPharmacyExpiryReportApi(params),
        getPharmacyProfitLossReportApi(params),
      ]);

      if (salesRes.status === 'fulfilled' && salesRes.value?.success && salesRes.value?.data) {
        setSalesApiData(salesRes.value.data);
      }
      if (invRes.status === 'fulfilled' && invRes.value?.success && invRes.value?.data) {
        setInventoryApiData(invRes.value.data);
      }
      if (expiryRes.status === 'fulfilled' && expiryRes.value?.success && expiryRes.value?.data) {
        setExpiryApiData(expiryRes.value.data);
      }
      if (plRes.status === 'fulfilled' && plRes.value?.success && plRes.value?.data) {
        setProfitLossApiData(plRes.value.data);
      }
    } catch (err: any) {
      console.warn('Error calling pharmacy report APIs:', err);
    } finally {
      setApiLoading(false);
    }
  };

  useEffect(() => {
    fetchSalesReport(selectedPeriod);
    fetchAllPharmacyReports();
  }, [selectedPeriod, startDate, endDate]);

  // Combined Active Sales Report (API > Context > Local Invoices fallback)
  const activeReport: SalesReportData = useMemo(() => {
    if (salesApiData && (salesApiData.total_sales > 0 || (salesApiData.top_medicines && salesApiData.top_medicines.length > 0))) {
      return {
        period: salesApiData.period || selectedPeriod,
        total_sales: Number(salesApiData.total_sales ?? salesApiData.totalSales ?? 0),
        invoice_count: Number(salesApiData.invoice_count ?? salesApiData.invoiceCount ?? 0),
        top_medicines: salesApiData.top_medicines || salesApiData.topMedicines || [],
      };
    }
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
  }, [salesApiData, salesReport, invoices, selectedPeriod]);

  // Daily Sales trend (API > Invoices > Mock data)
  const liveDailySales = useMemo(() => {
    if (salesApiData?.daily_sales && Array.isArray(salesApiData.daily_sales) && salesApiData.daily_sales.length > 0) {
      return salesApiData.daily_sales.map((item: any) => ({
        label: item.date || item.label || item.day,
        sales: Number(item.sales || item.total_sales || item.amount || 0),
      }));
    }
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
  }, [salesApiData, invoices]);

  // Monthly Sales trend (API > Invoices > Mock data)
  const liveMonthlySales = useMemo(() => {
    if (salesApiData?.monthly_sales && Array.isArray(salesApiData.monthly_sales) && salesApiData.monthly_sales.length > 0) {
      return salesApiData.monthly_sales.map((item: any) => ({
        month: item.month || item.label || item.name,
        sales: Number(item.sales || item.total_sales || item.amount || 0),
      }));
    }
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
  }, [salesApiData, invoices]);

  // Category Analytics (API > Medicines > Mock data)
  const liveCategoryReport = useMemo(() => {
    if (inventoryApiData?.category_breakdown && Array.isArray(inventoryApiData.category_breakdown) && inventoryApiData.category_breakdown.length > 0) {
      return inventoryApiData.category_breakdown;
    }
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
  }, [inventoryApiData, medicines]);

  // Inventory Status Distribution (API > Medicines > Mock data)
  const liveInventoryReport = useMemo(() => {
    if (inventoryApiData?.status_distribution && Array.isArray(inventoryApiData.status_distribution) && inventoryApiData.status_distribution.length > 0) {
      return inventoryApiData.status_distribution;
    }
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
  }, [inventoryApiData, medicines]);

  // Expiry Pipeline & Expiration Risk (API > Medicines)
  const liveExpiryRows = useMemo(() => {
    if (expiryApiData?.expired_items && Array.isArray(expiryApiData.expired_items) && expiryApiData.expired_items.length > 0) {
      return expiryApiData.expired_items;
    }
    return medicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon');
  }, [expiryApiData, medicines]);

  // Profit & Loss calculation (API > Calculated)
  const dynamicSales = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
  const totalSalesVal = Number(activeReport.total_sales ?? dynamicSales);
  const liveWastageVal = expiryApiData?.wastage_valuation ?? expiryApiData?.wastageValuation ?? medicines
    .filter((m) => m.status === 'Expired')
    .reduce((sum, m) => sum + (Number(m.price || 0) * Number(m.quantity || 0)), 0);

  const netProfit = profitLossApiData?.net_profit ?? profitLossApiData?.netProfit ?? Math.max(0, Math.round(totalSalesVal * 0.35) - liveWastageVal);
  
  const netMarginStr = profitLossApiData?.net_margin_percentage != null
    ? `${profitLossApiData.net_margin_percentage}%`
    : (totalSalesVal > 0 ? `${((netProfit / totalSalesVal) * 100).toFixed(1)}%` : '0.0%');

  const handleDownloadReport = () => {
    const reportSummary = `
NEXACARE 360 - PHARMACY REPORTS & ANALYTICS
Generated Date: ${new Date().toLocaleDateString()}
Period: ${selectedPeriod.toUpperCase()}
Date Range: ${startDate || 'All'} to ${endDate || 'All'}
--------------------------------------------
Total Sales: Rs. ${totalSalesVal.toLocaleString()}
Invoice Count: ${activeReport.invoice_count}
Net Estimated Profit: Rs. ${netProfit.toLocaleString()}
Expired Wastage Loss: Rs. ${liveWastageVal.toLocaleString()}
Net Margin: ${netMarginStr}
    `.trim();

    const blob = new Blob([reportSummary], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Pharmacy_Report_${selectedPeriod}_${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Reports & Analytics" subtitle="Sales, inventory, expiry and profit/loss intelligence" />
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          {(startDate || endDate) && (
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-semibold text-rose-500 hover:text-rose-600 px-2 py-1 underline cursor-pointer"
            >
              Clear Dates
            </button>
          )}
          <button
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
          >
            <Download size={13} />
            Download Report
          </button>
        </div>
      </div>

      {apiLoading && (
        <div className="flex items-center gap-2 text-xs text-indigo-600 font-semibold bg-indigo-50 border border-indigo-200 px-3 py-2 rounded-xl">
          <RefreshCw size={14} className="animate-spin" />
          <span>Fetching live reports from pharmacy backend endpoints...</span>
        </div>
      )}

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
          rows={liveExpiryRows}
          columns={[
            { key: 'name', header: 'Medicine', render: (row: any) => <span className="font-semibold text-slate-900">{row.name || row.medicine_name}</span> },
            { key: 'batch', header: 'Batch Number', render: (row: any) => <span className="font-mono text-slate-600">{row.batchNumber || row.batch_number || row.batch || '—'}</span> },
            { key: 'expiry', header: 'Expiry Date', render: (row: any) => <span className="font-mono text-slate-600">{row.expiryDate || row.expiry_date}</span> },
            { key: 'qty', header: 'Quantity', render: (row: any) => <span className="font-mono font-bold text-slate-800">{row.quantity ?? row.qty ?? 0}</span> },
            { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status || 'Expiring Soon'} /> },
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
