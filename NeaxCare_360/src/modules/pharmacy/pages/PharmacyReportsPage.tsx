import { useState, useEffect, useMemo } from 'react';
import { Download, TrendingUp, Receipt, Award, RefreshCw, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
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

  const [selectedReportType, setSelectedReportType] = useState<'sales' | 'inventory' | 'expiry' | 'profit_loss' | 'all'>('sales');
  const [downloadFormat, setDownloadFormat] = useState<'pdf' | 'excel'>('pdf');
  const [downloading, setDownloading] = useState(false);

  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      const params: Record<string, any> = { period: selectedPeriod, format: downloadFormat };
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      let reportApiFn = getPharmacySalesReportApi;
      if (selectedReportType === 'inventory') reportApiFn = getPharmacyInventoryReportApi;
      else if (selectedReportType === 'expiry') reportApiFn = getPharmacyExpiryReportApi;
      else if (selectedReportType === 'profit_loss') reportApiFn = getPharmacyProfitLossReportApi;

      let freshData: any = null;
      try {
        const res = await reportApiFn(params);
        if (res?.data) freshData = res.data;
        else if (res instanceof Blob) {
          const fileURL = URL.createObjectURL(res);
          const a = document.createElement('a');
          a.href = fileURL;
          a.download = `Pharmacy_${selectedReportType}_Report_${new Date().toISOString().slice(0, 10)}.${downloadFormat === 'pdf' ? 'pdf' : 'csv'}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(fileURL);
          setDownloading(false);
          return;
        }
      } catch (err) {
        console.warn('API call for report export fallback:', err);
      }

      const todayStr = new Date().toLocaleDateString();
      const dateRangeStr = `${startDate || 'All Time'} to ${endDate || 'All Time'}`;

      if (downloadFormat === 'pdf') {
        const title = selectedReportType === 'sales' ? 'Sales Report'
          : selectedReportType === 'inventory' ? 'Inventory Report'
          : selectedReportType === 'expiry' ? 'Expiry Report'
          : selectedReportType === 'profit_loss' ? 'Profit & Loss Report'
          : 'All Pharmacy Reports';

        let htmlContent = `
          <div style="margin-bottom:20px; padding:15px; background:#f8fafc; border-radius:10px; border:1px solid #e2e8f0;">
            <p style="margin:4px 0;"><strong>Report Type:</strong> ${title}</p>
            <p style="margin:4px 0;"><strong>Period:</strong> ${selectedPeriod.toUpperCase()}</p>
            <p style="margin:4px 0;"><strong>Date Range:</strong> ${dateRangeStr}</p>
            <p style="margin:4px 0;"><strong>Generated On:</strong> ${todayStr}</p>
          </div>
        `;

        if (selectedReportType === 'sales' || selectedReportType === 'all') {
          const salesVal = freshData?.total_sales ?? totalSalesVal;
          const invCount = freshData?.invoice_count ?? activeReport.invoice_count;
          const topMeds = freshData?.top_medicines ?? activeReport.top_medicines;

          htmlContent += `
            <h2 style="color:#4338ca; border-bottom:2px solid #e2e8f0; padding-bottom:6px;">Sales Report Summary</h2>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <tr style="background:#f1f5f9;">
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Total Sales</th>
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Invoice Count</th>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1; padding:8px;">Rs. ${Number(salesVal).toLocaleString()}</td>
                <td style="border:1px solid #cbd5e1; padding:8px;">${invCount}</td>
              </tr>
            </table>
            <h3 style="color:#1e293b;">Top Selling Medicines</h3>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <thead>
                <tr style="background:#f1f5f9;">
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Medicine Name</th>
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Quantity Sold</th>
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                ${topMeds.map((m: any) => `
                  <tr>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${m.medicine_name || m.name}</td>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${m.quantity_sold || m.quantity || 0}</td>
                    <td style="border:1px solid #cbd5e1; padding:8px;">Rs. ${Number(m.total_revenue || m.revenue || 0).toLocaleString()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `;
        }

        if (selectedReportType === 'inventory' || selectedReportType === 'all') {
          htmlContent += `
            <h2 style="color:#4338ca; border-bottom:2px solid #e2e8f0; padding-bottom:6px;">Inventory Report</h2>
            <h3 style="color:#1e293b;">Category Breakdown</h3>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <thead>
                <tr style="background:#f1f5f9;">
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Category</th>
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Item Count / Quantity</th>
                </tr>
              </thead>
              <tbody>
                ${liveCategoryReport.map((c: any) => `
                  <tr>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${c.name}</td>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${c.value}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `;
        }

        if (selectedReportType === 'expiry' || selectedReportType === 'all') {
          htmlContent += `
            <h2 style="color:#4338ca; border-bottom:2px solid #e2e8f0; padding-bottom:6px;">Expiry Report</h2>
            <p><strong>Total Expired Wastage Valuation Loss:</strong> Rs. ${liveWastageVal.toLocaleString()}</p>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <thead>
                <tr style="background:#f1f5f9;">
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Medicine Name</th>
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Status</th>
                  <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Batch / Details</th>
                </tr>
              </thead>
              <tbody>
                ${liveExpiryRows.map((m: any) => `
                  <tr>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${m.name || m.medicine_name || `Item #${m.id || ''}`}</td>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${m.status || m.expiry_status || 'Expired'}</td>
                    <td style="border:1px solid #cbd5e1; padding:8px;">${m.batchNumber || m.batch_number || m.expiryDate || '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `;
        }

        if (selectedReportType === 'profit_loss' || selectedReportType === 'all') {
          htmlContent += `
            <h2 style="color:#4338ca; border-bottom:2px solid #e2e8f0; padding-bottom:6px;">Profit & Loss Intelligence</h2>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <tr style="background:#f1f5f9;">
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Metric</th>
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Value</th>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1; padding:8px;">Total Revenue</td>
                <td style="border:1px solid #cbd5e1; padding:8px;">Rs. ${totalSalesVal.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1; padding:8px;">Wastage Loss</td>
                <td style="border:1px solid #cbd5e1; padding:8px;">Rs. ${liveWastageVal.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1; padding:8px;">Net Estimated Profit</td>
                <td style="border:1px solid #cbd5e1; padding:8px;">Rs. ${netProfit.toLocaleString()}</td>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1; padding:8px;">Net Margin</td>
                <td style="border:1px solid #cbd5e1; padding:8px;">${netMarginStr}</td>
              </tr>
            </table>
          `;
        }

        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Pharmacy ${title}</title>
                <style>
                  body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; }
                  h1 { color: #4338ca; font-size: 22px; margin-bottom: 4px; }
                  @media print {
                    body { padding: 0; }
                  }
                </style>
              </head>
              <body>
                <h1>NexaCare 360 - Pharmacy ${title}</h1>
                ${htmlContent}
                <script>
                  window.onload = function() { window.print(); };
                </script>
              </body>
            </html>
          `);
          printWindow.document.close();
        }
      } else {
        let csvLines: string[] = [];
        let filename = `Pharmacy_Report_${selectedReportType}_${new Date().toISOString().slice(0, 10)}.csv`;

        if (selectedReportType === 'sales' || selectedReportType === 'all') {
          csvLines.push('=== PHARMACY SALES REPORT ===');
          csvLines.push(`Generated Date,${todayStr}`);
          csvLines.push(`Report Period,${selectedPeriod.toUpperCase()}`);
          csvLines.push(`Date Range,${dateRangeStr}`);
          csvLines.push(`Total Sales (Rs),${totalSalesVal}`);
          csvLines.push(`Invoice Count,${activeReport.invoice_count}`);
          csvLines.push('');
          csvLines.push('Medicine Name,Quantity Sold,Total Revenue (Rs)');
          activeReport.top_medicines.forEach((m) => {
            csvLines.push(`"${m.medicine_name}",${m.quantity_sold},${m.total_revenue}`);
          });
          csvLines.push('');
        }

        if (selectedReportType === 'inventory' || selectedReportType === 'all') {
          csvLines.push('=== PHARMACY INVENTORY REPORT ===');
          csvLines.push('Category Name,Quantity / Items');
          liveCategoryReport.forEach((c: any) => {
            csvLines.push(`"${c.name}",${c.value}`);
          });
          csvLines.push('');
          csvLines.push('Inventory Status,Count');
          liveInventoryReport.forEach((st: any) => {
            csvLines.push(`"${st.name}",${st.count}`);
          });
          csvLines.push('');
        }

        if (selectedReportType === 'expiry' || selectedReportType === 'all') {
          csvLines.push('=== PHARMACY EXPIRY REPORT ===');
          csvLines.push(`Total Wastage Valuation Loss (Rs),${liveWastageVal}`);
          csvLines.push('Item / Medicine Name,Status,Batch / Details');
          liveExpiryRows.forEach((m: any) => {
            const name = m.name || m.medicine_name || `Item #${m.id || ''}`;
            const st = m.status || m.expiry_status || 'Expired';
            const batch = m.batchNumber || m.batch_number || m.expiryDate || '';
            csvLines.push(`"${name}","${st}","${batch}"`);
          });
          csvLines.push('');
        }

        if (selectedReportType === 'profit_loss' || selectedReportType === 'all') {
          csvLines.push('=== PHARMACY PROFIT & LOSS REPORT ===');
          csvLines.push(`Total Sales Revenue (Rs),${totalSalesVal}`);
          csvLines.push(`Wastage Loss (Rs),${liveWastageVal}`);
          csvLines.push(`Net Estimated Profit (Rs),${netProfit}`);
          csvLines.push(`Net Margin (%),${netMarginStr}`);
          csvLines.push('');
        }

        const csvContent = csvLines.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader
          title="Reports & Analytics"
          subtitle="Sales, inventory, expiry and profit/loss intelligence"
          action={<RefreshButton />}
        />
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">Report</span>
            <select
              value={selectedReportType}
              onChange={(e) => setSelectedReportType(e.target.value as any)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-semibold shadow-2xs outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="sales">Sales Report</option>
              <option value="inventory">Inventory Report</option>
              <option value="expiry">Expiry Report</option>
              <option value="profit_loss">Profit & Loss Report</option>
              <option value="all">All Reports (Combined)</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">Format</span>
            <select
              value={downloadFormat}
              onChange={(e) => setDownloadFormat(e.target.value as any)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-semibold shadow-2xs outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="pdf">PDF (.pdf)</option>
              <option value="excel">Excel (.csv)</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase font-bold text-slate-400">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          {(startDate || endDate) && (
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-semibold text-rose-500 hover:text-rose-600 px-1.5 py-1 underline cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            onClick={handleDownloadReport}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
          >
            {downloading ? (
              <RefreshCw size={13} className="animate-spin" />
            ) : (
              <Download size={13} />
            )}
            {downloading ? 'Downloading...' : 'Download Report'}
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
