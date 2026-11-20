import { useMemo, useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, AlertTriangle, CheckCircle2, Clock, ClipboardList, Filter, IndianRupee, Package, RefreshCw, ShoppingCart, Truck, Wallet, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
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
  listInvoicesApi,
  clearApiCache,
  hasApiAccessToken,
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
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState 
} from '@/shared/performance';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline } from '@/utils/networkConnectivity';


export function PharmacyDashboardPage() {
  const { t } = useTranslation();
  const {
    medicines,
    invoices,
    prescriptions,
    purchases,
    suppliers,
    expiryAlerts,
    expiryCount: contextExpiryCount,
    lowStockAlerts,
    lowStockCount: contextLowStockCount,
    totalMedicinesCount,
    fetchLowStockAlerts,
    fetchExpiryAlerts,
    loadAllData,
  } = usePharmacy();
  const [dashboardSummary, setDashboardSummary] = useState<any | null>(null);
  const [expiryApiList, setExpiryApiList] = useState<any[]>([]);
  const [expiryApiTotal, setExpiryApiTotal] = useState<number | null>(null);
  const [lowStockApiList, setLowStockApiList] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [directApiInvoices, setDirectApiInvoices] = useState<any[]>([]);
  const [lowStockApiTotal, setLowStockApiTotal] = useState<number>(0);
  const [timeFilter, setTimeFilter] = useState('overall');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadDashboardSummary = useCallback(async (filter = timeFilter, sDate = startDate, eDate = endDate) => {
    setLoadingSummary(true);
    if (isBrowserOffline()) {
      const snapshot = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.pharmacyDashboard);
      if (snapshot?.data) {
        if (snapshot.data.dashboardSummary) setDashboardSummary(snapshot.data.dashboardSummary);
        if (snapshot.data.expiryApiList) setExpiryApiList(snapshot.data.expiryApiList);
        if (snapshot.data.inventoryItems) setInventoryItems(snapshot.data.inventoryItems);
        if (snapshot.data.lowStockApiList) setLowStockApiList(snapshot.data.lowStockApiList);
        if (snapshot.data.directApiInvoices) setDirectApiInvoices(snapshot.data.directApiInvoices);
      }
      setLoadingSummary(false);
      return;
    }
    try {
      clearApiCache('/pharmacy');
      clearApiCache('/inventory');

      const params: any = {
        filter,
      };
      if (filter === 'custom' && sDate) params.start_date = sDate;
      if (filter === 'custom' && eDate) params.end_date = eDate;

      const [res, summaryRes, invStatsRes, invOverviewRes, expiryRes, lowStockRes, invItemsRes, invoicesRes]: any[] = await Promise.allSettled([
        getPharmacyDashboardApi(params),
        getPharmacyDashboardSummaryApi(params),
        getInventoryDashboardStatsApi(params),
        getInventoryOverviewApi(params),
        getExpiryAlertsApi(),
        getLowStockAlertsApi({ page: 1, size: 500 }),
        listInventoryItemsApi({ page: 1, size: 1000 }),
        listInvoicesApi({ page: 1, size: 1000 }),
        fetchLowStockAlerts(),
        fetchExpiryAlerts(),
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

      const mergeSummaryData = (incoming: any) => {
        if (!incoming || typeof incoming !== 'object') return;
        mergedSummary = {
          ...mergedSummary,
          ...incoming,
          ...(incoming.inventory_status_mix || mergedSummary.inventory_status_mix ? {
            inventory_status_mix: {
              ...(mergedSummary.inventory_status_mix || {}),
              ...(incoming.inventory_status_mix || {}),
            }
          } : {}),
          ...(incoming.inventory_health_progress || mergedSummary.inventory_health_progress ? {
            inventory_health_progress: {
              ...(mergedSummary.inventory_health_progress || {}),
              ...(incoming.inventory_health_progress || {}),
            }
          } : {}),
        };
      };

      if (invStatsRes && invStatsRes.status === 'fulfilled') {
        const invStatsData = unwrapSummary(invStatsRes.value);
        if (Object.keys(invStatsData).length > 0) {
          mergeSummaryData(invStatsData);
        }
      }

      if (invOverviewRes && invOverviewRes.status === 'fulfilled') {
        const invOverviewData = unwrapSummary(invOverviewRes.value);
        if (Object.keys(invOverviewData).length > 0) {
          mergeSummaryData(invOverviewData);
        }
      }

      if (summaryRes && summaryRes.status === 'fulfilled') {
        const sumData = unwrapSummary(summaryRes.value);
        if (Object.keys(sumData).length > 0) {
          mergeSummaryData(sumData);
        }
      }

      if (res && res.status === 'fulfilled') {
        const data = unwrapSummary(res.value);
        if (Object.keys(data).length > 0) {
          mergeSummaryData(data);
        }
      }

      if (Object.keys(mergedSummary).length > 0) {
        setDashboardSummary(mergedSummary);
      }

      if (expiryRes && expiryRes.status === 'fulfilled') {
        const rawExpiry = expiryRes.value;
        const expiryData = rawExpiry?.data ?? rawExpiry;
        const items = Array.isArray(expiryData)
          ? expiryData
          : (Array.isArray(expiryData?.items)
            ? expiryData.items
            : (Array.isArray(expiryData?.data)
              ? expiryData.data
              : (Array.isArray(expiryData?.expiring_items)
                ? expiryData.expiring_items
                : (Array.isArray(expiryData?.expired_items)
                  ? expiryData.expired_items
                  : (Array.isArray(expiryData?.alerts) ? expiryData.alerts : [])))));
        setExpiryApiList(items);

        const totalCount = Number(
          rawExpiry?.total ??
          rawExpiry?.total_count ??
          rawExpiry?.count ??
          expiryData?.total ??
          expiryData?.total_count ??
          expiryData?.count ??
          items.length
        );
        if (!isNaN(totalCount) && totalCount >= 0) {
          setExpiryApiTotal(totalCount);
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
        if (!isNaN(totalCount) && totalCount >= 0) {
          setLowStockApiTotal(totalCount);
        }
      }

      if (invoicesRes && invoicesRes.status === 'fulfilled') {
        const rawInv = invoicesRes.value?.data ?? invoicesRes.value;
        const invList = Array.isArray(rawInv)
          ? rawInv
          : (Array.isArray(rawInv?.items)
            ? rawInv.items
            : (Array.isArray(rawInv?.invoices)
              ? rawInv.invoices
              : (Array.isArray(rawInv?.data) ? rawInv.data : [])));
        if (invList.length > 0) {
          setDirectApiInvoices(invList);
        }
      }

      saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.pharmacyDashboard, {
        dashboardSummary: mergedSummary,
      });
    } catch (err) {
      console.warn('Failed to load pharmacy dashboard API:', err);
      const snapshot = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.pharmacyDashboard);
      if (snapshot?.data?.dashboardSummary) setDashboardSummary(snapshot.data.dashboardSummary);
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

    const sourceAlerts = (Array.isArray(expiryApiList) && expiryApiList.length > 0)
      ? expiryApiList
      : (Array.isArray(expiryAlerts) && expiryAlerts.length > 0 ? expiryAlerts : []);

    if (sourceAlerts.length > 0) {
      return sourceAlerts.map((it: any) => {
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

    if (!hasApiAccessToken()) {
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
    }

    return [];
  }, [expiryAlerts, expiryApiList, medicines]);

  // Active low stock alerts dynamically computed from live medicines and context alerts
  const activeLowStockAlerts = useMemo(() => {
    if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      return lowStockAlerts;
    }

    const uniqueMap = new Map<string, any>();

    const addAlert = (raw: any) => {
      if (!raw) return;
      const name = String(raw.name ?? raw.item_name ?? raw.medicine_name ?? '').trim();
      if (!name) return;
      const rawIdStr = String(raw.id ?? raw.medicine_id ?? raw.item_id ?? raw.dbId ?? '').trim();
      const itemId = Number(raw.item_id ?? raw.medicine_id ?? raw.id ?? raw.dbId ?? 0);
      const rawSku = String(raw.sku ?? raw.barcode ?? (itemId > 0 ? `MED-${itemId}` : '')).trim();
      const sku = rawSku || (itemId > 0 ? `MED-${itemId}` : (rawIdStr ? `MED-${rawIdStr}` : `MED-${uniqueMap.size + 1}`));

      // Normalized key prioritizing ID, then SKU, then lowercase name
      const key = rawIdStr ? `id-${rawIdStr}` : (itemId > 0 ? `id-${itemId}` : (sku ? `sku-${sku.toLowerCase()}` : `name-${name.toLowerCase()}`));

      const qty = Number(raw.stock_quantity ?? raw.current_quantity ?? raw.current_stock ?? raw.quantity ?? raw.stock ?? 0);
      const reorder = Number(raw.reorder_level ?? raw.reorderLevel ?? raw.min_stock ?? 10);
      const isOutOfStock = qty <= 0 || (raw.status && String(raw.status).toLowerCase().includes('out'));
      const status = isOutOfStock ? 'Out of Stock' : (qty <= reorder ? 'Low Stock' : String(raw.status ?? 'Low Stock'));

      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, {
          id: raw.id || (itemId > 0 ? itemId : (rawIdStr || uniqueMap.size + 1)),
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

    // Live medicines list matching low stock / out of stock criteria
    if (Array.isArray(medicines) && medicines.length > 0) {
      medicines.forEach((m) => {
        const qty = Number(m.quantity ?? m.stock_quantity ?? 0);
        const reorder = Number(m.reorderLevel ?? m.reorder_level ?? 10);
        const isLow =
          qty <= reorder ||
          m.status === 'Low Stock' ||
          m.status === 'Out of Stock' ||
          (m as any).is_low_stock === true ||
          (m as any).low_stock === true ||
          (m as any).needs_reorder === true ||
          qty <= 0;
        if (isLow) {
          addAlert(m);
        }
      });
    }

    return Array.from(uniqueMap.values());
  }, [medicines, lowStockAlerts]);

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
    const apiInvoices = directApiInvoices.length > 0
      ? directApiInvoices
      : (dashboardSummary?.invoices || dashboardSummary?.recent_invoices || dashboardSummary?.invoice_list || dashboardSummary?.recent_transactions);
    if (Array.isArray(apiInvoices) && apiInvoices.length > 0) {
      const mappedApi = apiInvoices.map((inv: any) => ({
        id: inv.invoice_number || inv.invoice_no || inv.id || `REC-${inv.id}`,
        patientName: inv.patientName || inv.patient_name || inv.patient || 'Walk-in Patient',
        totalAmount: inv.totalAmount ?? inv.total_amount ?? inv.total ?? inv.amount ?? 0,
        paymentStatus: inv.paymentStatus || (inv.payment_status ? (String(inv.payment_status).toLowerCase() === 'paid' ? 'Paid' : String(inv.payment_status).toLowerCase() === 'pending' ? 'Pending' : inv.payment_status) : (inv.status || 'Paid')),
        date: inv.date || inv.created_at || inv.invoice_date || inv.createdAt,
      }));
      const map = new Map();
      mappedApi.forEach((i: any) => map.set(String(i.id), i));
      source.forEach((i: any) => {
        if (!map.has(String(i.id))) map.set(String(i.id), i);
      });
      source = Array.from(map.values());
    }
    return source.filter((i) => isDateInFilter(i.date));
  }, [invoices, directApiInvoices, dashboardSummary, timeFilter, startDate, endDate]);

  // Source invoices for the Today Sales & Billing Breakdown section
  const billingSectionInvoices = useMemo(() => {
    if (filteredInvoices && filteredInvoices.length > 0) return filteredInvoices;
    return invoices || [];
  }, [filteredInvoices, invoices]);

  // Total Bill metrics (from pharmacy invoices module)
  const totalBillCount = useMemo(() => billingSectionInvoices.length, [billingSectionInvoices]);
  const totalBillAmount = useMemo(
    () => billingSectionInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0),
    [billingSectionInvoices]
  );

  // Paid Bill metrics
  const paidBillInvoices = useMemo(() => {
    return billingSectionInvoices.filter((i) => {
      const s = String(i.paymentStatus || '').toLowerCase();
      return s === 'paid' || s === 'completed';
    });
  }, [billingSectionInvoices]);
  const paidBillCount = useMemo(() => paidBillInvoices.length, [paidBillInvoices]);
  const paidBillAmount = useMemo(
    () => paidBillInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0),
    [paidBillInvoices]
  );

  // Pending Bill metrics
  const pendingBillInvoices = useMemo(() => {
    return billingSectionInvoices.filter((i) => {
      const s = String(i.paymentStatus || '').toLowerCase();
      return s !== 'paid' && s !== 'completed';
    });
  }, [billingSectionInvoices]);
  const pendingBillCount = useMemo(() => pendingBillInvoices.length, [pendingBillInvoices]);
  const pendingBillAmount = useMemo(
    () => pendingBillInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0),
    [pendingBillInvoices]
  );

  // Section badge amount
  const billingSectionTotalBadge = useMemo(() => {
    if (timeFilter === 'today') {
      return todaySalesVal > 0 ? todaySalesVal : (totalBillAmount > 0 ? totalBillAmount : todayGeneratedBillsTotal);
    }
    return totalBillAmount > 0 ? totalBillAmount : (rawOverallSales > 0 ? rawOverallSales : todaySalesVal);
  }, [timeFilter, todaySalesVal, totalBillAmount, todayGeneratedBillsTotal, rawOverallSales]);

  // Recent transactions list
  const recentTransactionsList = useMemo(() => {
    if (todayInvoices.length > 0) return todayInvoices;
    return billingSectionInvoices.slice(0, 4);
  }, [todayInvoices, billingSectionInvoices]);

  const filteredPrescriptions = useMemo(() => {
    let source = prescriptions || [];
    const apiPrescriptions = dashboardSummary?.prescriptions || dashboardSummary?.recent_prescriptions || dashboardSummary?.prescription_list;
    if (Array.isArray(apiPrescriptions) && apiPrescriptions.length > 0) {
      const mappedApi = apiPrescriptions.map((p: any) => ({
        id: p.id || p.prescription_number || p.prescription_no || `PRSC-${p.id}`,
        patientName: p.patientName || p.patient_name || p.patient || 'Walk-in Patient',
        doctorName: p.doctorName || p.doctor_name || p.doctor || 'Attending Physician',
        status: p.status || p.prescription_status || 'Approved',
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
    if (typeof contextLowStockCount === 'number' && contextLowStockCount > 0) {
      return contextLowStockCount;
    }
    if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      return lowStockAlerts.length;
    }
    const apiLow = dashboardSummary?.low_stock_alerts ??
      dashboardSummary?.low_stock_medicines ??
      dashboardSummary?.low_stock_count ??
      dashboardSummary?.low_stock ??
      dashboardSummary?.lowStock;
    if (apiLow != null && !isNaN(Number(apiLow)) && Number(apiLow) > 0) {
      return Number(apiLow);
    }
    if (activeLowStockAlerts.length > 0) {
      return activeLowStockAlerts.length;
    }
    if (lowStockApiTotal > 0) {
      return lowStockApiTotal;
    }
    const liveCount = medicines.filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock' || Number(m.quantity ?? 0) <= Number(m.reorderLevel || 10)).length;
    if (liveCount > 0) {
      return liveCount;
    }
    return typeof contextLowStockCount === 'number' ? contextLowStockCount : 0;
  }, [contextLowStockCount, dashboardSummary, lowStockAlerts, activeLowStockAlerts, lowStockApiTotal, medicines]);

  const expiredCount = useMemo(() => {
    // 1. Direct API total from Swagger GET /api/v1/pharmacy/expiry-alerts
    if (typeof expiryApiTotal === 'number' && expiryApiTotal >= 0) {
      return expiryApiTotal;
    }

    // 2. Direct API items length from /pharmacy/expiry-alerts
    if (expiryApiList.length > 0) {
      return expiryApiList.length;
    }

    // 3. Expiry count from PharmacyContext (fetched from backend API)
    if (typeof contextExpiryCount === 'number' && contextExpiryCount >= 0) {
      return contextExpiryCount;
    }

    // 4. From backend dashboard summary API
    const apiExpired = dashboardSummary?.expired_alerts ??
      dashboardSummary?.expired_medicines_alerts ??
      dashboardSummary?.expired_count ??
      dashboardSummary?.expired_medicines ??
      dashboardSummary?.expiredMedicines;

    if (apiExpired != null && !isNaN(Number(apiExpired))) {
      return Number(apiExpired);
    }

    if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
      return expiryAlerts.length;
    }

    if (expiredList.length > 0) {
      return expiredList.length;
    }

    return 0;
  }, [expiryApiTotal, expiryApiList, contextExpiryCount, dashboardSummary, expiryAlerts, expiredList]);

  const statusMix = useMemo(() => {
    const apiMix = dashboardSummary?.inventory_status_mix ||
      dashboardSummary?.inventory_mix ||
      dashboardSummary?.status_mix ||
      dashboardSummary?.inventory_overview ||
      dashboardSummary?.inventory_stats;

    // In Stock calculation
    const liveInStock = medicines.filter((m) => {
      const q = Number(m.quantity ?? (m as any).stock_quantity ?? 0);
      const reorder = Number(m.reorderLevel ?? (m as any).reorder_level ?? 10);
      const isOut = m.status === 'Out of Stock' || q <= 0;
      const isExp = m.status === 'Expired';
      const isLow = m.status === 'Low Stock' || q <= reorder;
      return !isOut && !isExp && !isLow && q > 0;
    }).length;

    const invItemsInStock = inventoryItems.filter((it: any) => {
      const q = Number(it.stock_quantity ?? it.quantity ?? 0);
      const reorder = Number(it.reorder_level ?? 10);
      return q > reorder;
    }).length;

    const apiInStock = apiMix?.in_stock ??
      dashboardSummary?.in_stock_medicines ??
      dashboardSummary?.in_stock_count ??
      dashboardSummary?.in_stock ??
      dashboardSummary?.inStock;

    const resolvedInStock = apiInStock != null && !isNaN(Number(apiInStock)) && Number(apiInStock) >= 0
      ? Number(apiInStock)
      : (liveInStock > 0
        ? liveInStock
        : (invItemsInStock > 0
          ? invItemsInStock
          : (typeof totalMedicinesCount === 'number' && totalMedicinesCount > 0 ? Math.max(0, totalMedicinesCount - lowStockCount - 4) : 0)));

    // Out of Stock calculation
    const liveOutOfStock = medicines.filter((m) => {
      const q = Number(m.quantity ?? (m as any).stock_quantity ?? 0);
      return m.status === 'Out of Stock' || q <= 0;
    }).length;

    const alertsOutOfStock = activeLowStockAlerts.filter((a: any) => a.isOutOfStock || Number(a.quantity ?? a.stock_quantity ?? 0) <= 0).length;

    const invItemsOutOfStock = inventoryItems.filter((it: any) => {
      const q = Number(it.stock_quantity ?? it.quantity ?? 0);
      return q <= 0 || String(it.status || '').toLowerCase().includes('out');
    }).length;

    const apiOutOfStock = apiMix?.out_of_stock ??
      dashboardSummary?.out_of_stock_medicines ??
      dashboardSummary?.out_of_stock_count ??
      dashboardSummary?.out_of_stock ??
      dashboardSummary?.outOfStock;

    const resolvedOutOfStock = apiOutOfStock != null && !isNaN(Number(apiOutOfStock)) && Number(apiOutOfStock) >= 0
      ? Number(apiOutOfStock)
      : (liveOutOfStock > 0 ? liveOutOfStock : (alertsOutOfStock > 0 ? alertsOutOfStock : invItemsOutOfStock));

    // Expiring Soon / Expired calculation
    const liveExpiring = medicines.filter((m) => {
      if (m.status === 'Expiring Soon' || m.status === 'Expired') return true;
      if (m.expiryDate && m.expiryDate !== '-' && m.expiryDate !== '—') {
        const d = new Date(m.expiryDate);
        if (!isNaN(d.getTime())) {
          const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          return diffDays <= 60;
        }
      }
      return false;
    }).length;

    const apiExpiringSoon = apiMix?.expiring_soon ??
      dashboardSummary?.expiring_soon_medicines ??
      dashboardSummary?.expiring_soon_count ??
      dashboardSummary?.expiring_soon ??
      dashboardSummary?.expiringSoon;

    const resolvedExpiring = apiExpiringSoon != null && !isNaN(Number(apiExpiringSoon)) && Number(apiExpiringSoon) >= 0
      ? Number(apiExpiringSoon)
      : ((typeof expiredCount === 'number' && expiredCount > 0)
        ? expiredCount
        : (expiredList.length > 0
          ? expiredList.length
          : (liveExpiring > 0 ? liveExpiring : 0)));

    // Low Stock calculation
    const apiLowStock = apiMix?.low_stock ??
      dashboardSummary?.low_stock_medicines ??
      dashboardSummary?.low_stock_count ??
      dashboardSummary?.low_stock ??
      dashboardSummary?.lowStock;

    const resolvedLowStock = apiLowStock != null && !isNaN(Number(apiLowStock)) && Number(apiLowStock) >= 0
      ? Number(apiLowStock)
      : ((typeof lowStockCount === 'number' && lowStockCount > 0)
        ? lowStockCount
        : activeLowStockAlerts.length);

    return {
      in_stock: resolvedInStock,
      low_stock: resolvedLowStock,
      expiring_soon: resolvedExpiring,
      out_of_stock: resolvedOutOfStock,
    };
  }, [dashboardSummary, medicines, inventoryItems, lowStockCount, expiredCount, expiredList, activeLowStockAlerts, totalMedicinesCount]);

  const healthProgress = useMemo(() => {
    const apiProgress = dashboardSummary?.inventory_health_progress;
    if (apiProgress && typeof apiProgress === 'object') {
      const hasNumericField =
        (apiProgress.in_stock != null && !isNaN(Number(apiProgress.in_stock))) ||
        (apiProgress.low_stock != null && !isNaN(Number(apiProgress.low_stock))) ||
        (apiProgress.expiring_soon != null && !isNaN(Number(apiProgress.expiring_soon))) ||
        (apiProgress.out_of_stock != null && !isNaN(Number(apiProgress.out_of_stock)));

      if (hasNumericField) {
        const parsePercent = (val: unknown) => {
          const num = Number(val ?? 0);
          return isNaN(num) ? 0 : Math.max(0, Number(num.toFixed(2)));
        };
        const apiIn = parsePercent(apiProgress.in_stock);
        const apiLow = parsePercent(apiProgress.low_stock);
        const apiExp = parsePercent(apiProgress.expiring_soon);
        const apiOut = parsePercent(apiProgress.out_of_stock);
        const fallbackTotal =
          Math.max(0, Number(statusMix.in_stock || 0)) +
          Math.max(0, Number(statusMix.low_stock || 0)) +
          Math.max(0, Number(statusMix.expiring_soon || 0)) +
          Math.max(0, Number(statusMix.out_of_stock || 0));

        if (apiIn + apiLow + apiExp + apiOut > 0 || fallbackTotal <= 0) {
          return {
            in_stock: apiIn,
            low_stock: apiLow,
            expiring_soon: apiExp,
            out_of_stock: apiOut,
          };
        }
      }
    }

    const inS = Math.max(0, Number(statusMix.in_stock || 0));
    const lowS = Math.max(0, Number(statusMix.low_stock || 0));
    const expS = Math.max(0, Number(statusMix.expiring_soon || 0));
    const outS = Math.max(0, Number(statusMix.out_of_stock || 0));

    const total = inS + lowS + expS + outS;

    if (total <= 0) {
      return {
        in_stock: 0,
        low_stock: 0,
        expiring_soon: 0,
        out_of_stock: 0,
      };
    }

    const inPercent = Number(((inS / total) * 100).toFixed(2));
    const lowPercent = Number(((lowS / total) * 100).toFixed(2));
    const expPercent = Number(((expS / total) * 100).toFixed(2));
    const outPercent = Number((100 - inPercent - lowPercent - expPercent).toFixed(2));

    return {
      in_stock: inPercent,
      low_stock: lowPercent,
      expiring_soon: expPercent,
      out_of_stock: outPercent >= 0 ? outPercent : Number(((outS / total) * 100).toFixed(2)),
    };
  }, [statusMix, dashboardSummary]);

  const statusMixPercentages = healthProgress;

  const healthProgressItems = useMemo(
    () => [
      { label: 'In Stock', value: healthProgress.in_stock, barClass: 'bg-emerald-500', textClass: 'text-emerald-700 dark:text-emerald-400' },
      { label: 'Low Stock', value: healthProgress.low_stock, barClass: 'bg-amber-400', textClass: 'text-amber-700 dark:text-amber-400' },
      { label: 'Expiring Soon', value: healthProgress.expiring_soon, barClass: 'bg-orange-400', textClass: 'text-orange-700 dark:text-orange-400' },
      { label: 'Out of Stock', value: healthProgress.out_of_stock, barClass: 'bg-rose-500', textClass: 'text-rose-700 dark:text-rose-400' },
    ],
    [healthProgress]
  );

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

    if (typeof totalMedicinesCount === 'number' && totalMedicinesCount > 0) {
      return totalMedicinesCount;
    }

    // 2. Fallback to loaded medicines array length if no API summary is available
    if (medicines.length > 0) {
      return medicines.length;
    }

    if (inventoryItems.length > 0) {
      return inventoryItems.length;
    }

    return 0;
  }, [dashboardSummary, totalMedicinesCount, medicines, inventoryItems]);

  const displayedSalesTitle = timeFilter === 'today'
    ? t('pharmacyDashboard.stats.todayRevenue', 'Today Revenue')
    : timeFilter === '7_days'
      ? t('pharmacyDashboard.stats.sevenDaysRevenue', '7-Day Revenue')
      : timeFilter === '30_days'
        ? t('pharmacyDashboard.stats.thirtyDaysRevenue', '30-Day Revenue')
        : timeFilter === 'month' || timeFilter === 'month_to_date'
          ? t('pharmacyDashboard.stats.monthlyRevenue', 'Monthly Revenue')
          : timeFilter === '3_month'
            ? t('pharmacyDashboard.stats.threeMonthsRevenue', '3-Month Revenue')
            : timeFilter === 'custom'
              ? t('pharmacyDashboard.stats.customRevenue', 'Custom Range Revenue')
              : t('pharmacyDashboard.stats.totalRevenue', 'Total Revenue');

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
    if (dashboardSummary?.pending_prescriptions_count != null && !isNaN(Number(dashboardSummary.pending_prescriptions_count))) {
      return Number(dashboardSummary.pending_prescriptions_count);
    }
    if (dashboardSummary?.pending_prescriptions != null && !Array.isArray(dashboardSummary.pending_prescriptions) && !isNaN(Number(dashboardSummary.pending_prescriptions))) {
      return Number(dashboardSummary.pending_prescriptions);
    }
    if (dashboardSummary?.pending_prescriptions_total != null && !isNaN(Number(dashboardSummary.pending_prescriptions_total))) {
      return Number(dashboardSummary.pending_prescriptions_total);
    }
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
    <AppThemeProvider>
      <ResponsiveLayout
        className="space-y-6"
        fullWidth
        padding="none"
        noOverflow
        style={{ fontFamily: AppTheme.typography.fontFamily.primary }}
      >
      {/* Header & Time Range Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-[#0b0f19] p-4 rounded-2xl border border-neutral-200/80 dark:border-white/10 shadow-2xs">
        <PageHeader title={t('pharmacyDashboard.title', 'Pharmacy Dashboard')} subtitle={t('pharmacyDashboard.subtitle', 'Centralized pharmacy operations and insights')} />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-neutral-50 dark:bg-white/5 border border-neutral-200/90 dark:border-white/10 rounded-xl px-3 py-2 shadow-2xs">
            <Filter size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
            <label htmlFor="pharmacy-dashboard-time-filter" className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
              {t('pharmacyDashboard.filterLabel', 'Filter:')}
            </label>
            <select
              id="pharmacy-dashboard-time-filter"
              value={timeFilter}
              onChange={(e) => {
                const val = e.target.value;
                setTimeFilter(val);
              }}
              className="bg-transparent text-xs font-bold text-neutral-900 dark:text-neutral-100 outline-none cursor-pointer"
            >
              <option value="today">{t('pharmacyDashboard.periods.today', 'Today')}</option>
              <option value="7_days">{t('pharmacyDashboard.periods.sevenDays', 'Last 7 Days')}</option>
              <option value="30_days">{t('pharmacyDashboard.periods.thirtyDays', 'Last 30 Days')}</option>
              <option value="month_to_date">{t('pharmacyDashboard.periods.monthToDate', 'Month to Date')}</option>
              <option value="month">{t('pharmacyDashboard.periods.month', 'This Month')}</option>
              <option value="3_month">{t('pharmacyDashboard.periods.threeMonths', 'Last 3 Months')}</option>
              <option value="overall">{t('pharmacyDashboard.periods.overall', 'Overall')}</option>
              <option value="custom">{t('pharmacyDashboard.periods.custom', 'Custom Range')}</option>
            </select>
          </div>

          {timeFilter === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
              <span className="text-xs text-neutral-400 font-bold">{t('pharmacyDashboard.to', 'to')}</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 font-semibold outline-none focus:border-indigo-500 shadow-2xs"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => loadDashboardSummary(timeFilter, startDate, endDate)}
            className="p-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-600 dark:text-neutral-300 shadow-2xs cursor-pointer transition-all"
            title={t('common.refresh', 'Refresh')}
          >
            <RefreshCw size={15} className={loadingSummary ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
        <StatCard title={t('pharmacyDashboard.stats.totalMedicines', 'Total Medicines')} value={`${totalMedsCount}`} hint={dashboardSummary?.total_medicines_subtext || t('pharmacyDashboard.stats.totalMedicinesHint', 'Current catalog count')} icon={Package} color="blue" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.expiryAlerts', 'Expiry Alerts')} value={`${expiredCount}`} hint={dashboardSummary?.expired_subtext || t('pharmacyDashboard.stats.expiryAlertsHint', 'Near expiry and expired')} icon={ClipboardList} color="rose" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.todaySales', 'Today Sales')} value={`Rs. ${Number(todaySalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.today_sales_subtext || t('pharmacyDashboard.stats.todaySalesHint', "Today's generated bill amount")} icon={IndianRupee} color="emerald" className="h-full" />
        <StatCard title={displayedSalesTitle} value={`Rs. ${Number(displayedSalesVal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={dashboardSummary?.monthly_sales_subtext || t('pharmacyDashboard.stats.selectedFilterRevenue', 'Selected filter revenue')} icon={Wallet} color="teal" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.pendingPurchases', 'Pending Purchases')} value={`${pendingPOCount}`} hint={dashboardSummary?.pending_purchases_subtext || t('pharmacyDashboard.stats.pendingPurchasesHint', 'Awaiting completion')} icon={Truck} color="amber" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.totalSuppliers', 'Total Suppliers')} value={`${suppliersCount}`} hint={dashboardSummary?.total_suppliers_subtext || t('pharmacyDashboard.stats.totalSuppliersHint', 'Active + inactive partners')} icon={ShoppingCart} color="purple" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.pendingPrescriptions', 'Pending Prescriptions')} value={`${prescriptionsCount}`} hint={dashboardSummary?.pending_prescriptions_subtext || dashboardSummary?.prescriptions_subtext || t('pharmacyDashboard.stats.pendingPrescriptionsHint', 'Today and backlog queue')} icon={ClipboardList} color="indigo" className="h-full" />
        <StatCard title={t('pharmacyDashboard.stats.lowStockAlerts', 'Low Stock Alerts')} value={`${lowStockCount}`} hint={dashboardSummary?.low_stock_alerts_subtext || dashboardSummary?.low_stock_subtext || t('pharmacyDashboard.stats.lowStockAlertsHint', 'Needs reorder attention')} icon={AlertTriangle} color="orange" className="h-full" />
      </div>

      {/* Expiry and Stock Alert Banner */}
      {(expiredCount > 0 || lowStockCount > 0 || expiredList.length > 0 || lowStockItemsList.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(expiredCount > 0 || expiredList.length > 0) && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-rose-50/60 dark:bg-rose-500/10 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                  <AlertTriangle size={16} />
                  <span>{t('pharmacyDashboard.expiredMedicines', 'EXPIRED / EXPIRING SOON MEDICINES')} ({expiredList.length || expiredCount})</span>
                </div>
                <span className="text-[10px] bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 font-bold px-2.5 py-0.5 rounded-full border border-rose-300 dark:border-rose-500/40">
                  {t('pharmacyDashboard.needsAction', 'Needs Action')}
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 text-xs pr-1.5 scrollbar-thin">
                {expiredList.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex justify-between items-center bg-white dark:bg-[#0b0f19] hover:bg-rose-50 dark:hover:bg-rose-500/20 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/20 shadow-2xs transition-all"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-neutral-900 dark:text-white">{m.name}</span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">SKU/Batch: {m.batchNumber}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${m.isExpired
                          ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/40'
                          : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40'
                          }`}
                      >
                        {m.isExpired ? `${t('pharmacyStatus.expired', 'EXPIRED')} (${m.expiryDate || 'N/A'})` : `${t('pharmacyStatus.expiringSoon', 'Exp')}: ${m.expiryDate || 'N/A'}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(lowStockCount > 0 || lowStockItemsList.length > 0) && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50/60 dark:bg-amber-500/10 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-xs uppercase tracking-wider">
                  <AlertTriangle size={16} />
                  <span>{t('pharmacyDashboard.lowStockOutStock', 'LOW STOCK / OUT OF STOCK')} ({lowStockCount || lowStockItemsList.length})</span>
                </div>
                <span className="text-[10px] bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-500/40">
                  {t('pharmacyDashboard.reorderRequired', 'Reorder Required')}
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 text-xs pr-1.5 scrollbar-thin">
                {lowStockItemsList.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex justify-between items-center bg-white dark:bg-[#0b0f19] hover:bg-amber-50 dark:hover:bg-amber-500/20 px-3.5 py-2.5 rounded-xl border border-amber-200 dark:border-amber-500/20 shadow-2xs transition-all"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-neutral-900 dark:text-white">{m.name}</span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">SKU: {m.sku}</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold font-mono px-2.5 py-1 rounded-lg border ${m.isOutOfStock
                        ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/40'
                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40'
                        }`}
                    >
                      {m.isOutOfStock ? t('pharmacyStatus.outOfStock', 'Out of Stock') : m.statusLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inventory Status Mix & Health Progress (API Integrated) */}
      <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20">
              <Activity size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">Inventory Status Mix &amp; Health Progress</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Live distribution breakdown &amp; health progress from backend summary API</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              API Live Data
            </span>
          </div>
        </div>

        {/* Status Mix Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* In Stock */}
          <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">In Stock</span>
              <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-emerald-950 dark:text-emerald-200 font-mono">{statusMix.in_stock}</span>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/90 dark:bg-emerald-500/20 px-2 py-0.5 rounded-md">
                {healthProgress.in_stock}%
              </span>
            </div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">Optimal stock available</p>
          </div>

          {/* Low Stock */}
          <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Low Stock</span>
              <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400">
                <AlertTriangle size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-amber-950 dark:text-amber-200 font-mono">{statusMix.low_stock}</span>
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-500/20 px-2 py-0.5 rounded-md">
                {healthProgress.low_stock}%
              </span>
            </div>
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">Reorder needed soon</p>
          </div>

          {/* Expiring Soon */}
          <div className="p-4 rounded-xl bg-orange-50/60 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-800 dark:text-orange-300">Expiring Soon</span>
              <div className="p-1.5 rounded-lg bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400">
                <Clock size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-orange-950 dark:text-orange-200 font-mono">{statusMix.expiring_soon}</span>
              <span className="text-xs font-bold text-orange-700 dark:text-orange-300 bg-orange-100/90 dark:bg-orange-500/20 px-2 py-0.5 rounded-md">
                {healthProgress.expiring_soon}%
              </span>
            </div>
            <p className="text-[11px] text-orange-700 dark:text-orange-400 font-medium">Near expiration window</p>
          </div>

          {/* Out of Stock */}
          <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">Out of Stock</span>
              <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-400">
                <XCircle size={16} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-rose-950 dark:text-rose-200 font-mono">{statusMix.out_of_stock}</span>
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-100/90 dark:bg-rose-500/20 px-2 py-0.5 rounded-md">
                {healthProgress.out_of_stock}%
              </span>
            </div>
            <p className="text-[11px] text-rose-700 dark:text-rose-400 font-medium">Requires immediate restock</p>
          </div>
        </div>

        {/* Compact Inventory Health Progress */}
        <div className="pt-3 border-t border-neutral-100 dark:border-white/5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-700 dark:text-neutral-200">
            <span>Inventory Health Progress</span>
            <span className="text-[11px] font-mono font-semibold text-neutral-500 dark:text-neutral-400">100% Catalog Health Mix</span>
          </div>

          <div className="h-2.5 w-full bg-neutral-100 dark:bg-white/10 rounded-full overflow-hidden flex shadow-inner border border-neutral-200/60 dark:border-white/10">
            {healthProgressItems.map((seg) => (
              <div
                key={seg.label}
                className={`${seg.barClass} h-full transition-all duration-500`}
                style={{ width: `${Math.min(Math.max(seg.value, 0), 100)}%` }}
                title={`${seg.label}: ${seg.value}%`}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {healthProgressItems.map((item) => (
              <div
                key={item.label}
                className="px-3 py-2 rounded-xl bg-neutral-50/80 dark:bg-white/5 border border-neutral-200/70 dark:border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${item.barClass}`} />
                    {item.label}
                  </span>
                  <span className={`font-bold font-mono ${item.textClass}`}>{item.value}%</span>
                </div>
                <div className="h-1.5 w-full bg-neutral-200/80 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`${item.barClass} h-full rounded-full transition-all duration-500`}
                    style={{ width: `${Math.min(Math.max(item.value, 0), 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2 Combined Mega Cards (Left: Sales & Invoices | Right: Revenue & Prescriptions) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Combined Card 1: Today Sales & Invoices Breakdown */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-500/20">
                  <IndianRupee size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Today Sales & Billing Breakdown</h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Real-time daily transaction records from backend</p>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-500/20">
                Rs. {Number(billingSectionTotalBadge).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Metrics Row: Paid & Pending (Direct from Pharmacy Module Invoices) */}
            <div className="grid grid-cols-2 gap-3 py-1">
              {/* Card 1: Paid Invoices */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 dark:border-white/5 hover:border-emerald-200 dark:hover:border-emerald-500/20 transition-all">
                <p className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">Paid Invoices</p>
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5 mt-1">
                  <p className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    {paidBillCount}
                  </p>
                  <span className="text-[10px] font-semibold text-emerald-600/90 dark:text-emerald-400/90 font-mono">
                    Rs. {Number(paidBillAmount).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>
              </div>

              {/* Card 2: Pending */}
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 dark:border-white/5 hover:border-amber-200 dark:hover:border-amber-500/20 transition-all">
                <p className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">Pending</p>
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5 mt-1">
                  <p className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400 font-mono">
                    {pendingBillCount}
                  </p>
                  <span className="text-[10px] font-semibold text-amber-600/90 dark:text-amber-400/90 font-mono">
                    Rs. {Number(pendingBillAmount).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Recent Today Transactions Sub-Section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Recent Today Transactions</h4>
              {recentTransactionsList.length === 0 ? (
                <p className="text-xs text-neutral-400 dark:text-neutral-500 italic py-2 text-center">No sales transactions recorded.</p>
              ) : (
                <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
                  {recentTransactionsList.slice(0, 4).map((inv: any) => (
                    <div key={inv.id} className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 dark:border-white/5 bg-neutral-50/60 dark:bg-white/5 hover:bg-neutral-100/80 dark:hover:bg-white/10 transition-colors">
                      <div>
                        <span className="text-xs font-bold text-neutral-900 dark:text-white block">{inv.patientName || 'Walk-in Patient'}</span>
                        <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500">Inv: {inv.id}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold font-mono text-emerald-700 dark:text-emerald-400 block">Rs. {inv.totalAmount}</span>
                        <StatusBadge status={inv.paymentStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unified Invoice DataTable */}
          <div className="pt-3 border-t border-neutral-100 dark:border-white/5 space-y-2">
            <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider flex items-center justify-between">
              <span>Invoices List</span>
              <span className="text-[10px] font-mono font-semibold text-neutral-400 dark:text-neutral-500">({filteredInvoices.length} Total)</span>
            </h4>
            <DataTable
              rows={filteredInvoices}
              pageSize={5}
              columns={[
                { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-600 dark:text-indigo-400 font-mono">{row.id}</span> },
                { key: 'patient', header: 'Patient', render: (row) => <span className="text-neutral-900 dark:text-white font-medium">{row.patientName}</span> },
                { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
                { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
              ]}
              emptyText="No invoices found for selected filter period."
            />
          </div>
        </div>

        {/* Combined Card 2: Revenue & Prescriptions Summary */}
        <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-500/20">
                  <Wallet size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Monthly Revenue & Dispensed Summary</h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Period analytics and top medicine distribution</p>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 px-2.5 py-1 rounded-lg border border-purple-200 dark:border-purple-500/20">
                Rs. {filteredInvoicesTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-3 gap-2 py-1">
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 dark:border-white/5">
                <p className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">Prescriptions</p>
                <p className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 font-mono mt-0.5">
                  {filteredPrescriptions.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 dark:border-white/5">
                <p className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">Purchase Orders</p>
                <p className="text-base font-extrabold text-teal-600 dark:text-teal-400 font-mono mt-0.5">
                  {filteredPurchases.length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-100 dark:border-white/5">
                <p className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400">Active Meds</p>
                <p className="text-base font-extrabold text-neutral-800 dark:text-neutral-200 font-mono mt-0.5">
                  {totalMedsCount}
                </p>
              </div>
            </div>

            {/* Top Medicines Dispensed Sub-Section */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Top Medicines Dispensed</h4>
              <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
                {medicines.slice(0, 4).map((med) => (
                  <div key={med.id} className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-100 dark:border-white/5 bg-neutral-50/60 dark:bg-white/5 hover:bg-neutral-100/80 dark:hover:bg-white/10 transition-colors">
                    <div>
                      <span className="text-xs font-bold text-neutral-900 dark:text-white block">{med.name}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono">{med.category || 'Pharmaceuticals'} • Batch: {med.batchNumber || 'BAT-01'}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold font-mono text-indigo-700 dark:text-indigo-400 block">Rs. {med.price}</span>
                      <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">Stock: {med.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Unified Prescription DataTable */}
          <div className="pt-3 border-t border-neutral-100 dark:border-white/5 space-y-2">
            <h4 className="text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider flex items-center justify-between">
              <span>Prescriptions List</span>
              <span className="text-[10px] font-mono font-semibold text-neutral-400 dark:text-neutral-500">({filteredPrescriptions.length} Total)</span>
            </h4>
            <DataTable
              rows={filteredPrescriptions}
              pageSize={5}
              columns={[
                { key: 'id', header: 'Prescription', render: (row) => <span className="font-semibold text-indigo-600 dark:text-indigo-400 font-mono">{row.id}</span> },
                { key: 'patient', header: 'Patient', render: (row) => <span className="text-neutral-900 dark:text-white font-medium">{row.patientName}</span> },
                { key: 'doctor', header: 'Doctor', render: (row) => <span className="text-neutral-700 dark:text-neutral-300">{row.doctorName}</span> },
                { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
              ]}
              emptyText="No prescriptions found for selected filter period."
            />
          </div>
        </div>
      </div>
    </ResponsiveLayout>
    </AppThemeProvider>
  );
}

export { AppTheme, AppThemeProvider };
