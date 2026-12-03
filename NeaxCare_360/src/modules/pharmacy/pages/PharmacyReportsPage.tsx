import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download,
  TrendingUp,
  Receipt,
  Award,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  Package,
  Clock,
  DollarSign,
  BarChart3,
  PieChart,
  ShieldAlert,
  Boxes,
  Layers,
  CheckCircle2,
  Calendar,
  Search,
  Filter,
  FileSpreadsheet,
  FileText,
  TrendingDown,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { StatCard } from '@/components/cards/StatCard';
import { ReportChart, DataTable, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { resolveBackendLowStockCount } from '../services/pharmacyInventoryMixRules';
import * as ApiModule from '@/api/api';

const apiAny = ApiModule as any;
const getPharmacyInventoryReportApi = apiAny.getPharmacyInventoryReportApi || apiAny.get_pharmacy_inventory_api_v1_reports_pharmacy_inventory_get || (async () => null);
const getPharmacySalesReportApi = apiAny.getPharmacySalesReportApi || apiAny.get_pharmacy_sales_api_v1_reports_pharmacy_sales_get || apiAny.getSalesReportsApi || (async () => null);
const getPharmacyExpiryReportApi = apiAny.getPharmacyExpiryReportApi || apiAny.get_pharmacy_expiry_api_v1_reports_pharmacy_expiry_get || (async () => null);
const getPharmacyExpiryAlertsApi = apiAny.getPharmacyExpiryAlertsApi || apiAny.get_pharmacy_expiry_alerts_api_v1_pharmacy_expiry_alerts_get || apiAny.getExpiryAlertsApi || (async () => null);
const getPharmacyProfitLossReportApi = apiAny.getPharmacyProfitLossReportApi || apiAny.get_pharmacy_profit_loss_api_v1_reports_pharmacy_profit_loss_get || (async () => null);
const downloadPharmacySalesReportApi = apiAny.downloadPharmacySalesReportApi || apiAny.get_pharmacy_sales_api_v1_reports_pharmacy_sales_get || (async () => null);
const downloadPharmacyInventoryReportApi = apiAny.downloadPharmacyInventoryReportApi || apiAny.get_pharmacy_inventory_api_v1_reports_pharmacy_inventory_get || (async () => null);
const downloadPharmacyProfitLossReportApi = apiAny.downloadPharmacyProfitLossReportApi || apiAny.get_pharmacy_profit_loss_api_v1_reports_pharmacy_profit_loss_get || (async () => null);
const downloadPharmacyExpiryReportApi = apiAny.downloadPharmacyExpiryReportApi || apiAny.get_pharmacy_expiry_api_v1_reports_pharmacy_expiry_get || (async () => null);
const listInvoicesApi = apiAny.listInvoicesApi || apiAny.listPharmacyInvoicesApi || (async () => ({ success: false, data: { items: [] } }));

import {
  dailySalesReport,
  inventoryReport,
  medicineCategoryReport,
  monthlySalesReport,
  yearlySalesReport,
} from '../data';
import type { SalesReportData } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const toFiniteNumber = (val: any): number | null => {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    if (lower === 'null' || lower === 'undefined' || lower === 'n/a' || lower === 'na') {
      return null;
    }
  }
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
};

const round2 = (val: number): number => Math.round(val * 100) / 100;

export function PharmacyReportsPage() {
  const { t } = useTranslation();
  const {
    medicines,
    invoices,
    purchases = [],
    salesReport,
    fetchSalesReport,
    lowStockAlerts,
    lowStockCount: contextLowStockCount,
    lowStockApiSynced,
    inventoryOverview,
    fetchLowStockAlerts,
    loading: contextLoading,
    loadAllData,
  } = usePharmacy() as any;
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [selectedReportType, setSelectedReportType] = useState<'sales' | 'inventory' | 'expiry' | 'profit_loss'>('sales');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [topSellingMetric, setTopSellingMetric] = useState<'revenue' | 'quantity'>('revenue');
  const [localInvoices, setLocalInvoices] = useState<any[]>([]);

  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [salesApiData, setSalesApiData] = useState<any>(null);
  const [inventoryApiData, setInventoryApiData] = useState<any>(null);
  const [expiryApiData, setExpiryApiData] = useState<any>(null);
  const [expiryAlertsList, setExpiryAlertsList] = useState<any[]>([]);
  const [profitLossApiData, setProfitLossApiData] = useState<any>(null);

  // Expiry-specific filters
  const [expiryDaysFilter, setExpiryDaysFilter] = useState<'30' | '60' | '90' | '180' | '365' | 'all' | 'expired'>('all');
  const [expirySearchQuery, setExpirySearchQuery] = useState<string>('');
  const [expiryStatusFilter, setExpiryStatusFilter] = useState<'all' | 'expired' | 'expiring_soon'>('all');

  const [downloadFormat, setDownloadFormat] = useState<'pdf' | 'excel'>('pdf');
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useOverlayScrollLock(downloadModalOpen);

  useEffect(() => {
    if (!downloadModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !downloading) {
        setDownloadModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [downloadModalOpen, downloading]);

  // Category & Profit/Loss chart view toggles
  const [categoryChartType, setCategoryChartType] = useState<'bar' | 'pie'>('bar');
  const [categoryLimit, setCategoryLimit] = useState<'8' | '15' | 'all'>('8');

  const fetchSeqRef = useRef(0);
  const loadAllDataRef = useRef(loadAllData);
  const invoicesLengthRef = useRef(invoices.length);
  loadAllDataRef.current = loadAllData;
  invoicesLengthRef.current = invoices.length;

  // Fetch all 4 Swagger report APIs from backend based on selected period & date range
  const fetchAllPharmacyReports = useCallback(async (forceContextRefresh = false) => {
    const seq = ++fetchSeqRef.current;
    setApiLoading(true);
    setApiError(null);

    const periodParams: Record<string, any> = { format: 'json' };
    if (selectedPeriod) {
      periodParams.period = selectedPeriod;
    }
    if (startDate && startDate.trim()) periodParams.start_date = startDate.trim();
    if (endDate && endDate.trim()) periodParams.end_date = endDate.trim();

    const salesParams: Record<string, any> = { ...periodParams, limit: 500 };
    const inventoryParams: Record<string, any> = { format: 'json', limit: 1000 };
    const expiryParams: Record<string, any> = { format: 'json' };
    const plParams: Record<string, any> = { ...periodParams, download: false };

    const unwrapPayload = (val: any) => {
      if (!val || typeof val !== 'object') return null;
      if (val.success === false && !val.data) return null;
      if (val.data !== undefined && val.data !== null && typeof val.data === 'object') {
        if (val.data.data !== undefined && val.data.data !== null && typeof val.data.data === 'object') {
          return val.data.data;
        }
        return val.data;
      }
      return val;
    };

    try {
      ApiModule.clearApiCache?.('/reports/pharmacy');
      ApiModule.clearApiCache?.('/pharmacy/reports');
      ApiModule.clearApiCache?.('/pharmacy/expiry-alerts');
      if (forceContextRefresh && typeof loadAllDataRef.current === 'function') {
        try {
          loadAllDataRef.current({ force: true });
        } catch { }
      }

      const [salesRes, invRes, expiryRes, plRes, expiryAlertsRes] = await Promise.allSettled([
        getPharmacySalesReportApi(salesParams),
        getPharmacyInventoryReportApi(inventoryParams),
        getPharmacyExpiryReportApi(expiryParams),
        getPharmacyProfitLossReportApi(plParams),
        getPharmacyExpiryAlertsApi({
          days: expiryDaysFilter === 'all' || expiryDaysFilter === 'expired' ? 365 : Number(expiryDaysFilter),
        }),
      ]);

      // Ignore stale responses if a newer fetch has started
      if (seq !== fetchSeqRef.current) return;

      if (salesRes.status === 'fulfilled' && salesRes.value) {
        const data = unwrapPayload(salesRes.value);
        setSalesApiData(data);
      } else {
        setSalesApiData(null);
      }

      if (invRes.status === 'fulfilled' && invRes.value) {
        const data = unwrapPayload(invRes.value);
        setInventoryApiData(data);
      }

      if (expiryRes.status === 'fulfilled' && expiryRes.value) {
        const data = unwrapPayload(expiryRes.value);
        setExpiryApiData(data);
      }

      if (expiryAlertsRes.status === 'fulfilled' && expiryAlertsRes.value) {
        const val = expiryAlertsRes.value;
        const items = Array.isArray(val?.data) ? val.data : (Array.isArray(val) ? val : (val?.items || []));
        setExpiryAlertsList(items);
      }

      if (plRes.status === 'fulfilled' && plRes.value) {
        const data = unwrapPayload(plRes.value);
        const hasPlFields =
          data &&
          (data.total_sales !== undefined ||
            data.total_cost !== undefined ||
            data.procurement_purchases !== undefined ||
            data.costed_sales !== undefined ||
            data.uncosted_sales !== undefined ||
            data.cogs !== undefined ||
            data.gross_profit !== undefined ||
            data.net_flow !== undefined ||
            data.invoice_count !== undefined);
        setProfitLossApiData(hasPlFields ? data : null);
      } else {
        setProfitLossApiData(null);
      }

      // If context invoices are empty, load directly from backend listInvoicesApi
      if (invoicesLengthRef.current === 0) {
        try {
          const invListRes = await listInvoicesApi({ page: 1, size: 500 });
          const rawInv = invListRes?.data?.items || invListRes?.items || invListRes?.data || [];
          if (seq === fetchSeqRef.current && Array.isArray(rawInv) && rawInv.length > 0) {
            setLocalInvoices(rawInv);
          }
        } catch (invErr) {
          console.warn('Notice: Could not load extra invoices for reports:', invErr);
        }
      }
    } catch (err: any) {
      if (seq === fetchSeqRef.current) {
        setApiError(err?.message || 'Failed to load pharmacy reports');
      }
      console.warn('Error calling pharmacy report APIs:', err);
    } finally {
      if (seq === fetchSeqRef.current) {
        setApiLoading(false);
      }
    }
  }, [selectedPeriod, startDate, endDate, expiryDaysFilter]);

  useEffect(() => {
    fetchAllPharmacyReports(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPeriod, startDate, endDate, expiryDaysFilter]);



  // Active Sales Report calculation
  const activeReport: SalesReportData = useMemo(() => {
    const allInvoices = (invoices && invoices.length > 0) ? invoices : localInvoices;

    // Helper to extract medicine sales from invoice list
    const extractMedicinesFromInvoices = (invoiceList: any[]) => {
      const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();

      invoiceList.forEach((inv: any) => {
        const invTotal = Number(inv.totalAmount || inv.total_amount || inv.total || inv.grand_total || 0);

        // 1. If invoice has items array
        if (Array.isArray(inv.items) && inv.items.length > 0) {
          const zeroRevCount = inv.items.filter((it: any) => {
            const r = Number(it.totalPrice ?? it.total_price ?? it.lineTotal ?? it.line_total ?? it.amount ?? it.total ?? 0);
            const u = Number(it.unitPrice ?? it.unit_price ?? it.price ?? it.rate ?? 0);
            return r <= 0 && u <= 0;
          }).length;
          const fallbackPerItem = (invTotal > 0 && zeroRevCount > 0) ? (invTotal / inv.items.length) : 0;

          inv.items.forEach((item: any) => {
            let name = item.medicineName || item.medicine_name || item.name || item.item_name || '';
            const medId = String(item.medicineId || item.medicine_id || item.id || '');
            const found = medicines.find((m: any) =>
              (medId && (String(m.id) === medId || String(m.id).replace(/\D/g, '') === medId.replace(/\D/g, ''))) ||
              (name && m.name.toLowerCase() === name.toLowerCase()) ||
              (name && (m.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(m.name.toLowerCase())))
            );

            if (!name || name.startsWith('Medicine #')) {
              name = found?.name || (medId ? `Medicine #${medId}` : 'Prescribed Medicine');
            }

            const qty = Math.max(1, Number(item.quantity ?? item.qty ?? item.quantity_sold ?? item.units ?? item.count ?? 1) || 1);
            let rev = Number(item.totalPrice ?? item.total_price ?? item.lineTotal ?? item.line_total ?? item.amount ?? item.total ?? 0);
            const unitP = Number(item.unitPrice ?? item.unit_price ?? item.price ?? item.rate ?? (found ? Number(found.price) : 0) ?? 0);

            if (rev <= 0 && unitP > 0) {
              rev = unitP * qty;
            } else if (rev <= 0 && fallbackPerItem > 0) {
              rev = fallbackPerItem;
            } else if (rev <= 0 && invTotal > 0) {
              rev = invTotal / (inv.items.length || 1);
            } else if (rev <= 0 && found && Number(found.price) > 0) {
              rev = Number(found.price) * qty;
            }

            const existing = medMap.get(name) || { medicine_name: name, quantity_sold: 0, total_revenue: 0 };
            existing.quantity_sold += qty;
            existing.total_revenue += rev;
            medMap.set(name, existing);
          });
          return;
        }

        // 2. Parse from inv.medicines or inv.medicine_name (e.g. "Paracetamol (2), Amoxicillin (1)" or "Dolo 650, Azithromycin")
        const rawMedsStr = String(inv.medicines || inv.medicine_name || inv.medicineName || inv.items_detail || '').trim();
        if (rawMedsStr && rawMedsStr !== 'N/A' && rawMedsStr !== 'No items') {
          const parts = rawMedsStr.split(',').map((s) => s.trim()).filter(Boolean);
          const perPartRevenue = parts.length > 0 && invTotal > 0 ? (invTotal / parts.length) : 0;

          parts.forEach((part) => {
            const matchQty = part.match(/\((\d+)\)/);
            const qty = Math.max(1, matchQty ? Number(matchQty[1]) : 1);
            let cleanName = part.replace(/\(\d+\)/g, '').trim();
            if (!cleanName) cleanName = part;

            const found = medicines.find((m: any) =>
              m.name.toLowerCase() === cleanName.toLowerCase() ||
              m.name.toLowerCase().includes(cleanName.toLowerCase()) ||
              cleanName.toLowerCase().includes(m.name.toLowerCase())
            );
            if (found?.name) cleanName = found.name;

            let rev = perPartRevenue;
            if (rev <= 0 && found && Number(found.price) > 0) {
              rev = Number(found.price) * qty;
            } else if (rev <= 0 && invTotal > 0) {
              rev = invTotal / (parts.length || 1);
            }

            const existing = medMap.get(cleanName) || { medicine_name: cleanName, quantity_sold: 0, total_revenue: 0 };
            existing.quantity_sold += qty;
            existing.total_revenue += rev;
            medMap.set(cleanName, existing);
          });
          return;
        }

        // 3. Fallback for invoice with amount but no explicit medicine item
        if (invTotal > 0) {
          const fallbackName = `Invoice #${inv.id || 'Bill'}`;
          const existing = medMap.get(fallbackName) || { medicine_name: fallbackName, quantity_sold: 0, total_revenue: 0 };
          existing.quantity_sold += 1;
          existing.total_revenue += invTotal;
          medMap.set(fallbackName, existing);
        }
      });

      return Array.from(medMap.values()).sort((a, b) => b.total_revenue - a.total_revenue);
    };

    const filterInvoices = (invList: any[]) => {
      let filtered = invList;
      if (startDate || endDate) {
        const startT = startDate ? new Date(startDate).getTime() : -Infinity;
        const endT = endDate ? new Date(endDate + 'T23:59:59').getTime() : Infinity;
        const rangeMatches = invList.filter((inv: any) => {
          const raw = inv.date || inv.created_at || inv.invoice_date;
          if (!raw) return true;
          const t = new Date(raw).getTime();
          return isNaN(t) || (t >= startT && t <= endT);
        });
        if (rangeMatches.length > 0) filtered = rangeMatches;
      }

      if (selectedPeriod === 'all') return filtered;

      const now = new Date();
      if (selectedPeriod === 'daily') {
        const sortedDates = filtered
          .map((inv: any) => (inv.date || inv.created_at ? String(inv.date || inv.created_at).split('T')[0] : ''))
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a));
        const targetDate = sortedDates[0] || now.toISOString().split('T')[0];
        const matches = filtered.filter((inv: any) => String(inv.date || inv.created_at || '').split('T')[0] === targetDate);
        return matches.length > 0 ? matches : filtered;
      }
      if (selectedPeriod === 'weekly') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(now.getDate() - 7);
        const matches = filtered.filter((inv: any) => {
          const raw = inv.date || inv.created_at || inv.invoice_date;
          if (!raw) return false;
          const t = new Date(raw).getTime();
          return !isNaN(t) && t >= oneWeekAgo.getTime() && t <= now.getTime();
        });
        return matches.length > 0 ? matches : filtered;
      }
      if (selectedPeriod === 'monthly') {
        const currentYearMonth = now.toISOString().slice(0, 7);
        const matches = filtered.filter((inv: any) => {
          const raw = String(inv.date || inv.created_at || inv.invoice_date || '');
          return raw.startsWith(currentYearMonth);
        });
        return matches.length > 0 ? matches : filtered;
      }
      if (selectedPeriod === 'yearly') {
        const currentYear = String(now.getFullYear());
        const matches = filtered.filter((inv: any) => {
          const raw = String(inv.date || inv.created_at || inv.invoice_date || '');
          return raw.startsWith(currentYear);
        });
        return matches.length > 0 ? matches : filtered;
      }
      return filtered;
    };

    const filteredInvoices = filterInvoices(allInvoices);
    let invoiceDerivedTopMeds = extractMedicinesFromInvoices(filteredInvoices);
    // If period filtering returned no medicines or only zero sales, fallback to all invoices
    if (
      (invoiceDerivedTopMeds.length === 0 || invoiceDerivedTopMeds.every((m) => m.total_revenue <= 0 && m.quantity_sold <= 0)) &&
      allInvoices.length > 0
    ) {
      invoiceDerivedTopMeds = extractMedicinesFromInvoices(allInvoices);
    }

    const liveSales = filteredInvoices.reduce((sum: number, inv: any) => sum + (Number(inv.totalAmount || inv.total_amount || 0) || 0), 0);
    const liveCount = filteredInvoices.length;
    const allInvoicesTotal = allInvoices.reduce((sum: number, inv: any) => sum + (Number(inv.totalAmount || inv.total_amount || 0) || 0), 0);
    const allInvoicesCount = allInvoices.length;

    // Check if salesApiData is valid (Swagger PharmacySalesResponse: total_sales, total_invoices, average_invoice_value, items)
    const hasValidSalesApi = Boolean(
      salesApiData &&
      typeof salesApiData === 'object' &&
      salesApiData.success !== false &&
      (salesApiData.total_sales !== undefined ||
        salesApiData.totalSales !== undefined ||
        salesApiData.total_invoices !== undefined ||
        salesApiData.average_invoice_value !== undefined ||
        salesApiData.total_revenue !== undefined ||
        salesApiData.totalRevenue !== undefined ||
        salesApiData.top_medicines !== undefined ||
        salesApiData.topMedicines !== undefined ||
        salesApiData.top_selling_medicines !== undefined ||
        salesApiData.items !== undefined ||
        salesApiData.sales_by_medicine !== undefined ||
        Array.isArray(salesApiData))
    );

    let apiTopMeds: any[] = [];
    let apiSales = 0;
    let apiCount = 0;

    if (hasValidSalesApi) {
      apiSales = Number(
        salesApiData.total_sales ??
        salesApiData.totalSales ??
        salesApiData.total_revenue ??
        salesApiData.totalRevenue ??
        salesApiData.total_amount ??
        salesApiData.totalAmount ??
        salesApiData.gross_sales ??
        salesApiData.grossSales ??
        salesApiData.sales ??
        salesApiData.amount ??
        0
      );
      const rawInvoiceCount =
        salesApiData.total_invoices ??
        salesApiData.totalInvoices ??
        salesApiData.invoice_count ??
        salesApiData.invoiceCount ??
        salesApiData.invoices_count ??
        salesApiData.order_count ??
        salesApiData.total_orders ??
        salesApiData.count ??
        (Array.isArray(salesApiData.items) &&
        salesApiData.items.some((it: any) => it.invoice_number || it.invoice_date)
          ? salesApiData.items.length
          : 0);
      apiCount = Number(rawInvoiceCount ?? 0);

      // Note: Swagger PharmacySalesResponse.items are PharmacySalesItemResponse (invoice rows), NOT top medicines.
      // Only treat an array as top_medicines if it explicitly came from a top_medicines field OR lacks invoice_number.
      const explicitTopMeds = Array.isArray(salesApiData.top_medicines)
        ? salesApiData.top_medicines
        : Array.isArray(salesApiData.topMedicines)
          ? salesApiData.topMedicines
          : Array.isArray(salesApiData.top_selling_medicines)
            ? salesApiData.top_selling_medicines
            : Array.isArray(salesApiData.sales_by_medicine)
              ? salesApiData.sales_by_medicine
              : Array.isArray(salesApiData.medicines)
                ? salesApiData.medicines
                : Array.isArray(salesApiData.data?.top_medicines)
                  ? salesApiData.data.top_medicines
                  : [];

      const rawItems = explicitTopMeds.length > 0
        ? explicitTopMeds
        : (Array.isArray(salesApiData.items) && salesApiData.items.some((it: any) => !it.invoice_number && (it.medicine_name || it.medicineName || it.quantity_sold !== undefined))
            ? salesApiData.items
            : []);

      apiTopMeds = rawItems.map((item: any, idx: number) => {
        const name = String(item.medicine_name || item.medicineName || item.item_name || item.itemName || item.name || item.medicine || item.drug_name || `Medicine #${idx + 1}`);
        const qty = Number(item.quantity_sold ?? item.quantitySold ?? item.total_quantity ?? item.totalQuantity ?? item.quantity ?? item.qty ?? item.units_sold ?? item.count ?? 0);
        const price = Number(item.unit_price ?? item.unitPrice ?? item.price ?? item.rate ?? 0);
        const rev = Number(item.total_revenue ?? item.totalRevenue ?? item.total_sales ?? item.totalSales ?? item.total_amount ?? item.revenue ?? item.amount ?? (qty * price));
        return {
          medicine_name: name,
          quantity_sold: qty,
          total_revenue: rev,
        };
      });
    }

    const apiHasRealSales = apiTopMeds.length > 0 && apiTopMeds.some((m) => Number(m.total_revenue) > 0 || Number(m.quantity_sold) > 0);
    const invHasRealSales = invoiceDerivedTopMeds.length > 0 && invoiceDerivedTopMeds.some((m) => Number(m.total_revenue) > 0 || Number(m.quantity_sold) > 0);

    let finalTopMeds: any[] = [];
    if (apiHasRealSales) {
      finalTopMeds = apiTopMeds;
    } else if (invHasRealSales) {
      finalTopMeds = invoiceDerivedTopMeds;
    } else if (apiTopMeds.length > 0) {
      finalTopMeds = apiTopMeds;
    } else if (invoiceDerivedTopMeds.length > 0) {
      finalTopMeds = invoiceDerivedTopMeds;
    }

    if (finalTopMeds.length === 0 && salesReport?.top_medicines && salesReport.top_medicines.length > 0) {
      finalTopMeds = salesReport.top_medicines;
    }

    finalTopMeds = finalTopMeds.map((medItem: any, idx: number) => {
      const qty = Number(medItem.quantity_sold ?? medItem.quantity ?? 0);
      const rev = Number(medItem.total_revenue ?? medItem.revenue ?? 0);
      const mName = String(medItem.medicine_name || medItem.name || `Medicine #${idx + 1}`);

      return {
        medicine_name: mName,
        quantity_sold: qty,
        total_revenue: Math.round(rev * 100) / 100,
      };
    });

    const itemsRev = finalTopMeds.reduce((sum: number, it: any) => sum + (Number(it.total_revenue) || 0), 0);
    const finalSales = hasValidSalesApi ? apiSales : (liveSales > 0 ? liveSales : (allInvoicesTotal > 0 ? allInvoicesTotal : (itemsRev > 0 ? itemsRev : (salesReport?.total_sales ?? 0))));
    const finalCount = hasValidSalesApi ? apiCount : (liveCount > 0 ? liveCount : (allInvoicesCount > 0 ? allInvoicesCount : (salesReport?.invoice_count ?? 0)));

    return {
      period: selectedPeriod,
      total_sales: Math.round(finalSales * 100) / 100,
      invoice_count: finalCount,
      top_medicines: finalTopMeds,
    };
  }, [salesApiData, salesReport, invoices, localInvoices, medicines, selectedPeriod, startDate, endDate]);

  // Direct Swagger PharmacySalesResponse.items (PharmacySalesItemResponse[])
  const salesInvoiceRows = useMemo(() => {
    if (Array.isArray(salesApiData?.items)) {
      if (salesApiData.items.some((it: any) => it.invoice_number || it.invoice_date)) {
        return salesApiData.items.map((it: any) => ({
          id: it.id,
          invoice_number: it.invoice_number || `INV-${it.id}`,
          invoice_date: it.invoice_date || '',
          patient_id: it.patient_id ?? null,
          patient_name: it.patient_name || 'Walk-in Patient',
          payment_mode: it.payment_mode || '—',
          subtotal: Number(it.subtotal ?? 0),
          discount_amount: Number(it.discount_amount ?? 0),
          tax_amount: Number(it.tax_amount ?? 0),
          total_amount: Number(it.total_amount ?? it.total_sales ?? 0),
          total_sales: Number(it.total_sales ?? it.total_amount ?? 0),
          paid_amount: Number(it.paid_amount ?? 0),
          status: it.status || 'paid',
        }));
      }
      if (salesApiData.items.length === 0) {
        return [];
      }
    }
    const fallbackInvoices = invoices && invoices.length > 0 ? invoices : localInvoices;
    if (Array.isArray(fallbackInvoices) && fallbackInvoices.length > 0) {
      return fallbackInvoices.map((inv: any, idx: number) => ({
        id: inv.dbId ?? inv.id ?? idx + 1,
        invoice_number:
          inv.invoice_number ||
          inv.invoiceNumber ||
          (String(inv.id || '').startsWith('INV-') ? String(inv.id) : `INV-${inv.id ?? idx + 1}`),
        invoice_date: inv.invoice_date || inv.date || inv.created_at || '',
        patient_id: inv.patient_id ?? inv.patientId ?? null,
        patient_name: inv.patient_name || inv.patientName || 'Walk-in Patient',
        payment_mode: inv.payment_mode || inv.paymentMethod || '—',
        subtotal: Number(inv.subtotal ?? inv.totalAmount ?? inv.total_amount ?? 0),
        discount_amount: Number(inv.discount_amount ?? inv.discount ?? 0),
        tax_amount: Number(inv.tax_amount ?? inv.tax ?? 0),
        total_amount: Number(inv.total_amount ?? inv.totalAmount ?? inv.total_sales ?? 0),
        total_sales: Number(inv.total_sales ?? inv.total_amount ?? inv.totalAmount ?? 0),
        paid_amount: Number(inv.paid_amount ?? inv.paidAmount ?? inv.total_amount ?? inv.totalAmount ?? 0),
        status: inv.status || inv.paymentStatus || 'paid',
      }));
    }
    return [];
  }, [salesApiData, invoices, localInvoices]);

  // Swagger average_invoice_value with fallback calculation
  const avgOrderValue = useMemo(() => {
    if (salesApiData?.average_invoice_value !== undefined && salesApiData?.average_invoice_value !== null) {
      return Number(salesApiData.average_invoice_value);
    }
    return activeReport.invoice_count > 0 ? activeReport.total_sales / activeReport.invoice_count : 0;
  }, [salesApiData, activeReport.total_sales, activeReport.invoice_count]);

  // Dynamic Sales Trend Bar Chart Data (Daily / Weekly / Monthly / Yearly)
  const periodSalesBarData = useMemo(() => {
    const invoicesList =
      salesInvoiceRows.length > 0
        ? salesInvoiceRows.map((it: any) => ({
            date: it.invoice_date,
            totalAmount: it.total_amount || it.total_sales || 0,
          }))
        : ((invoices && invoices.length > 0) ? invoices : localInvoices).map((inv: any) => ({
            date: inv.date || inv.invoice_date || inv.created_at,
            totalAmount: Number(inv.totalAmount ?? inv.total_amount ?? inv.total_sales ?? 0),
          }));

    // 1. DAILY VIEW: Show sales by day for the last 7 days
    if (selectedPeriod === 'daily') {
      if (salesApiData?.daily_sales && Array.isArray(salesApiData.daily_sales) && salesApiData.daily_sales.length > 0) {
        return salesApiData.daily_sales.map((item: any, idx: number) => ({
          label: item.date || item.label || item.day || `Day ${idx + 1}`,
          sales: Number(item.sales || item.total_sales || item.amount || 0),
          color: '#6366f1',
        }));
      }

      const dayMap = new Map<string, number>();
      invoicesList.forEach((inv: any) => {
        const dStr = String(inv.date || '').split('T')[0];
        if (dStr) {
          dayMap.set(dStr, (dayMap.get(dStr) || 0) + Number(inv.totalAmount || 0));
        }
      });

      const today = new Date();
      const last7Days: { label: string; sales: number; color: string }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const iso = d.toISOString().split('T')[0];
        const formatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const salesVal = dayMap.get(iso) || 0;
        last7Days.push({
          label: formatted,
          sales: Math.round(salesVal),
          color: salesVal > 0 ? '#6366f1' : '#cbd5e1',
        });
      }

      const hasAnySales = last7Days.some((d) => d.sales > 0);
      if (!hasAnySales && dayMap.size > 0) {
        return Array.from(dayMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-7)
          .map(([date, sales]) => ({
            label: date.length >= 10 ? new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : date,
            sales: Math.round(sales),
            color: '#6366f1',
          }));
      }

      return last7Days;
    }

    // 2. WEEKLY VIEW: Show 5 weekly intervals of the month
    if (selectedPeriod === 'weekly') {
      if (salesApiData?.weekly_sales && Array.isArray(salesApiData.weekly_sales) && salesApiData.weekly_sales.length > 0) {
        return salesApiData.weekly_sales.map((item: any) => ({
          label: item.week || item.label || item.name,
          sales: Number(item.sales || item.total_sales || item.amount || 0),
          color: '#10b981',
        }));
      }

      const weekBuckets = [
        { label: 'Week 1 (1–7)', sales: 0, color: '#10b981' },
        { label: 'Week 2 (8–14)', sales: 0, color: '#10b981' },
        { label: 'Week 3 (15–21)', sales: 0, color: '#10b981' },
        { label: 'Week 4 (22–28)', sales: 0, color: '#10b981' },
        { label: 'Week 5 (29–31)', sales: 0, color: '#10b981' },
      ];

      invoicesList.forEach((inv: any) => {
        if (!inv.date) return;
        const invDate = new Date(inv.date);
        if (isNaN(invDate.getTime())) return;
        const dayOfMonth = invDate.getDate();
        const amt = Number(inv.totalAmount || 0);

        if (dayOfMonth <= 7) weekBuckets[0].sales += amt;
        else if (dayOfMonth <= 14) weekBuckets[1].sales += amt;
        else if (dayOfMonth <= 21) weekBuckets[2].sales += amt;
        else if (dayOfMonth <= 28) weekBuckets[3].sales += amt;
        else weekBuckets[4].sales += amt;
      });

      return weekBuckets.map((wb) => ({
        ...wb,
        sales: Math.round(wb.sales),
        color: wb.sales > 0 ? '#10b981' : '#cbd5e1',
      }));
    }

    // 3. MONTHLY VIEW: Show all 12 months (Jan – Dec)
    if (selectedPeriod === 'monthly') {
      if (salesApiData?.monthly_sales && Array.isArray(salesApiData.monthly_sales) && salesApiData.monthly_sales.length > 0) {
        return salesApiData.monthly_sales.map((item: any) => ({
          label: item.month || item.label || item.name,
          sales: Number(item.sales || item.total_sales || item.amount || 0),
          color: '#8b5cf6',
        }));
      }

      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthTotals = new Array(12).fill(0);

      invoicesList.forEach((inv: any) => {
        if (!inv.date) return;
        const invDate = new Date(inv.date);
        if (isNaN(invDate.getTime())) return;
        const mIdx = invDate.getMonth();
        if (mIdx >= 0 && mIdx < 12) {
          monthTotals[mIdx] += Number(inv.totalAmount || 0);
        }
      });

      return monthNames.map((name, idx) => ({
        label: name,
        sales: Math.round(monthTotals[idx]),
        color: monthTotals[idx] > 0 ? '#8b5cf6' : '#cbd5e1',
      }));
    }

    // 4. YEARLY VIEW: Show yearly comparison (recent 3 years)
    if (selectedPeriod === 'yearly') {
      if (salesApiData?.yearly_sales && Array.isArray(salesApiData.yearly_sales) && salesApiData.yearly_sales.length > 0) {
        return salesApiData.yearly_sales.map((item: any) => ({
          label: String(item.year || item.label || item.name),
          sales: Number(item.sales || item.total_sales || item.amount || 0),
          color: '#f59e0b',
        }));
      }

      const currentYear = new Date().getFullYear();
      const yearMap = new Map<string, number>();
      yearMap.set(String(currentYear - 2), 0);
      yearMap.set(String(currentYear - 1), 0);
      yearMap.set(String(currentYear), 0);

      invoicesList.forEach((inv: any) => {
        if (!inv.date) return;
        const invDate = new Date(inv.date);
        if (isNaN(invDate.getTime())) return;
        const yr = String(invDate.getFullYear());
        yearMap.set(yr, (yearMap.get(yr) || 0) + Number(inv.totalAmount || 0));
      });

      return Array.from(yearMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([year, sales]) => ({
          label: year,
          sales: Math.round(sales),
          color: sales > 0 ? '#f59e0b' : '#cbd5e1',
        }));
    }

    // 5. ALL VIEW: Show all months with invoice records
    const monthMap = new Map<string, number>();
    invoicesList.forEach((inv: any) => {
      const d = String(inv.date || '').split('T')[0];
      if (d && d.length >= 7) {
        const m = d.substring(0, 7);
        monthMap.set(m, (monthMap.get(m) || 0) + Number(inv.totalAmount || 0));
      }
    });

    if (monthMap.size === 0) {
      return activeReport.total_sales > 0
        ? [{ label: 'All Records', sales: Math.round(activeReport.total_sales), color: '#6366f1' }]
        : [];
    }

    return Array.from(monthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, sales]) => ({
        label: month,
        sales: Math.round(sales),
        color: '#6366f1',
      }));
  }, [selectedPeriod, salesApiData, salesInvoiceRows, invoices, localInvoices, activeReport.total_sales]);

  // Top Selling Medicines Chart Data for Selected Period
  const topSellingChartData = useMemo(() => {
    if (!activeReport.top_medicines || activeReport.top_medicines.length === 0) {
      return [];
    }
    const palette = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#ec4899', '#3b82f6', '#14b8a6'];
    const sorted = [...activeReport.top_medicines].sort((a, b) => {
      if (topSellingMetric === 'quantity') {
        return Number(b.quantity_sold ?? b.quantity ?? 0) - Number(a.quantity_sold ?? a.quantity ?? 0);
      }
      return Number(b.total_revenue ?? b.revenue ?? 0) - Number(a.total_revenue ?? a.revenue ?? 0);
    });

    return sorted.slice(0, 6).map((tm: any, idx: number) => {
      const rawName = tm.medicine_name || tm.name || 'Medicine';
      const displayName = rawName.length > 20 ? `${rawName.slice(0, 18)}...` : rawName;
      const rev = Math.round(Number(tm.total_revenue ?? tm.revenue ?? 0));
      const qty = Number(tm.quantity_sold ?? tm.quantity ?? 0);
      return {
        name: displayName,
        fullName: rawName,
        revenue: rev,
        quantity: qty,
        color: palette[idx % palette.length],
      };
    });
  }, [activeReport.top_medicines, topSellingMetric]);

  // Direct Swagger PharmacyInventoryResponse.items (PharmacyInventoryItemResponse[])
  const inventoryItemsRows = useMemo(() => {
    if (inventoryApiData && Array.isArray(inventoryApiData.items)) {
      return inventoryApiData.items.map((it: any, idx: number) => ({
        id: it.id ?? idx + 1,
        name: it.name || 'Unnamed Medicine',
        generic_name: it.generic_name || '',
        sku: it.sku || '—',
        batch_number: it.batch_number || '—',
        category: it.category || 'General',
        unit: it.unit || 'units',
        unit_price: Number(it.unit_price ?? 0),
        stock_quantity: Number(it.stock_quantity ?? 0),
        reorder_level: Number(it.reorder_level ?? 0),
        expiry_date: it.expiry_date || '—',
        status: it.status || 'In Stock',
      }));
    }
    if (Array.isArray(medicines) && medicines.length > 0) {
      return medicines.map((m: any, idx: number) => ({
        id: m.dbId ?? m.id ?? idx + 1,
        name: m.name || 'Unnamed Medicine',
        generic_name: m.genericName || m.generic_name || '',
        sku: m.sku || m.barcode || '—',
        batch_number: m.batchNumber || m.batch_number || '—',
        category: m.category || 'General',
        unit: m.unit || 'units',
        unit_price: Number(m.price ?? m.unit_price ?? 0),
        stock_quantity: Number(m.quantity ?? m.stock_quantity ?? 0),
        reorder_level: Number(m.reorderLevel ?? m.reorder_level ?? 0),
        expiry_date: m.expiryDate || m.expiry_date || '—',
        status: m.status || 'In Stock',
      }));
    }
    return [];
  }, [inventoryApiData, medicines]);

  // Category Analytics from Backend APIs (PharmacyInventoryResponse.items > category_breakdown > Live Medicines)
  const sortedCategories = useMemo(() => {
    if (inventoryApiData?.category_breakdown && Array.isArray(inventoryApiData.category_breakdown) && inventoryApiData.category_breakdown.length > 0) {
      return [...inventoryApiData.category_breakdown]
        .map((c: any) => ({
          name: c.name || c.category || 'General',
          quantity: Number(c.value ?? c.quantity ?? c.stock_quantity ?? c.count ?? 0),
          count: Number(c.count ?? c.medicine_count ?? 1),
        }))
        .sort((a, b) => b.quantity - a.quantity);
    }

    const sourceItems = inventoryItemsRows.length > 0 ? inventoryItemsRows : medicines;
    if (sourceItems.length === 0) {
      return [];
    }

    const catMap = new Map<string, { name: string; quantity: number; count: number }>();
    sourceItems.forEach((m: any) => {
      const cat = String(m.category || 'General').trim() || 'General';
      const existing = catMap.get(cat) || { name: cat, quantity: 0, count: 0 };
      existing.quantity += Number(m.stock_quantity ?? m.quantity ?? 0);
      existing.count += 1;
      catMap.set(cat, existing);
    });

    return Array.from(catMap.values()).sort((a, b) => b.quantity - a.quantity);
  }, [inventoryApiData, inventoryItemsRows, medicines]);

  // Color palette for category elements
  const categoryPalette = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#ec4899', '#3b82f6', '#14b8a6', '#f97316', '#a855f7'];

  // Category Bar Chart Data (Sorted descending by stock volume)
  const categoryBarData = useMemo(() => {
    if (sortedCategories.length === 0) return [];
    const limit = categoryLimit === '8' ? 8 : categoryLimit === '15' ? 15 : sortedCategories.length;
    return sortedCategories.slice(0, limit).map((cat, idx) => ({
      name: cat.name,
      quantity: cat.quantity,
      count: cat.count,
      color: categoryPalette[idx % categoryPalette.length],
    }));
  }, [sortedCategories, categoryLimit]);

  // Category Pie / Donut Chart Data (Top 6 + Grouped "Others" so slices NEVER overlap)
  const categoryPieData = useMemo(() => {
    if (sortedCategories.length === 0) return [];
    if (sortedCategories.length <= 6) {
      return sortedCategories.map((c, idx) => ({
        name: c.name,
        value: c.quantity,
        color: categoryPalette[idx % categoryPalette.length],
      }));
    }
    const top6 = sortedCategories.slice(0, 5);
    const others = sortedCategories.slice(5);
    const othersQty = others.reduce((sum, c) => sum + c.quantity, 0);

    return [
      ...top6.map((c, idx) => ({
        name: c.name,
        value: c.quantity,
        color: categoryPalette[idx % categoryPalette.length],
      })),
      {
        name: `Others (${others.length} categories)`,
        value: othersQty,
        color: '#94a3b8',
      },
    ];
  }, [sortedCategories]);

  // Category Breakdown for the Table
  const liveCategoryReport = useMemo(() => {
    return sortedCategories.map((c, idx) => ({
      name: c.name,
      value: c.quantity,
      count: c.count,
      color: categoryPalette[idx % categoryPalette.length],
    }));
  }, [sortedCategories]);

  const resolvedLowStockCount = useMemo(() => {
    const apiInventoryLowStock = toFiniteNumber(
      inventoryApiData?.low_stock_medicines ??
        inventoryApiData?.lowStockMedicines ??
        inventoryApiData?.low_stock_count
    );
    if (apiInventoryLowStock !== null && apiInventoryLowStock >= 0) {
      return apiInventoryLowStock;
    }
    return resolveBackendLowStockCount({
      lowStockApiTotal: lowStockApiSynced ? contextLowStockCount : null,
      contextLowStockCount,
      contextLowStockSynced: lowStockApiSynced,
      dashboardSummary: inventoryApiData,
      inventoryOverview,
      lowStockAlerts,
      medicines,
      isApiMode: ApiModule.hasApiAccessToken(),
    });
  }, [
    lowStockApiSynced,
    contextLowStockCount,
    inventoryApiData,
    inventoryOverview,
    lowStockAlerts,
    medicines,
  ]);

  // Inventory Status Distribution (Swagger PharmacyInventoryResponse > Items > Medicines)
  const liveInventoryReport = useMemo(() => {
    if (inventoryApiData?.status_distribution && Array.isArray(inventoryApiData.status_distribution) && inventoryApiData.status_distribution.length > 0) {
      return inventoryApiData.status_distribution;
    }
    if (inventoryApiData && inventoryApiData.total_medicines !== undefined) {
      return [
        { name: 'Active', count: Number(inventoryApiData.active_medicines ?? 0) },
        { name: 'Low Stock', count: resolvedLowStockCount },
        { name: 'Out of Stock', count: Number(inventoryApiData.out_of_stock_medicines ?? 0) },
        { name: 'Inactive', count: Number(inventoryApiData.inactive_medicines ?? 0) },
      ];
    }
    if (inventoryItemsRows.length > 0) {
      const counts: Record<string, number> = {};
      inventoryItemsRows.forEach((m: any) => {
        const raw = String(m.status || '').trim();
        let label = 'In Stock';
        const low = raw.toLowerCase();
        if (low === 'out_of_stock' || low === 'out of stock' || m.stock_quantity <= 0) label = 'Out of Stock';
        else if (low === 'low_stock' || low === 'low stock' || (m.reorder_level > 0 && m.stock_quantity <= m.reorder_level)) label = 'Low Stock';
        else if (low === 'inactive') label = 'Inactive';
        else if (low === 'expired') label = 'Expired';
        else if (low === 'expiring_soon' || low === 'expiring soon') label = 'Expiring Soon';
        else if (raw && low !== 'active' && low !== 'in_stock') label = raw;
        counts[label] = (counts[label] || 0) + 1;
      });
      return Object.entries(counts).map(([name, count]) => ({ name, count }));
    }
    if (medicines.length === 0) return [];
    const counts: Record<string, number> = {
      'In Stock': 0,
      'Low Stock': 0,
      'Out of Stock': 0,
      'Expiring Soon': 0,
      'Expired': 0,
    };
    medicines.forEach((m: any) => {
      const st = m.status || 'In Stock';
      counts[st] = (counts[st] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [inventoryApiData, inventoryItemsRows, medicines, resolvedLowStockCount]);

  // Inventory Stock Metrics (API > Calculated)
  const inventoryCounts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let expiringSoon = 0;
    let expired = 0;
    let totalItems = medicines.length;
    let totalQty = medicines.reduce((sum: number, m: any) => sum + Number(m.quantity || 0), 0);

    medicines.forEach((m: any) => {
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
      lowStockMedicines: resolvedLowStockCount,
      outOfStockMedicines: Number(inventoryApiData?.out_of_stock_medicines ?? inventoryApiData?.outOfStockMedicines ?? inventoryApiData?.out_of_stock_count ?? outOfStock),
      totalStockQuantity: Number(inventoryApiData?.total_stock_quantity ?? inventoryApiData?.totalStockQuantity ?? totalQty),
      expiringSoon: Number(inventoryApiData?.expiring_soon_count ?? inventoryApiData?.expiring_soon ?? (expiryAlertsList && expiryAlertsList.length > 0 ? expiryAlertsList.length : expiringSoon)),
      expired: Number(inventoryApiData?.expired_count ?? inventoryApiData?.expired ?? expired),
    };
  }, [inventoryApiData, medicines, resolvedLowStockCount, expiryAlertsList]);

  // Expiry Pipeline & Expiration Risk (Swagger PharmacyExpiryResponse.items > Alerts > Medicines)
  const liveExpiryRows = useMemo(() => {
    const computeDaysUntil = (dateStr?: string | null): number | null => {
      if (!dateStr) return null;
      const t = new Date(dateStr).getTime();
      if (isNaN(t)) return null;
      return Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24));
    };

    const findMatchingMedicine = (item: any) => {
      const idStr = String(item.medicine_id ?? item.id ?? '');
      const skuStr = String(item.sku ?? '').toLowerCase();
      const nameStr = String(item.name ?? '').toLowerCase();
      const fromInv = inventoryItemsRows.find(
        (m: any) =>
          (idStr && String(m.id) === idStr) ||
          (skuStr && String(m.sku || '').toLowerCase() === skuStr) ||
          (nameStr && String(m.name || '').toLowerCase() === nameStr)
      );
      if (fromInv) return { ...fromInv, price: fromInv.unit_price, quantity: fromInv.stock_quantity, batchNumber: fromInv.batch_number, expiryDate: fromInv.expiry_date };
      return medicines.find(
        (m: any) =>
          (idStr && (String(m.id) === idStr || String((m as any).dbId) === idStr)) ||
          (nameStr && String(m.name || '').toLowerCase() === nameStr)
      );
    };

    const normalizeExpiryItem = (item: any, idx: number) => {
      const matchedMed = findMatchingMedicine(item);
      const expDate = item.expiry_date || item.expiryDate || matchedMed?.expiryDate || '—';
      const daysLeft =
        item.days_until_expiry !== undefined && item.days_until_expiry !== null
          ? Number(item.days_until_expiry)
          : computeDaysUntil(expDate !== '—' ? expDate : null);

      let derivedStatus = 'Expiring Soon';
      if (daysLeft !== null) {
        if (daysLeft <= 0) derivedStatus = 'Expired';
        else if (daysLeft <= 30) derivedStatus = 'Expiring Soon';
        else if (daysLeft <= 60) derivedStatus = 'Expiring (<60d)';
        else derivedStatus = 'Expiring (<90d)';
      }

      const rawStatus = String(item.status || '').trim();
      const normalizedStatus =
        rawStatus.toLowerCase() === 'expired'
          ? 'Expired'
          : rawStatus.toLowerCase() === 'expiring_soon' || rawStatus.toLowerCase() === 'expiring soon'
            ? 'Expiring Soon'
            : rawStatus || derivedStatus;

      return {
        id: item.id || item.medicine_id || matchedMed?.id || `EXP-${item.sku || idx}`,
        medicine_id: item.medicine_id || item.id || matchedMed?.dbId || matchedMed?.id,
        name: item.name || item.medicine_name || matchedMed?.name || `Medicine #${idx + 1}`,
        generic_name: item.generic_name || matchedMed?.generic_name || '',
        category: item.category || matchedMed?.category || '',
        unit: item.unit || matchedMed?.unit || 'units',
        sku: item.sku || matchedMed?.sku || matchedMed?.barcode || '—',
        batchNumber: item.batch_number || item.batchNumber || matchedMed?.batchNumber || '—',
        expiryDate: expDate,
        quantity: Number(item.stock_quantity ?? item.quantity ?? matchedMed?.quantity ?? 0),
        price: Number(item.unit_price ?? item.price ?? matchedMed?.price ?? 0),
        days_until_expiry: daysLeft,
        status: normalizedStatus,
      };
    };

    let combinedItems: any[] = [];

    // 1. Primary source: Swagger GET /api/v1/reports/pharmacy/expiry -> PharmacyExpiryResponse.items
    if (expiryApiData && Array.isArray(expiryApiData.items)) {
      combinedItems = expiryApiData.items.map(normalizeExpiryItem);
    } else if (Array.isArray(expiryApiData?.expired_items) && expiryApiData.expired_items.length > 0) {
      combinedItems = expiryApiData.expired_items.map(normalizeExpiryItem);
    } else if (Array.isArray(expiryAlertsList) && expiryAlertsList.length > 0) {
      combinedItems = expiryAlertsList.map(normalizeExpiryItem);
    } else {
      combinedItems = medicines
        .filter((m: any) => {
          if (m.status === 'Expired' || m.status === 'Expiring Soon') return true;
          if (m.expiryDate) {
            const days = computeDaysUntil(m.expiryDate);
            return days !== null && days <= (expiryDaysFilter === 'all' ? 365 : Number(expiryDaysFilter));
          }
          return false;
        })
        .map((m: any, idx: number) =>
          normalizeExpiryItem(
            {
              id: m.id,
              medicine_id: m.dbId || m.id,
              name: m.name,
              sku: m.barcode || `MED-${m.id}`,
              batch_number: m.batchNumber || '—',
              expiry_date: m.expiryDate,
              stock_quantity: Number(m.quantity || 0),
              unit_price: Number(m.price || 0),
              status: m.status,
            },
            idx
          )
        );
    }

    return combinedItems.filter((row: any) => {
      const days = row.days_until_expiry !== null && row.days_until_expiry !== undefined ? Number(row.days_until_expiry) : null;
      const isExpired = (days !== null && days <= 0) || String(row.status || '').toLowerCase() === 'expired';

      if (expiryDaysFilter === 'expired' && !isExpired) return false;
      if (expiryDaysFilter === '30' && (days === null || days > 30 || days <= 0)) return false;
      if (expiryDaysFilter === '60' && (days === null || days > 60)) return false;
      if (expiryDaysFilter === '90' && (days === null || days > 90)) return false;
      if (expiryDaysFilter === '180' && (days === null || days > 180)) return false;

      if (expiryStatusFilter === 'expired' && !isExpired) return false;
      if (expiryStatusFilter === 'expiring_soon' && isExpired) return false;

      if (expirySearchQuery.trim()) {
        const q = expirySearchQuery.toLowerCase().trim();
        const nameMatch = String(row.name || '').toLowerCase().includes(q);
        const skuMatch = String(row.sku || '').toLowerCase().includes(q);
        const batchMatch = String(row.batchNumber || '').toLowerCase().includes(q);
        const catMatch = String(row.category || '').toLowerCase().includes(q);
        if (!nameMatch && !skuMatch && !batchMatch && !catMatch) return false;
      }

      return true;
    });
  }, [expiryApiData, expiryAlertsList, inventoryItemsRows, medicines, expiryDaysFilter, expiryStatusFilter, expirySearchQuery]);

  // Expiry Metrics Calculation
  const expiryMetrics = useMemo(() => {
    const totalMeds = Number(expiryApiData?.total_medicines ?? inventoryCounts.totalMedicines ?? medicines.length);
    const apiExpiredMeds = toFiniteNumber(expiryApiData?.expired_medicines);
    const expiredOnlyFromAlerts =
      Array.isArray(expiryAlertsList) && expiryAlertsList.length > 0
        ? expiryAlertsList.filter((item: any) => {
            const d = toFiniteNumber(item?.days_until_expiry);
            const st = String(item?.status || '').trim().toLowerCase();
            return (d !== null && d <= 0) || st === 'expired';
          }).length
        : undefined;
    const expiredMedsFromMeds = medicines.filter((m: any) => {
      if (String(m.status || '').trim().toLowerCase() === 'expired') return true;
      if (!m.expiryDate) return false;
      const t = new Date(m.expiryDate).getTime();
      return !isNaN(t) && Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24)) <= 0;
    }).length;
    const expiredMeds = Number(
      (apiExpiredMeds !== null && apiExpiredMeds >= 0 ? apiExpiredMeds : undefined) ??
        expiredOnlyFromAlerts ??
        expiredMedsFromMeds
    );
    const expiring30 = Number(
      expiryApiData?.expiring_30_days ??
      medicines.filter((m: any) => {
        if (!m.expiryDate) return false;
        const diff = Math.ceil((new Date(m.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return diff > 0 && diff <= 30;
      }).length
    );
    const expiring60 = Number(
      expiryApiData?.expiring_60_days ??
      medicines.filter((m: any) => {
        if (!m.expiryDate) return false;
        const diff = Math.ceil((new Date(m.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return diff > 30 && diff <= 60;
      }).length
    );
    const expiring90 = Number(
      expiryApiData?.expiring_90_days ??
      medicines.filter((m: any) => {
        if (!m.expiryDate) return false;
        const diff = Math.ceil((new Date(m.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        return diff > 60 && diff <= 90;
      }).length
    );

    const calculatedWastage = liveExpiryRows
      .filter((r) => (r.days_until_expiry !== null && Number(r.days_until_expiry) <= 0) || String(r.status || '').toLowerCase() === 'expired')
      .reduce((sum, r) => sum + (Number(r.price || 0) * Number(r.quantity || 0)), 0);

    const liveWastage = Number(expiryApiData?.wastage_valuation ?? expiryApiData?.wastageValuation ?? calculatedWastage);

    return {
      totalMeds,
      expiredMeds,
      expiring30,
      expiring60,
      expiring90,
      wastageLoss: liveWastage,
    };
  }, [expiryApiData, inventoryCounts.totalMedicines, expiryAlertsList, medicines, liveExpiryRows]);

  const expiryRiskChartData = useMemo(() => {
    const safeCount = Math.max(0, expiryMetrics.totalMeds - (expiryMetrics.expiredMeds + expiryMetrics.expiring30 + expiryMetrics.expiring60 + expiryMetrics.expiring90));
    return [
      { name: 'Expired', value: expiryMetrics.expiredMeds, color: '#e11d48' },
      { name: '≤ 30 Days (Critical)', value: expiryMetrics.expiring30, color: '#f97316' },
      { name: '31–60 Days', value: expiryMetrics.expiring60, color: '#eab308' },
      { name: '61–90 Days', value: expiryMetrics.expiring90, color: '#3b82f6' },
      { name: 'Safe (>90 Days)', value: safeCount, color: '#10b981' },
    ].filter((d) => d.value > 0);
  }, [expiryMetrics]);

  const expiryTimelineChartData = useMemo(() => [
    { label: 'Expired', count: expiryMetrics.expiredMeds },
    { label: '≤ 30 Days', count: expiryMetrics.expiring30 },
    { label: '31–60 Days', count: expiryMetrics.expiring60 },
    { label: '61–90 Days', count: expiryMetrics.expiring90 },
    { label: '> 90 Days', count: Math.max(0, expiryMetrics.totalMeds - (expiryMetrics.expiredMeds + expiryMetrics.expiring30 + expiryMetrics.expiring60 + expiryMetrics.expiring90)) },
  ], [expiryMetrics]);

  const formatInr = (val: number) =>
    `Rs. ${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Profit & Loss calculation (Swagger PharmacyProfitLossResponse > PO-costed COGS > Calculated)
  const dynamicSales = invoices.reduce((sum: number, inv: any) => sum + Number(inv.totalAmount || 0), 0);
  const contextPurchasesTotal = useMemo(() => {
    return (purchases || []).reduce((sum: number, po: any) => {
      const status = String(po?.deliveryStatus || po?.status || '').toLowerCase();
      if (status.includes('cancel') || status.includes('reject')) return sum;
      return sum + Number(po?.totalAmount || 0);
    }, 0);
  }, [purchases]);

  const totalSalesVal =
    toFiniteNumber(profitLossApiData?.total_sales ?? profitLossApiData?.totalSales) ??
    toFiniteNumber(activeReport.total_sales) ??
    dynamicSales;
  const totalCostVal =
    toFiniteNumber(
      profitLossApiData?.total_cost ??
        profitLossApiData?.totalCost ??
        profitLossApiData?.procurement_purchases ??
        profitLossApiData?.procurementPurchases
    ) ?? round2(contextPurchasesTotal);
  const procurementPurchasesVal =
    toFiniteNumber(profitLossApiData?.procurement_purchases ?? profitLossApiData?.procurementPurchases) ?? totalCostVal;
  const netFlowVal =
    toFiniteNumber(profitLossApiData?.net_flow ?? profitLossApiData?.netFlow) ??
    round2(totalSalesVal - procurementPurchasesVal);
  const apiCostedSalesVal =
    toFiniteNumber(profitLossApiData?.costed_sales ?? profitLossApiData?.costedSales) ?? 0;
  const apiUncostedSalesVal =
    toFiniteNumber(profitLossApiData?.uncosted_sales ?? profitLossApiData?.uncostedSales) ??
    Math.max(0, round2(totalSalesVal - apiCostedSalesVal));
  const apiCogsVal = toFiniteNumber(profitLossApiData?.cogs ?? profitLossApiData?.COGS);
  const apiGrossProfitVal = toFiniteNumber(profitLossApiData?.gross_profit ?? profitLossApiData?.grossProfit);
  const apiNetProfitVal = toFiniteNumber(profitLossApiData?.net_profit ?? profitLossApiData?.netProfit);
  const toPercentNumber = (val: any): number | null => {
    if (typeof val === 'string') {
      const cleaned = val.trim().replace(/%$/, '').trim();
      return toFiniteNumber(cleaned);
    }
    return toFiniteNumber(val);
  };
  const apiGrossMarginVal = toPercentNumber(
    profitLossApiData?.gross_margin_percentage ??
      profitLossApiData?.grossMarginPercentage ??
      profitLossApiData?.gross_margin ??
      profitLossApiData?.grossMargin ??
      profitLossApiData?.net_margin_percentage ??
      profitLossApiData?.netMarginPercentage
  );
  const plInvoiceCount =
    toFiniteNumber(profitLossApiData?.invoice_count ?? profitLossApiData?.invoiceCount) ??
    toFiniteNumber(activeReport.invoice_count) ??
    0;
  const plMedicineCount =
    toFiniteNumber(profitLossApiData?.medicine_count ?? profitLossApiData?.medicineCount) ??
    toFiniteNumber(inventoryCounts.activeMedicines) ??
    0;
  const liveWastageVal = expiryMetrics.wastageLoss;

  // Estimate COGS from purchase orders only when backend returns cogs: null and gross_profit: null
  const estimatedCogsResult = useMemo(() => {
    if (apiCogsVal !== null || apiGrossProfitVal !== null) {
      return { cogs: 0, costedSales: 0, matchedCount: 0 };
    }
    const soldMeds = Array.isArray(activeReport.top_medicines) ? activeReport.top_medicines : [];
    const poList = Array.isArray(purchases) ? purchases : [];
    if (soldMeds.length === 0 || poList.length === 0) {
      return { cogs: 0, costedSales: 0, matchedCount: 0 };
    }

    const deliveredOrReceived = poList.filter((po: any) => {
      const st = String(po?.deliveryStatus || po?.status || '').toLowerCase();
      return st.includes('deliver') || st.includes('receiv');
    });
    const nonCancelled = poList.filter((po: any) => {
      const st = String(po?.deliveryStatus || po?.status || '').toLowerCase();
      return !st.includes('cancel') && !st.includes('reject');
    });
    const sourcePOs = deliveredOrReceived.length > 0 ? deliveredOrReceived : nonCancelled;

    const byId = new Map<string, { totalCost: number; totalQty: number }>();
    const byName = new Map<string, { totalCost: number; totalQty: number }>();

    sourcePOs.forEach((po: any) => {
      const itemsArr = Array.isArray(po?.items) ? po.items : [];
      itemsArr.forEach((it: any) => {
        const price = toFiniteNumber(it?.price ?? it?.unit_price ?? it?.unitPrice);
        const qty = toFiniteNumber(it?.quantity ?? it?.qty) ?? 1;
        if (price === null || price <= 0 || qty <= 0) return;

        const medId = String(it?.medicineId ?? it?.medicine_id ?? '').trim();
        if (medId) {
          const prev = byId.get(medId) || { totalCost: 0, totalQty: 0 };
          byId.set(medId, { totalCost: prev.totalCost + price * qty, totalQty: prev.totalQty + qty });
        }
        const medName = String(it?.medicineName ?? it?.medicine_name ?? it?.name ?? '').trim().toLowerCase();
        if (medName) {
          const prev = byName.get(medName) || { totalCost: 0, totalQty: 0 };
          byName.set(medName, { totalCost: prev.totalCost + price * qty, totalQty: prev.totalQty + qty });
        }
      });
    });

    let estCogs = 0;
    let estCostedSales = 0;
    let matchedCount = 0;

    soldMeds.forEach((sold: any) => {
      const soldQty = toFiniteNumber(sold?.quantity_sold ?? sold?.quantity) ?? 0;
      const soldRev = toFiniteNumber(sold?.total_revenue ?? sold?.revenue) ?? 0;
      if (soldQty <= 0 && soldRev <= 0) return;

      const sId = String(sold?.medicine_id ?? sold?.id ?? '').trim();
      const sName = String(sold?.medicine_name ?? sold?.name ?? '').trim().toLowerCase();
      const costEntry = (sId ? byId.get(sId) : undefined) || (sName ? byName.get(sName) : undefined);
      if (costEntry && costEntry.totalQty > 0) {
        const avgUnitCost = costEntry.totalCost / costEntry.totalQty;
        estCogs += avgUnitCost * soldQty;
        estCostedSales += soldRev;
        matchedCount += 1;
      }
    });

    return {
      cogs: round2(estCogs),
      costedSales: round2(estCostedSales),
      matchedCount,
    };
  }, [apiCogsVal, apiGrossProfitVal, activeReport.top_medicines, purchases]);

  const cogsSource: 'api' | 'estimated_po' | 'none' =
    apiCogsVal !== null ? 'api' : estimatedCogsResult.matchedCount > 0 ? 'estimated_po' : 'none';
  const cogsVal: number | null =
    apiCogsVal !== null ? apiCogsVal : cogsSource === 'estimated_po' ? estimatedCogsResult.cogs : null;

  const hasApiCostedBreakdown = apiCogsVal !== null || apiGrossProfitVal !== null || apiCostedSalesVal > 0;
  const costedSalesVal = hasApiCostedBreakdown
    ? apiCostedSalesVal
    : cogsSource === 'estimated_po'
    ? estimatedCogsResult.costedSales
    : apiCostedSalesVal;
  const uncostedSalesVal = hasApiCostedBreakdown
    ? apiUncostedSalesVal
    : Math.max(0, round2(totalSalesVal - costedSalesVal));

  let grossProfitSource: 'api' | 'computed_cogs' | 'estimated_po' | 'api_net' | 'net_flow' = 'net_flow';
  let netProfit: number = round2(netFlowVal);

  if (apiGrossProfitVal !== null) {
    grossProfitSource = 'api';
    netProfit = apiGrossProfitVal;
  } else if (apiCogsVal !== null) {
    grossProfitSource = 'computed_cogs';
    netProfit = round2(apiCostedSalesVal - apiCogsVal);
  } else if (cogsSource === 'estimated_po') {
    grossProfitSource = 'estimated_po';
    netProfit = round2(estimatedCogsResult.costedSales - estimatedCogsResult.cogs);
  } else if (apiNetProfitVal !== null) {
    grossProfitSource = 'api_net';
    netProfit = apiNetProfitVal;
  }

  const grossProfitHint =
    grossProfitSource === 'api' || grossProfitSource === 'computed_cogs'
      ? 'Costed Sales minus COGS'
      : grossProfitSource === 'estimated_po'
      ? 'Estimated from purchase unit costs'
      : 'Sales minus procurement cost (COGS untracked)';

  let grossMarginSource: 'api' | 'costed' | 'estimated_po' | 'net_flow' | 'zero' = 'zero';
  let grossMarginVal = 0;

  if (apiGrossMarginVal !== null) {
    grossMarginSource = 'api';
    grossMarginVal = round2(apiGrossMarginVal);
  } else if (['api', 'computed_cogs', 'estimated_po'].includes(grossProfitSource) && costedSalesVal > 0) {
    grossMarginSource = grossProfitSource === 'estimated_po' ? 'estimated_po' : 'costed';
    grossMarginVal = round2((netProfit / costedSalesVal) * 100);
  } else if (totalSalesVal > 0) {
    grossMarginSource = 'net_flow';
    grossMarginVal = round2((netProfit / totalSalesVal) * 100);
  }

  const grossMarginHint =
    grossMarginSource === 'api' || grossMarginSource === 'costed'
      ? cogsVal !== null
        ? `COGS: ${formatInr(cogsVal)}`
        : 'Reported from tracked COGS'
      : grossMarginSource === 'estimated_po'
      ? `Estimated from PO costs (COGS: ${formatInr(cogsVal ?? 0)})`
      : grossMarginSource === 'net_flow'
      ? 'Estimated from Sales & Purchases'
      : 'No sales recorded for period';

  const netMarginStr = `${grossMarginVal.toFixed(2)}%`;

  // Profit & Loss Bar Chart Data (Sales, Costed/Uncosted, COGS, Purchases, Net Flow & Gross Profit)
  const profitLossBarData = useMemo(() => {
    if (
      totalSalesVal === 0 &&
      procurementPurchasesVal === 0 &&
      costedSalesVal === 0 &&
      uncostedSalesVal === 0 &&
      netFlowVal === 0 &&
      netProfit === 0
    ) {
      return [];
    }
    return [
      { label: 'Total Sales', amount: totalSalesVal, color: '#6366f1' },
      { label: 'Costed Sales', amount: costedSalesVal, color: '#3b82f6' },
      { label: 'Uncosted Sales', amount: uncostedSalesVal, color: '#06b6d4' },
      { label: 'COGS', amount: Number(cogsVal ?? 0), color: '#f97316' },
      { label: 'Purchases', amount: procurementPurchasesVal, color: '#f59e0b' },
      { label: 'Net Flow', amount: netFlowVal, color: netFlowVal >= 0 ? '#10b981' : '#ef4444' },
      { label: 'Gross Profit', amount: netProfit, color: netProfit >= 0 ? '#14b8a6' : '#f43f5e' },
    ];
  }, [totalSalesVal, costedSalesVal, uncostedSalesVal, cogsVal, procurementPurchasesVal, netFlowVal, netProfit]);

  // Profit & Loss Pie / Donut Chart Data (Revenue & Cost Split)
  const profitLossPieData = useMemo(() => {
    if (totalSalesVal === 0 && procurementPurchasesVal === 0 && costedSalesVal === 0 && uncostedSalesVal === 0) {
      return [];
    }
    const items = [
      { name: 'Costed Sales', value: Math.max(0, Math.round(costedSalesVal * 100) / 100), color: '#3b82f6' },
      { name: 'Uncosted Sales', value: Math.max(0, Math.round(uncostedSalesVal * 100) / 100), color: '#06b6d4' },
      { name: 'COGS', value: Math.max(0, Math.round(Number(cogsVal ?? 0) * 100) / 100), color: '#f97316' },
      { name: 'Procurement Purchases', value: Math.max(0, Math.round(procurementPurchasesVal * 100) / 100), color: '#f59e0b' },
      { name: 'Gross Profit', value: Math.max(0, Math.round(netProfit * 100) / 100), color: '#10b981' },
    ];
    return items.filter((it) => it.value > 0);
  }, [totalSalesVal, costedSalesVal, uncostedSalesVal, cogsVal, procurementPurchasesVal, netProfit]);

  const reportTabs = [
    { key: 'sales', label: t('pharmacyReports.tabs.sales', 'Sales Report'), icon: TrendingUp },
    { key: 'inventory', label: t('pharmacyReports.tabs.inventory', 'Inventory Report'), icon: Package },
    { key: 'expiry', label: t('pharmacyReports.tabs.expiry', 'Expiry Report'), icon: Clock },
    { key: 'profit_loss', label: t('pharmacyReports.tabs.profitLoss', 'Profit & Loss Report'), icon: DollarSign },
  ];

  const handleDownloadReport = async (overrideFormat?: 'pdf' | 'excel') => {
    const activeFormat = overrideFormat || downloadFormat;
    setDownloading(true);
    try {
      const params: Record<string, any> = {
        format: activeFormat === 'excel' ? 'csv' : activeFormat,
        download: true,
      };
      if (selectedPeriod) params.period = selectedPeriod;
      if (startDate && startDate.trim()) params.start_date = startDate.trim();
      if (endDate && endDate.trim()) params.end_date = endDate.trim();

      let freshData: any = null;
      try {
        const downloadMap: Record<string, { fn: (p: any) => Promise<any>; label: string }> = {
          sales: { fn: downloadPharmacySalesReportApi, label: 'Sales' },
          inventory: { fn: downloadPharmacyInventoryReportApi, label: 'Inventory' },
          expiry: { fn: downloadPharmacyExpiryReportApi, label: 'Expiry' },
          profit_loss: { fn: downloadPharmacyProfitLossReportApi, label: 'Profit_Loss' },
        };
        const target = downloadMap[selectedReportType];
        if (target) {
          const blobData = await target.fn(params);
          if (blobData instanceof Blob || (blobData && blobData.size > 0 && typeof blobData.arrayBuffer === 'function')) {
            if (blobData.type && blobData.type.includes('application/json')) {
              const text = await blobData.text();
              try { freshData = JSON.parse(text)?.data || JSON.parse(text); } catch { }
            } else {
              const fileURL = URL.createObjectURL(blobData);
              const a = document.createElement('a');
              a.href = fileURL;
              const ext = activeFormat === 'excel' ? 'csv' : 'pdf';
              a.download = `Pharmacy_${target.label}_Report_${new Date().toISOString().slice(0, 10)}.${ext}`;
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
        }
      } catch (err) {
        console.warn('API call for report export fallback:', err);
      }

      const todayStr = new Date().toLocaleDateString();
      const dateRangeStr = `${startDate || 'All Time'} to ${endDate || 'All Time'}`;

      if (activeFormat === 'pdf') {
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

        if (selectedReportType === 'sales') {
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

        if (selectedReportType === 'inventory') {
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

        if (selectedReportType === 'expiry') {
          htmlContent += `
            <h2 style="color:#e11d48; border-bottom:2px solid #e2e8f0; padding-bottom:6px; margin-top:24px;">Pharmacy Expiry Intelligence & Risk Pipeline</h2>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:12px; margin-bottom:18px;">
              <div style="background:#fff1f2; padding:10px; border-radius:8px; border:1px solid #fecdd3;">
                <p style="margin:0; font-size:11px; color:#be123c; font-weight:bold; text-transform:uppercase;">Expired Stock Count</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#881337;">${expiryMetrics.expiredMeds} items</h3>
              </div>
              <div style="background:#fff7ed; padding:10px; border-radius:8px; border:1px solid #fed7aa;">
                <p style="margin:0; font-size:11px; color:#c2410c; font-weight:bold; text-transform:uppercase;">Expiring within 30 Days</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#7c2d12;">${expiryMetrics.expiring30} items</h3>
              </div>
              <div style="background:#fefce8; padding:10px; border-radius:8px; border:1px solid #fef08a;">
                <p style="margin:0; font-size:11px; color:#a16207; font-weight:bold; text-transform:uppercase;">Expiring 31-60 Days</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#713f12;">${expiryMetrics.expiring60} items</h3>
              </div>
              <div style="background:#eff6ff; padding:10px; border-radius:8px; border:1px solid #bfdbfe;">
                <p style="margin:0; font-size:11px; color:#1d4ed8; font-weight:bold; text-transform:uppercase;">Expiring 61-90 Days</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#1e3a8a;">${expiryMetrics.expiring90} items</h3>
              </div>
              <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #cbd5e1;">
                <p style="margin:0; font-size:11px; color:#475569; font-weight:bold; text-transform:uppercase;">Total Registered Medicines</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#0f172a;">${expiryMetrics.totalMeds} items</h3>
              </div>
              <div style="background:#fdf2f8; padding:10px; border-radius:8px; border:1px solid #fbcfe8;">
                <p style="margin:0; font-size:11px; color:#be185d; font-weight:bold; text-transform:uppercase;">Wastage Loss Valuation</p>
                <h3 style="margin:4px 0 0 0; font-size:18px; color:#831843;">Rs. ${expiryMetrics.wastageLoss.toLocaleString()}</h3>
              </div>
            </div>

            <h3 style="color:#0f172a; margin-bottom:8px;">Filtered Expiry Risk Item Details (${liveExpiryRows.length} items logged)</h3>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px; font-size:12px;">
              <thead>
                <tr style="background:#f1f5f9; text-align:left;">
                  <th style="border:1px solid #cbd5e1; padding:8px;">Medicine Name</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">SKU / Batch</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">Expiry Date</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">Days Left</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">Quantity</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">Est. Wastage</th>
                  <th style="border:1px solid #cbd5e1; padding:8px;">Urgency Status</th>
                </tr>
              </thead>
              <tbody>
                ${liveExpiryRows.map((m: any) => {
            const days = m.days_until_expiry !== undefined ? m.days_until_expiry : '-';
            const isExp = days !== '-' && Number(days) <= 0;
            const isCrit = days !== '-' && Number(days) > 0 && Number(days) <= 30;
            const rowBg = isExp ? '#fff1f2' : (isCrit ? '#fff7ed' : '#ffffff');
            const lossVal = (Number(m.price || 15) * Number(m.quantity || 1)).toLocaleString();
            return `
                    <tr style="background:${rowBg};">
                      <td style="border:1px solid #cbd5e1; padding:8px; font-weight:bold;">${m.name || m.medicine_name || `Item #${m.id || ''}`}</td>
                      <td style="border:1px solid #cbd5e1; padding:8px; font-family:monospace;">${m.sku || m.batchNumber || m.batch_number || '—'}</td>
                      <td style="border:1px solid #cbd5e1; padding:8px; font-family:monospace;">${m.expiryDate || '—'}</td>
                      <td style="border:1px solid #cbd5e1; padding:8px; font-weight:bold; color:${isExp ? '#e11d48' : (isCrit ? '#c2410c' : '#0f172a')};">
                        ${days <= 0 ? 'Expired' : `${days} days`}
                      </td>
                      <td style="border:1px solid #cbd5e1; padding:8px; font-family:monospace;">${m.quantity ?? 0} units</td>
                      <td style="border:1px solid #cbd5e1; padding:8px; font-family:monospace;">Rs. ${lossVal}</td>
                      <td style="border:1px solid #cbd5e1; padding:8px;">${m.status || (isExp ? 'Expired' : 'Expiring Soon')}</td>
                    </tr>
                  `;
          }).join('')}
              </tbody>
            </table>
          `;
        }

        if (selectedReportType === 'profit_loss') {
          htmlContent += `
            <h2 style="color:#4338ca; border-bottom:2px solid #e2e8f0; padding-bottom:6px;">Profit & Loss Intelligence</h2>
            <table style="width:100%; border-collapse:collapse; margin-bottom:20px;">
              <tr style="background:#f1f5f9;">
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Metric</th>
                <th style="border:1px solid #cbd5e1; padding:8px; text-align:left;">Value</th>
              </tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Total Sales Revenue</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(totalSalesVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Procurement Purchases / Total Cost</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(procurementPurchasesVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Net Cash Flow</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(netFlowVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Costed Sales Revenue</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(costedSalesVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Uncosted Sales Revenue</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(uncostedSalesVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Cost of Goods Sold (COGS)</td><td style="border:1px solid #cbd5e1; padding:8px;">${cogsVal !== null ? formatInr(cogsVal) : 'N/A'}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Gross Profit</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(netProfit)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Gross Margin %</td><td style="border:1px solid #cbd5e1; padding:8px;">${netMarginStr}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Wastage Loss</td><td style="border:1px solid #cbd5e1; padding:8px;">${formatInr(liveWastageVal)}</td></tr>
              <tr><td style="border:1px solid #cbd5e1; padding:8px;">Invoices / Medicines</td><td style="border:1px solid #cbd5e1; padding:8px;">${plInvoiceCount} Invoices / ${plMedicineCount} Medicines</td></tr>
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
      } else if (activeFormat === 'excel') {
        let excelTables = '';

        if (selectedReportType === 'sales') {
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

        if (selectedReportType === 'inventory') {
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

        if (selectedReportType === 'expiry') {
          excelTables += `
            <h3>Pharmacy Expiry Summary Metrics</h3>
            <table border="1">
              <tr style="background-color:#fee2e2; font-weight:bold;">
                <th>Total Registered Medicines</th>
                <th>Expired Medicines</th>
                <th>Expiring in ≤30 Days</th>
                <th>Expiring in 31-60 Days</th>
                <th>Expiring in 61-90 Days</th>
                <th>Wastage Loss Valuation (Rs)</th>
              </tr>
              <tr>
                <td>${expiryMetrics.totalMeds}</td>
                <td>${expiryMetrics.expiredMeds}</td>
                <td>${expiryMetrics.expiring30}</td>
                <td>${expiryMetrics.expiring60}</td>
                <td>${expiryMetrics.expiring90}</td>
                <td>Rs. ${expiryMetrics.wastageLoss.toLocaleString()}</td>
              </tr>
            </table>
            <br/>
            <h4>Filtered Expiry Risk Pipeline Items (${liveExpiryRows.length} Items)</h4>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Medicine ID</th>
                <th>Medicine Name</th>
                <th>SKU / Code</th>
                <th>Batch Number</th>
                <th>Expiry Date</th>
                <th>Days Left</th>
                <th>Stock Quantity</th>
                <th>Unit Cost (Rs)</th>
                <th>Wastage Loss (Rs)</th>
                <th>Urgency Status</th>
              </tr>
              ${liveExpiryRows.map((m: any) => `
                <tr>
                  <td>${m.medicine_id || m.id}</td>
                  <td>${m.name || m.medicine_name || `Item #${m.id || ''}`}</td>
                  <td>${m.sku || '—'}</td>
                  <td>${m.batchNumber || m.batch_number || '—'}</td>
                  <td>${m.expiryDate || '—'}</td>
                  <td>${m.days_until_expiry !== undefined ? m.days_until_expiry : '—'}</td>
                  <td>${m.quantity ?? 0}</td>
                  <td>${Number(m.price || 15).toFixed(2)}</td>
                  <td>${(Number(m.price || 15) * Number(m.quantity || 1)).toFixed(2)}</td>
                  <td>${m.status || (Number(m.days_until_expiry ?? 0) <= 0 ? 'Expired' : 'Expiring Soon')}</td>
                </tr>
              `).join('')}
            </table>
            <br/>
          `;
        }

        if (selectedReportType === 'profit_loss') {
          excelTables += `
            <h3>Profit & Loss Report</h3>
            <table border="1">
              <tr style="background-color:#f1f5f9; font-weight:bold;">
                <th>Total Sales Revenue</th>
                <th>Procurement Purchases</th>
                <th>Net Cash Flow</th>
                <th>Costed Sales</th>
                <th>Uncosted Sales</th>
                <th>COGS</th>
                <th>Gross Profit</th>
                <th>Gross Margin</th>
              </tr>
              <tr>
                <td>${formatInr(totalSalesVal)}</td>
                <td>${formatInr(procurementPurchasesVal)}</td>
                <td>${formatInr(netFlowVal)}</td>
                <td>${formatInr(costedSalesVal)}</td>
                <td>${formatInr(uncostedSalesVal)}</td>
                <td>${cogsVal !== null ? formatInr(cogsVal) : 'N/A'}</td>
                <td>${formatInr(netProfit)}</td>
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

        if (selectedReportType === 'sales') {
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

        if (selectedReportType === 'inventory') {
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

        if (selectedReportType === 'expiry') {
          csvLines.push('=== PHARMACY EXPIRY REPORT ===');
          csvLines.push(`Total Registered Medicines,${expiryMetrics.totalMeds}`);
          csvLines.push(`Expired Medicines,${expiryMetrics.expiredMeds}`);
          csvLines.push(`Expiring in 30 Days,${expiryMetrics.expiring30}`);
          csvLines.push(`Expiring in 60 Days,${expiryMetrics.expiring60}`);
          csvLines.push(`Expiring in 90 Days,${expiryMetrics.expiring90}`);
          csvLines.push(`Total Wastage Valuation Loss (Rs),${expiryMetrics.wastageLoss}`);
          csvLines.push('');
          csvLines.push('Medicine ID,Medicine Name,SKU / Code,Batch Number,Expiry Date,Days Until Expiry,Stock Quantity,Unit Cost (Rs),Wastage Loss (Rs),Urgency Status');
          liveExpiryRows.forEach((m: any) => {
            const name = m.name || m.medicine_name || `Item #${m.id || ''}`;
            const sku = m.sku || '';
            const batch = m.batchNumber || m.batch_number || '';
            const expDate = m.expiryDate || '';
            const daysLeft = m.days_until_expiry !== undefined ? m.days_until_expiry : '';
            const qty = m.quantity ?? 0;
            const price = Number(m.price || 15);
            const wastage = (price * Number(qty)).toFixed(2);
            const st = m.status || (Number(daysLeft) <= 0 ? 'Expired' : 'Expiring Soon');
            csvLines.push(`"${m.medicine_id || m.id}","${name}","${sku}","${batch}","${expDate}",${daysLeft},${qty},${price},${wastage},"${st}"`);
          });
          csvLines.push('');
        }

        if (selectedReportType === 'profit_loss') {
          csvLines.push('=== PHARMACY PROFIT & LOSS REPORT ===');
          csvLines.push(`Total Sales Revenue (Rs),${totalSalesVal}`);
          csvLines.push(`Total Cost (Rs),${totalCostVal}`);
          csvLines.push(`Procurement Purchases (Rs),${procurementPurchasesVal}`);
          csvLines.push(`Net Cash Flow (Rs),${netFlowVal}`);
          csvLines.push(`Costed Sales (Rs),${costedSalesVal}`);
          csvLines.push(`Uncosted Sales (Rs),${uncostedSalesVal}`);
          csvLines.push(`COGS (Rs),${cogsVal !== null ? cogsVal : ''}`);
          csvLines.push(`Gross Profit (Rs),${netProfit}`);
          csvLines.push(`Gross Margin (%),${netMarginStr}`);
          csvLines.push(`Invoice Count,${plInvoiceCount}`);
          csvLines.push(`Active Medicines Count,${plMedicineCount}`);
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
      className="min-h-full space-y-6 text-neutral-800 dark:text-slate-100"
      fullWidth
      padding="none"
      noOverflow
    >
      <PageHeader
        title={t('pharmacyReports.title', 'Reports & Analytics')}
        subtitle={t('pharmacyReports.subtitle', 'Sales, inventory, expiry and profit/loss intelligence')}
        action={
          <RefreshButton
            onClick={() => {
              fetchAllPharmacyReports(true);
              fetchSalesReport(selectedPeriod);
            }}
            loading={apiLoading}
          />
        }
      />

      {/* Analytics Filter & Export Toolbar */}
      <div className="bg-white dark:bg-slate-900/90 backdrop-blur-xs rounded-2xl border border-neutral-200 dark:border-slate-700/80 p-3 shadow-xs hover:border-neutral-300 dark:hover:border-slate-600 transition-all">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 flex-wrap">
          {/* Left: Filters (Period + Custom Date Range) */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Selector */}
            <div className="flex items-center gap-2 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700/80 transition-colors px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-slate-700 shadow-2xs">
              <Clock size={13} className="text-neutral-400 dark:text-slate-400 shrink-0" />
              <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-slate-400 tracking-wider shrink-0">{t('pharmacyReports.period', 'Period')}</span>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="bg-transparent text-xs text-neutral-800 dark:text-slate-100 font-bold outline-none cursor-pointer pr-1"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">{t('pharmacyReports.periods.all', 'All Period')}</option>
                <option value="daily" className="dark:bg-slate-900 dark:text-slate-100">{t('pharmacyReports.periods.daily', 'Daily')}</option>
                <option value="weekly" className="dark:bg-slate-900 dark:text-slate-100">{t('pharmacyReports.periods.weekly', 'Weekly')}</option>
                <option value="monthly" className="dark:bg-slate-900 dark:text-slate-100">{t('pharmacyReports.periods.monthly', 'Monthly')}</option>
                <option value="yearly" className="dark:bg-slate-900 dark:text-slate-100">{t('pharmacyReports.periods.yearly', 'Yearly')}</option>
              </select>
            </div>

            {/* Custom Date Range Picker */}
            <div className="flex flex-wrap max-w-full items-center gap-2 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700/80 transition-colors px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-slate-700 shadow-2xs">
              <Calendar size={13} className="text-neutral-400 dark:text-slate-400 shrink-0" />
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-slate-400 tracking-wider shrink-0">From</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs text-neutral-800 dark:text-slate-100 font-semibold outline-none cursor-pointer"
                />
              </div>
              <span className="text-neutral-400 dark:text-slate-500 font-bold text-xs">→</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-slate-400 tracking-wider shrink-0">To</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs text-neutral-800 dark:text-slate-100 font-semibold outline-none cursor-pointer"
                />
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="text-[11px] font-bold text-rose-500 hover:text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 px-1.5 py-0.5 rounded-md cursor-pointer ml-1 transition-colors"
                  title="Clear custom date range"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Right: Download Action */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              disabled={downloading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:via-indigo-700 hover:to-indigo-800 text-white text-xs font-bold shadow-md shadow-indigo-500/20 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] shrink-0 disabled:opacity-50"
            >
              {downloading ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
              <span>{downloading ? t('pharmacyReports.actions.downloading', 'Downloading...') : t('pharmacyReports.actions.downloadReport', 'Download Report')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modern Segmented Report Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Pharmacy report categories"
        className="bg-neutral-100 dark:bg-slate-900/90 p-1.5 rounded-2xl border border-neutral-200 dark:border-slate-700/80 grid grid-cols-1 min-[420px]:grid-cols-2 lg:flex lg:flex-wrap items-stretch lg:items-center gap-1.5 w-full min-w-0"
      >
        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedReportType === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedReportType(tab.key as any)}
              className={`flex items-center justify-center lg:justify-start gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer min-w-0 text-center lg:text-left leading-snug ${isActive
                  ? 'bg-white dark:bg-indigo-600/25 text-indigo-700 dark:text-indigo-300 shadow-xs ring-1 ring-neutral-200 dark:ring-indigo-500/40'
                  : 'text-neutral-600 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
                }`}
            >
              <Icon size={15} className={`shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-300' : 'text-neutral-500 dark:text-slate-400'}`} />
              <span className="break-words">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {apiLoading && (
        <div className="flex items-center gap-2.5 text-xs text-indigo-700 dark:text-indigo-300 font-semibold bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 px-4 py-2.5 rounded-xl shadow-2xs animate-pulse">
          <RefreshCw size={14} className="animate-spin text-indigo-600 dark:text-indigo-400" />
          <span>Fetching live {selectedReportType.replace('_', ' ')} report from pharmacy backend endpoints...</span>
        </div>
      )}

      {apiError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold break-words">{apiError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchAllPharmacyReports(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <RefreshCw size={12} />
              Retry
            </button>
            <button
              type="button"
              onClick={() => setApiError(null)}
              aria-label="Dismiss error"
              className="p-1 rounded-lg text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. SALES REPORT TAB */}
      {/* ========================================================================= */}
      {selectedReportType === 'sales' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-100 dark:border-slate-800 pb-4 flex-wrap min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-indigo-600 shrink-0" />
                <h3 className="text-base font-bold text-neutral-900 dark:text-white break-words">Sales Report Summary</h3>
              </div>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 break-words">
                Real-time report period:{' '}
                <span className="font-semibold text-indigo-600 dark:text-indigo-400 capitalize">{activeReport.period || selectedPeriod}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <label htmlFor="sales-period-select" className="text-xs text-neutral-600 dark:text-slate-300 font-semibold">
                Report Period:
              </label>
              <select
                id="sales-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-neutral-800 dark:text-slate-100 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">All</option>
                <option value="daily" className="dark:bg-slate-900 dark:text-slate-100">Daily</option>
                <option value="weekly" className="dark:bg-slate-900 dark:text-slate-100">Weekly</option>
                <option value="monthly" className="dark:bg-slate-900 dark:text-slate-100">Monthly</option>
                <option value="yearly" className="dark:bg-slate-900 dark:text-slate-100">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title={`Total Sales (${selectedPeriod === 'all' ? 'All Time' : selectedPeriod})`}
              value={`Rs. ${Number(activeReport.total_sales ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              hint="Filtered period sales revenue"
              icon={TrendingUp}
              color="indigo"
              className="h-full"
            />
            <StatCard
              title="Invoice Count"
              value={`${activeReport.invoice_count ?? 0}`}
              hint="Billed transactions count"
              icon={Receipt}
              color="emerald"
              className="h-full"
            />
            <StatCard
              title="Avg Order Value"
              value={`Rs. ${Number(avgOrderValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              hint="Average spend per invoice"
              icon={Award}
              color="amber"
              className="h-full"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
            <ReportChart
              title={`Sales Revenue Trend (${
                selectedPeriod === 'daily'
                  ? 'Daily Breakdown'
                  : selectedPeriod === 'weekly'
                  ? 'Weekly Breakdown'
                  : selectedPeriod === 'monthly'
                  ? 'Monthly Breakdown'
                  : selectedPeriod === 'yearly'
                  ? 'Yearly Breakdown'
                  : 'All-Time Breakdown'
              })`}
              type="bar"
              data={periodSalesBarData}
              xKey="label"
              yKey="sales"
              unit="Rs."
              valueLabel="Revenue (Rs.)"
              headerAction={
                <div className="flex flex-wrap items-center rounded-lg bg-neutral-100 dark:bg-slate-800 p-0.5 text-[11px] font-medium text-neutral-600 dark:text-slate-300">
                  {(['daily', 'weekly', 'monthly', 'yearly', 'all'] as const).map((periodKey) => (
                    <button
                      key={periodKey}
                      type="button"
                      onClick={() => setSelectedPeriod(periodKey)}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer capitalize ${
                        selectedPeriod === periodKey
                          ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                          : 'hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      {periodKey}
                    </button>
                  ))}
                </div>
              }
            />
            <ReportChart
              title={`Top Selling Medicines (${
                selectedPeriod === 'daily'
                  ? 'Daily'
                  : selectedPeriod === 'weekly'
                  ? 'Weekly'
                  : selectedPeriod === 'monthly'
                  ? 'Monthly'
                  : selectedPeriod === 'yearly'
                  ? 'Yearly'
                  : 'All-Time'
              })`}
              type="bar"
              data={topSellingChartData}
              xKey="name"
              yKey={topSellingMetric}
              unit={topSellingMetric === 'revenue' ? 'Rs.' : 'units'}
              valueLabel={topSellingMetric === 'revenue' ? 'Revenue (Rs.)' : 'Quantity Sold'}
              headerAction={
                <div className="flex flex-wrap items-center gap-1 bg-neutral-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold text-neutral-600 dark:text-slate-300">
                  <button
                    type="button"
                    onClick={() => setTopSellingMetric('revenue')}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      topSellingMetric === 'revenue'
                        ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                        : 'hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    Revenue
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopSellingMetric('quantity')}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      topSellingMetric === 'quantity'
                        ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                        : 'hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    Quantity
                  </button>
                </div>
              }
            />
          </div>

          {/* Sales Invoices Breakdown Table (from GET /api/v1/reports/pharmacy/sales) */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt size={16} className="text-indigo-600 shrink-0" />
                <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                  Sales Invoices Breakdown ({salesInvoiceRows.length})
                </h4>
              </div>
            </div>
            <DataTable
              rows={salesInvoiceRows}
              columns={[
                {
                  key: 'invoice_number',
                  header: 'Invoice #',
                  render: (row: any) => (
                    <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">{row.invoice_number}</span>
                  ),
                },
                {
                  key: 'invoice_date',
                  header: 'Invoice Date',
                  render: (row: any) => (
                    <span className="font-mono text-xs text-neutral-700 dark:text-slate-300 whitespace-nowrap">
                      {row.invoice_date ? new Date(row.invoice_date).toLocaleDateString('en-IN') : '—'}
                    </span>
                  ),
                },
                {
                  key: 'patient_name',
                  header: 'Patient',
                  render: (row: any) => (
                    <span className="font-semibold text-neutral-900 dark:text-white break-words">{row.patient_name || 'Walk-in Patient'}</span>
                  ),
                },
                {
                  key: 'payment_mode',
                  header: 'Payment Mode',
                  render: (row: any) => (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200 capitalize whitespace-nowrap">
                      {row.payment_mode || '—'}
                    </span>
                  ),
                },
                {
                  key: 'subtotal',
                  header: 'Subtotal',
                  render: (row: any) => (
                    <span className="font-mono text-xs text-neutral-700 dark:text-slate-300 whitespace-nowrap">
                      Rs. {Number(row.subtotal ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ),
                },
                {
                  key: 'total_amount',
                  header: 'Total Amount',
                  render: (row: any) => (
                    <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      Rs. {Number(row.total_amount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ),
                },
                {
                  key: 'paid_amount',
                  header: 'Paid',
                  render: (row: any) => (
                    <span className="font-mono text-xs text-neutral-800 dark:text-slate-200 whitespace-nowrap">
                      Rs. {Number(row.paid_amount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row: any) => <StatusBadge status={row.status || 'paid'} />,
                },
              ]}
              emptyText="No sales invoices recorded for this period."
            />
          </div>

          {/* Top Selling Medicines Table */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <Award size={16} className="text-amber-500 shrink-0" />
              <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Top Selling Medicines</h4>
            </div>
            <DataTable
              rows={activeReport.top_medicines || []}
              columns={[
                {
                  key: 'medicine_name',
                  header: 'Medicine Name',
                  render: (row: any) => (
                    <span className="font-semibold text-neutral-900 dark:text-white break-words">{row.medicine_name || row.name || 'Unknown'}</span>
                  ),
                },
                {
                  key: 'quantity_sold',
                  header: 'Quantity Sold',
                  render: (row: any) => (
                    <span className="font-mono text-neutral-800 dark:text-slate-200 font-semibold whitespace-nowrap">{row.quantity_sold ?? row.quantity ?? 0} units</span>
                  ),
                },
                {
                  key: 'total_revenue',
                  header: 'Total Revenue',
                  render: (row: any) => (
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold font-mono whitespace-nowrap">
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
      {/* 2. INVENTORY REPORT TAB */}
      {/* ========================================================================= */}
      {selectedReportType === 'inventory' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-100 dark:border-slate-800 pb-4 flex-wrap min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Package size={18} className="text-indigo-600 shrink-0" />
                <h3 className="text-base font-bold text-neutral-900 dark:text-white break-words">Inventory Intelligence & Category Analytics</h3>
              </div>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 break-words">Real-time stock monitoring & status breakdown</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <label htmlFor="inv-period-select" className="text-xs text-neutral-600 dark:text-slate-300 font-semibold">
                Period:
              </label>
              <select
                id="inv-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-neutral-800 dark:text-slate-100 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">All</option>
                <option value="daily" className="dark:bg-slate-900 dark:text-slate-100">Daily</option>
                <option value="weekly" className="dark:bg-slate-900 dark:text-slate-100">Weekly</option>
                <option value="monthly" className="dark:bg-slate-900 dark:text-slate-100">Monthly</option>
                <option value="yearly" className="dark:bg-slate-900 dark:text-slate-100">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/80 p-3.5">
              <p className="text-[10px] uppercase text-neutral-500 dark:text-slate-400 font-bold tracking-wider break-words">Total Medicines</p>
              <h4 className="text-xl text-neutral-900 dark:text-slate-100 font-extrabold mt-1 font-mono break-words">{inventoryCounts.totalMedicines}</h4>
            </div>
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 p-3.5">
              <p className="text-[10px] uppercase text-emerald-700 dark:text-emerald-400 font-bold tracking-wider break-words">Active / In Stock</p>
              <h4 className="text-xl text-emerald-900 dark:text-emerald-200 font-extrabold mt-1 font-mono break-words">{inventoryCounts.activeMedicines}</h4>
            </div>
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-3.5">
              <p className="text-[10px] uppercase text-amber-700 dark:text-amber-400 font-bold tracking-wider break-words">Low Stock Alert</p>
              <h4 className="text-xl text-amber-900 dark:text-amber-200 font-extrabold mt-1 font-mono break-words">{inventoryCounts.lowStockMedicines}</h4>
            </div>
            <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-3.5">
              <p className="text-[10px] uppercase text-rose-700 dark:text-rose-400 font-bold tracking-wider break-words">Out of Stock</p>
              <h4 className="text-xl text-rose-900 dark:text-rose-200 font-extrabold mt-1 font-mono break-words">{inventoryCounts.outOfStockMedicines}</h4>
            </div>
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/40 p-3.5">
              <p className="text-[10px] uppercase text-indigo-700 dark:text-indigo-400 font-bold tracking-wider break-words">Total Stock Qty</p>
              <h4 className="text-xl text-indigo-900 dark:text-indigo-200 font-extrabold mt-1 font-mono break-words">{inventoryCounts.totalStockQuantity.toLocaleString()}</h4>
            </div>
            <div className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-100 dark:bg-slate-800/80 p-3.5">
              <p className="text-[10px] uppercase text-neutral-600 dark:text-slate-400 font-bold tracking-wider break-words">Inactive Items</p>
              <h4 className="text-xl text-neutral-800 dark:text-slate-200 font-extrabold mt-1 font-mono break-words">{inventoryCounts.inactiveMedicines}</h4>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ReportChart
              title={
                categoryChartType === 'bar'
                  ? `Medicine Category Stock Volume (${categoryLimit === 'all' ? 'All Categories' : `Top ${categoryLimit}`})`
                  : 'Medicine Category Distribution (Top Categories)'
              }
              type={categoryChartType}
              data={categoryChartType === 'bar' ? categoryBarData : categoryPieData}
              xKey="name"
              yKey="quantity"
              pieNameKey="name"
              pieValueKey="value"
              unit="units"
              valueLabel="Stock Units"
              headerAction={
                <div className="flex flex-wrap items-center gap-1.5">
                  {categoryChartType === 'bar' && (
                    <div className="flex flex-wrap items-center rounded-lg bg-neutral-100 dark:bg-slate-800 p-0.5 text-[11px] font-medium text-neutral-600 dark:text-slate-300">
                      <button
                        type="button"
                        onClick={() => setCategoryLimit('8')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          categoryLimit === '8'
                            ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                            : 'hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        Top 8
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryLimit('15')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          categoryLimit === '15'
                            ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                            : 'hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        Top 15
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryLimit('all')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          categoryLimit === 'all'
                            ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                            : 'hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        All
                      </button>
                    </div>
                  )}
                  <div className="flex items-center rounded-lg bg-neutral-100 dark:bg-slate-800 p-0.5 text-neutral-600 dark:text-slate-300">
                    <button
                      type="button"
                      title="Bar Chart View"
                      onClick={() => setCategoryChartType('bar')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1 text-[11px] ${
                        categoryChartType === 'bar'
                          ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                          : 'hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      <BarChart3 size={13} />
                      <span>Bar</span>
                    </button>
                    <button
                      type="button"
                      title="Pie Chart View"
                      onClick={() => setCategoryChartType('pie')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1 text-[11px] ${
                        categoryChartType === 'pie'
                          ? 'bg-white dark:bg-slate-900 shadow-2xs font-bold text-indigo-700 dark:text-indigo-300'
                          : 'hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      <PieChart size={13} />
                      <span>Pie</span>
                    </button>
                  </div>
                </div>
              }
            />
            <ReportChart
              title="Inventory Status Distribution"
              type="bar"
              data={liveInventoryReport}
              xKey="name"
              yKey="count"
              unit="items"
              valueLabel="Medicines Count"
            />
          </div>

          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Category Breakdown Table</h4>
            <DataTable
              rows={liveCategoryReport}
              columns={[
                { key: 'name', header: 'Category Name', render: (r: any) => <span className="font-semibold text-neutral-900 dark:text-white">{r.name}</span> },
                { key: 'count', header: 'Medicines', render: (r: any) => <span className="font-mono text-neutral-700 dark:text-slate-300">{r.count ?? 0}</span> },
                { key: 'value', header: 'Quantity / Units', render: (r: any) => <span className="font-mono text-neutral-800 dark:text-slate-200 font-bold">{r.value} units</span> },
              ]}
              emptyText="No category breakdown data available."
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <Package size={16} className="text-indigo-600 shrink-0" />
              <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                Inventory Stock Details ({inventoryItemsRows.length})
              </h4>
            </div>
            <DataTable
              rows={inventoryItemsRows}
              columns={[
                {
                  key: 'name',
                  header: 'Medicine',
                  render: (r: any) => (
                    <div className="space-y-0.5">
                      <span className="font-semibold text-neutral-900 dark:text-white block break-words">{r.name}</span>
                      {r.generic_name && <span className="text-[11px] text-neutral-500 dark:text-slate-400 block">{r.generic_name}</span>}
                    </div>
                  ),
                },
                {
                  key: 'sku',
                  header: 'SKU / Batch',
                  render: (r: any) => (
                    <div className="space-y-0.5 font-mono text-xs">
                      <span className="text-neutral-800 dark:text-slate-200 block">{r.sku}</span>
                      <span className="text-[10px] text-neutral-400 dark:text-slate-400 block">Batch: {r.batch_number}</span>
                    </div>
                  ),
                },
                {
                  key: 'category',
                  header: 'Category',
                  render: (r: any) => <span className="text-xs font-medium text-neutral-700 dark:text-slate-300">{r.category}</span>,
                },
                {
                  key: 'unit_price',
                  header: 'Unit Price',
                  render: (r: any) => (
                    <span className="font-mono text-xs text-neutral-800 dark:text-slate-200 whitespace-nowrap">
                      Rs. {Number(r.unit_price ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ),
                },
                {
                  key: 'stock_quantity',
                  header: 'Stock Qty',
                  render: (r: any) => (
                    <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white whitespace-nowrap">
                      {r.stock_quantity} {r.unit}
                    </span>
                  ),
                },
                {
                  key: 'reorder_level',
                  header: 'Reorder Level',
                  render: (r: any) => <span className="font-mono text-xs text-neutral-600 dark:text-slate-300">{r.reorder_level}</span>,
                },
                {
                  key: 'expiry_date',
                  header: 'Expiry Date',
                  render: (r: any) => <span className="font-mono text-xs text-neutral-700 dark:text-slate-300 whitespace-nowrap">{r.expiry_date}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (r: any) => <StatusBadge status={r.status || 'In Stock'} />,
                },
              ]}
              emptyText="No inventory items returned from backend."
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. EXPIRY REPORT TAB */}
      {/* ========================================================================= */}
      {selectedReportType === 'expiry' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-6">
          {/* Expiry Header Bar with Title and Subtitle */}
          <div className="border-b border-neutral-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-800/60 shrink-0">
                <Clock size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-neutral-900 dark:text-white break-words">Pharmacy Expiry Intelligence & Risk Pipeline</h3>
                <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 break-words">
                  Real-time shelf-life tracking, FEFO batch prioritization, and backend expiry alerts integration
                </p>
              </div>
            </div>
          </div>

          {/* Quick Search & Status Filter for Expiry Report */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-neutral-50 dark:bg-slate-800/80 p-3 rounded-2xl border border-neutral-200 dark:border-slate-700">
            <div className="relative w-full sm:flex-1 sm:max-w-md min-w-0">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={expirySearchQuery}
                onChange={(e) => setExpirySearchQuery(e.target.value)}
                placeholder="Search medicine, SKU, batch..."
                className="w-full rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-7 py-1.5 text-xs text-neutral-800 dark:text-slate-100 placeholder:text-neutral-400 focus:border-rose-500 focus:outline-none shadow-2xs font-medium"
              />
              {expirySearchQuery && (
                <button
                  type="button"
                  onClick={() => setExpirySearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400 hover:text-neutral-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <select
                value={expiryDaysFilter}
                onChange={(e) => setExpiryDaysFilter(e.target.value as any)}
                className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-neutral-800 dark:text-slate-100 font-semibold shadow-2xs outline-none focus:border-rose-500 cursor-pointer shrink-0"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">All Windows</option>
                <option value="expired" className="dark:bg-slate-900 dark:text-slate-100">Expired Only</option>
                <option value="30" className="dark:bg-slate-900 dark:text-slate-100">≤ 30 Days</option>
                <option value="60" className="dark:bg-slate-900 dark:text-slate-100">≤ 60 Days</option>
                <option value="90" className="dark:bg-slate-900 dark:text-slate-100">≤ 90 Days</option>
                <option value="180" className="dark:bg-slate-900 dark:text-slate-100">≤ 180 Days</option>
              </select>

              <select
                value={expiryStatusFilter}
                onChange={(e) => setExpiryStatusFilter(e.target.value as any)}
                className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-neutral-800 dark:text-slate-100 font-semibold shadow-2xs outline-none focus:border-rose-500 cursor-pointer shrink-0"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">All Statuses</option>
                <option value="expired" className="dark:bg-slate-900 dark:text-slate-100">Expired Only</option>
                <option value="expiring_soon" className="dark:bg-slate-900 dark:text-slate-100">Expiring Soon</option>
              </select>
            </div>
          </div>

          {/* 6 Summary Metric KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/80 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-neutral-500 dark:text-slate-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">Total Medicines</p>
                <Package size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-neutral-900 dark:text-slate-100 font-extrabold mt-1 font-mono break-words">{expiryMetrics.totalMeds}</h4>
              <p className="text-[10px] text-neutral-400 mt-0.5 break-words">Cataloged items</p>
            </div>

            <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-rose-700 dark:text-rose-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">Expired Stock</p>
                <AlertTriangle size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-rose-900 dark:text-rose-200 font-extrabold mt-1 font-mono break-words">{expiryMetrics.expiredMeds}</h4>
              <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5 break-words">Needs immediate disposal</p>
            </div>

            <div className="rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-orange-700 dark:text-orange-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">≤ 30 Days (Urgent)</p>
                <Clock size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-orange-900 dark:text-orange-200 font-extrabold mt-1 font-mono break-words">{expiryMetrics.expiring30}</h4>
              <p className="text-[10px] text-orange-600 dark:text-orange-400 font-medium mt-0.5 break-words">FEFO priority dispatch</p>
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-amber-700 dark:text-amber-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">31–60 Days</p>
                <AlertCircle size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-amber-900 dark:text-amber-200 font-extrabold mt-1 font-mono break-words">{expiryMetrics.expiring60}</h4>
              <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium mt-0.5 break-words">Near expiry watch</p>
            </div>

            <div className="rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/40 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-sky-700 dark:text-sky-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">61–90 Days</p>
                <Layers size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-sky-900 dark:text-sky-200 font-extrabold mt-1 font-mono break-words">{expiryMetrics.expiring90}</h4>
              <p className="text-[10px] text-sky-600 dark:text-sky-400 font-medium mt-0.5 break-words">Medium-term buffer</p>
            </div>

            <div className="rounded-xl border border-purple-200 dark:border-purple-800/60 bg-purple-50 dark:bg-purple-950/40 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-purple-700 dark:text-purple-400">
                <p className="text-[10px] uppercase font-bold tracking-wider break-words">Wastage Loss</p>
                <DollarSign size={14} className="shrink-0" />
              </div>
              <h4 className="text-xl text-purple-900 dark:text-purple-200 font-extrabold mt-1 font-mono break-words">
                Rs. {expiryMetrics.wastageLoss.toLocaleString()}
              </h4>
              <p className="text-[10px] text-purple-600 dark:text-purple-400 font-medium mt-0.5 break-words">Expired batch value</p>
            </div>
          </div>

          {/* Expiry Risk Analytics Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-1">
            <ReportChart
              title="Shelf-Life Risk Breakdown"
              type="pie"
              data={expiryRiskChartData}
              pieNameKey="name"
              pieValueKey="value"
            />
            <ReportChart
              title="Expiry Timeline Distribution (Items Count)"
              type="bar"
              data={expiryTimelineChartData}
              xKey="label"
              yKey="count"
            />
          </div>

          {/* Detailed Expiry Items Table */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert size={16} className="text-rose-600 shrink-0" />
                <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                  Monitored Expiry Pipeline Items ({liveExpiryRows.length})
                </h4>
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-slate-400 font-medium">
                Active Threshold: <span className="font-bold text-rose-600 dark:text-rose-400">{expiryDaysFilter === 'all' ? 'All (365 Days)' : (expiryDaysFilter === 'expired' ? 'Expired Only' : `≤ ${expiryDaysFilter} Days`)}</span>
              </div>
            </div>

            <DataTable
              rows={liveExpiryRows}
              columns={[
                {
                  key: 'name',
                  header: 'Medicine Name & ID',
                  className: 'min-w-[220px]',
                  render: (row: any) => (
                    <div className="space-y-0.5">
                      <span className="font-bold text-neutral-900 dark:text-white block break-words">{row.name || row.medicine_name || `Medicine #${row.medicine_id || row.id}`}</span>
                      <span className="font-mono text-[10px] text-neutral-400 dark:text-slate-400 block">ID: {row.medicine_id || row.id}</span>
                    </div>
                  ),
                },
                {
                  key: 'sku',
                  header: 'SKU / Batch',
                  className: 'w-36',
                  render: (row: any) => (
                    <div className="space-y-0.5">
                      <span className="font-mono text-xs font-semibold text-neutral-700 dark:text-slate-200 block">{row.sku || '—'}</span>
                      <span className="font-mono text-[10px] text-neutral-400 dark:text-slate-400 block">Batch: {row.batchNumber || row.batch_number || '—'}</span>
                    </div>
                  ),
                },
                {
                  key: 'expiry',
                  header: 'Expiry Date',
                  className: 'w-32',
                  render: (row: any) => (
                    <div className="flex items-center gap-1.5">
                      <Calendar size={12} className="text-neutral-400 shrink-0" />
                      <span className="font-mono text-xs font-semibold text-neutral-800 dark:text-slate-200 whitespace-nowrap">{row.expiryDate || row.expiry_date || '—'}</span>
                    </div>
                  ),
                },
                {
                  key: 'days_left',
                  header: 'Days Until Expiry',
                  className: 'w-36',
                  render: (row: any) => {
                    const days = row.days_until_expiry !== undefined ? Number(row.days_until_expiry) : null;
                    if (days === null) {
                      return <span className="font-mono text-xs text-neutral-500">—</span>;
                    }
                    if (days <= 0) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 font-mono">
                          <AlertTriangle size={11} />
                          Expired ({Math.abs(days)}d ago)
                        </span>
                      );
                    }
                    if (days <= 30) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-orange-100 text-orange-800 border border-orange-300 font-mono">
                          <Clock size={11} />
                          {days} days left
                        </span>
                      );
                    }
                    if (days <= 60) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 font-mono">
                          {days} days left
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800 border border-sky-300 font-mono">
                        {days} days left
                      </span>
                    );
                  },
                },
                {
                  key: 'quantity',
                  header: 'Stock Qty',
                  className: 'w-24',
                  render: (row: any) => (
                    <span className="font-mono text-xs font-bold text-neutral-800 dark:text-slate-200 whitespace-nowrap">
                      {row.quantity ?? row.stock_quantity ?? row.qty ?? 0} units
                    </span>
                  ),
                },
                {
                  key: 'wastage',
                  header: 'Est. Wastage Loss',
                  className: 'w-32',
                  render: (row: any) => {
                    const price = Number(row.price ?? row.unit_price ?? 0);
                    const qty = Number(row.quantity ?? row.stock_quantity ?? row.qty ?? 0);
                    const totalLoss = price * qty;
                    return (
                      <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                        Rs. {totalLoss.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    );
                  },
                },
                {
                  key: 'status',
                  header: 'Urgency / FEFO Action',
                  className: 'w-40 text-right',
                  render: (row: any) => {
                    const days = row.days_until_expiry !== undefined ? Number(row.days_until_expiry) : null;
                    if (days !== null && days <= 0) {
                      return (
                        <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-rose-600 text-white shadow-2xs uppercase tracking-wider">
                          Dispose Immediately
                        </span>
                      );
                    }
                    if (days !== null && days <= 30) {
                      return (
                        <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-orange-500 text-white shadow-2xs uppercase tracking-wider">
                          FEFO: Dispense First
                        </span>
                      );
                    }
                    return <StatusBadge status={row.status || 'Expiring Soon'} />;
                  },
                },
              ]}
              emptyText="No expired or expiring medicines found for the selected filter."
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. PROFIT & LOSS REPORT TAB */}
      {/* ========================================================================= */}
      {selectedReportType === 'profit_loss' && (
        <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-100 dark:border-slate-800 pb-4 flex-wrap min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <DollarSign size={18} className="text-emerald-600 shrink-0" />
                <h3 className="text-base font-bold text-neutral-900 dark:text-white break-words">Profit & Loss Intelligence</h3>
              </div>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 break-words">Revenue, wastage losses, net operating profit & margins</p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <label htmlFor="pl-period-select" className="text-xs text-neutral-600 dark:text-slate-300 font-semibold">
                Period:
              </label>
              <select
                id="pl-period-select"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as any)}
                className="rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-neutral-800 dark:text-slate-100 font-medium outline-none focus:border-indigo-500 shadow-2xs cursor-pointer"
              >
                <option value="all" className="dark:bg-slate-900 dark:text-slate-100">All</option>
                <option value="daily" className="dark:bg-slate-900 dark:text-slate-100">Daily</option>
                <option value="weekly" className="dark:bg-slate-900 dark:text-slate-100">Weekly</option>
                <option value="monthly" className="dark:bg-slate-900 dark:text-slate-100">Monthly</option>
                <option value="yearly" className="dark:bg-slate-900 dark:text-slate-100">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Net Cash Flow"
              value={formatInr(netFlowVal)}
              hint="Sales minus procurement purchases"
              icon={netFlowVal >= 0 ? TrendingUp : TrendingDown}
              color={netFlowVal >= 0 ? 'emerald' : 'rose'}
              className="h-full"
            />
            <StatCard
              title="Total Sales Revenue"
              value={formatInr(totalSalesVal)}
              hint={`${plInvoiceCount} Invoices`}
              icon={DollarSign}
              color="indigo"
              className="h-full"
            />
            <StatCard
              title="Procurement Purchases"
              value={formatInr(procurementPurchasesVal)}
              hint={`${plMedicineCount} Active Medicines`}
              icon={Boxes}
              color="amber"
              className="h-full"
            />
            <StatCard
              title="Gross Profit"
              value={formatInr(netProfit)}
              hint={grossProfitHint}
              icon={DollarSign}
              color={netProfit >= 0 ? 'teal' : 'rose'}
              className="h-full"
            />
            <StatCard
              title="Costed Sales"
              value={formatInr(costedSalesVal)}
              hint="Sales with tracked COGS"
              icon={Receipt}
              color="blue"
              className="h-full"
            />
            <StatCard
              title="Uncosted Sales"
              value={formatInr(uncostedSalesVal)}
              hint="Sales without tracked COGS"
              icon={Receipt}
              color="cyan"
              className="h-full"
            />
            <StatCard
              title="Cost of Goods Sold (COGS)"
              value={cogsVal !== null ? formatInr(cogsVal) : 'N/A'}
              hint={cogsSource === 'estimated_po' ? 'Estimated from purchase orders' : 'Cost of costed items sold'}
              icon={Package}
              color="orange"
              className="h-full"
            />
            <StatCard
              title="Gross Margin %"
              value={netMarginStr}
              hint={grossMarginHint}
              icon={TrendingUp}
              color={grossMarginVal < 0 ? 'rose' : 'purple'}
              className="h-full"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
            <ReportChart
              title="Revenue, Cost & Cash Flow Comparison"
              type="bar"
              data={profitLossBarData}
              xKey="label"
              yKey="amount"
              unit="Rs."
              valueLabel="Amount (Rs.)"
            />
            <ReportChart
              title="Revenue & Cost Breakdown"
              type="pie"
              data={profitLossPieData}
              pieNameKey="name"
              pieValueKey="value"
              unit="Rs."
              valueLabel="Valuation (Rs.)"
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Financial Statement Summary</h4>
              {profitLossApiData?.generated_at && (
                <span className="text-[11px] font-mono text-neutral-400">
                  Generated: {new Date(profitLossApiData.generated_at).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <DataTable
              rows={[
                { metric: 'Total Sales Revenue', value: formatInr(totalSalesVal), tone: 'neutral' },
                { metric: 'Total Cost (All Purchases)', value: formatInr(totalCostVal), tone: 'neutral' },
                { metric: 'Procurement Purchases', value: formatInr(procurementPurchasesVal), tone: 'neutral' },
                { metric: 'Net Cash Flow (Sales - Purchases)', value: formatInr(netFlowVal), tone: netFlowVal >= 0 ? 'positive' : 'negative' },
                { metric: 'Costed Sales Revenue', value: formatInr(costedSalesVal), tone: 'neutral' },
                { metric: 'Uncosted Sales Revenue', value: formatInr(uncostedSalesVal), tone: 'neutral' },
                { metric: 'Cost of Goods Sold (COGS)', value: cogsVal !== null ? formatInr(cogsVal) : 'N/A', tone: 'neutral' },
                {
                  metric:
                    grossProfitSource === 'api' || grossProfitSource === 'computed_cogs'
                      ? 'Gross Profit (Costed Sales - COGS)'
                      : grossProfitSource === 'estimated_po'
                      ? 'Estimated Gross Profit (PO Cost Basis)'
                      : 'Estimated Gross Profit (Sales - Purchases)',
                  value: formatInr(netProfit),
                  tone: netProfit >= 0 ? 'positive' : 'negative',
                },
                {
                  metric: 'Gross Margin %',
                  value: netMarginStr,
                  tone: grossMarginVal < 0 ? 'negative' : grossMarginVal > 0 ? 'positive' : 'neutral',
                },
                { metric: 'Total Invoices Processed', value: String(plInvoiceCount), tone: 'neutral' },
                { metric: 'Active Medicines Count', value: String(plMedicineCount), tone: 'neutral' },
              ]}
              columns={[
                { key: 'metric', header: 'Financial Metric', render: (r: any) => <span className="font-semibold text-neutral-900 dark:text-white">{r.metric}</span> },
                {
                  key: 'value',
                  header: 'Amount / Valuation',
                  render: (r: any) => (
                    <span
                      className={`font-mono font-extrabold whitespace-nowrap ${
                        r.tone === 'negative'
                          ? 'text-rose-600 dark:text-rose-400'
                          : r.tone === 'positive'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-indigo-700 dark:text-indigo-400'
                      }`}
                    >
                      {r.value}
                    </span>
                  ),
                },
              ]}
              emptyText="No financial metrics available."
            />
          </div>
        </div>
      )}

      {downloadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pharmacy-report-download-title"
        >
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => {
              if (!downloading) setDownloadModalOpen(false);
            }}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pharmacy-report-download-title"
                  className="text-sm font-bold text-neutral-900 dark:text-white"
                >
                  {t('pharmacyReports.actions.downloadReport', 'Download Report')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                  {reportTabs.find((rt) => rt.key === selectedReportType)?.label || 'Report'} • {selectedPeriod.charAt(0).toUpperCase() + selectedPeriod.slice(1)}
                </p>
              </div>
              <button
                type="button"
                disabled={downloading}
                onClick={() => setDownloadModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                aria-label="Close download modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                Select Format
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => setDownloadFormat('pdf')}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                    downloadFormat === 'pdf'
                      ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-500/10 ring-2 ring-rose-500/20'
                      : 'border-neutral-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-500/40 bg-neutral-50/60 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">PDF</span>
                      {downloadFormat === 'pdf' && (
                        <CheckCircle2 size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400 mt-0.5">
                      Printable .pdf document
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => setDownloadFormat('excel')}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                    downloadFormat === 'excel'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 ring-2 ring-emerald-500/20'
                      : 'border-neutral-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-500/40 bg-neutral-50/60 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <FileSpreadsheet size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-neutral-900 dark:text-white">Excel</span>
                      {downloadFormat === 'excel' && (
                        <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400 mt-0.5">
                      Spreadsheet (.xlsx / .csv)
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100 dark:border-slate-800">
              <button
                type="button"
                disabled={downloading}
                onClick={() => setDownloadModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-slate-700 text-xs font-bold text-neutral-700 dark:text-slate-300 hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={async () => {
                  await handleDownloadReport(downloadFormat);
                  setDownloadModalOpen(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:via-indigo-700 hover:to-indigo-800 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {downloading ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />}
                <span>
                  {downloading
                    ? t('pharmacyReports.actions.downloading', 'Downloading...')
                    : `Download ${downloadFormat === 'pdf' ? 'PDF' : 'Excel'}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
