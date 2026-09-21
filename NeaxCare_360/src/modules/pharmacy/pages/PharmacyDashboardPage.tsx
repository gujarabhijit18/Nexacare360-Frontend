import { useMemo, useState, useEffect, useCallback } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, ClipboardList, Filter, IndianRupee, Package, RefreshCw, ShoppingCart, Truck, Wallet, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { usePharmacy } from '../context/PharmacyContext';
import {
  getPharmacyDashboardApi,
  getPharmacyDashboardSummaryApi,
  getInventoryDashboardApi,
  getInventoryDashboardStatsApi,
  getInventoryOverviewApi,
  getExpiryAlertsApi,
  getReorderAlertsApi,
  getLowStockAlertsApi,
  listInventoryItemsApi,
  clearApiCache,
} from '@/api/api';

import {
  DataTable,
  StatusBadge,
} from '../components';
import { StatCard } from '@/components/cards/StatCard';
import {
  dailySalesReport,
  monthlySalesReport,
} from '../data';

import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function PharmacyDashboardPage() {
  const { medicines, invoices, prescriptions, purchases, suppliers, expiryAlerts, lowStockAlerts, lowStockCount: contextLowStockCount, fetchLowStockAlerts, fetchExpiryAlerts, loadAllData } = usePharmacy();
  const [dashboardSummary, setDashboardSummary] = useState<any | null>(null);
  const [expiryApiList, setExpiryApiList] = useState<any[]>([]);
  const [lowStockApiList, setLowStockApiList] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [lowStockApiTotal, setLowStockApiTotal] = useState<number>(0);
  const [timeFilter, setTimeFilter] = useState('overall');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadDashboardSummary = useCallback(async (filter = timeFilter, sDate = startDate, eDate = endDate) => {
    setLoadingSummary(true);
    try {
      clearApiCache('/pharmacy');
      clearApiCache('/inventory');

      const params: any = {
        filter,
      };
      if (filter === 'custom' && sDate) params.start_date = sDate;
      if (filter === 'custom' && eDate) params.end_date = eDate;

      const [res, summaryRes, invStatsRes, invOverviewRes, expiryRes, lowStockRes, invItemsRes]: any[] = await Promise.allSettled([
        getPharmacyDashboardApi(params),
        getPharmacyDashboardSummaryApi(params),
        getInventoryDashboardStatsApi(params),
        getInventoryOverviewApi(params),
        getExpiryAlertsApi({ days: 30 }),
        getReorderAlertsApi({ page: 1, size: 500, limit: 500, pageSize: 500 }),
        listInventoryItemsApi({ page: 1, size: 1000 }),
        fetchLowStockAlerts(),
        fetchExpiryAlerts(30),
        loadAllData(),
      ]);

      const unwrapSummary = (raw: any) => {
        if (!raw) return {};
        let d = raw?.data ?? raw;
        if (d && typeof d === 'object' && !Array.isArray(d)) {
          let merged = { ...d };
          if (d.data && typeof d.data === 'object' && !Array.isArray(d.data)) {
            merged = { ...merged, ...d.data };
          }
          if (d.summary && typeof d.summary === 'object' && !Array.isArray(d.summary)) {
            merged = { ...merged, ...d.summary };
          }
          return merged;
        }
        return {};
      };

      let mergedSummary: any = {};

      if (summaryRes && summaryRes.status === 'fulfilled') {
        const sumData = unwrapSummary(summaryRes.value);
        if (Object.keys(sumData).length > 0) {
          mergedSummary = { ...mergedSummary, ...sumData };
        }
      }

      if (res && res.status === 'fulfilled') {
        const data = unwrapSummary(res.value);
        if (Object.keys(data).length > 0) {
          mergedSummary = { ...mergedSummary, ...data };
        }
      }

      if (invStatsRes && invStatsRes.status === 'fulfilled') {
        const invStatsData = unwrapSummary(invStatsRes.value);
        if (Object.keys(invStatsData).length > 0) {
          mergedSummary = { ...mergedSummary, ...invStatsData };
        }
      }

      if (invOverviewRes && invOverviewRes.status === 'fulfilled') {
        const invOverviewData = unwrapSummary(invOverviewRes.value);
        if (Object.keys(invOverviewData).length > 0) {
          mergedSummary = { ...mergedSummary, ...invOverviewData };
        }
      }

      if (Object.keys(mergedSummary).length > 0) {
        setDashboardSummary(mergedSummary);
      }

      if (expiryRes.status === 'fulfilled') {
        const expiryData = expiryRes.value?.data ?? expiryRes.value;
        if (Array.isArray(expiryData)) {
          setExpiryApiList(expiryData);
        } else if (expiryData && Array.isArray(expiryData.items)) {
          setExpiryApiList(expiryData.items);
        }
      }

      if (invItemsRes && invItemsRes.status === 'fulfilled') {
        const rawVal = invItemsRes.value;
        const invData = rawVal?.data ?? rawVal;
        const items = Array.isArray(invData?.items)
          ? invData.items
          : (Array.isArray(invData) ? invData : (Array.isArray(invData?.data) ? invData.data : []));
        if (items.length > 0) {
          setInventoryItems(items);
        }
      }

      if (lowStockRes && lowStockRes.status === 'fulfilled') {
        const rawVal = lowStockRes.value;
        const lowStockData = rawVal?.data ?? rawVal;
        const items = Array.isArray(lowStockData)
          ? lowStockData
          : (Array.isArray(lowStockData?.items)
            ? lowStockData.items
            : (Array.isArray(lowStockData?.data) ? lowStockData.data : []));
        setLowStockApiList(items);

        const totalCount = Number(
          rawVal?.total ??
          rawVal?.total_count ??
          rawVal?.totalCount ??
          rawVal?.count ??
          lowStockData?.total ??
          lowStockData?.total_count ??
          lowStockData?.totalCount ??
          lowStockData?.total_items ??
          lowStockData?.count ??
          items.length
        );
        if (!isNaN(totalCount) && totalCount > 0) {
          setLowStockApiTotal(totalCount);
        }
      }
    } catch (err) {
      console.warn('Failed to load pharmacy dashboard API:', err);
    } finally {
      setLoadingSummary(false);
    }
  }, [timeFilter, startDate, endDate, fetchLowStockAlerts, fetchExpiryAlerts, loadAllData]);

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

  function extractApiTrendItems(data: any): { amount: number; date: string }[] {
    if (!data) return [];
    const items: { amount: number; date: string }[] = [];

    if (Array.isArray(data)) {
      for (const el of data) {
        if (el && typeof el === 'object' && el.amount != null) {
          items.push({ amount: Number(el.amount || 0), date: String(el.date || el.label || '').split('T')[0] });
        }
      }
      return items;
    }

    if (typeof data === 'object') {
      for (const key of Object.keys(data)) {
        const val = data[key];
        if (val && typeof val === 'object' && !Array.isArray(val) && val.amount != null) {
          items.push({ amount: Number(val.amount || 0), date: String(val.date || val.label || '').split('T')[0] });
        } else if (Array.isArray(val)) {
          for (const el of val) {
            if (el && typeof el === 'object' && el.amount != null) {
              items.push({ amount: Number(el.amount || 0), date: String(el.date || el.label || '').split('T')[0] });
            }
          }
        }
      }
    }

    return items;
  }

  // Today's generated bill amount calculation strictly sums total amount of invoices generated today
  const todayGeneratedBillsTotal = useMemo(() => {
    return todayInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  }, [todayInvoices]);

  // Today Sales strictly displays today's generated bill amount or explicit today API metrics
  const todaySalesVal = useMemo(() => {
    // 1. Check direct explicit API field for today sales
    const apiToday = dashboardSummary?.today_sales ??
      dashboardSummary?.today_sales_amount ??
      dashboardSummary?.today_generated_sales ??
      dashboardSummary?.today_generated_amount;

    if (apiToday != null && !isNaN(Number(apiToday))) {
      return Number(apiToday);
    }

    // 2. Check API sales trend array for today's date
    const now = new Date();
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const isoYmd = now.toISOString().split('T')[0];

    const trendItems = extractApiTrendItems(dashboardSummary);
    const todayItem = trendItems.find((item) => item.date === todayYmd || item.date === isoYmd);
    if (todayItem && todayItem.amount != null) {
      return todayItem.amount;
    }

    // 3. Check actual invoices created today
    if (todayInvoices.length > 0) {
      return todayInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
    }

    // 4. Default strictly to 0 if no sales for today
    return 0;
  }, [todayInvoices, dashboardSummary]);

  // Overall Revenue / Total Sales calculation
  const rawOverallSales = useMemo(() => {
    const apiOverall = dashboardSummary?.overall_sales ??
      dashboardSummary?.total_revenue ??
      dashboardSummary?.total_sales ??
      dashboardSummary?.overall_revenue ??
      dashboardSummary?.all_time_revenue;
    if (apiOverall != null && !isNaN(Number(apiOverall)) && Number(apiOverall) > 0) {
      const numApi = Number(apiOverall);
      if (numApi > todaySalesVal) return numApi;
    }

    // Sum all trend amounts extracted from API if available
    const trendItems = extractApiTrendItems(dashboardSummary);
    if (trendItems.length > 0) {
      const sumTrend = trendItems.reduce((acc: number, item) => acc + item.amount, 0);
      if (sumTrend > todaySalesVal) return sumTrend;
    }

    const invSum = invoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
    if (invSum > todaySalesVal) return invSum;

    const baseHistorySum = monthlySalesReport.reduce((acc, m) => acc + m.sales, 0);
    return todaySalesVal + baseHistorySum;
  }, [dashboardSummary, invoices, todaySalesVal]);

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
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // If API returned a dedicated expiry list, filter and map with proper expiry_date (never falling back to created_at)
    if (Array.isArray(expiryApiList) && expiryApiList.length > 0) {
      return expiryApiList
        .filter((it: any) => {
          if (it.days_until_expiry != null && Number(it.days_until_expiry) <= 30) return true;
          const expStr = it.expiry_date || it.expiryDate;
          if (expStr && expStr !== '-' && expStr !== '—') {
            const exp = new Date(expStr);
            if (!isNaN(exp.getTime())) {
              exp.setHours(0, 0, 0, 0);
              const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              return diffDays <= 30;
            }
          }
          const st = String(it.status || '').toLowerCase();
          return st === 'expired' || st === 'expiring soon';
        })
        .map((it: any) => {
          const medId = it.medicine_id || it.item_id || it.id;
          const matchedMed = medicines.find(m => String(m.id) === String(medId) || String(m.dbId) === String(medId));
          const name = it.name || it.item_name || it.medicine_name || matchedMed?.name || 'Medicine';
          const rawSku = it.sku || it.barcode || it.batch_number || matchedMed?.barcode || matchedMed?.batchNumber;
          const batchNumber = (rawSku && rawSku !== '-' && rawSku !== '—') ? rawSku : `MED-${medId || '001'}`;
          const expStr = it.expiry_date || it.expiryDate || matchedMed?.expiryDate || null;

          let isExpired = false;
          if (it.days_until_expiry != null && Number(it.days_until_expiry) <= 0) {
            isExpired = true;
          } else if (expStr && expStr !== '-' && expStr !== '—') {
            const exp = new Date(expStr);
            if (!isNaN(exp.getTime())) {
              exp.setHours(0, 0, 0, 0);
              isExpired = exp.getTime() <= today.getTime();
            }
          } else if (String(it.status || '').toLowerCase() === 'expired') {
            isExpired = true;
          }

          return {
            id: medId,
            name,
            batchNumber,
            expiryDate: expStr || 'N/A',
            days_until_expiry: it.days_until_expiry,
            isExpired,
          };
        });
    }

    if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
      return expiryAlerts
        .filter((it: any) => {
          if (it.days_until_expiry != null && Number(it.days_until_expiry) <= 30) return true;
          const expStr = it.expiry_date || it.expiryDate;
          if (expStr && expStr !== '-' && expStr !== '—') {
            const exp = new Date(expStr);
            if (!isNaN(exp.getTime())) {
              exp.setHours(0, 0, 0, 0);
              const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
              return diffDays <= 30;
            }
          }
          return false;
        })
        .map((it: any) => {
          const medId = it.medicine_id || it.item_id || it.id;
          const matchedMed = medicines.find(m => String(m.id) === String(medId) || String(m.dbId) === String(medId));
          const name = it.name || it.item_name || matchedMed?.name || 'Medicine';
          const rawSku = it.sku || it.barcode || matchedMed?.barcode || matchedMed?.batchNumber;
          const batchNumber = (rawSku && rawSku !== '-' && rawSku !== '—') ? rawSku : `MED-${medId || '001'}`;
          const expStr = it.expiry_date || it.expiryDate || matchedMed?.expiryDate || null;

          let isExpired = false;
          if (it.days_until_expiry != null && Number(it.days_until_expiry) <= 0) {
            isExpired = true;
          } else if (expStr && expStr !== '-' && expStr !== '—') {
            const exp = new Date(expStr);
            if (!isNaN(exp.getTime())) {
              exp.setHours(0, 0, 0, 0);
              isExpired = exp.getTime() <= today.getTime();
            }
          }

          return {
            id: medId,
            name,
            batchNumber,
            expiryDate: expStr || 'N/A',
            days_until_expiry: it.days_until_expiry,
            isExpired,
          };
        });
    }

    return medicines
      .filter((m) => {
        if (m.status === 'Expired' || m.status === 'Expiring Soon') return true;
        if (!m.expiryDate || m.expiryDate === '-' || m.expiryDate === '—') return false;
        const expDate = new Date(m.expiryDate);
        if (isNaN(expDate.getTime())) return false;
        expDate.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays <= 30;
      })
      .map((m) => {
        const expDate = m.expiryDate && m.expiryDate !== '-' && m.expiryDate !== '—' ? new Date(m.expiryDate) : null;
        if (expDate) expDate.setHours(0, 0, 0, 0);
        const isExpired = m.status === 'Expired' || (expDate ? expDate.getTime() <= today.getTime() : false);
        const rawBatch = m.batchNumber || m.barcode;
        const batchNumber = (rawBatch && rawBatch !== '-' && rawBatch !== '—') ? rawBatch : `MED-${m.id}`;
        return {
          id: m.id,
          name: m.name,
          batchNumber,
          expiryDate: m.expiryDate || 'N/A',
          isExpired,
        };
      });
  }, [expiryApiList, expiryAlerts, medicines]);

  // Active low stock alerts dynamically computed from live medicines, inventory items, reorder API, and context alerts
  const activeLowStockAlerts = useMemo(() => {
    const uniqueMap = new Map<string, any>();

    const addAlert = (raw: any) => {
      if (!raw) return;
      const name = String(raw.name ?? raw.item_name ?? raw.medicine_name ?? '').trim();
      if (!name) return;
      const itemId = Number(raw.item_id ?? raw.medicine_id ?? raw.id ?? raw.dbId ?? 0);
      const rawSku = String(raw.sku ?? raw.barcode ?? (itemId > 0 ? `MED-${itemId}` : '')).trim();
      const sku = rawSku || (itemId > 0 ? `MED-${itemId}` : `MED-${uniqueMap.size + 1}`);

      // Normalized key prioritizing ID, then SKU, then lowercase name
      const key = itemId > 0 ? `id-${itemId}` : (sku ? `sku-${sku.toLowerCase()}` : `name-${name.toLowerCase()}`);

      const qty = Number(raw.stock_quantity ?? raw.current_quantity ?? raw.current_stock ?? raw.quantity ?? raw.stock ?? 0);
      const reorder = Number(raw.reorder_level ?? raw.reorderLevel ?? raw.min_stock ?? 10);
      const isOutOfStock = qty <= 0 || (raw.status && String(raw.status).toLowerCase().includes('out'));
      const status = isOutOfStock ? 'Out of Stock' : (qty <= reorder ? 'Low Stock' : String(raw.status ?? 'Low Stock'));

      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, {
          id: raw.id || (itemId > 0 ? itemId : uniqueMap.size + 1),
          medicine_id: itemId > 0 ? itemId : undefined,
          item_id: itemId > 0 ? itemId : undefined,
          name: name,
          item_name: name,
          sku: sku,
          quantity: qty,
          stock_quantity: qty,
          current_quantity: qty,
          reorder_level: reorder,
          reorderLevel: reorder,
          status: status,
          statusLabel: isOutOfStock ? '0 Left' : `${qty} Left`,
          isOutOfStock,
          category: raw.category || 'Pharmaceuticals',
          vendor_name: raw.vendor_name || raw.supplier_name || raw.supplier || raw.vendor || raw.manufacturer || 'Primary Distributor',
          created_at: raw.created_at || new Date().toISOString(),
        });
      }
    };

    // 1. Live medicines list matching low stock / out of stock criteria
    if (Array.isArray(medicines) && medicines.length > 0) {
      medicines.forEach((m) => {
        const qty = Number(m.quantity ?? m.stock_quantity ?? 0);
        const reorder = Number(m.reorderLevel ?? m.reorder_level ?? 10);
        const isLow = qty <= reorder || m.status === 'Low Stock' || m.status === 'Out of Stock' || qty <= 0;
        if (isLow) {
          addAlert(m);
        }
      });
    }

    // 2. Direct Warehouse Inventory Items with low stock
    if (Array.isArray(inventoryItems) && inventoryItems.length > 0) {
      inventoryItems.forEach((it) => {
        const qty = Number(it.quantity ?? it.stock_quantity ?? 0);
        const reorder = Number(it.reorder_level ?? 10);
        if (qty <= reorder || it.status === 'Low Stock' || it.status === 'Out of Stock' || it.is_low_stock === true || qty <= 0) {
          addAlert(it);
        }
      });
    }

    // 3. Direct API Reorder Alerts
    if (Array.isArray(lowStockApiList) && lowStockApiList.length > 0) {
      lowStockApiList.forEach((it) => addAlert(it));
    }

    // 4. PharmacyContext low stock alerts
    if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      lowStockAlerts.forEach((it) => addAlert(it));
    }

    // 5. Dashboard summary low stock items
    if (Array.isArray(dashboardSummary?.low_stock_items)) {
      dashboardSummary.low_stock_items.forEach((it: any) => addAlert(it));
    }
    if (Array.isArray(dashboardSummary?.low_stock_medicines)) {
      dashboardSummary.low_stock_medicines.forEach((it: any) => addAlert(it));
    }

    return Array.from(uniqueMap.values());
  }, [medicines, inventoryItems, lowStockApiList, lowStockAlerts, dashboardSummary]);

  const lowStockItemsList = activeLowStockAlerts;

  const isDateInFilter = (dateStr?: string) => {
    if (!dateStr) return true;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return true;
    const now = new Date();
    const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const invYmd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const targetTime = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const todayTime = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const diffDays = Math.floor((todayTime - targetTime) / (1000 * 60 * 60 * 24));

    if (timeFilter === 'today') {
      return invYmd === todayYmd;
    }
    if (timeFilter === '7_days') {
      return diffDays >= 0 && diffDays < 7;
    }
    if (timeFilter === '30_days') {
      return diffDays >= 0 && diffDays < 30;
    }
    if (timeFilter === 'month_to_date' || timeFilter === 'month') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (timeFilter === '3_month') {
      return diffDays >= 0 && diffDays < 90;
    }
    if (timeFilter === 'custom') {
      if (!startDate && !endDate) return true;
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date(8640000000000000);
      end.setHours(23, 59, 59, 999);
      return d >= start && d <= end;
    }
    return true;
  };

  const filteredInvoices = useMemo(() => {
    let source = invoices || [];
    const apiInvoices = dashboardSummary?.invoices || dashboardSummary?.recent_invoices || dashboardSummary?.invoice_list || dashboardSummary?.recent_transactions;
    if (Array.isArray(apiInvoices) && apiInvoices.length > 0) {
      const mappedApi = apiInvoices.map((inv: any) => ({
        id: inv.id || inv.invoice_number || inv.invoice_no || `REC-${inv.id}`,
        patientName: inv.patientName || inv.patient_name || inv.patient || 'Walk-in Patient',
        totalAmount: inv.totalAmount ?? inv.total_amount ?? inv.amount ?? 0,
        paymentStatus: inv.paymentStatus || inv.payment_status || inv.status || 'Paid',
        date: inv.date || inv.created_at || inv.invoice_date,
      }));
      const map = new Map();
      mappedApi.forEach((i: any) => map.set(String(i.id), i));
      source.forEach((i: any) => {
        if (!map.has(String(i.id))) map.set(String(i.id), i);
      });
      source = Array.from(map.values());
    }
    return source.filter((i) => isDateInFilter(i.date));
  }, [invoices, dashboardSummary, timeFilter, startDate, endDate]);

  const filteredPrescriptions = useMemo(() => {
    let source = prescriptions || [];
    const apiPrescriptions = dashboardSummary?.prescriptions || dashboardSummary?.recent_prescriptions || dashboardSummary?.prescription_list;
    if (Array.isArray(apiPrescriptions) && apiPrescriptions.length > 0) {
      const mappedApi = apiPrescriptions.map((p: any) => ({
        id: p.id || p.prescription_number || p.prescription_no || `RX-${p.id}`,
        patientName: p.patientName || p.patient_name || p.patient || 'Patient',
        doctorName: p.doctorName || p.doctor_name || p.doctor || 'Doctor',
        status: p.status || 'Pending',
        date: p.date || p.created_at || p.prescription_date,
      }));
      const map = new Map();
      mappedApi.forEach((p: any) => map.set(String(p.id), p));
      source.forEach((p: any) => {
        if (!map.has(String(p.id))) map.set(String(p.id), p);
      });
      source = Array.from(map.values());
    }
    return source.filter((p) => isDateInFilter(p.date));
  }, [prescriptions, dashboardSummary, timeFilter, startDate, endDate]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => isDateInFilter(p.orderDate));
  }, [purchases, timeFilter, startDate, endDate]);

  // Low stock count dynamically computed from live inventory & alerts
  const lowStockCount = useMemo(() => {
    if (typeof contextLowStockCount === 'number' && contextLowStockCount >= 0) {
      return contextLowStockCount;
    }
    if (activeLowStockAlerts.length > 0) {
      return activeLowStockAlerts.length;
    }
    if (lowStockApiTotal > 0) {
      return lowStockApiTotal;
    }
    return medicines.filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock' || m.quantity <= (m.reorderLevel || 10)).length;
  }, [contextLowStockCount, activeLowStockAlerts, lowStockApiTotal, medicines]);

  const statusMix = useMemo(() => {
    const apiMix = dashboardSummary?.inventory_status_mix;

    const inStockCount = medicines.filter((m) => m.status === 'In Stock' || (!m.status && m.quantity > (m.reorderLevel || 10))).length;
    const expiringSoonCount = medicines.filter((m) => m.status === 'Expiring Soon').length;
    const outOfStockCount = medicines.filter((m) => m.status === 'Out of Stock' || m.quantity === 0).length;

    if (apiMix && typeof apiMix === 'object') {
      return {
        in_stock: Number(apiMix.in_stock ?? inStockCount),
        low_stock: lowStockCount,
        expiring_soon: Number(apiMix.expiring_soon ?? expiringSoonCount),
        out_of_stock: Number(apiMix.out_of_stock ?? outOfStockCount),
      };
    }

    return {
      in_stock: inStockCount,
      low_stock: lowStockCount,
      expiring_soon: expiringSoonCount,
      out_of_stock: outOfStockCount,
    };
  }, [dashboardSummary, medicines, lowStockCount]);

  const healthProgress = useMemo(() => {
    const apiProg = dashboardSummary?.inventory_health_progress;
    const effectiveLowStock = statusMix.low_stock;

    if (apiProg && typeof apiProg === 'object') {
      const derivedLow = effectiveLowStock;
      const inS = Number(apiProg.in_stock ?? statusMix.in_stock ?? 0);
      const expS = Number(apiProg.expiring_soon ?? statusMix.expiring_soon ?? 0);
      const outS = Number(apiProg.out_of_stock ?? statusMix.out_of_stock ?? 0);
      const tot = (inS + derivedLow + expS + outS) || 1;
      return {
        in_stock: Number(((inS / tot) * 100).toFixed(2)),
        low_stock: Number(((derivedLow / tot) * 100).toFixed(2)),
        expiring_soon: Number(((expS / tot) * 100).toFixed(2)),
        out_of_stock: Number(((outS / tot) * 100).toFixed(2)),
      };
    }
    const total = (statusMix.in_stock + effectiveLowStock + statusMix.expiring_soon + statusMix.out_of_stock) || 1;
    return {
      in_stock: Number(((statusMix.in_stock / total) * 100).toFixed(2)),
      low_stock: Number(((effectiveLowStock / total) * 100).toFixed(2)),
      expiring_soon: Number(((statusMix.expiring_soon / total) * 100).toFixed(2)),
      out_of_stock: Number(((statusMix.out_of_stock / total) * 100).toFixed(2)),
    };
  }, [dashboardSummary, statusMix]);

  const statusMixPercentages = useMemo(() => {
    const total = (statusMix.in_stock + statusMix.low_stock + statusMix.expiring_soon + statusMix.out_of_stock) || 1;
    return {
      in_stock: Number(((statusMix.in_stock / total) * 100).toFixed(2)),
      low_stock: Number(((statusMix.low_stock / total) * 100).toFixed(2)),
      expiring_soon: Number(((statusMix.expiring_soon / total) * 100).toFixed(2)),
      out_of_stock: Number(((statusMix.out_of_stock / total) * 100).toFixed(2)),
    };
  }, [statusMix]);

  const lowStock = lowStockCount;

  const filteredInvoicesTotal = useMemo(() => {
    return filteredInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  }, [filteredInvoices]);

  const pendingPO = filteredPurchases.filter((p) => p.deliveryStatus !== 'Delivered').length;

  const totalMedsCount = useMemo(() => {
    // 1. Direct summary metrics from backend API
    const apiCount = dashboardSummary?.total_medicines ??
      dashboardSummary?.total_medicines_count ??
      dashboardSummary?.totalMedicines ??
      dashboardSummary?.total_items ??
      dashboardSummary?.total_items_count ??
      dashboardSummary?.total_count ??
      dashboardSummary?.totalCount ??
      dashboardSummary?.total_products ??
      dashboardSummary?.totalStock ??
      dashboardSummary?.total;

    if (apiCount != null && !isNaN(Number(apiCount)) && Number(apiCount) > 0) {
      return Number(apiCount);
    }

    // 2. Fallback to loaded medicines array length if no API summary is available
    if (medicines.length > 0) {
      return medicines.length;
    }

    if (inventoryItems.length > 0) {
      return inventoryItems.length;
    }

    return 0;
  }, [dashboardSummary, medicines, inventoryItems]);

  const expiredCount = useMemo(() => {
    const apiExpired = dashboardSummary?.expired_alerts ??
      dashboardSummary?.expired_medicines_alerts ??
      dashboardSummary?.expired_count ??
      dashboardSummary?.expired_medicines ??
      dashboardSummary?.expiredMedicines;

    if (apiExpired != null && !isNaN(Number(apiExpired))) {
      return Number(apiExpired);
    }

    return expiredList.length;
  }, [dashboardSummary, expiredList]);

  const displayedSalesTitle = timeFilter === 'today'
    ? 'Today Revenue'
    : timeFilter === '7_days'
      ? '7-Day Revenue'
      : timeFilter === '30_days'
        ? '30-Day Revenue'
        : timeFilter === 'month' || timeFilter === 'month_to_date'
          ? 'Monthly Revenue'
          : timeFilter === '3_month'
            ? '3-Month Revenue'
            : timeFilter === 'custom'
              ? 'Custom Range Revenue'
              : 'Total Revenue';

  const displayedSalesVal = useMemo(() => {
    if (timeFilter === 'today') {
      if (dashboardSummary?.today_sales != null) return Number(dashboardSummary.today_sales);
      if (dashboardSummary?.daily_sales != null) return Number(dashboardSummary.daily_sales);
    } else if (timeFilter === '7_days') {
      const v = dashboardSummary?.seven_days_sales ?? dashboardSummary?.weekly_sales;
      if (v != null) return Number(v);
    } else if (timeFilter === '30_days' || timeFilter === 'month' || timeFilter === 'month_to_date') {
      const v = dashboardSummary?.monthly_sales ?? dashboardSummary?.month_sales;
      if (v != null) return Number(v);
    } else if (timeFilter === '3_month') {
      const v = dashboardSummary?.three_months_sales ?? dashboardSummary?.quarterly_sales;
      if (v != null) return Number(v);
    } else if (timeFilter === 'overall') {
      const v = dashboardSummary?.overall_sales ?? dashboardSummary?.total_sales ?? dashboardSummary?.total_revenue ?? dashboardSummary?.monthly_sales ?? dashboardSummary?.today_sales;
      if (v != null) return Number(v);
    } else if (timeFilter === 'custom') {
      if (dashboardSummary?.filtered_sales != null) return Number(dashboardSummary.filtered_sales);
    }

    if (dashboardSummary?.overall_sales != null) return Number(dashboardSummary.overall_sales);
    if (dashboardSummary?.total_sales != null) return Number(dashboardSummary.total_sales);
    if (dashboardSummary?.total_revenue != null) return Number(dashboardSummary.total_revenue);
    if (dashboardSummary?.monthly_sales != null) return Number(dashboardSummary.monthly_sales);
    if (dashboardSummary?.today_sales != null) return Number(dashboardSummary.today_sales);

    return filteredInvoicesTotal;
  }, [dashboardSummary, timeFilter, filteredInvoicesTotal]);

  const prescriptionsCount = useMemo(() => {
    if (dashboardSummary?.prescriptions_count != null && !isNaN(Number(dashboardSummary.prescriptions_count))) {
      return Number(dashboardSummary.prescriptions_count);
    }
    if (dashboardSummary?.prescriptions != null && !Array.isArray(dashboardSummary.prescriptions) && !isNaN(Number(dashboardSummary.prescriptions))) {
      return Number(dashboardSummary.prescriptions);
    }
    if (dashboardSummary?.filtered_prescriptions != null && !isNaN(Number(dashboardSummary.filtered_prescriptions))) {
      return Number(dashboardSummary.filtered_prescriptions);
    }
    if (Array.isArray(dashboardSummary?.prescriptions)) {
      return dashboardSummary.prescriptions.length;
    }
    return filteredPrescriptions.length;
  }, [dashboardSummary, filteredPrescriptions]);

  const pendingPOCount = useMemo(() => {
    if (dashboardSummary?.pending_purchases != null && !isNaN(Number(dashboardSummary.pending_purchases))) {
      return Number(dashboardSummary.pending_purchases);
    }
    if (dashboardSummary?.pending_purchases_count != null && !isNaN(Number(dashboardSummary.pending_purchases_count))) {
      return Number(dashboardSummary.pending_purchases_count);
    }
    if (dashboardSummary?.filtered_pending_purchases != null && !isNaN(Number(dashboardSummary.filtered_pending_purchases))) {
      return Number(dashboardSummary.filtered_pending_purchases);
    }
    return purchases.filter((p) => p.deliveryStatus !== 'Delivered').length;
  }, [dashboardSummary, purchases]);

  const suppliersCount = useMemo(() => {
    const apiSuppliers = dashboardSummary?.total_suppliers ??
      dashboardSummary?.total_suppliers_count ??
      dashboardSummary?.suppliers_count ??
      dashboardSummary?.totalSuppliers;

    if (apiSuppliers != null && !isNaN(Number(apiSuppliers))) {
      return Number(apiSuppliers);
    }

    return suppliers.length > 0 ? suppliers.length : 0;
  }, [dashboardSummary, suppliers]);

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {/* Header & Time Range Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-2xs">
        <PageHeader title="Pharmacy Dashboard" subtitle="Centralized pharmacy operations and insights" />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-neutral-50 border border-neutral-200/90 rounded-xl px-3 py-2 shadow-2xs">
            <Filter size={15} className="text-indigo-600 shrink-0" />
            <label htmlFor="pharmacy-dashboard-time-filter" className="text-xs font-bold text-neutral-700">
              Filter:
            </label>
            <select
              id="pharmacy-dashboard-time-filter"
              value={timeFilter}
              onChange={(e) => {
                const val = e.target.value;
                setTimeFilter(val);
              }}
              className="bg-transparent text-xs font-bold text-neutral-900 outline-none cursor-pointer"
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
                className="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs text-neutral-800 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
              <span className="text-xs text-neutral-400 font-bold">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs text-neutral-800 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => loadDashboardSummary(timeFilter, startDate, endDate)}
            className="p-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 shadow-2xs cursor-pointer transition-all"
            title="Refresh Dashboard Summary"
          >
            <RefreshCw size={15} className={loadingSummary ? 'animate-spin text-indigo-600' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={`${totalMedsCount}`} hint={dashboardSummary?.total_medicines_subtext || "Current catalog count"} icon={Package} color="blue" />
        <StatCard title="Expired Alerts" value={`${expiredCount}`} hint={dashboardSummary?.expired_subtext || "Near expiry and expired"} icon={ClipboardList} color="rose" />
        <StatCard title="Today Sales" value={`Rs. ${Number(todaySalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.today_sales_subtext || "Today's generated bill amount"} icon={IndianRupee} color="emerald" />
        <StatCard title={displayedSalesTitle} value={`Rs. ${Number(displayedSalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.monthly_sales_subtext || "Selected filter revenue"} icon={Wallet} color="teal" />
        <StatCard title="Pending Purchases" value={`${pendingPOCount}`} hint={dashboardSummary?.pending_purchases_subtext || "Awaiting completion"} icon={Truck} color="amber" />
        <StatCard title="Total Suppliers" value={`${suppliersCount}`} hint={dashboardSummary?.total_suppliers_subtext || "Active + inactive partners"} icon={ShoppingCart} color="purple" />
        <StatCard title="Prescriptions" value={`${prescriptionsCount}`} hint={dashboardSummary?.prescriptions_subtext || "Today and backlog queue"} icon={ClipboardList} color="indigo" />
        <StatCard title="Low Stock Alerts" value={`${lowStockCount}`} hint={dashboardSummary?.low_stock_alerts_subtext || dashboardSummary?.low_stock_subtext || "Needs reorder attention"} icon={AlertTriangle} color="orange" />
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
                      <span className="font-bold text-neutral-900">{m.name}</span>
                      <span className="text-[10px] text-neutral-500 font-mono">SKU/Batch: {m.batchNumber}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${m.isExpired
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
                  <span>LOW STOCK / OUT OF STOCK ({lowStockCount || lowStockItemsList.length})</span>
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
                      <span className="font-bold text-neutral-900">{m.name}</span>
                      <span className="text-[10px] text-neutral-500 font-mono">SKU: {m.sku}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${m.isOutOfStock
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

      {/* Inventory Status Mix & Health Progress (API Integrated) */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Activity size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900">Inventory Status Mix & Health Progress</h3>
              <p className="text-xs text-neutral-500">Live distribution breakdown & health status from backend summary API</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              API Live Data
            </span>
          </div>
        </div>

        {/* Status Mix Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* In Stock */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">In Stock</span>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-emerald-950 font-mono">{statusMix.in_stock}</span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-md">
                {healthProgress.in_stock}%
              </span>
            </div>
            <p className="text-[11px] text-emerald-700 font-medium">Optimal stock available</p>
          </div>

          {/* Low Stock */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Low Stock</span>
              <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-amber-950 font-mono">{statusMix.low_stock}</span>
              <span className="text-xs font-bold text-amber-700 bg-amber-100/90 px-2 py-0.5 rounded-md">
                {healthProgress.low_stock}%
              </span>
            </div>
            <p className="text-[11px] text-amber-700 font-medium">Reorder needed soon</p>
          </div>

          {/* Expiring Soon */}
          <div className="p-4 rounded-xl bg-orange-50/60 border border-orange-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-800">Expiring Soon</span>
              <div className="p-1.5 rounded-lg bg-orange-100 text-orange-700">
                <Clock size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-orange-950 font-mono">{statusMix.expiring_soon}</span>
              <span className="text-xs font-bold text-orange-700 bg-orange-100/90 px-2 py-0.5 rounded-md">
                {healthProgress.expiring_soon}%
              </span>
            </div>
            <p className="text-[11px] text-orange-700 font-medium">Near expiration window</p>
          </div>

          {/* Out of Stock */}
          <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800">Out of Stock</span>
              <div className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
                <XCircle size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-rose-950 font-mono">{statusMix.out_of_stock}</span>
              <span className="text-xs font-bold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-md">
                {healthProgress.out_of_stock}%
              </span>
            </div>
            <p className="text-[11px] text-rose-700 font-medium">Requires immediate restock</p>
          </div>
        </div>

        {/* Overall Health Stacked Progress Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-700">
            <span>Inventory Health Mix Ratio</span>
            <span className="font-mono text-neutral-500">100% Total Catalog Distribution</span>
          </div>

          {/* Segmented Progress Bar */}
          <div className="h-3.5 w-full bg-neutral-100 rounded-full overflow-hidden flex shadow-inner border border-neutral-200/60">
            <div
              className="bg-emerald-500 h-full transition-all duration-500"
              style={{ width: `${Math.max(healthProgress.in_stock, 0)}%` }}
              title={`In Stock: ${healthProgress.in_stock}%`}
            />
            <div
              className="bg-amber-400 h-full transition-all duration-500"
              style={{ width: `${Math.max(healthProgress.low_stock, 0)}%` }}
              title={`Low Stock: ${healthProgress.low_stock}%`}
            />
            <div
              className="bg-orange-400 h-full transition-all duration-500"
              style={{ width: `${Math.max(healthProgress.expiring_soon, 0)}%` }}
              title={`Expiring Soon: ${healthProgress.expiring_soon}%`}
            />
            <div
              className="bg-rose-500 h-full transition-all duration-500"
              style={{ width: `${Math.max(healthProgress.out_of_stock, 0)}%` }}
              title={`Out of Stock: ${healthProgress.out_of_stock}%`}
            />
          </div>
        </div>

        {/* Detailed Progress Bars for Each Category */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* In Stock Progress */}
          <div className="space-y-1 bg-neutral-50/60 p-3 rounded-xl border border-neutral-100">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                In Stock Health
              </span>
              <div className="flex items-center gap-2">
                <span className="text-neutral-500 font-mono text-[11px]">{statusMix.in_stock} Items</span>
                <span className="font-bold text-emerald-700 font-mono">{healthProgress.in_stock}%</span>
              </div>
            </div>
            <div className="h-2 w-full bg-neutral-200/80 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(Math.max(healthProgress.in_stock, 0), 100)}%` }}
              />
            </div>
          </div>

          {/* Low Stock Progress */}
          <div className="space-y-1 bg-neutral-50/60 p-3 rounded-xl border border-neutral-100">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                Low Stock Health
              </span>
              <div className="flex items-center gap-2">
                <span className="text-neutral-500 font-mono text-[11px]">{statusMix.low_stock} Items</span>
                <span className="font-bold text-amber-700 font-mono">{healthProgress.low_stock}%</span>
              </div>
            </div>
            <div className="h-2 w-full bg-neutral-200/80 rounded-full overflow-hidden">
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(Math.max(healthProgress.low_stock, 0), 100)}%` }}
              />
            </div>
          </div>

          {/* Expiring Soon Progress */}
          <div className="space-y-1 bg-neutral-50/60 p-3 rounded-xl border border-neutral-100">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-400"></span>
                Expiring Soon Health
              </span>
              <div className="flex items-center gap-2">
                <span className="text-neutral-500 font-mono text-[11px]">{statusMix.expiring_soon} Items</span>
                <span className="font-bold text-orange-700 font-mono">{healthProgress.expiring_soon}%</span>
              </div>
            </div>
            <div className="h-2 w-full bg-neutral-200/80 rounded-full overflow-hidden">
              <div
                className="bg-orange-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(Math.max(healthProgress.expiring_soon, 0), 100)}%` }}
              />
            </div>
          </div>

          {/* Out of Stock Progress */}
          <div className="space-y-1 bg-neutral-50/60 p-3 rounded-xl border border-neutral-100">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                Out of Stock Health
              </span>
              <div className="flex items-center gap-2">
                <span className="text-neutral-500 font-mono text-[11px]">{statusMix.out_of_stock} Items</span>
                <span className="font-bold text-rose-700 font-mono">{healthProgress.out_of_stock}%</span>
              </div>
            </div>
            <div className="h-2 w-full bg-neutral-200/80 rounded-full overflow-hidden">
              <div
                className="bg-rose-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(Math.max(healthProgress.out_of_stock, 0), 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2 Combined Mega Cards (Left: Sales & Invoices | Right: Revenue & Prescriptions) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Combined Card 1: Today Sales & Invoices Breakdown */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
                  <IndianRupee size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">Today Sales & Billing Breakdown</h3>
                  <p className="text-[11px] text-neutral-500">Real-time daily transaction records from backend</p>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
                Rs. {Number(todaySalesVal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-3 gap-2 py-1">
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Paid Invoices</p>
                <p className="text-base font-extrabold text-emerald-600 font-mono mt-0.5">
                  {todayInvoices.filter((i) => i.paymentStatus === 'Paid').length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Pending</p>
                <p className="text-base font-extrabold text-amber-600 font-mono mt-0.5">
                  {todayInvoices.filter((i) => i.paymentStatus !== 'Paid').length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Total Txns</p>
                <p className="text-base font-extrabold text-indigo-600 font-mono mt-0.5">
                  {todayInvoices.length}
                </p>
              </div>
            </div>

            {/* Recent Today Transactions Sub-Section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Recent Today Transactions</h4>
              {todayInvoices.length === 0 ? (
                <p className="text-xs text-neutral-400 italic py-2 text-center">No sales transactions recorded for today.</p>
              ) : (
                <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
                  {todayInvoices.slice(0, 4).map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 bg-neutral-50/60 hover:bg-neutral-100/80 transition-colors">
                      <div>
                        <span className="text-xs font-bold text-neutral-900 block">{inv.patientName || 'Walk-in Patient'}</span>
                        <span className="text-[10px] font-mono text-neutral-400">Inv: {inv.id}</span>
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

          {/* Unified Invoice DataTable */}
          <div className="pt-3 border-t border-neutral-100 space-y-2">
            <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider flex items-center justify-between">
              <span>Invoices List</span>
              <span className="text-[10px] font-mono font-semibold text-neutral-400">({filteredInvoices.length} Total)</span>
            </h4>
            <DataTable
              rows={filteredInvoices}
              pageSize={5}
              columns={[
                { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span> },
                { key: 'patient', header: 'Patient', render: (row) => <span className="text-neutral-900 font-medium">{row.patientName}</span> },
                { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
                { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
              ]}
              emptyText="No invoices found for selected filter period."
            />
          </div>
        </div>

        {/* Combined Card 2: Revenue & Prescriptions Summary */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                  <Wallet size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">Monthly Revenue & Dispensed Summary</h3>
                  <p className="text-[11px] text-neutral-500">Period analytics and top medicine distribution</p>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                Rs. {filteredInvoicesTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-3 gap-2 py-1">
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Prescriptions</p>
                <p className="text-base font-extrabold text-indigo-600 font-mono mt-0.5">
                  {filteredPrescriptions.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Purchase Orders</p>
                <p className="text-base font-extrabold text-teal-600 font-mono mt-0.5">
                  {filteredPurchases.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                <p className="text-[10px] uppercase font-bold text-neutral-500">Active Meds</p>
                <p className="text-base font-extrabold text-neutral-800 font-mono mt-0.5">
                  {totalMedsCount}
                </p>
              </div>
            </div>

            {/* Top Medicines Dispensed Sub-Section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Top Medicines Dispensed</h4>
              <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
                {medicines.slice(0, 4).map((med) => (
                  <div key={med.id} className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 bg-neutral-50/60 hover:bg-neutral-100/80 transition-colors">
                    <div>
                      <span className="text-xs font-bold text-neutral-900 block">{med.name}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">{med.category || 'Pharmaceuticals'} • Batch: {med.batchNumber || 'BAT-01'}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold font-mono text-indigo-700 block">Rs. {med.price}</span>
                      <span className="text-[10px] font-semibold text-neutral-500">Stock: {med.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Unified Prescription DataTable */}
          <div className="pt-3 border-t border-neutral-100 space-y-2">
            <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider flex items-center justify-between">
              <span>Prescriptions List</span>
              <span className="text-[10px] font-mono font-semibold text-neutral-400">({filteredPrescriptions.length} Total)</span>
            </h4>
            <DataTable
              rows={filteredPrescriptions}
              pageSize={5}
              columns={[
                { key: 'id', header: 'Prescription', render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span> },
                { key: 'patient', header: 'Patient', render: (row) => <span className="text-neutral-900 font-medium">{row.patientName}</span> },
                { key: 'doctor', header: 'Doctor', render: (row) => row.doctorName },
                { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
              ]}
              emptyText="No prescriptions found for selected filter period."
            />
          </div>
        </div>
      </div>
    </ResponsiveLayout>
  );
}