export interface NormalizedTopMedicine {
  medicine_id?: number | string;
  medicine_name: string;
  quantity_sold: number;
  total_revenue: number;
  generic_name?: string;
  sku?: string;
  unit_price?: number;
}

export interface NormalizedSalesReport {
  period: string;
  total_sales: number;
  invoice_count: number;
  top_medicines: NormalizedTopMedicine[];
  daily_sales?: any[];
  monthly_sales?: any[];
}

export interface MedicineCatalogLookup {
  byId: Map<string, string>;
  byNumericId: Map<string, string>;
  bySku: Map<string, string>;
  byNameLower: Map<string, string>;
  priceById: Map<string, number>;
  priceByNameLower: Map<string, number>;
  catalogNames: Array<{ name: string; lower: string; price: number }>;
}

export type SalesReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all' | string;

export function isPlaceholderMedicineName(value: unknown): boolean {
  const s = String(value ?? '').trim();
  if (!s) return true;
  const lower = s.toLowerCase();
  if (
    lower === 'unknown' ||
    lower === 'unknown medicine' ||
    lower === 'prescribed medicine' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === 'null' ||
    lower === 'undefined'
  ) {
    return true;
  }
  return /^(medicine|item|med|product)\s*#?\s*\d+$/i.test(s);
}

/**
 * Swagger GET /api/v1/reports/pharmacy/sales returns PharmacySalesItemResponse rows:
 * { id, invoice_number, invoice_date, patient_id, patient_name, payment_mode, total_amount, status }.
 * Those are invoice records, NOT medicine rows.
 */
export function isInvoiceSummaryRow(row: any): boolean {
  if (!row || typeof row !== 'object') return false;

  const hasExplicitMedicineIdentity = Boolean(
    row.medicine_name ||
      row.medicineName ||
      row.drug_name ||
      row.drugName ||
      row.product_name ||
      row.productName ||
      row.item_name ||
      row.itemName ||
      row.medicine_id != null ||
      row.medicineId != null ||
      row.item_id != null ||
      row.itemId != null ||
      row.quantity_sold != null ||
      row.quantitySold != null ||
      row.units_sold != null ||
      row.unitsSold != null ||
      row.total_quantity != null ||
      row.totalQuantity != null ||
      row.total_sold_quantity != null ||
      row.totalSoldQuantity != null ||
      (row.medicine && typeof row.medicine === 'object') ||
      (typeof row.medicine === 'string' && row.medicine.trim() !== '')
  );

  if (hasExplicitMedicineIdentity) {
    return false;
  }

  return Boolean(
    row.invoice_number != null ||
      row.invoiceNumber != null ||
      row.invoice_no != null ||
      row.invoice_date != null ||
      row.invoiceDate != null ||
      row.patient_name != null ||
      row.patientName != null ||
      row.payment_mode != null ||
      row.paymentMode != null
  );
}

function registerCatalogEntry(lookup: MedicineCatalogLookup, raw: any): void {
  if (!raw || typeof raw !== 'object') return;
  const name = String(
    raw.name ||
      raw.medicine_name ||
      raw.medicineName ||
      raw.item_name ||
      raw.itemName ||
      raw.product_name ||
      raw.productName ||
      raw.title ||
      ''
  ).trim();
  if (!name || isPlaceholderMedicineName(name)) return;

  const price =
    Number(
      raw.price ??
        raw.unit_price ??
        raw.unitPrice ??
        raw.selling_price ??
        raw.sellingPrice ??
        raw.mrp ??
        raw.unit_cost ??
        raw.unitCost ??
        0
    ) || 0;
  const lowerName = name.toLowerCase();
  lookup.byNameLower.set(lowerName, name);
  if (price > 0 && !lookup.priceByNameLower.has(lowerName)) {
    lookup.priceByNameLower.set(lowerName, price);
  }
  lookup.catalogNames.push({ name, lower: lowerName, price });

  const idCandidates = [raw.id, raw.dbId, raw.medicine_id, raw.medicineId, raw.item_id, raw.itemId];
  for (const idVal of idCandidates) {
    if (idVal === undefined || idVal === null || String(idVal).trim() === '') continue;
    const rawKey = String(idVal).trim().toLowerCase();
    lookup.byId.set(rawKey, name);
    if (price > 0) lookup.priceById.set(rawKey, price);
    const digits = rawKey.replace(/\D/g, '');
    if (digits) {
      if (!lookup.byNumericId.has(digits)) {
        lookup.byNumericId.set(digits, name);
      }
      if (price > 0 && !lookup.priceById.has(digits)) {
        lookup.priceById.set(digits, price);
      }
    }
  }

  const sku = String(raw.sku || raw.medicine_sku || raw.item_code || raw.code || '').trim().toLowerCase();
  if (sku) {
    lookup.bySku.set(sku, name);
  }
}

export function buildMedicineNameLookup(medicines: any[] = [], inventoryItems: any[] = []): MedicineCatalogLookup {
  const lookup: MedicineCatalogLookup = {
    byId: new Map(),
    byNumericId: new Map(),
    bySku: new Map(),
    byNameLower: new Map(),
    priceById: new Map(),
    priceByNameLower: new Map(),
    catalogNames: [],
  };

  if (Array.isArray(medicines)) {
    medicines.forEach((m) => registerCatalogEntry(lookup, m));
  }
  if (Array.isArray(inventoryItems)) {
    inventoryItems.forEach((i) => registerCatalogEntry(lookup, i));
  }
  return lookup;
}

function lookupNameByIdOrSku(rawId: unknown, rawSku: unknown, lookup: MedicineCatalogLookup): string | null {
  if (rawId !== undefined && rawId !== null && String(rawId).trim() !== '') {
    const key = String(rawId).trim().toLowerCase();
    if (lookup.byId.has(key)) return lookup.byId.get(key) || null;
    const digits = key.replace(/\D/g, '');
    if (digits && lookup.byNumericId.has(digits)) return lookup.byNumericId.get(digits) || null;
  }
  if (rawSku !== undefined && rawSku !== null && String(rawSku).trim() !== '') {
    const skuKey = String(rawSku).trim().toLowerCase();
    if (lookup.bySku.has(skuKey)) return lookup.bySku.get(skuKey) || null;
  }
  return null;
}

export function lookupCatalogPrice(row: any, resolvedName: string, lookup: MedicineCatalogLookup): number {
  const isInvoice = isInvoiceSummaryRow(row);
  const idCandidates = [
    row?.medicine_id,
    row?.medicineId,
    row?.item_id,
    row?.itemId,
    row?.medicine?.id,
    row?.item?.id,
    ...(isInvoice ? [] : [row?.id]),
  ];

  for (const idVal of idCandidates) {
    if (idVal === undefined || idVal === null || String(idVal).trim() === '') continue;
    const key = String(idVal).trim().toLowerCase();
    if (lookup.priceById.has(key)) {
      const p = lookup.priceById.get(key) || 0;
      if (p > 0) return p;
    }
    const digits = key.replace(/\D/g, '');
    if (digits && lookup.priceById.has(digits)) {
      const p = lookup.priceById.get(digits) || 0;
      if (p > 0) return p;
    }
  }

  const nameLower = String(resolvedName || '').trim().toLowerCase();
  if (nameLower && lookup.priceByNameLower.has(nameLower)) {
    return lookup.priceByNameLower.get(nameLower) || 0;
  }

  return 0;
}

export function resolveMedicineDisplayName(row: any, lookup: MedicineCatalogLookup): string | null {
  if (!row || typeof row !== 'object') return null;

  const isInvoice = isInvoiceSummaryRow(row);
  const directCandidates = [
    row.medicine?.medicine_name,
    row.medicine?.medicineName,
    row.medicine?.name,
    row.item?.item_name,
    row.item?.medicine_name,
    row.item?.name,
    row.medicine_name,
    row.medicineName,
    row.drug_name,
    row.drugName,
    row.product_name,
    row.productName,
    row.item_name,
    row.itemName,
    row.title,
    row.name,
    typeof row.medicine === 'string' ? row.medicine : '',
  ];

  for (const candidate of directCandidates) {
    const text = String(candidate ?? '').trim();
    if (text && !isPlaceholderMedicineName(text)) {
      return lookup.byNameLower.get(text.toLowerCase()) || text;
    }
  }

  const idCandidates = [
    row.medicine_id,
    row.medicineId,
    row.item_id,
    row.itemId,
    row.medicine?.id,
    row.item?.id,
    ...(isInvoice ? [] : [row.id]),
  ];
  const skuCandidate = row.sku || row.medicine_sku || row.item_code || row.code;

  for (const idCandidate of idCandidates) {
    const resolved = lookupNameByIdOrSku(idCandidate, skuCandidate, lookup);
    if (resolved) return resolved;
  }

  const explicitMedId = row.medicine_id ?? row.medicineId ?? row.item_id ?? row.itemId ?? row.medicine?.id ?? row.item?.id;
  if (!isInvoice && explicitMedId !== undefined && explicitMedId !== null && String(explicitMedId).trim() !== '') {
    return `Medicine #${explicitMedId}`;
  }

  return null;
}

export function filterInvoicesBySalesPeriod(invoices: any[], period: SalesReportPeriod, nowDate: Date = new Date()): any[] {
  if (!Array.isArray(invoices) || invoices.length === 0) return [];
  const cleanPeriod = String(period || 'all').toLowerCase().trim();
  if (cleanPeriod === 'all' || !cleanPeriod) return invoices;

  const currentYear = nowDate.getFullYear();
  const currentMonth = nowDate.getMonth();
  const currentDate = nowDate.getDate();

  return invoices.filter((inv) => {
    const rawDate = inv.date || inv.created_at || inv.createdAt || inv.invoice_date || inv.invoiceDate || inv.created_date;
    if (!rawDate) return false;
    const invDate = new Date(rawDate);
    if (isNaN(invDate.getTime())) return false;

    if (cleanPeriod === 'daily') {
      return invDate.getFullYear() === currentYear && invDate.getMonth() === currentMonth && invDate.getDate() === currentDate;
    }
    if (cleanPeriod === 'weekly') {
      const oneWeekAgo = new Date(currentYear, currentMonth, currentDate - 6, 0, 0, 0, 0);
      const endOfToday = new Date(currentYear, currentMonth, currentDate, 23, 59, 59, 999);
      return invDate >= oneWeekAgo && invDate <= endOfToday;
    }
    if (cleanPeriod === 'monthly') {
      return invDate.getMonth() === currentMonth && invDate.getFullYear() === currentYear;
    }
    if (cleanPeriod === 'yearly') {
      return invDate.getFullYear() === currentYear;
    }
    return true;
  });
}

function finalizeStatFields(stat: NormalizedTopMedicine, fallbackPrice: number = 0): NormalizedTopMedicine {
  const rev = Math.round(Number(stat.total_revenue || 0) * 100) / 100;
  const qty = Number(stat.quantity_sold || 0);
  const unitPrice =
    qty > 0 && rev > 0
      ? Math.round((rev / qty) * 100) / 100
      : Math.round((Number(stat.unit_price || 0) || fallbackPrice || 0) * 100) / 100;
  return {
    ...stat,
    total_revenue: rev,
    ...(unitPrice > 0 ? { unit_price: unitPrice } : {}),
  };
}

function mergeMedicineStat(
  medMap: Map<string, NormalizedTopMedicine>,
  name: string,
  qty: number,
  rev: number,
  extra?: Partial<NormalizedTopMedicine>
): void {
  const key = name.trim().toLowerCase();
  const existing = medMap.get(key) || {
    medicine_name: name.trim(),
    quantity_sold: 0,
    total_revenue: 0,
    ...(extra?.medicine_id !== undefined ? { medicine_id: extra.medicine_id } : {}),
    ...(extra?.generic_name ? { generic_name: extra.generic_name } : {}),
    ...(extra?.sku ? { sku: extra.sku } : {}),
    ...(extra?.unit_price && extra.unit_price > 0 ? { unit_price: extra.unit_price } : {}),
  };
  if (isPlaceholderMedicineName(existing.medicine_name) && !isPlaceholderMedicineName(name)) {
    existing.medicine_name = name.trim();
  }
  if (existing.medicine_id === undefined && extra?.medicine_id !== undefined) {
    existing.medicine_id = extra.medicine_id;
  }
  existing.quantity_sold += qty;
  existing.total_revenue = Math.round((existing.total_revenue + rev) * 100) / 100;
  if (existing.quantity_sold > 0 && existing.total_revenue > 0) {
    existing.unit_price = Math.round((existing.total_revenue / existing.quantity_sold) * 100) / 100;
  } else if (extra?.unit_price && extra.unit_price > 0) {
    existing.unit_price = extra.unit_price;
  }
  medMap.set(key, existing);
}

export function aggregateTopMedicinesFromInvoices(
  invoices: any[],
  period: SalesReportPeriod,
  lookup: MedicineCatalogLookup,
  options: { allowAllPeriodFallback?: boolean; limit?: number; nowDate?: Date } = {}
): { filteredInvoices: any[]; totalSales: number; invoiceCount: number; topMedicines: NormalizedTopMedicine[] } {
  const nowDate = options.nowDate || new Date();
  let filtered = filterInvoicesBySalesPeriod(invoices, period, nowDate);
  if (filtered.length === 0 && options.allowAllPeriodFallback && Array.isArray(invoices) && invoices.length > 0) {
    filtered = invoices;
  }

  const activeInvoices = filtered.filter((inv) => {
    const status = String(inv?.status ?? inv?.paymentStatus ?? inv?.payment_status ?? '').trim().toLowerCase();
    return !['cancelled', 'canceled', 'void', 'voided', 'refunded'].includes(status);
  });

  const totalSales = activeInvoices.reduce((sum, inv) => sum + Number(inv.totalAmount ?? inv.total_amount ?? inv.total ?? inv.grand_total ?? 0), 0);
  const invoiceCount = activeInvoices.length;
  const medMap = new Map<string, NormalizedTopMedicine>();

  activeInvoices.forEach((inv) => {
    const invTotal = Number(inv.totalAmount ?? inv.total_amount ?? inv.total ?? inv.grand_total ?? 0);
    const invItems: any[] = Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : [];

    if (invItems.length > 0) {
      invItems.forEach((item: any) => {
        const resolved = resolveMedicineDisplayName(item, lookup);
        if (!resolved) return;

        const rawQty =
          Number(item.quantity ?? item.qty ?? item.quantity_sold ?? item.units_sold ?? item.units ?? item.count ?? 1) || 1;
        const returnedQty = Math.max(0, Number(item.returned_quantity ?? item.returnedQuantity ?? 0) || 0);
        if (returnedQty >= rawQty && rawQty > 0) {
          return;
        }
        const netQty = Math.max(1, rawQty - returnedQty);

        let p = Number(
          item.line_total ??
            item.lineTotal ??
            item.totalPrice ??
            item.total_price ??
            item.total_amount ??
            item.totalAmount ??
            item.amount ??
            item.total ??
            0
        );
        const catalogPrice = lookupCatalogPrice(item, resolved, lookup);
        const u =
          Number(item.unitPrice ?? item.unit_price ?? item.price ?? item.rate ?? item.selling_price ?? 0) ||
          catalogPrice;

        if (returnedQty > 0 && rawQty > 0) {
          if (u > 0) {
            p = Math.round(u * netQty * 100) / 100;
          } else if (p > 0) {
            p = Math.round(p * (netQty / rawQty) * 100) / 100;
          }
        }

        if (p <= 0 && u > 0) {
          p = Math.round(u * netQty * 100) / 100;
        } else if (p <= 0 && invTotal > 0) {
          p = Math.round((invTotal / invItems.length) * 100) / 100;
        }

        const effectiveUnitPrice = u > 0 ? u : (netQty > 0 && p > 0 ? Math.round((p / netQty) * 100) / 100 : 0);
        mergeMedicineStat(medMap, resolved, netQty, p, {
          medicine_id: item.medicineId ?? item.medicine_id ?? item.item_id,
          sku: item.sku,
          ...(effectiveUnitPrice > 0 ? { unit_price: effectiveUnitPrice } : {}),
        });
      });
      return;
    }

    const rawMedsStr = String(inv.medicines || inv.medicine_name || inv.medicineName || inv.items_detail || '').trim();
    if (rawMedsStr && rawMedsStr !== 'N/A' && rawMedsStr !== 'No items') {
      const parts = rawMedsStr.split(',').map((s) => s.trim()).filter(Boolean);
      const perPart = parts.length > 0 && invTotal > 0 ? invTotal / parts.length : 0;

      parts.forEach((part) => {
        const matchQty = part.match(/\((\d+)\)/);
        const q = Math.max(1, matchQty ? Number(matchQty[1]) : 1);
        let cleanName = part.replace(/\(\d+\)/g, '').trim() || part;
        if (isPlaceholderMedicineName(cleanName)) return;

        const exactMatch = lookup.byNameLower.get(cleanName.toLowerCase());
        const matchedEntry = exactMatch
          ? { name: exactMatch, price: lookup.priceByNameLower.get(exactMatch.toLowerCase()) || 0 }
          : lookup.catalogNames.find((c) => c.lower.includes(cleanName.toLowerCase()) || cleanName.toLowerCase().includes(c.lower));
        if (matchedEntry?.name) cleanName = matchedEntry.name;

        let p = perPart;
        const unitPrice = matchedEntry?.price || (q > 0 && p > 0 ? Math.round((p / q) * 100) / 100 : 0);
        if (p <= 0 && unitPrice > 0) {
          p = unitPrice * q;
        }
        mergeMedicineStat(medMap, cleanName, q, p, {
          ...(unitPrice > 0 ? { unit_price: unitPrice } : {}),
        });
      });
    }
  });

  const sorted = Array.from(medMap.values()).sort(
    (a, b) => b.total_revenue - a.total_revenue || b.quantity_sold - a.quantity_sold || a.medicine_name.localeCompare(b.medicine_name)
  );

  return {
    filteredInvoices: filtered,
    totalSales: Math.round(totalSales * 100) / 100,
    invoiceCount,
    topMedicines: options.limit && options.limit > 0 ? sorted.slice(0, options.limit) : sorted,
  };
}

export function extractTopMedicinesFromApiPayload(
  rawObj: any,
  lookup: MedicineCatalogLookup,
  totalSales: number = 0
): NormalizedTopMedicine[] {
  if (!rawObj) return [];

  let itemsList: any[] = [];
  if (Array.isArray(rawObj.top_medicines)) {
    itemsList = rawObj.top_medicines;
  } else if (Array.isArray(rawObj.topMedicines)) {
    itemsList = rawObj.topMedicines;
  } else if (Array.isArray(rawObj.top_selling_medicines)) {
    itemsList = rawObj.top_selling_medicines;
  } else if (Array.isArray(rawObj.topSellingMedicines)) {
    itemsList = rawObj.topSellingMedicines;
  } else if (Array.isArray(rawObj.sales_by_medicine)) {
    itemsList = rawObj.sales_by_medicine;
  } else if (Array.isArray(rawObj.salesByMedicine)) {
    itemsList = rawObj.salesByMedicine;
  } else if (Array.isArray(rawObj.medicines)) {
    itemsList = rawObj.medicines;
  } else if (Array.isArray(rawObj.data?.top_medicines)) {
    itemsList = rawObj.data.top_medicines;
  } else if (Array.isArray(rawObj.data?.topMedicines)) {
    itemsList = rawObj.data.topMedicines;
  } else if (Array.isArray(rawObj.items) && !rawObj.items.every(isInvoiceSummaryRow)) {
    itemsList = rawObj.items;
  } else if (Array.isArray(rawObj) && !rawObj.every(isInvoiceSummaryRow)) {
    itemsList = rawObj;
  }

  const nonInvoiceRows = itemsList.filter((it) => it && typeof it === 'object' && !isInvoiceSummaryRow(it));
  const medMap = new Map<string, NormalizedTopMedicine>();

  nonInvoiceRows.forEach((it) => {
    const resolvedName = resolveMedicineDisplayName(it, lookup);
    if (!resolvedName) return;

    const catalogPrice = lookupCatalogPrice(it, resolvedName, lookup);
    const uPrice =
      Number(
        it.unit_price ??
          it.unitPrice ??
          it.avg_price ??
          it.avgPrice ??
          it.average_price ??
          it.averagePrice ??
          it.selling_price ??
          it.sellingPrice ??
          it.price ??
          it.rate ??
          it.mrp ??
          it.unit_cost ??
          it.unitCost ??
          it.medicine?.unit_price ??
          it.medicine?.price ??
          0
      ) || catalogPrice;

    let qty = Number(
      it.quantity_sold ??
        it.quantitySold ??
        it.total_sold_quantity ??
        it.totalSoldQuantity ??
        it.total_quantity ??
        it.totalQuantity ??
        it.units_sold ??
        it.unitsSold ??
        it.sold_quantity ??
        it.soldQuantity ??
        it.sold_qty ??
        it.soldQty ??
        it.total_units ??
        it.totalUnits ??
        it.quantity ??
        it.qty ??
        it.units ??
        it.count ??
        0
    );
    let rev = Number(
      it.total_revenue ??
        it.totalRevenue ??
        it.total_sales ??
        it.totalSales ??
        it.sales_amount ??
        it.salesAmount ??
        it.revenue_amount ??
        it.revenueAmount ??
        it.net_revenue ??
        it.netRevenue ??
        it.gross_revenue ??
        it.grossRevenue ??
        it.net_sales ??
        it.netSales ??
        it.gross_sales ??
        it.grossSales ??
        it.revenue ??
        it.total_amount ??
        it.totalAmount ??
        it.total_price ??
        it.totalPrice ??
        it.line_total ??
        it.lineTotal ??
        it.subtotal ??
        it.sub_total ??
        it.total_value ??
        it.totalValue ??
        it.amount ??
        it.value ??
        it.total_cost ??
        it.totalCost ??
        it.total ??
        0
    );

    if (qty <= 0) {
      qty = uPrice > 0 && rev > 0 ? Math.max(1, Math.round(rev / uPrice)) : 1;
    }
    if (rev <= 0 && uPrice > 0) {
      rev = Math.round(uPrice * qty * 100) / 100;
    } else if (rev <= 0 && totalSales > 0 && nonInvoiceRows.length === 1) {
      rev = totalSales;
    }

    const medId = it.medicine_id ?? it.medicineId ?? it.item_id ?? it.itemId ?? it.medicine?.id;
    const effectiveUnitPrice = qty > 0 && rev > 0 ? Math.round((rev / qty) * 100) / 100 : uPrice;
    mergeMedicineStat(medMap, resolvedName, qty, rev, {
      ...(medId !== undefined ? { medicine_id: medId } : {}),
      ...(it.generic_name || it.medicine?.generic_name ? { generic_name: it.generic_name || it.medicine?.generic_name } : {}),
      ...(it.sku || it.medicine?.sku ? { sku: it.sku || it.medicine?.sku } : {}),
      ...(effectiveUnitPrice > 0 ? { unit_price: effectiveUnitPrice } : {}),
    });
  });

  return Array.from(medMap.values()).sort(
    (a, b) => b.total_revenue - a.total_revenue || b.quantity_sold - a.quantity_sold || a.medicine_name.localeCompare(b.medicine_name)
  );
}

export function mergeAndBackfillTopMedicines(
  apiTopMeds: NormalizedTopMedicine[],
  invoiceTopMeds: NormalizedTopMedicine[],
  lookup: MedicineCatalogLookup
): NormalizedTopMedicine[] {
  // When backend did NOT return top_medicines (empty or invoice-only response), use active invoice breakdown as fallback.
  if (!Array.isArray(apiTopMeds) || apiTopMeds.length === 0) {
    return (Array.isArray(invoiceTopMeds) ? invoiceTopMeds : [])
      .map((invRow) => finalizeStatFields(invRow, lookupCatalogPrice(invRow, invRow.medicine_name, lookup)))
      .sort((a, b) => b.total_revenue - a.total_revenue || b.quantity_sold - a.quantity_sold || a.medicine_name.localeCompare(b.medicine_name));
  }

  const invById = new Map<string, NormalizedTopMedicine>();
  const invByName = new Map<string, NormalizedTopMedicine>();

  invoiceTopMeds.forEach((invRow) => {
    const nameKey = String(invRow.medicine_name || '').trim().toLowerCase();
    if (nameKey && !invByName.has(nameKey)) {
      invByName.set(nameKey, invRow);
    }
    if (invRow.medicine_id !== undefined && invRow.medicine_id !== null && String(invRow.medicine_id).trim() !== '') {
      const rawId = String(invRow.medicine_id).trim().toLowerCase();
      if (!invById.has(rawId)) invById.set(rawId, invRow);
      const digits = rawId.replace(/\D/g, '');
      if (digits && !invById.has(digits)) invById.set(digits, invRow);
    }
  });

  const findInvoiceMatch = (row: NormalizedTopMedicine): NormalizedTopMedicine | undefined => {
    if (row.medicine_id !== undefined && row.medicine_id !== null && String(row.medicine_id).trim() !== '') {
      const rawId = String(row.medicine_id).trim().toLowerCase();
      if (invById.has(rawId)) return invById.get(rawId);
      const digits = rawId.replace(/\D/g, '');
      if (digits && invById.has(digits)) return invById.get(digits);
    }
    const nameKey = String(row.medicine_name || '').trim().toLowerCase();
    return nameKey ? invByName.get(nameKey) : undefined;
  };

  // Strict 1:1 parity with backend top_medicines: preserve the exact list of medicines returned by backend
  // and only backfill zero/missing revenue and unit_price from matching invoice items or catalog prices.
  const enriched = apiTopMeds.map((row) => {
    const invMatch = findInvoiceMatch(row);
    const qty = Number(row.quantity_sold || 0) || (invMatch?.quantity_sold ?? 1);
    let rev = Number(row.total_revenue || 0);
    const catalogPrice = lookupCatalogPrice(row, row.medicine_name, lookup);

    if (rev <= 0 && invMatch && invMatch.total_revenue > 0) {
      if (invMatch.quantity_sold === qty) {
        rev = invMatch.total_revenue;
      } else if (invMatch.quantity_sold > 0) {
        rev = Math.round(((invMatch.total_revenue / invMatch.quantity_sold) * qty) * 100) / 100;
      }
    }

    if (rev <= 0) {
      const unitP = Number(row.unit_price || 0) || catalogPrice;
      if (unitP > 0 && qty > 0) {
        rev = Math.round(unitP * qty * 100) / 100;
      }
    }

    return finalizeStatFields(
      {
        ...row,
        ...(row.medicine_id === undefined && invMatch?.medicine_id !== undefined ? { medicine_id: invMatch.medicine_id } : {}),
        quantity_sold: qty,
        total_revenue: rev,
      },
      catalogPrice
    );
  });

  return enriched.sort(
    (a, b) => b.total_revenue - a.total_revenue || b.quantity_sold - a.quantity_sold || a.medicine_name.localeCompare(b.medicine_name)
  );
}

export function enrichTopMedicinesWithCatalog(
  topMedicines: any[] = [],
  lookup: MedicineCatalogLookup,
  invoiceTopMeds: NormalizedTopMedicine[] = []
): NormalizedTopMedicine[] {
  const medMap = new Map<string, NormalizedTopMedicine>();

  if (Array.isArray(topMedicines)) {
    topMedicines.forEach((row) => {
      if (!row || typeof row !== 'object' || isInvoiceSummaryRow(row)) return;
      const resolved = resolveMedicineDisplayName(row, lookup);
      if (!resolved) return;
      const qty = Number(row.quantity_sold ?? row.quantity ?? 0) || 1;
      const catalogPrice = lookupCatalogPrice(row, resolved, lookup);
      const uPrice = Number(row.unit_price ?? row.unitPrice ?? row.price ?? 0) || catalogPrice;
      let rev = Number(row.total_revenue ?? row.revenue ?? 0) || 0;
      if (rev <= 0 && uPrice > 0) {
        rev = Math.round(uPrice * qty * 100) / 100;
      }
      mergeMedicineStat(medMap, resolved, qty, rev, {
        medicine_id: row.medicine_id ?? row.medicineId,
        generic_name: row.generic_name,
        sku: row.sku,
        ...(uPrice > 0 ? { unit_price: uPrice } : {}),
      });
    });
  }

  const normalizedRows = Array.from(medMap.values());
  if (invoiceTopMeds.length > 0) {
    return mergeAndBackfillTopMedicines(normalizedRows, invoiceTopMeds, lookup);
  }

  return normalizedRows
    .map((item) => finalizeStatFields(item, lookupCatalogPrice(item, item.medicine_name, lookup)))
    .sort((a, b) => b.total_revenue - a.total_revenue || b.quantity_sold - a.quantity_sold || a.medicine_name.localeCompare(b.medicine_name));
}

export function normalizePharmacySalesReport(params: {
  apiResponse: any;
  period: SalesReportPeriod;
  invoices?: any[];
  medicines?: any[];
  inventoryItems?: any[];
  nowDate?: Date;
}): NormalizedSalesReport {
  const { apiResponse, period, invoices = [], medicines = [], inventoryItems = [], nowDate } = params;
  const cleanPeriod = String(period || 'monthly').toLowerCase().trim() || 'monthly';
  const lookup = buildMedicineNameLookup(medicines, inventoryItems);

  const raw = apiResponse?.data ?? apiResponse;
  let rawObj = raw;
  if (rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj) && rawObj.data && typeof rawObj.data === 'object' && !Array.isArray(rawObj.data)) {
    rawObj = rawObj.data;
  }

  const isValidApiReport = Boolean(
    rawObj &&
      typeof rawObj === 'object' &&
      rawObj.success !== false &&
      (rawObj.period !== undefined ||
        rawObj.total_sales !== undefined ||
        rawObj.totalSales !== undefined ||
        rawObj.invoice_count !== undefined ||
        rawObj.invoiceCount !== undefined ||
        rawObj.total_invoices !== undefined ||
        rawObj.totalInvoices !== undefined ||
        rawObj.total_revenue !== undefined ||
        rawObj.totalRevenue !== undefined ||
        Array.isArray(rawObj.top_medicines) ||
        Array.isArray(rawObj.topMedicines) ||
        Array.isArray(rawObj))
  );

  if (!isValidApiReport) {
    const computed = aggregateTopMedicinesFromInvoices(invoices, cleanPeriod, lookup, { nowDate });
    return {
      period: cleanPeriod,
      total_sales: computed.totalSales,
      invoice_count: computed.invoiceCount,
      top_medicines: computed.topMedicines,
    };
  }

  const parsedSales = Number(
    rawObj.total_sales ??
      rawObj.totalSales ??
      rawObj.total_revenue ??
      rawObj.totalRevenue ??
      rawObj.total_amount ??
      rawObj.totalAmount ??
      rawObj.revenue ??
      rawObj.sales ??
      rawObj.gross_sales ??
      rawObj.amount ??
      0
  );

  const parsedInvoices = Number(
    rawObj.invoice_count ??
      rawObj.invoiceCount ??
      rawObj.total_invoices ??
      rawObj.totalInvoices ??
      rawObj.invoices_count ??
      rawObj.order_count ??
      rawObj.total_orders ??
      rawObj.transaction_count ??
      0
  );

  const apiTopMeds = extractTopMedicinesFromApiPayload(rawObj, lookup, parsedSales);
  const invoiceSummary =
    Array.isArray(invoices) && invoices.length > 0
      ? aggregateTopMedicinesFromInvoices(invoices, cleanPeriod, lookup, {
          allowAllPeriodFallback: parsedInvoices > 0 || parsedSales > 0,
          nowDate,
        })
      : { topMedicines: [] as NormalizedTopMedicine[], totalSales: 0, invoiceCount: 0 };

  const topMeds = mergeAndBackfillTopMedicines(apiTopMeds, invoiceSummary.topMedicines, lookup);
  const sumItemsRev = topMeds.reduce((sum, item) => sum + Number(item.total_revenue || 0), 0);

  return {
    period: typeof rawObj.period === 'string' && rawObj.period.trim() ? rawObj.period : cleanPeriod,
    total_sales: parsedSales > 0 ? parsedSales : Math.round(sumItemsRev * 100) / 100,
    invoice_count: parsedInvoices > 0 ? parsedInvoices : invoiceSummary.invoiceCount,
    top_medicines: topMeds,
    daily_sales: rawObj.daily_sales || rawObj.dailySales || [],
    monthly_sales: rawObj.monthly_sales || rawObj.monthlySales || [],
  };
}
