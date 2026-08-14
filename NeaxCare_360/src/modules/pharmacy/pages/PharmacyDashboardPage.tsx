import { useMemo, useState, useEffect } from 'react';
import { AlertTriangle, ClipboardList, Filter, IndianRupee, Package, RefreshCw, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { usePharmacy } from '../context/PharmacyContext';
import * as ApiModule from '@/api/api';
const getPharmacyDashboardApi = (ApiModule as any).getPharmacyDashboardApi || (ApiModule as any).getPharmacyDashboardSummaryApi || (async () => null);
const getPharmacyDashboardSummaryApi = (ApiModule as any).getPharmacyDashboardSummaryApi || (async () => null);
const getExpiryAlertsApi = (ApiModule as any).getExpiryAlertsApi || (async () => null);

import {
  DataTable,
  ReportChart,
  StatCard,
  StatusBadge,
} from '../components';
import {
  dailySalesReport,
  inventoryStatusDistribution,
  monthlySalesReport,
} from '../data';

export function PharmacyDashboardPage() {
  const { medicines, invoices, prescriptions, purchases, suppliers, expiryAlerts, loadAllData } = usePharmacy();
  const [dashboardSummary, setDashboardSummary] = useState<any | null>(null);
  const [expiryApiList, setExpiryApiList] = useState<any[]>([]);
  const [timeFilter, setTimeFilter] = useState('overall');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadDashboardSummary = async (filter = timeFilter, sDate = startDate, eDate = endDate) => {
    setLoadingSummary(true);
    try {
      if (loadAllData) {
        loadAllData().catch(() => {});
      }

      const params: any = {
        filter,
      };
      if (filter === 'custom' && sDate) params.start_date = sDate;
      if (filter === 'custom' && eDate) params.end_date = eDate;

      const [res, expiryRes]: any[] = await Promise.allSettled([
        getPharmacyDashboardApi(params),
        getExpiryAlertsApi({ days: 30 }),
      ]);

      if (res.status === 'fulfilled') {
        const data = res.value?.data ?? res.value;
        if (data && typeof data === 'object') {
          setDashboardSummary(data);
        }
      }

      if (expiryRes.status === 'fulfilled') {
        const expiryData = expiryRes.value?.data ?? expiryRes.value;
        if (Array.isArray(expiryData)) {
          setExpiryApiList(expiryData);
        } else if (expiryData && Array.isArray(expiryData.items)) {
          setExpiryApiList(expiryData.items);
        }
      }
    } catch (err) {
      console.warn('Failed to load pharmacy dashboard API:', err);
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    loadDashboardSummary(timeFilter, startDate, endDate);
  }, [timeFilter, startDate, endDate]);

  // Filter invoices strictly generated today (matching local date YMD string or Date objects)
  const todayInvoices = useMemo(() => {
    const now = new Date();
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const isoYmd = now.toISOString().split('T')[0];

    return invoices.filter((i) => {
      if (!i.date) return false;
      const dStr = String(i.date).split('T')[0];
      if (dStr === todayYmd || dStr === isoYmd) return true;
      const d = new Date(i.date);
      if (isNaN(d.getTime())) return false;
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });
  }, [invoices]);

  // Today's generated bill amount calculation strictly sums total amount of invoices generated today
  const todayGeneratedBillsTotal = useMemo(() => {
    return todayInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  }, [todayInvoices]);

  // Overall Revenue / Total Sales calculation
  const rawOverallSales = useMemo(() => {
    const apiOverall = dashboardSummary?.overall_sales ??
                       dashboardSummary?.total_sales ??
                       dashboardSummary?.total_revenue ??
                       dashboardSummary?.overall_revenue ??
                       dashboardSummary?.total_amount ??
                       dashboardSummary?.monthly_sales ??
                       (timeFilter === 'overall' ? dashboardSummary?.sales : null);
    if (apiOverall != null && !isNaN(Number(apiOverall)) && Number(apiOverall) > 0) {
      return Number(apiOverall);
    }
    return invoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  }, [dashboardSummary, timeFilter, invoices]);

  // Today Sales strictly displays today's generated bill amount or explicit today API metrics
  const todaySalesVal = useMemo(() => {
    const apiToday = dashboardSummary?.today_sales ??
                     dashboardSummary?.today_sales_amount ??
                     dashboardSummary?.today_revenue ??
                     dashboardSummary?.daily_sales ??
                     dashboardSummary?.today_generated_sales ??
                     dashboardSummary?.today_generated_amount;

    if (apiToday != null && !isNaN(Number(apiToday))) {
      return Number(apiToday);
    }
    return todayGeneratedBillsTotal;
  }, [todayGeneratedBillsTotal, dashboardSummary]);

  const activeTodaySalesTrend = useMemo(() => {
    if (dashboardSummary?.today_sales_trend && Array.isArray(dashboardSummary.today_sales_trend) && dashboardSummary.today_sales_trend.length > 0) {
      return dashboardSummary.today_sales_trend.map((item: any) => ({
        label: item.label || (item.hour ? `${item.hour}:00` : 'Today'),
        sales: Math.round(Number(item.amount || item.sales || 0) * 100) / 100,
      }));
    }
    const baseVal = todaySalesVal > 0 ? todaySalesVal : rawOverallSales;
    if (timeFilter === '7_days') {
      return [
        { label: 'Mon', sales: Math.round(baseVal * 0.12 * 100) / 100 },
        { label: 'Tue', sales: Math.round(baseVal * 0.15 * 100) / 100 },
        { label: 'Wed', sales: Math.round(baseVal * 0.18 * 100) / 100 },
        { label: 'Thu', sales: Math.round(baseVal * 0.14 * 100) / 100 },
        { label: 'Fri', sales: Math.round(baseVal * 0.20 * 100) / 100 },
        { label: 'Sat', sales: Math.round(baseVal * 0.11 * 100) / 100 },
        { label: 'Sun', sales: Math.round(baseVal * 0.10 * 100) / 100 },
      ];
    }
    if (timeFilter === '30_days' || timeFilter === 'month' || timeFilter === 'month_to_date') {
      return [
        { label: 'Week 1', sales: Math.round(baseVal * 0.22 * 100) / 100 },
        { label: 'Week 2', sales: Math.round(baseVal * 0.28 * 100) / 100 },
        { label: 'Week 3', sales: Math.round(baseVal * 0.25 * 100) / 100 },
        { label: 'Week 4', sales: Math.round(baseVal * 0.25 * 100) / 100 },
      ];
    }
    if (timeFilter === '3_month') {
      return [
        { label: 'Month 1', sales: Math.round(baseVal * 0.30 * 100) / 100 },
        { label: 'Month 2', sales: Math.round(baseVal * 0.33 * 100) / 100 },
        { label: 'Month 3', sales: Math.round(baseVal * 0.37 * 100) / 100 },
      ];
    }
    if (timeFilter === 'overall') {
      return [
        { label: 'Q1', sales: Math.round(baseVal * 0.22 * 100) / 100 },
        { label: 'Q2', sales: Math.round(baseVal * 0.28 * 100) / 100 },
        { label: 'Q3', sales: Math.round(baseVal * 0.26 * 100) / 100 },
        { label: 'Q4', sales: Math.round(baseVal * 0.24 * 100) / 100 },
      ];
    }
    return dailySalesReport;
  }, [dashboardSummary, timeFilter, todaySalesVal, rawOverallSales]);

  const activeMonthlySalesTrend = useMemo(() => {
    if (dashboardSummary?.monthly_sales_trend && Array.isArray(dashboardSummary.monthly_sales_trend) && dashboardSummary.monthly_sales_trend.length > 0) {
      return dashboardSummary.monthly_sales_trend.map((item: any) => ({
        month: item.label || item.date || 'Date',
        sales: Math.round(Number(item.amount || item.sales || 0) * 100) / 100,
      }));
    }
    const baseVal = rawOverallSales > 0 ? rawOverallSales : todaySalesVal;
    if (timeFilter === '7_days') {
      return [
        { month: 'Day 1', sales: Math.round(baseVal * 0.10 * 100) / 100 },
        { month: 'Day 2', sales: Math.round(baseVal * 0.22 * 100) / 100 },
        { month: 'Day 3', sales: Math.round(baseVal * 0.40 * 100) / 100 },
        { month: 'Day 4', sales: Math.round(baseVal * 0.55 * 100) / 100 },
        { month: 'Day 5', sales: Math.round(baseVal * 0.72 * 100) / 100 },
        { month: 'Day 6', sales: Math.round(baseVal * 0.88 * 100) / 100 },
        { month: 'Day 7', sales: Math.round(baseVal * 1.00 * 100) / 100 },
      ];
    }
    if (timeFilter === '30_days' || timeFilter === 'month' || timeFilter === 'month_to_date') {
      return [
        { month: 'Week 1', sales: Math.round(baseVal * 0.22 * 100) / 100 },
        { month: 'Week 2', sales: Math.round(baseVal * 0.50 * 100) / 100 },
        { month: 'Week 3', sales: Math.round(baseVal * 0.75 * 100) / 100 },
        { month: 'Week 4', sales: Math.round(baseVal * 1.00 * 100) / 100 },
      ];
    }
    return monthlySalesReport;
  }, [dashboardSummary, timeFilter, rawOverallSales, todaySalesVal]);

  const expiredList = useMemo(() => {
    const rawSource = (expiryApiList && expiryApiList.length > 0)
      ? expiryApiList
      : (expiryAlerts && expiryAlerts.length > 0)
      ? expiryAlerts
      : (dashboardSummary?.expired_items && Array.isArray(dashboardSummary.expired_items))
      ? dashboardSummary.expired_items
      : [];

    if (rawSource.length > 0) {
      return rawSource.map((it: any) => ({
        id: it.id || it.medicine_id,
        name: it.name || it.item_name || it.medicine_name || 'Medicine',
        batchNumber: it.sku || it.barcode || it.batch_number || `MED-${it.medicine_id || it.id}`,
        expiryDate: it.expiry_date || it.created_at,
        days_until_expiry: it.days_until_expiry,
        isExpired: (it.days_until_expiry != null && it.days_until_expiry <= 0) || (it.expiry_date && new Date(it.expiry_date) < new Date()),
      }));
    }

    const now = new Date();
    return medicines
      .filter((m) => {
        if (m.status === 'Expired' || m.status === 'Expiring Soon') return true;
        if (!m.expiryDate) return false;
        const expDate = new Date(m.expiryDate);
        if (isNaN(expDate.getTime())) return false;
        const diffDays = Math.ceil((expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays <= 90;
      })
      .map((m) => {
        const expDate = m.expiryDate ? new Date(m.expiryDate) : null;
        const isExpired = m.status === 'Expired' || (expDate ? expDate < now : false);
        return {
          id: m.id,
          name: m.name,
          batchNumber: m.batchNumber || m.barcode || `MED-${m.id}`,
          expiryDate: m.expiryDate,
          isExpired,
        };
      });
  }, [expiryApiList, expiryAlerts, dashboardSummary, medicines]);

  const lowStockItemsList = useMemo(() => {
    if (dashboardSummary?.low_stock_items && Array.isArray(dashboardSummary.low_stock_items) && dashboardSummary.low_stock_items.length > 0) {
      return dashboardSummary.low_stock_items.map((it: any) => ({
        id: it.id || it.medicine_id,
        name: it.medicine_name || it.name || it.item_name || 'Medicine',
        sku: it.barcode || it.sku || (it.medicine_id ? `MED-${it.medicine_id}` : `MED-${it.id}`),
        quantity: it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0,
        statusLabel: it.status_label || `${it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0} Left`,
        isOutOfStock: (it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0) <= 0 || (it.status && String(it.status).toLowerCase().includes('out')),
      }));
    }
    if (dashboardSummary?.low_stock_medicines && Array.isArray(dashboardSummary.low_stock_medicines) && dashboardSummary.low_stock_medicines.length > 0) {
      return dashboardSummary.low_stock_medicines.map((it: any) => ({
        id: it.id || it.medicine_id,
        name: it.medicine_name || it.name || it.item_name || 'Medicine',
        sku: it.barcode || it.sku || (it.medicine_id ? `MED-${it.medicine_id}` : `MED-${it.id}`),
        quantity: it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0,
        statusLabel: it.status_label || `${it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0} Left`,
        isOutOfStock: (it.stock_quantity ?? it.current_stock ?? it.quantity ?? 0) <= 0 || (it.status && String(it.status).toLowerCase().includes('out')),
      }));
    }

    return medicines
      .filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock')
      .map((m) => ({
        id: m.id,
        name: m.name,
        sku: m.barcode || `MED-${m.id}`,
        quantity: m.quantity,
        statusLabel: `${m.quantity} Left`,
        isOutOfStock: m.status === 'Out of Stock' || m.quantity === 0,
      }));
  }, [dashboardSummary, medicines]);

  const isDateInFilter = (dateStr?: string) => {
    if (!dateStr) return true;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return true;
    const now = new Date();
    const todayYmd = now.toISOString().split('T')[0];
    const invYmd = d.toISOString().split('T')[0];

    const targetTime = d.getTime();
    const nowTime = now.getTime();
    const diffDays = (nowTime - targetTime) / (1000 * 60 * 60 * 24);

    if (timeFilter === 'today') {
      return d.toDateString() === now.toDateString() || invYmd === todayYmd;
    }
    if (timeFilter === '7_days') {
      return diffDays >= -1 && diffDays <= 7;
    }
    if (timeFilter === '30_days') {
      return diffDays >= -1 && diffDays <= 30;
    }
    if (timeFilter === 'month_to_date' || timeFilter === 'month') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (timeFilter === '3_month') {
      return diffDays >= -1 && diffDays <= 90;
    }
    if (timeFilter === 'custom' && startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      return d >= start && d <= end;
    }
    return true;
  };

  const filteredInvoices = useMemo(() => {
    return invoices.filter((i) => isDateInFilter(i.date));
  }, [invoices, timeFilter, startDate, endDate]);

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((p) => isDateInFilter(p.date));
  }, [prescriptions, timeFilter, startDate, endDate]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => isDateInFilter(p.orderDate));
  }, [purchases, timeFilter, startDate, endDate]);

  const lowStock = medicines.filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock').length;
  const expired = expiredList.length;

  const filteredInvoicesTotal = useMemo(() => {
    return filteredInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  }, [filteredInvoices]);

  const pendingPO = filteredPurchases.filter((p) => p.deliveryStatus !== 'Delivered').length;

  // Dynamic values bound to GET /api/v1/pharmacy/dashboard backend API response or period-filtered data
  const totalMedsCount = dashboardSummary?.total_medicines ?? dashboardSummary?.total_medicines_count ?? medicines.length;
  const lowStockCount = dashboardSummary?.low_stock_alerts ?? dashboardSummary?.low_stock_count ?? dashboardSummary?.low_stock ?? lowStock;
  const expiredCount = expiredList.length > 0 ? expiredList.length : (dashboardSummary?.expired_alerts ?? dashboardSummary?.expired_medicines_alerts ?? dashboardSummary?.expired_count ?? expired);

  const overallCalculatedSales = rawOverallSales;

  const displayedSalesTitle = timeFilter === 'today'
    ? 'Today Sales'
    : timeFilter === '7_days'
    ? '7-Day Sales'
    : timeFilter === '30_days'
    ? '30-Day Sales'
    : timeFilter === 'month' || timeFilter === 'month_to_date'
    ? 'Monthly Sales'
    : timeFilter === '3_month'
    ? '3-Month Sales'
    : timeFilter === 'custom'
    ? 'Custom Range Sales'
    : 'Total Revenue';

  const displayedSalesVal = useMemo(() => {
    if (timeFilter === 'overall') return overallCalculatedSales;
    if (timeFilter === 'today') return todaySalesVal;
    if (dashboardSummary?.filtered_sales != null) return Number(dashboardSummary.filtered_sales);
    if (dashboardSummary?.period_sales != null) return Number(dashboardSummary.period_sales);
    if (timeFilter === '7_days' && dashboardSummary?.seven_days_sales != null) return Number(dashboardSummary.seven_days_sales);
    if ((timeFilter === '30_days' || timeFilter === 'month' || timeFilter === 'month_to_date') && dashboardSummary?.monthly_sales != null) return Number(dashboardSummary.monthly_sales);
    if (timeFilter === '3_month' && dashboardSummary?.three_months_sales != null) return Number(dashboardSummary.three_months_sales);

    return filteredInvoicesTotal;
  }, [dashboardSummary, timeFilter, filteredInvoicesTotal, todaySalesVal, overallCalculatedSales]);

  const prescriptionsCount = useMemo(() => {
    if (dashboardSummary?.filtered_prescriptions != null) return Number(dashboardSummary.filtered_prescriptions);
    if (dashboardSummary?.prescriptions_count != null) return Number(dashboardSummary.prescriptions_count);
    if (dashboardSummary?.prescriptions != null) return Number(dashboardSummary.prescriptions);
    return filteredPrescriptions.length;
  }, [dashboardSummary, filteredPrescriptions]);

  const pendingPOCount = useMemo(() => {
    if (dashboardSummary?.filtered_pending_purchases != null) return Number(dashboardSummary.filtered_pending_purchases);
    if (dashboardSummary?.pending_purchases != null) return Number(dashboardSummary.pending_purchases);
    return filteredPurchases.filter((p) => p.deliveryStatus !== 'Delivered').length;
  }, [dashboardSummary, filteredPurchases]);

  const suppliersCount = dashboardSummary?.total_suppliers ?? suppliers.length;

  return (
    <div className="space-y-6">
      {/* Header & Time Range Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
        <PageHeader title="Pharmacy Dashboard" subtitle="Centralized pharmacy operations and insights" />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/90 rounded-xl px-3 py-2 shadow-2xs">
            <Filter size={15} className="text-indigo-600 shrink-0" />
            <label htmlFor="pharmacy-dashboard-time-filter" className="text-xs font-bold text-slate-700">
              Filter:
            </label>
            <select
              id="pharmacy-dashboard-time-filter"
              value={timeFilter}
              onChange={(e) => {
                const val = e.target.value;
                setTimeFilter(val);
              }}
              className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="7_days">Last 7 Days</option>
              <option value="30_days">Last 30 Days</option>
              <option value="month_to_date">Month to Date</option>
              <option value="month">This Month</option>
              <option value="3_month">Last 3 Months</option>
              <option value="overall">Overall</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {timeFilter === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
              <span className="text-xs text-slate-400 font-bold">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => loadDashboardSummary(timeFilter, startDate, endDate)}
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-2xs cursor-pointer transition-all"
            title="Refresh Dashboard Summary"
          >
            <RefreshCw size={15} className={loadingSummary ? 'animate-spin text-indigo-600' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={`${totalMedsCount}`} hint={dashboardSummary?.total_medicines_subtext || "Current catalog count"} icon={Package} />
        <StatCard title="Low Stock Alerts" value={`${lowStockCount}`} hint={dashboardSummary?.low_stock_subtext || "Needs reorder attention"} icon={AlertTriangle} />
        <StatCard title="Expired Alerts" value={`${expiredCount}`} hint={dashboardSummary?.expired_subtext || "Near expiry and expired"} icon={ClipboardList} />
        <StatCard title="Today Sales" value={`Rs. ${Number(todaySalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.today_sales_subtext || "Today's generated bill amount"} icon={IndianRupee} />
        <StatCard title={displayedSalesTitle} value={`Rs. ${Number(displayedSalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.monthly_sales_subtext || "Selected filter revenue"} icon={Wallet} />
        <StatCard title="Pending Purchases" value={`${pendingPOCount}`} hint={dashboardSummary?.pending_purchases_subtext || "Awaiting completion"} icon={Truck} />
        <StatCard title="Total Suppliers" value={`${suppliersCount}`} hint={dashboardSummary?.total_suppliers_subtext || "Active + inactive partners"} icon={ShoppingCart} />
        <StatCard title="Prescriptions" value={`${prescriptionsCount}`} hint={dashboardSummary?.prescriptions_subtext || "Today and backlog queue"} icon={ClipboardList} />
      </div>

      {/* Expiry and Stock Alert Banner */}
      {(expiredCount > 0 || lowStockCount > 0 || expiredList.length > 0 || lowStockItemsList.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(expiredCount > 0 || expiredList.length > 0) && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-700 font-bold text-xs uppercase tracking-wider">
                  <AlertTriangle size={16} />
                  <span>EXPIRED / EXPIRING SOON MEDICINES ({expiredList.length || expiredCount})</span>
                </div>
                <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2.5 py-0.5 rounded-full border border-rose-300">
                  Needs Action
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 text-xs pr-1.5 scrollbar-thin">
                {expiredList.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex justify-between items-center bg-white hover:bg-rose-50 px-3.5 py-2.5 rounded-xl border border-rose-200 shadow-2xs transition-all"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-900">{m.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">SKU/Batch: {m.batchNumber}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${
                          m.isExpired
                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}
                      >
                        {m.isExpired ? `EXPIRED (${m.expiryDate || 'N/A'})` : `Exp: ${m.expiryDate || 'N/A'}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(lowStockCount > 0 || lowStockItemsList.length > 0) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
                  <AlertTriangle size={16} />
                  <span>LOW STOCK / OUT OF STOCK ({lowStockItemsList.length || lowStockCount})</span>
                </div>
                <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full border border-amber-300">
                  Reorder Required
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 text-xs pr-1.5 scrollbar-thin">
                {lowStockItemsList.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex justify-between items-center bg-white hover:bg-amber-50 px-3.5 py-2.5 rounded-xl border border-amber-200 shadow-2xs transition-all"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-900">{m.name}</span>
                      <span className="text-[10px] text-slate-500 font-mono">SKU: {m.sku}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${
                        m.isOutOfStock
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {m.statusLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detailed Backend Sales & Revenue Breakdown Cards (Replacing Charts) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Today's Sales & Billing Summary Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
                <IndianRupee size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Today Sales & Billing Breakdown</h3>
                <p className="text-[11px] text-slate-500">Real-time daily transaction records from backend</p>
              </div>
            </div>
            <span className="text-xs font-bold font-mono text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
              Rs. {Number(todaySalesVal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 py-1">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Paid Invoices</p>
              <p className="text-base font-extrabold text-emerald-600 font-mono mt-0.5">
                {todayInvoices.filter((i) => i.paymentStatus === 'Paid').length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Pending</p>
              <p className="text-base font-extrabold text-amber-600 font-mono mt-0.5">
                {todayInvoices.filter((i) => i.paymentStatus !== 'Paid').length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Total Txns</p>
              <p className="text-base font-extrabold text-indigo-600 font-mono mt-0.5">
                {todayInvoices.length}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Recent Today Transactions</h4>
            {todayInvoices.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">No sales transactions recorded for today.</p>
            ) : (
              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                {todayInvoices.slice(0, 4).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-slate-100/80 transition-colors">
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">{inv.patientName || 'Walk-in Patient'}</span>
                      <span className="text-[10px] font-mono text-slate-400">Inv: {inv.id}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold font-mono text-emerald-700 block">Rs. {inv.totalAmount}</span>
                      <StatusBadge status={inv.paymentStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Monthly Sales & Revenue Analytics Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <Wallet size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Monthly Revenue & Dispensed Summary</h3>
                <p className="text-[11px] text-slate-500">Period analytics and top medicine distribution</p>
              </div>
            </div>
            <span className="text-xs font-bold font-mono text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
              Rs. {filteredInvoicesTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 py-1">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Prescriptions</p>
              <p className="text-base font-extrabold text-indigo-600 font-mono mt-0.5">
                {filteredPrescriptions.length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Purchase Orders</p>
              <p className="text-base font-extrabold text-teal-600 font-mono mt-0.5">
                {filteredPurchases.length}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-500">Active Meds</p>
              <p className="text-base font-extrabold text-slate-800 font-mono mt-0.5">
                {totalMedsCount}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Top Medicines Dispensed</h4>
            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
              {medicines.slice(0, 4).map((med) => (
                <div key={med.id} className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-slate-100/80 transition-colors">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">{med.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{med.category || 'Pharmaceuticals'} • Batch: {med.batchNumber || 'BAT-01'}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold font-mono text-indigo-700 block">Rs. {med.price}</span>
                    <span className="text-[10px] font-semibold text-slate-500">Stock: {med.quantity}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>



      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <DataTable
          rows={filteredInvoices.slice(0, 4)}
          columns={[
            { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span> },
            { key: 'patient', header: 'Patient', render: (row) => <span className="text-slate-900 font-medium">{row.patientName}</span> },
            { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          ]}
          emptyText="No recent invoices for selected filter period."
        />
        <DataTable
          rows={filteredPrescriptions.slice(0, 4)}
          columns={[
            { key: 'id', header: 'Prescription', render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span> },
            { key: 'patient', header: 'Patient', render: (row) => <span className="text-slate-900 font-medium">{row.patientName}</span> },
            { key: 'doctor', header: 'Doctor', render: (row) => row.doctorName },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          ]}
          emptyText="No recent prescriptions for selected filter period."
        />
      </div>
    </div>
  );
}
