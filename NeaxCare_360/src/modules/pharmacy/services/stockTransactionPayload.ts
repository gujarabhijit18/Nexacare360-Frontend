/**
 * Pure Swagger-aligned payload builder and validators for Inventory Stock Transactions.
 * Matches `StockTransactionCreate` and `StockTransactionUpdate` in OpenAPI `/api/v1/openapi.json`.
 * Kept framework-free with erasable TypeScript so Node `--test` can run directly on this module.
 */

export const MAX_INVENTORY_DB_ID = 99_999_999;

export const STOCK_TRANSACTION_TYPES = [
  'INWARD',
  'OUTWARD',
  'ADJUSTMENT',
  'TRANSFER',
  'RETURN',
] as const;
export type StockTransactionType = (typeof STOCK_TRANSACTION_TYPES)[number];

export const STOCK_REFERENCE_TYPES = [
  'PURCHASE_ORDER',
  'ADJUSTMENT',
  'SALE_INVOICE',
  'STOCK_TRANSFER',
  'DISPOSAL',
  'AUDIT',
] as const;
export type StockReferenceType = (typeof STOCK_REFERENCE_TYPES)[number];

export interface StockTransactionCreatePayload {
  item_id: number;
  warehouse_id: number | null;
  batch_id: number | null;
  transaction_type: string | null;
  type: string | null;
  quantity: number;
  unit_cost: number;
  reference_type: string | null;
  reference_id: number | null;
  notes: string | null;
  target_warehouse_id: number | null;
}

export interface StockTransactionUpdatePayload {
  item_id: number | null;
  warehouse_id: number | null;
  transaction_type: string | null;
  type: string | null;
  quantity: number | null;
  unit_cost: number | null;
  reference_type: string | null;
  reference_id: number | null;
  notes: string | null;
}

export interface BuildStockTransactionInput {
  item_id?: string | number | null;
  itemId?: string | number | null;
  warehouse_id?: string | number | null;
  warehouseId?: string | number | null;
  batch_id?: string | number | null;
  batchId?: string | number | null;
  transaction_type?: string | null;
  transactionType?: string | null;
  type?: string | null;
  quantity?: string | number | null;
  unit_cost?: string | number | null;
  unitCost?: string | number | null;
  reference_type?: string | null;
  referenceType?: string | null;
  reference_id?: string | number | null;
  referenceId?: string | number | null;
  notes?: string | null;
  target_warehouse_id?: string | number | null;
  targetWarehouseId?: string | number | null;
}

function isBlankValue(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === '';
}

function round2(val: number): number {
  return Number(val.toFixed(2));
}

export function resolvePositiveInt(value: unknown, maxId = MAX_INVENTORY_DB_ID): number | null {
  if (isBlankValue(value) || typeof value === 'boolean') return null;
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= maxId ? value : null;
  }
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) return null;
  const parsed = Number(str);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= maxId ? parsed : null;
}

export function normalizeStockTransactionType(raw: unknown, fallback: StockTransactionType = 'INWARD'): string {
  if (isBlankValue(raw)) return fallback;
  const normalized = String(raw).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (normalized === 'stock_in' || normalized === 'in' || normalized === 'inward') return 'INWARD';
  if (normalized === 'stock_out' || normalized === 'out' || normalized === 'outward') return 'OUTWARD';
  if (normalized === 'adjustment' || normalized === 'adj') return 'ADJUSTMENT';
  if (normalized === 'transfer' || normalized === 'stock_transfer') return 'TRANSFER';
  if (normalized === 'return' || normalized === 'returns') return 'RETURN';
  return String(raw).trim().toUpperCase();
}

export function normalizeNullableText(raw: unknown): string | null {
  if (isBlankValue(raw)) return null;
  return String(raw).trim();
}

export function normalizeReferenceType(raw: unknown): string | null {
  if (isBlankValue(raw)) return null;
  return String(raw).trim().toUpperCase();
}

function parseOptionalPositiveIntField(
  raw: unknown,
  fieldLabel: string,
  errors: string[]
): number | null {
  if (isBlankValue(raw)) return null;
  const resolved = resolvePositiveInt(raw);
  if (resolved === null) {
    errors.push(`${fieldLabel} must be a positive integer.`);
    return null;
  }
  return resolved;
}

export function buildCreateStockTransactionPayload(input: BuildStockTransactionInput): {
  payload: StockTransactionCreatePayload;
  errors: string[];
} {
  const errors: string[] = [];

  const rawItemId = input.item_id ?? input.itemId;
  const item_id = resolvePositiveInt(rawItemId) ?? 0;
  if (item_id <= 0) {
    errors.push('Please select a valid inventory item.');
  }

  const txType = normalizeStockTransactionType(
    input.transaction_type ?? input.transactionType ?? input.type,
    'INWARD'
  );

  const rawQty = input.quantity;
  const parsedQty = Number(rawQty);
  if (isBlankValue(rawQty) || !Number.isFinite(parsedQty) || parsedQty < 1 || !Number.isInteger(parsedQty)) {
    errors.push('Quantity must be a whole number of at least 1.');
  }
  const quantity = Number.isFinite(parsedQty) && parsedQty >= 1 ? Math.floor(parsedQty) : 1;

  const rawCost = input.unit_cost ?? input.unitCost;
  const parsedCost = isBlankValue(rawCost) ? 0 : Number(rawCost);
  if (!Number.isFinite(parsedCost) || parsedCost < 0) {
    errors.push('Unit cost must be 0 or greater.');
  }
  const unit_cost = Number.isFinite(parsedCost) && parsedCost >= 0 ? round2(parsedCost) : 0;

  const warehouse_id = parseOptionalPositiveIntField(
    input.warehouse_id ?? input.warehouseId,
    'Source warehouse',
    errors
  );
  const batch_id = parseOptionalPositiveIntField(
    input.batch_id ?? input.batchId,
    'Batch ID',
    errors
  );
  const reference_id = parseOptionalPositiveIntField(
    input.reference_id ?? input.referenceId,
    'Reference ID',
    errors
  );
  const target_warehouse_id = parseOptionalPositiveIntField(
    input.target_warehouse_id ?? input.targetWarehouseId,
    'Target warehouse',
    errors
  );

  if (txType === 'TRANSFER') {
    if (target_warehouse_id === null) {
      errors.push('Please select a valid Target Warehouse for TRANSFER transactions.');
    } else if (warehouse_id !== null && target_warehouse_id === warehouse_id) {
      errors.push('Target Warehouse must be different from Source Warehouse.');
    }
  }

  const reference_type = normalizeReferenceType(input.reference_type ?? input.referenceType);
  const notes = normalizeNullableText(input.notes);

  return {
    payload: {
      item_id,
      warehouse_id,
      batch_id,
      transaction_type: txType,
      type: txType,
      quantity,
      unit_cost,
      reference_type,
      reference_id,
      notes,
      target_warehouse_id,
    },
    errors,
  };
}

export function buildUpdateStockTransactionPayload(input: BuildStockTransactionInput): {
  payload: StockTransactionUpdatePayload;
  errors: string[];
} {
  const { payload, errors } = buildCreateStockTransactionPayload(input);
  return {
    payload: {
      item_id: payload.item_id > 0 ? payload.item_id : null,
      warehouse_id: payload.warehouse_id,
      transaction_type: payload.transaction_type,
      type: payload.type,
      quantity: payload.quantity,
      unit_cost: payload.unit_cost,
      reference_type: payload.reference_type,
      reference_id: payload.reference_id,
      notes: payload.notes,
    },
    errors,
  };
}
