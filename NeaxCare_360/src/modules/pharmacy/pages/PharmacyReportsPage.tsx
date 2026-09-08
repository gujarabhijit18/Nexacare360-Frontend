import { useState, useEffect, useMemo } from 'react';
import {
  Download,
  TrendingUp,
  Receipt,
  Award,
  RefreshCw,
  AlertCircle,
  Package,
  Clock,
  DollarSign,
  LayoutDashboard,
  BarChart3,
  PieChart,
  ShieldAlert,
  Boxes,
  Layers,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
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
const downloadPharmacySalesReportApi = apiAny.downloadPharmacySalesReportApi || apiAny.get_pharmacy_sales_api_v1_reports_pharmacy_sales_get || (async () => null);
const downloadPharmacyProfitLossReportApi = apiAny.downloadPharmacyProfitLossReportApi || apiAny.get_pharmacy_profit_loss_api_v1_reports_pharmacy_profit_loss_get || (async () => null);
const downloadPharmacyExpiryReportApi = apiAny.downloadPharmacyExpiryReportApi || apiAny.get_pharmacy_expiry_api_v1_reports_pharmacy_expiry_get || (async () => null);

import {
  dailySalesReport,
  inventoryReport,
  medicineCategoryReport,
  monthlySalesReport,
  yearlySalesReport,
} from '../data';
import type { SalesReportData } from '../types';

export function PharmacyReportsPage() {
  const { medicines, invoices, salesReport, fetchSalesReport, lowStockAlerts, fetchLowStockAlerts, loading: contextLoading } = usePharmacy();
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [selectedReportType, setSelectedReportType] = useState<'all' | 'sales' | 'inventory' | 'expiry' | 'profit_loss'>('sales');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [salesApiData, setSalesApiData] = useState<any>(null);
  const [inventoryApiData, setInventoryApiData] = useState<any>(null);
  const [expiryApiData, setExpiryApiData] = useState<any>(null);
  const [profitLossApiData, setProfitLossApiData] = useState<any>(null);

  const [downloadFormat, setDownloadFormat] = useState<'pdf' | 'excel' | 'csv'>('pdf');
  const [downloading, setDownloading] = useState(false);

  // Fetch all 4 report APIs from backend based on selected period & date range
  const fetchAllPharmacyReports = async () => {
    setApiLoading(true);
    setApiError(null);

    const params: Record<string, any> = {};
    if (selectedPeriod && ['daily', 'monthly', 'yearly'].includes(selectedPeriod)) {
      params.period = selectedPeriod;
    }
    if (startDate && startDate.trim()) params.start_date = startDate.trim();
    if (endDate && endDate.trim()) params.end_date = endDate.trim();

    try {
      const [salesRes, invRes, expiryRes, plRes] = await Promise.allSettled([
        getPharmacySalesReportApi(params),
        getPharmacyInventoryReportApi(params),
        getPharmacyExpiryReportApi(params),
        getPharmacyProfitLossReportApi(params),
      ]);

      if (salesRes.status === 'fulfilled' && salesRes.value) {
        const val = salesRes.value;
        setSalesApiData(val.data || (val.total_sales !== undefined ? val : null));
      }
      if (invRes.status === 'fulfilled' && invRes.value) {
        const val = invRes.value;
        setInventoryApiData(val.data || val);
      }
      if (expiryRes.status === 'fulfilled' && expiryRes.value) {
        const val = expiryRes.value;
        setExpiryApiData(val.data || val);
      }
      if (plRes.status === 'fulfilled' && plRes.value) {
        const val = plRes.value;
        const actualData = val.data || (val.gross_profit !== undefined || val.total_sales !== undefined || val.total_cost !== undefined || val.net_profit !== undefined ? val : null);
        setProfitLossApiData(actualData);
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
  }, [selectedPeriod, selectedReportType, startDate, endDate]);



  // Active Sales Report calculation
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

    let filteredInvoices = invoices;
    if (selectedPeriod !== 'all') {
      const now = new Date();
      filteredInvoices = invoices.filter((inv) => {
        if (!inv.date) return true;
        const invDate = new Date(inv.date);
        if (isNaN(invDate.getTime())) return true;
        if (selectedPeriod === 'daily') {
          return invDate.toDateString() === now.toDateString();
        }
        if (selectedPeriod === 'weekly') {
          const oneWeekAgo = new Date();
          oneWeekAgo.setDate(now.getDate() - 7);
          return invDate >= oneWeekAgo && invDate <= now;
        }
        if (selectedPeriod === 'monthly') {
          return invDate.getMonth() === now.getMonth() && invDate.getFullYear() === now.getFullYear();
        }
        if (selectedPeriod === 'yearly') {
          return invDate.getFullYear() === now.getFullYear();
        }
        return true;
      });
    }

    const liveSales = filteredInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const liveCount = filteredInvoices.length;

    const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();
    filteredInvoices.forEach((inv) => {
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

  // Inventory Stock Metrics (API > Calculated)
  const inventoryCounts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let expiringSoon = 0;
    let expired = 0;
    let totalItems = medicines.length;
    let totalQty = medicines.reduce((sum, m) => sum + Number(m.quantity || 0), 0);

    medicines.forEach((m) => {
      const st = m.status || 'In Stock';
      if (st === 'In Stock') inStock++;
      else if (st === 'Low Stock') lowStock++;
      else if (st === 'Out of Stock') outOfStock++;
      else if (st === 'Expiring Soon') expiringSoon++;
      else if (st === 'Expired') expired++;
    });

    return {
      totalMedicines: Number(inventoryApiData?.total_medicines ?? inventoryApiData?.totalMedicines ?? inventoryApiData?.total_items_count ?? totalItems),
      activeMedicines: Number(inventoryApiData?.active_medicines ?? inventoryApiData?.activeMedicines ?? inventoryApiData?.in_stock_count ?? inStock),
      inactiveMedicines: Number(inventoryApiData?.inactive_medicines ?? inventoryApiData?.inactiveMedicines ?? 0),
      lowStockMedicines: Number(inventoryApiData?.low_stock_medicines ?? inventoryApiData?.lowStockMedicines ?? inventoryApiData?.low_stock_alerts ?? inventoryApiData?.low_stock_count ?? inventoryApiData?.low_stock ?? (lowStockAlerts && lowStockAlerts.length > 0 ? lowStockAlerts.length : lowStock)),
      outOfStockMedicines: Number(inventoryApiData?.out_of_stock_medicines ?? inventoryApiData?.outOfStockMedicines ?? inventoryApiData?.out_of_stock_count ?? outOfStock),
      totalStockQuantity: Number(inventoryApiData?.total_stock_quantity ?? inventoryApiData?.totalStockQuantity ?? totalQty),
      expiringSoon: Number(inventoryApiData?.expiring_soon_count ?? expiringSoon),
      expired: Number(inventoryApiData?.expired_count ?? expired),
    };
  }, [inventoryApiData, medicines, lowStockAlerts]);

  // Expiry Pipeline & Expiration Risk (API > Medicines)
  const liveExpiryRows = useMemo(() => {
    if (expiryApiData?.expired_items && Array.isArray(expiryApiData.expired_items) && expiryApiData.expired_items.length > 0) {
      return expiryApiData.expired_items;
    }
    return medicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon');
  }, [expiryApiData, medicines]);

  // Profit & Loss calculation (API > Calculated)
  const dynamicSales = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
  const totalSalesVal = Number(profitLossApiData?.total_sales ?? activeReport.total_sales ?? dynamicSales);
  const totalCostVal = Number(profitLossApiData?.total_cost ?? profitLossApiData?.totalCost ?? (totalSalesVal * 0.3));
  const liveWastageVal = Number(expiryApiData?.wastage_valuation ?? expiryApiData?.wastageValuation ?? medicines
    .filter((m) => m.status === 'Expired')
    .reduce((sum, m) => sum + (Number(m.price || 0) * Number(m.quantity || 0)), 0));

  const netProfit = Number(profitLossApiData?.gross_profit ?? profitLossApiData?.grossProfit ?? profitLossApiData?.net_profit ?? profitLossApiData?.netProfit ?? Math.max(0, Math.round(totalSalesVal * 0.35) - liveWastageVal));
  
  const netMarginStr = profitLossApiData?.net_margin_percentage != null
    ? `${profitLossApiData.net_margin_percentage}%`
    : (totalSalesVal > 0 ? `${((netProfit / totalSalesVal) * 100).toFixed(1)}%` : '0.0%');

  const reportTabs = [
    { key: 'sales', label: 'Sales Report', icon: TrendingUp },
    { key: 'inventory', label: 'Inventory Report', icon: Package },
    { key: 'expiry', label: 'Expiry Report', icon: Clock },
    { key: 'profit_loss', label: 'Profit & Loss Report', icon: DollarSign },
    { key: 'all', label: 'All Reports (Combined)', icon: LayoutDashboard },
  ];

  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      const params: Record<string, any> = {
        format: downloadFormat === 'excel' ? 'excel' : downloadFormat,
        download: true
      };
      if (selectedPeriod && selectedPeriod !== 'all') params.period = selectedPeriod;
      if (startDate && startDate.trim()) params.start_date = startDate.trim();
      if (endDate && endDate.trim()) params.end_date = endDate.trim();

      let freshData: any = null;
      try {
        if (selectedReportType === 'sales' || selectedReportType === 'all') {
          const blobData = await downloadPharmacySalesReportApi(params);
          if (blobData instanceof Blob || (blobData && blobData.size > 0 && typeof blobData.arrayBuffer === 'function')) {
            if (blobData.type && blobData.type.includes('application/json')) {
              const text = await blobData.text();
              try { freshData = JSON.parse(text)?.data || JSON.parse(text); } catch {}
            } else {
              const fileURL = URL.createObjectURL(blobData);
              const a = document.createElement('a');
              a.href = fileURL;
              const ext = downloadFormat === 'excel' ? 'xlsx' : (downloadFormat === 'pdf' ? 'pdf' : 'csv');
              a.download = `Pharmacy_Sales_Report_${new Date().toISOString().slice(0, 10)}.${ext}`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(fileURL);
              setDownloading(false);
              return;
            }
          } else if (blobData?.data) {
            freshData = blobData.data;
          }
        } else if (selectedReportType === 'expiry') {
          const blobData = await downloadPharmacyExpiryReportApi(params);
          if (blobData instanceof Blob || (blobData && blobData.size > 0 && typeof blobData.arrayBuffer === 'function')) {
            if (blobData.type && blobData.type.includes('application/json')) {
              const text = await blobData.text();
              try { freshData = JSON.parse(text)?.data || JSON.parse(text); } catch {}
            } else {
              const fileURL = URL.createObjectURL(blobData);
              const a = document.createElement('a');
              a.href = fileURL;
              const ext = downloadFormat === 'excel' ? 'xlsx' : (downloadFormat === 'pdf' ? 'pdf' : 'csv');
              a.download = `Pharmacy_Expiry_Report_${new Date().toISOString().slice(0, 10)}.${ext}`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(fileURL);
              setDownloading(false);
              return;
            }
          } else if (blobData?.data) {
            freshData = blobData.data;
          }
        } else if (selectedReportType === 'profit_loss') {
          const blobData = await downloadPharmacyProfitLossReportApi(params);
          if (blobData instanceof Blob || (blobData && blobData.size > 0 && typeof blobData.arrayBuffer === 'function')) {
            if (blobData.type && blobData.type.includes('application/json')) {
              const text = await blobData.text();
              try { freshData = JSON.parse(text)?.data || JSON.parse(text); } catch {}
            } else {
              const fileURL = URL.createObjectURL(blobData);
              const a = document.createElement('a');
              a.href = fileURL;
              const ext = downloadFormat === 'excel' ? 'xlsx' : (downloadFormat === 'pdf' ? 'pdf' : 'csv');
              a.download = `Pharmacy_Profit_Loss_Report_${new Date().toISOString().slice(0, 10)}.${ext}`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(fileURL);
              setDownloading(false);
              return;
            }
          } else if (blobData?.data) {
            freshData = blobData.data;
          }
        } else {
          let reportApiFn = getPharmacySalesReportApi;
          if (selectedReportType === 'inventory') reportApiFn = getPharmacyInventoryReportApi;
          else if (selectedReportType === 'expiry') reportApiFn = getPharmacyExpiryReportApi;
          else if (selectedReportType === 'profit_loss') reportApiFn = getPharmacyProfitLossReportApi;

          const res = await reportApiFn(params);
          if (res?.data) freshData = res.data;
          else if (res instanceof Blob) {
            const fileURL = URL.createObjectURL(res);
            const a = document.createElement('a');
            a.href = fileURL;
            a.download = `Pharmacy_${selectedReportType}_Report_${new Date().toISOString().slice(0, 10)}.${downloadFormat === 'pdf' ? 'pdf' : (downloadFormat === 'excel' ? 'xlsx' : 'csv')}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(fileURL);
            setDownloading(false);
            return;
          }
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
      } else if (downloadFormat === 'excel') {
        let excelTables = '';

        if (selectedReportType === 'sales' || selectedReportType === 'all') {
          const salesVal = freshData?.total_sales ?? totalSalesVal;
          const invCount = freshData?.invoice_count ?? activeReport.invoice_count;
          const topMeds = freshData?.top_medicines ?? activeReport.top_medicines;

          excelTables += `
            <h3>Sales Report Summary</h3>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Total Sales</th>
                <th>Invoice Count</th>
                <th>Avg Order Value</th>
              </tr>
              <tr>
                <td>Rs. ${Number(salesVal).toLocaleString()}</td>
                <td>${invCount}</td>
                <td>Rs. ${invCount > 0 ? (salesVal / invCount).toFixed(2) : '0.00'}</td>
              </tr>
            </table>
            <br/>
            <h4>Top Selling Medicines</h4>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Medicine Name</th>
                <th>Quantity Sold</th>
                <th>Total Revenue</th>
              </tr>
              ${topMeds.map((m: any) => `
                <tr>
                  <td>${m.medicine_name || m.name}</td>
                  <td>${m.quantity_sold || m.quantity || 0}</td>
                  <td>Rs. ${Number(m.total_revenue || m.revenue || 0).toLocaleString()}</td>
                </tr>
              `).join('')}
            </table>
            <br/>
          `;
        }

        if (selectedReportType === 'inventory' || selectedReportType === 'all') {
          excelTables += `
            <h3>Inventory Report</h3>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Category</th>
                <th>Item Count / Quantity</th>
              </tr>
              ${liveCategoryReport.map((c: any) => `
                <tr>
                  <td>${c.name}</td>
                  <td>${c.value}</td>
                </tr>
              `).join('')}
            </table>
            <br/>
          `;
        }

        if (selectedReportType === 'expiry' || selectedReportType === 'all') {
          excelTables += `
            <h3>Expiry Report</h3>
            <p><b>Total Wastage Valuation Loss:</b> Rs. ${liveWastageVal.toLocaleString()}</p>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Medicine Name</th>
                <th>Status</th>
                <th>Batch / Details</th>
              </tr>
              ${liveExpiryRows.map((m: any) => `
                <tr>
                  <td>${m.name || m.medicine_name || `Item #${m.id || ''}`}</td>
                  <td>${m.status || m.expiry_status || 'Expired'}</td>
                  <td>${m.batchNumber || m.batch_number || m.expiryDate || '—'}</td>
                </tr>
              `).join('')}
            </table>
            <br/>
          `;
        }

        if (selectedReportType === 'profit_loss' || selectedReportType === 'all') {
          excelTables += `
            <h3>Profit & Loss Report</h3>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Total Sales Revenue</th>
                <th>Wastage Loss</th>
                <th>Net Estimated Profit</th>
                <th>Net Margin</th>
              </tr>
              <tr>
                <td>Rs. ${totalSalesVal.toLocaleString()}</td>
                <td>Rs. ${liveWastageVal.toLocaleString()}</td>
                <td>Rs. ${netProfit.toLocaleString()}</td>
                <td>${netMarginStr}</td>
              </tr>
            </table>
          `;
        }

        const excelDoc = `
          <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
            <head>
              <meta http-equiv="content-type" content="text/plain; charset=UTF-8"/>
            </head>
            <body>
              <h2>NexaCare 360 - Pharmacy ${selectedReportType.toUpperCase()} Report</h2>
              <p><b>Period:</b> ${selectedPeriod.toUpperCase()} | <b>Date Range:</b> ${startDate || 'All'} to ${endDate || 'All'}</p>
              <hr/>
              ${excelTables}
            </body>
          </html>
        `;

        const blob = new Blob(['\uFEFF' + excelDoc], { type: 'application/vnd.ms-excel;charset=utf-8' });
        const filename = `Pharmacy_Report_${selectedReportType}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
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
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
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
            <span className="text-[10px] uppercase font-bold text-slate-400">Period</span>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value as any)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 font-semibold shadow-2xs outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">All Period</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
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
              <option value="excel">Excel (.xlsx)</option>
              <option value="csv">CSV (.csv)</option>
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

      {/* Interactive Modern Report Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar">
        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedReportType === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setSelectedReportType(tab.key as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200 scale-[1.02]'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-2xs'
              }`}
            >
              <Icon size={15} className={isActive ? 'text-white' : 'text-slate-400'} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {apiLoading && (
        <div className="flex items-center gap-2 text-xs text-indigo-600 font-semibold bg-indigo-50 border border-indigo-200 px-3.5 py-2.5 rounded-xl shadow-2xs">
          <RefreshCw size={14} className="animate-spin" />
          <span>Fetching live {selectedReportType.replace('_', ' ')} report from pharmacy backend endpoints...</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. SALES REPORT TAB OR COMBINED */}
      {/* ========================================================================= */}
      {(selectedReportType === 'sales' || selectedReportType === 'all') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Sales Report Summary</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time report period:{' '}
                <span className="font-semibold text-indigo-600 capitalize">{activeReport.period || selectedPeriod}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="sales-period-select" className="text-xs text-slate-600 font-semibold">
                Report Period:
              </label>
              <select
                id="sales-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all">All</option>
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 flex items-center justify-between shadow-2xs">
              <div>
                <p className="text-[11px] uppercase text-indigo-700 font-bold tracking-wider">Total Sales ({selectedPeriod === 'all' ? 'All Time' : selectedPeriod})</p>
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

            <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4 flex items-center justify-between shadow-2xs">
              <div>
                <p className="text-[11px] uppercase text-amber-700 font-bold tracking-wider">Avg Order Value</p>
                <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">
                  Rs. {activeReport.invoice_count > 0 ? (activeReport.total_sales / activeReport.invoice_count).toFixed(2) : '0.00'}
                </h4>
              </div>
              <div className="p-3 rounded-xl bg-amber-500 text-white shadow-xs">
                <Award size={20} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
            <ReportChart title="Daily Sales Trend" type="bar" data={liveDailySales} xKey="label" yKey="sales" />
            <ReportChart title="Monthly Sales Trend" type="line" data={liveMonthlySales} xKey="month" yKey="sales" />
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
      )}

      {/* ========================================================================= */}
      {/* 2. INVENTORY REPORT TAB OR COMBINED */}
      {/* ========================================================================= */}
      {(selectedReportType === 'inventory' || selectedReportType === 'all') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Package size={18} className="text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Inventory Intelligence & Category Analytics</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Real-time stock monitoring & status breakdown</p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="inv-period-select" className="text-xs text-slate-600 font-semibold">
                Period:
              </label>
              <select
                id="inv-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all">All</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[10px] uppercase text-slate-500 font-bold tracking-wider">Total Medicines</p>
              <h4 className="text-xl text-slate-900 font-extrabold mt-1 font-mono">{inventoryCounts.totalMedicines}</h4>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <p className="text-[10px] uppercase text-emerald-700 font-bold tracking-wider">Active / In Stock</p>
              <h4 className="text-xl text-emerald-900 font-extrabold mt-1 font-mono">{inventoryCounts.activeMedicines}</h4>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <p className="text-[10px] uppercase text-amber-700 font-bold tracking-wider">Low Stock Alert</p>
              <h4 className="text-xl text-amber-900 font-extrabold mt-1 font-mono">{inventoryCounts.lowStockMedicines}</h4>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
              <p className="text-[10px] uppercase text-rose-700 font-bold tracking-wider">Out of Stock</p>
              <h4 className="text-xl text-rose-900 font-extrabold mt-1 font-mono">{inventoryCounts.outOfStockMedicines}</h4>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
              <p className="text-[10px] uppercase text-indigo-700 font-bold tracking-wider">Total Stock Qty</p>
              <h4 className="text-xl text-indigo-900 font-extrabold mt-1 font-mono">{inventoryCounts.totalStockQuantity.toLocaleString()}</h4>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-3.5">
              <p className="text-[10px] uppercase text-slate-600 font-bold tracking-wider">Inactive Items</p>
              <h4 className="text-xl text-slate-800 font-extrabold mt-1 font-mono">{inventoryCounts.inactiveMedicines}</h4>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ReportChart title="Medicine Category Analytics" type="pie" data={liveCategoryReport} pieNameKey="name" pieValueKey="value" />
            <ReportChart title="Inventory Status Distribution" type="bar" data={liveInventoryReport} xKey="name" yKey="count" />
          </div>

          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Category Breakdown Table</h4>
            <DataTable
              rows={liveCategoryReport}
              columns={[
                { key: 'name', header: 'Category Name', render: (r: any) => <span className="font-semibold text-slate-900">{r.name}</span> },
                { key: 'value', header: 'Quantity / Units', render: (r: any) => <span className="font-mono text-slate-800 font-bold">{r.value} units</span> },
              ]}
              emptyText="No category breakdown data available."
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. EXPIRY REPORT TAB OR COMBINED */}
      {/* ========================================================================= */}
      {(selectedReportType === 'expiry' || selectedReportType === 'all') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Clock size={18} className="text-rose-600" />
                <h3 className="text-base font-bold text-slate-900">Expiry Pipeline & Expiration Risk</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Monitoring batch shelf-life & expired stock valuation</p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="exp-period-select" className="text-xs text-slate-600 font-semibold">
                Period:
              </label>
              <select
                id="exp-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all">All</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              <p className="text-[10px] uppercase text-rose-700 font-bold">Wastage Valuation Loss</p>
              <h4 className="text-2xl text-rose-900 font-extrabold mt-1 font-mono">Rs. {liveWastageVal.toLocaleString()}</h4>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <p className="text-[10px] uppercase text-amber-700 font-bold">Expiring Soon Items</p>
              <h4 className="text-2xl text-amber-900 font-extrabold mt-1 font-mono">{inventoryCounts.expiringSoon}</h4>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] uppercase text-slate-500 font-bold">Expired Medicines</p>
              <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">{inventoryCounts.expired}</h4>
            </div>
          </div>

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
      )}

      {/* ========================================================================= */}
      {/* 4. PROFIT & LOSS REPORT TAB OR COMBINED */}
      {/* ========================================================================= */}
      {(selectedReportType === 'profit_loss' || selectedReportType === 'all') && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <DollarSign size={18} className="text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Profit & Loss Intelligence</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Revenue, wastage losses, net operating profit & margins</p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="pl-period-select" className="text-xs text-slate-600 font-semibold">
                Period:
              </label>
              <select
                id="pl-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all">All</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-[10px] uppercase text-emerald-700 font-bold">Gross Estimated Profit</p>
              <h3 className="text-xl text-emerald-900 font-extrabold mt-1 font-mono">Rs. {netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              {profitLossApiData?.invoice_count !== undefined && (
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">{profitLossApiData.invoice_count} Invoices</p>
              )}
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
              <p className="text-[10px] uppercase text-indigo-700 font-bold">Total Sales Revenue</p>
              <h3 className="text-xl text-indigo-900 font-extrabold mt-1 font-mono">Rs. {totalSalesVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[10px] uppercase text-slate-500 font-bold">Total Goods Cost</p>
              <h3 className="text-xl text-slate-900 font-extrabold mt-1 font-mono">Rs. {totalCostVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              {profitLossApiData?.medicine_count !== undefined && (
                <p className="text-[10px] text-slate-500 font-medium mt-0.5">{profitLossApiData.medicine_count} Medicines</p>
              )}
            </div>
            <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4">
              <p className="text-[10px] uppercase text-purple-700 font-bold">Operating Margin %</p>
              <h3 className="text-xl text-purple-900 font-extrabold mt-1 font-mono">{netMarginStr}</h3>
            </div>
          </div>

          <div className="pt-2">
            <ReportChart title="Yearly Revenue & Profit Trend" type="line" data={liveMonthlySales} xKey="month" yKey="sales" />
          </div>

          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Financial Statement Summary</h4>
            <DataTable
              rows={[
                { metric: 'Total Sales Revenue', value: `Rs. ${totalSalesVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                { metric: 'Total Goods Cost', value: `Rs. ${totalCostVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                { metric: 'Gross Estimated Profit', value: `Rs. ${netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
                { metric: 'Operating Margin %', value: netMarginStr },
                { metric: 'Total Invoices Processed', value: String(profitLossApiData?.invoice_count ?? activeReport.invoice_count) },
                { metric: 'Medicines Sold Count', value: String(profitLossApiData?.medicine_count ?? activeReport.top_medicines?.length ?? 0) },
              ]}
              columns={[
                { key: 'metric', header: 'Financial Metric', render: (r: any) => <span className="font-semibold text-slate-900">{r.metric}</span> },
                { key: 'value', header: 'Amount / Valuation', render: (r: any) => <span className="font-mono text-indigo-700 font-extrabold">{r.value}</span> },
              ]}
              emptyText="No financial metrics available."
            />
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
