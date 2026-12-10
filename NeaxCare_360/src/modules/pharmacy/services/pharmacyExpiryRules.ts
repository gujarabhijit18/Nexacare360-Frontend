/**
 * Pure helper utilities for Pharmacy Reports -> Expiry Intelligence & Risk Pipeline.
 * Merges live backend `/reports/pharmacy/expiry`, `/pharmacy/expiry-alerts`, and inventory items
 * without ever fabricating hardcoded or mock records.
 * Kept strictly erasable TypeScript so Node `--test` can import directly.
 */

export interface MergedExpiryRow {
  id: string | number;
  medicine_id: string | number;
  name: string;
  generic_name: string;
  category: string;
  unit: string;
  sku: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  price: number;
  days_until_expiry: number | null;
  status: string;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function parseDayStartMs(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed === 'N/A') return null;
  const dt = new Date(trimmed);
  if (isNaN(dt.getTime())) return null;
  dt.setHours(0, 0, 0, 0);
  return dt.getTime();
}

export function computeDaysUntilExpiry(
  expiryDate?: string | null,
  nowMs: number = Date.now()
): number | null {
  const expStartMs = parseDayStartMs(expiryDate);
  if (expStartMs === null) return null;
  const today = new Date(nowMs);
  today.setHours(0, 0, 0, 0);
  return Math.ceil((expStartMs - today.getTime()) / MS_PER_DAY);
}

function toFiniteNumber(val: any): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function cleanText(val: any): string {
  return String(val ?? '').replace(/\s+/g, ' ').trim();
}

function deriveExpiryStatus(daysLeft: number | null, rawStatus?: string | null): string {
  const s = cleanText(rawStatus);
  const lower = s.toLowerCase();
  if (daysLeft !== null) {
    if (daysLeft <= 0) return 'Expired';
    if (daysLeft <= 30) return 'Expiring Soon';
    if (daysLeft <= 60) return 'Expiring (<60d)';
    if (daysLeft <= 90) return 'Expiring (<90d)';
    if (daysLeft <= 180) return 'Expiring (<180d)';
  }
  if (lower === 'expired') return 'Expired';
  if (lower === 'expiring_soon' || lower === 'expiring soon') return 'Expiring Soon';
  return s || 'Expiring Soon';
}

export function mergeLiveExpiryItems(params: {
  expiryReportItems?: any[];
  expiryAlertItems?: any[];
  inventoryItems?: any[];
  medicines?: any[];
  nowMs?: number;
}): MergedExpiryRow[] {
  const nowMs = params.nowMs ?? Date.now();
  const invList = Array.isArray(params.inventoryItems) ? params.inventoryItems : [];
  const medList = Array.isArray(params.medicines) ? params.medicines : [];
  const reportList = Array.isArray(params.expiryReportItems) ? params.expiryReportItems : [];
  const alertList = Array.isArray(params.expiryAlertItems) ? params.expiryAlertItems : [];

  const lookupById = new Map<string, any>();
  const lookupBySku = new Map<string, any>();
  const lookupByName = new Map<string, any>();

  const registerLookup = (raw: any, isInventory: boolean) => {
    if (!raw || typeof raw !== 'object') return;
    const normalized = {
      id: raw.medicine_id ?? raw.dbId ?? raw.id,
      name: cleanText(raw.name || raw.medicine_name || raw.item_name),
      generic_name: cleanText(raw.generic_name || raw.genericName),
      category: cleanText(raw.category),
      unit: cleanText(raw.unit) || 'units',
      sku: cleanText(raw.sku || raw.barcode),
      batchNumber: cleanText(raw.batch_number || raw.batchNumber),
      expiryDate: cleanText(raw.expiry_date || raw.expiryDate),
      quantity: toFiniteNumber(isInventory ? (raw.stock_quantity ?? raw.quantity) : (raw.quantity ?? raw.stock_quantity)),
      price: toFiniteNumber(isInventory ? (raw.unit_price ?? raw.price) : (raw.price ?? raw.unit_price)),
    };
    const idKey = cleanText(normalized.id);
    if (idKey && !lookupById.has(idKey)) lookupById.set(idKey, normalized);
    const altDbKey = cleanText(raw.id);
    if (altDbKey && !lookupById.has(altDbKey)) lookupById.set(altDbKey, normalized);
    if (normalized.sku && normalized.sku !== '—') {
      const skuKey = normalized.sku.toLowerCase();
      if (!lookupBySku.has(skuKey)) lookupBySku.set(skuKey, normalized);
    }
    if (normalized.name) {
      const nameKey = normalized.name.toLowerCase();
      if (!lookupByName.has(nameKey)) lookupByName.set(nameKey, normalized);
    }
  };

  invList.forEach((it) => registerLookup(it, true));
  medList.forEach((m) => registerLookup(m, false));

  const findLookup = (item: any) => {
    const idCandidates = [item?.medicine_id, item?.item_id, item?.dbId, item?.id];
    for (const c of idCandidates) {
      const k = cleanText(c);
      if (k && lookupById.has(k)) return lookupById.get(k);
    }
    const skuKey = cleanText(item?.sku || item?.barcode).toLowerCase();
    if (skuKey && lookupBySku.has(skuKey)) return lookupBySku.get(skuKey);
    const nameKey = cleanText(item?.name || item?.medicine_name || item?.item_name).toLowerCase();
    if (nameKey && lookupByName.has(nameKey)) return lookupByName.get(nameKey);
    return null;
  };

  const mergedByKey = new Map<string, MergedExpiryRow>();

  const upsertItem = (raw: any, idx: number, requireWindowFilter: boolean) => {
    if (!raw || typeof raw !== 'object') return;
    const matched = findLookup(raw);

    const rawMedId = raw.medicine_id ?? raw.item_id ?? raw.dbId ?? raw.id ?? matched?.id;
    const rawName = cleanText(raw.name || raw.medicine_name || raw.item_name || matched?.name);
    const rawSku = cleanText(raw.sku || raw.barcode || matched?.sku);
    const rawBatch = cleanText(raw.batch_number || raw.batchNumber || matched?.batchNumber);
    const rawExp = cleanText(raw.expiry_date || raw.expiryDate || matched?.expiryDate);

    const apiDays = toFiniteNumber(raw.days_until_expiry);
    const computedDays = rawExp && rawExp !== '—' ? computeDaysUntilExpiry(rawExp, nowMs) : null;
    const daysLeft = apiDays !== null ? apiDays : computedDays;
    const statusText = cleanText(raw.status);
    const isExplicitAlertStatus =
      statusText.toLowerCase() === 'expired' ||
      statusText.toLowerCase() === 'expiring soon' ||
      statusText.toLowerCase() === 'expiring_soon';

    if (requireWindowFilter) {
      if (!isExplicitAlertStatus && (daysLeft === null || daysLeft > 365)) {
        return;
      }
    }

    const dedupeKey =
      (cleanText(rawMedId) ? `id:${cleanText(rawMedId)}` : '') ||
      (rawSku && rawSku !== '—' ? `sku:${rawSku.toLowerCase()}` : '') ||
      (rawName ? `name:${rawName.toLowerCase()}::${rawExp || 'na'}` : `idx:${idx}`);

    const qty =
      toFiniteNumber(raw.stock_quantity ?? raw.quantity) ??
      matched?.quantity ??
      0;
    const price =
      toFiniteNumber(raw.unit_price ?? raw.price) ??
      matched?.price ??
      0;

    const candidate: MergedExpiryRow = {
      id: raw.id ?? raw.medicine_id ?? matched?.id ?? `EXP-${rawSku || idx}`,
      medicine_id: rawMedId || matched?.id || idx + 1,
      name: rawName || `Medicine #${rawMedId || idx + 1}`,
      generic_name: cleanText(raw.generic_name || raw.genericName || matched?.generic_name),
      category: cleanText(raw.category || matched?.category),
      unit: cleanText(raw.unit || matched?.unit) || 'units',
      sku: rawSku || '—',
      batchNumber: rawBatch || '—',
      expiryDate: rawExp || '—',
      quantity: qty,
      price,
      days_until_expiry: daysLeft,
      status: deriveExpiryStatus(daysLeft, statusText),
    };

    const existing = mergedByKey.get(dedupeKey);
    if (!existing) {
      mergedByKey.set(dedupeKey, candidate);
      return;
    }

    mergedByKey.set(dedupeKey, {
      ...existing,
      name: existing.name || candidate.name,
      generic_name: existing.generic_name || candidate.generic_name,
      category: existing.category || candidate.category,
      unit: existing.unit !== 'units' ? existing.unit : candidate.unit,
      sku: existing.sku !== '—' ? existing.sku : candidate.sku,
      batchNumber: existing.batchNumber !== '—' ? existing.batchNumber : candidate.batchNumber,
      expiryDate: existing.expiryDate !== '—' ? existing.expiryDate : candidate.expiryDate,
      quantity: existing.quantity > 0 ? existing.quantity : candidate.quantity,
      price: existing.price > 0 ? existing.price : candidate.price,
      days_until_expiry: existing.days_until_expiry ?? candidate.days_until_expiry,
      status: existing.status || candidate.status,
    });
  };

  reportList.forEach((it, idx) => upsertItem(it, idx, false));
  alertList.forEach((it, idx) => upsertItem(it, idx, false));
  invList.forEach((it, idx) => upsertItem(it, idx, true));
  medList.forEach((it, idx) => upsertItem(it, idx, true));

  return Array.from(mergedByKey.values()).sort((a, b) => {
    const dA = a.days_until_expiry;
    const dB = b.days_until_expiry;
    if (dA === null && dB === null) return a.name.localeCompare(b.name);
    if (dA === null) return 1;
    if (dB === null) return -1;
    if (dA !== dB) return dA - dB;
    return a.name.localeCompare(b.name);
  });
}

export function computeExpiryIntelligenceMetrics(params: {
  mergedItems: MergedExpiryRow[];
  expiryApiData?: any;
  inventoryTotalMedicines?: number;
  medicinesCount?: number;
}): {
  totalMeds: number;
  expiredMeds: number;
  expiring30: number;
  expiring60: number;
  expiring90: number;
  wastageLoss: number;
} {
  const items = Array.isArray(params.mergedItems) ? params.mergedItems : [];
  const api = params.expiryApiData || null;

  let mergedExpired = 0;
  let merged30 = 0;
  let merged60 = 0;
  let merged90 = 0;
  let calculatedWastage = 0;

  for (const row of items) {
    const d = row.days_until_expiry;
    const isExpired = (d !== null && d <= 0) || row.status.toLowerCase() === 'expired';
    if (isExpired) {
      mergedExpired += 1;
      calculatedWastage += Number(row.price || 0) * Number(row.quantity || 0);
    } else if (d !== null && d > 0 && d <= 30) {
      merged30 += 1;
    } else if (d !== null && d > 30 && d <= 60) {
      merged60 += 1;
    } else if (d !== null && d > 60 && d <= 90) {
      merged90 += 1;
    }
  }

  const apiTotal = toFiniteNumber(api?.total_medicines) ?? 0;
  const apiExpired = toFiniteNumber(api?.expired_medicines) ?? 0;
  const api30 = toFiniteNumber(api?.expiring_30_days) ?? 0;
  const api60 = toFiniteNumber(api?.expiring_60_days) ?? 0;
  const api90 = toFiniteNumber(api?.expiring_90_days) ?? 0;

  const totalMeds = Math.max(
    apiTotal,
    Number(params.inventoryTotalMedicines || 0),
    Number(params.medicinesCount || 0),
    items.length
  );

  const expiredMeds = Math.max(apiExpired, mergedExpired);
  const expiring30 = Math.max(api30, merged30);
  const expiring60 = Math.max(api60, merged60);
  const expiring90 = Math.max(api90, merged90);

  const apiWastage = toFiniteNumber(api?.wastage_valuation ?? api?.wastageValuation);
  const wastageLoss =
    apiWastage !== null && apiWastage > 0
      ? apiWastage
      : Math.round(calculatedWastage * 100) / 100;

  return {
    totalMeds,
    expiredMeds,
    expiring30,
    expiring60,
    expiring90,
    wastageLoss,
  };
}
