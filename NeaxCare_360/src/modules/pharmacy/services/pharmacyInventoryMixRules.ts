/**
 * Pure resolution and stability helpers for Pharmacy Dashboard Inventory Status Mix
 * and Inventory Health Progress. Kept framework-free with erasable TypeScript so
 * Node `--test` can run directly on this module.
 */

export interface InventoryStatusMixCounts {
  in_stock: number;
  low_stock: number;
  expiring_soon: number;
  out_of_stock: number;
}

export interface InventoryHealthPercentages {
  in_stock: number;
  low_stock: number;
  expiring_soon: number;
  out_of_stock: number;
}

export interface InventoryMixInput {
  dashboardSummary?: any | null;
  inventoryOverview?: any | null;
  medicines?: any[];
  inventoryItems?: any[];
  activeLowStockAlerts?: any[];
  lowStockCount?: number;
  backendLowStockCount?: number | null;
  expiredCount?: number;
  expiredList?: any[];
  totalMedicinesCount?: number;
  nowMs?: number;
}

export interface BackendLowStockCountInput {
  lowStockApiTotal?: number | null;
  contextLowStockCount?: number | null;
  contextLowStockSynced?: boolean;
  dashboardSummary?: any | null;
  inventoryOverview?: any | null;
  lowStockAlerts?: any[];
  medicines?: any[];
  isApiMode?: boolean;
}

export function resolveBackendLowStockCount(input: BackendLowStockCountInput): number {
  const directApiTotal = toNonNegInt(input.lowStockApiTotal);
  if (directApiTotal !== null) {
    return directApiTotal;
  }

  const contextTotal = toNonNegInt(input.contextLowStockCount);
  if (input.contextLowStockSynced && contextTotal !== null) {
    return contextTotal;
  }

  const dashLowAlerts = toNonNegInt(input.dashboardSummary?.low_stock_alerts);
  if (dashLowAlerts !== null) {
    return dashLowAlerts;
  }

  const overviewLowMeds = toNonNegInt(
    input.inventoryOverview?.low_stock_medicines ?? input.inventoryOverview?.low_stock
  );
  if (overviewLowMeds !== null) {
    return overviewLowMeds;
  }

  const dashSecondary = toNonNegInt(
    input.dashboardSummary?.low_stock_medicines ??
      input.dashboardSummary?.low_stock_count ??
      input.dashboardSummary?.low_stock ??
      input.dashboardSummary?.lowStock ??
      input.dashboardSummary?.inventory_status_mix?.low_stock
  );
  if (dashSecondary !== null) {
    return dashSecondary;
  }

  if (Array.isArray(input.lowStockAlerts) && input.lowStockAlerts.length > 0) {
    return input.lowStockAlerts.length;
  }

  if (!input.isApiMode && Array.isArray(input.medicines) && input.medicines.length > 0) {
    return input.medicines.filter((m) => {
      const qty = Number(m?.quantity ?? m?.stock_quantity ?? 0);
      const reorder = Number(m?.reorderLevel ?? m?.reorder_level ?? 10);
      const st = String(m?.status || '').toLowerCase();
      return qty <= reorder || st === 'low stock' || st === 'out of stock';
    }).length;
  }

  return 0;
}

function toNonNegInt(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

function sumMix(mix: InventoryStatusMixCounts): number {
  return mix.in_stock + mix.low_stock + mix.expiring_soon + mix.out_of_stock;
}

export function computeLiveMedicineMix(
  medicines: any[],
  nowMs: number = Date.now()
): InventoryStatusMixCounts {
  if (!Array.isArray(medicines) || medicines.length === 0) {
    return { in_stock: 0, low_stock: 0, expiring_soon: 0, out_of_stock: 0 };
  }

  let inStock = 0;
  let lowStock = 0;
  let expiringSoon = 0;
  let outOfStock = 0;

  for (const m of medicines) {
    if (!m || typeof m !== 'object') continue;
    const qty = Number(m.quantity ?? m.stock_quantity ?? m.current_stock ?? 0);
    const reorder = Number(m.reorderLevel ?? m.reorder_level ?? m.min_stock ?? 10);
    const statusLower = String(m.status || '').toLowerCase();

    const isOut = statusLower.includes('out') || qty <= 0;
    const isExpStatus = statusLower.includes('expir');
    let isNearExpiry = isExpStatus;
    const expStr = m.expiryDate ?? m.expiry_date;
    if (!isNearExpiry && expStr && expStr !== '-' && expStr !== '—') {
      const expTime = new Date(expStr).getTime();
      if (!Number.isNaN(expTime)) {
        const diffDays = Math.ceil((expTime - nowMs) / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) {
          isNearExpiry = true;
        }
      }
    }
    const isLow = !isOut && (statusLower.includes('low') || qty <= reorder);

    if (isNearExpiry) {
      expiringSoon += 1;
    }
    if (isOut) {
      outOfStock += 1;
    } else if (isLow) {
      lowStock += 1;
    } else if (qty > 0 && !isNearExpiry) {
      inStock += 1;
    }
  }

  return {
    in_stock: inStock,
    low_stock: lowStock,
    expiring_soon: expiringSoon,
    out_of_stock: outOfStock,
  };
}

function computeInventoryItemsMix(items: any[], nowMs: number = Date.now()): InventoryStatusMixCounts {
  if (!Array.isArray(items) || items.length === 0) {
    return { in_stock: 0, low_stock: 0, expiring_soon: 0, out_of_stock: 0 };
  }

  let inStock = 0;
  let lowStock = 0;
  let expiringSoon = 0;
  let outOfStock = 0;

  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const qty = Number(it.stock_quantity ?? it.quantity ?? it.current_stock ?? 0);
    const reorder = Number(it.reorder_level ?? it.reorderLevel ?? it.min_stock ?? 10);
    const statusLower = String(it.status || '').toLowerCase();

    const isOut = statusLower.includes('out') || qty <= 0;
    let isExp = statusLower.includes('expir');
    const expStr = it.expiry_date ?? it.expiryDate;
    if (!isExp && expStr && expStr !== '-' && expStr !== '—') {
      const expTime = new Date(expStr).getTime();
      if (!Number.isNaN(expTime)) {
        const diffDays = Math.ceil((expTime - nowMs) / (1000 * 60 * 60 * 24));
        if (diffDays <= 30) isExp = true;
      }
    }
    const isLow = !isOut && (statusLower.includes('low') || qty <= reorder);

    if (isExp) expiringSoon += 1;
    if (isOut) outOfStock += 1;
    else if (isLow) lowStock += 1;
    else if (qty > 0 && !isExp) inStock += 1;
  }

  return {
    in_stock: inStock,
    low_stock: lowStock,
    expiring_soon: expiringSoon,
    out_of_stock: outOfStock,
  };
}

function extractSummaryMix(dashboardSummary: any): InventoryStatusMixCounts | null {
  if (!dashboardSummary || typeof dashboardSummary !== 'object') return null;
  const apiMix =
    dashboardSummary.inventory_status_mix ||
    dashboardSummary.inventory_mix ||
    dashboardSummary.status_mix ||
    null;

  const inStock = toNonNegInt(
    apiMix?.in_stock ??
      dashboardSummary.in_stock_medicines ??
      dashboardSummary.in_stock_count ??
      dashboardSummary.in_stock ??
      dashboardSummary.inStock
  );
  const lowStock = toNonNegInt(
    apiMix?.low_stock ??
      dashboardSummary.low_stock_medicines ??
      dashboardSummary.low_stock_count ??
      dashboardSummary.low_stock ??
      dashboardSummary.lowStock
  );
  const expiringSoon = toNonNegInt(
    apiMix?.expiring_soon ??
      dashboardSummary.expiring_soon_medicines ??
      dashboardSummary.expiring_soon_count ??
      dashboardSummary.expiring_soon ??
      dashboardSummary.expiringSoon
  );
  const outOfStock = toNonNegInt(
    apiMix?.out_of_stock ??
      dashboardSummary.out_of_stock_medicines ??
      dashboardSummary.out_of_stock_count ??
      dashboardSummary.out_of_stock ??
      dashboardSummary.outOfStock
  );

  if (inStock === null && lowStock === null && expiringSoon === null && outOfStock === null) {
    return null;
  }

  return {
    in_stock: inStock ?? 0,
    low_stock: lowStock ?? 0,
    expiring_soon: expiringSoon ?? 0,
    out_of_stock: outOfStock ?? 0,
  };
}

function extractOverviewMix(inventoryOverview: any): InventoryStatusMixCounts | null {
  if (!inventoryOverview || typeof inventoryOverview !== 'object') return null;

  const inStock = toNonNegInt(
    inventoryOverview.in_stock_medicines ?? inventoryOverview.in_stock
  );
  const lowStock = toNonNegInt(
    inventoryOverview.low_stock_medicines ?? inventoryOverview.low_stock
  );
  const expiringSoon = toNonNegInt(
    inventoryOverview.expiring_medicines ??
      inventoryOverview.expiring_soon_medicines ??
      inventoryOverview.expiring_soon
  );
  const outOfStock = toNonNegInt(
    inventoryOverview.out_of_stock_medicines ?? inventoryOverview.out_of_stock
  );

  if (inStock === null && lowStock === null && expiringSoon === null && outOfStock === null) {
    return null;
  }

  return {
    in_stock: inStock ?? 0,
    low_stock: lowStock ?? 0,
    expiring_soon: expiringSoon ?? 0,
    out_of_stock: outOfStock ?? 0,
  };
}

export function resolveInventoryStatusMix(
  input: InventoryMixInput
): InventoryStatusMixCounts {
  const {
    dashboardSummary,
    inventoryOverview,
    medicines = [],
    inventoryItems = [],
    activeLowStockAlerts = [],
    lowStockCount = 0,
    backendLowStockCount = null,
    expiredCount = 0,
    expiredList = [],
    nowMs = Date.now(),
  } = input;

  const summaryMix = extractSummaryMix(dashboardSummary);
  const overviewMix = extractOverviewMix(inventoryOverview);
  const liveMix = computeLiveMedicineMix(medicines, nowMs);
  const invItemsMix = computeInventoryItemsMix(inventoryItems, nowMs);

  const summaryHasData = summaryMix !== null && sumMix(summaryMix) > 0;
  const overviewHasData = overviewMix !== null && sumMix(overviewMix) > 0;
  const liveHasData = sumMix(liveMix) > 0;
  const invHasData = sumMix(invItemsMix) > 0;

  const base: InventoryStatusMixCounts = summaryHasData
    ? { ...summaryMix! }
    : overviewHasData
    ? { ...overviewMix! }
    : liveHasData
    ? { ...liveMix }
    : invHasData
    ? { ...invItemsMix }
    : { in_stock: 0, low_stock: 0, expiring_soon: 0, out_of_stock: 0 };

  const alertsOutOfStock = Array.isArray(activeLowStockAlerts)
    ? activeLowStockAlerts.filter(
        (a: any) =>
          a?.isOutOfStock ||
          Number(a?.quantity ?? a?.stock_quantity ?? 0) <= 0
      ).length
    : 0;

  const alertsLowOnly = Array.isArray(activeLowStockAlerts)
    ? activeLowStockAlerts.filter(
        (a: any) =>
          !a?.isOutOfStock &&
          Number(a?.quantity ?? a?.stock_quantity ?? 0) > 0
      ).length
    : 0;

  // Never let a zero bucket erase known positive counts from overview, alerts, or live inventory
  if (base.in_stock === 0) {
    if (overviewMix && overviewMix.in_stock > 0) base.in_stock = overviewMix.in_stock;
    else if (liveMix.in_stock > 0) base.in_stock = liveMix.in_stock;
    else if (invItemsMix.in_stock > 0) base.in_stock = invItemsMix.in_stock;
  }

  if (base.out_of_stock === 0) {
    if (overviewMix && overviewMix.out_of_stock > 0) base.out_of_stock = overviewMix.out_of_stock;
    else if (liveMix.out_of_stock > 0) base.out_of_stock = liveMix.out_of_stock;
    else if (alertsOutOfStock > 0) base.out_of_stock = alertsOutOfStock;
    else if (invItemsMix.out_of_stock > 0) base.out_of_stock = invItemsMix.out_of_stock;
  }

  const authoritativeLowStock =
    toNonNegInt(backendLowStockCount) ??
    toNonNegInt(dashboardSummary?.low_stock_alerts) ??
    toNonNegInt(inventoryOverview?.low_stock_medicines);

  if (authoritativeLowStock !== null) {
    base.low_stock = authoritativeLowStock;
  } else if (base.low_stock === 0) {
    const derivedLow =
      alertsLowOnly > 0
        ? alertsLowOnly
        : Math.max(0, Number(lowStockCount || 0));
    if (overviewMix && overviewMix.low_stock > 0) base.low_stock = overviewMix.low_stock;
    else if (liveMix.low_stock > 0) base.low_stock = liveMix.low_stock;
    else if (invItemsMix.low_stock > 0) base.low_stock = invItemsMix.low_stock;
    else if (derivedLow > 0) {
      base.low_stock = derivedLow;
    }
  }

  if (base.expiring_soon === 0) {
    const apiExpiredAlerts =
      toNonNegInt(dashboardSummary?.expired_alerts) ??
      toNonNegInt(dashboardSummary?.expired_medicines_alerts);
    if (overviewMix && overviewMix.expiring_soon > 0) base.expiring_soon = overviewMix.expiring_soon;
    else if (liveMix.expiring_soon > 0) base.expiring_soon = liveMix.expiring_soon;
    else if (invItemsMix.expiring_soon > 0) base.expiring_soon = invItemsMix.expiring_soon;
    else if (apiExpiredAlerts && apiExpiredAlerts > 0) base.expiring_soon = apiExpiredAlerts;
    else if (expiredCount > 0) base.expiring_soon = expiredCount;
    else if (Array.isArray(expiredList) && expiredList.length > 0) {
      base.expiring_soon = expiredList.length;
    }
  }

  return base;
}

export function computeInventoryHealthProgress(
  statusMix: InventoryStatusMixCounts,
  apiProgress?: Partial<InventoryHealthPercentages> | null
): InventoryHealthPercentages {
  const counts: [keyof InventoryStatusMixCounts, number][] = [
    ['in_stock', Math.max(0, Number(statusMix.in_stock || 0))],
    ['low_stock', Math.max(0, Number(statusMix.low_stock || 0))],
    ['expiring_soon', Math.max(0, Number(statusMix.expiring_soon || 0))],
    ['out_of_stock', Math.max(0, Number(statusMix.out_of_stock || 0))],
  ];
  const total = counts.reduce((acc, [, v]) => acc + v, 0);

  if (total <= 0) {
    return {
      in_stock: 0,
      low_stock: 0,
      expiring_soon: 0,
      out_of_stock: 0,
    };
  }

  if (apiProgress && typeof apiProgress === 'object') {
    const parsePct = (val: unknown): number => {
      const n = Number(val ?? 0);
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
    };
    const apiVals: InventoryHealthPercentages = {
      in_stock: parsePct(apiProgress.in_stock),
      low_stock: parsePct(apiProgress.low_stock),
      expiring_soon: parsePct(apiProgress.expiring_soon),
      out_of_stock: parsePct(apiProgress.out_of_stock),
    };
    const apiSum =
      apiVals.in_stock + apiVals.low_stock + apiVals.expiring_soon + apiVals.out_of_stock;
    const consistent =
      apiSum > 0 &&
      counts.every(([k, count]) =>
        count > 0 ? apiVals[k] > 0 : apiVals[k] === 0
      );
    if (consistent) {
      return apiVals;
    }
  }

  const result: InventoryHealthPercentages = {
    in_stock: 0,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 0,
  };

  const nonZeroKeys = counts.filter(([, v]) => v > 0).map(([k]) => k);
  const lastNonZeroKey = nonZeroKeys[nonZeroKeys.length - 1];
  let runningPct = 0;

  for (const [key, value] of counts) {
    if (value <= 0) {
      result[key] = 0;
      continue;
    }
    if (key === lastNonZeroKey) {
      result[key] = Number(Math.max(0, 100 - runningPct).toFixed(2));
    } else {
      const pct = Number(((value / total) * 100).toFixed(2));
      result[key] = pct;
      runningPct = Number((runningPct + pct).toFixed(2));
    }
  }

  return result;
}
