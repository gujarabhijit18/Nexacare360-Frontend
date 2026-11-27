import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeInventoryHealthProgress,
  computeLiveMedicineMix,
  resolveBackendLowStockCount,
  resolveInventoryStatusMix,
} from '../src/modules/pharmacy/services/pharmacyInventoryMixRules.ts';

test('resolveInventoryStatusMix prevents all-zero dashboard summary from overwriting overview or live medicines', () => {
  const result = resolveInventoryStatusMix({
    dashboardSummary: {
      total_medicines: 14,
      inventory_status_mix: {
        in_stock: 0,
        low_stock: 0,
        expiring_soon: 0,
        out_of_stock: 0,
      },
    },
    inventoryOverview: {
      in_stock_medicines: 13,
      low_stock_medicines: 0,
      expiring_medicines: 0,
      out_of_stock_medicines: 1,
    },
    medicines: [],
  });

  assert.deepEqual(result, {
    in_stock: 13,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 1,
  });

  // Also preserves live medicines mix when both dashboardSummary & overview are empty/zeros
  const liveMeds = [
    { id: '1', quantity: 50, reorderLevel: 10, status: 'In Stock', expiryDate: '2028-01-01' },
    { id: '2', quantity: 0, reorderLevel: 10, status: 'Out of Stock', expiryDate: '2028-01-01' },
    { id: '3', quantity: 5, reorderLevel: 10, status: 'Low Stock', expiryDate: '2028-01-01' },
  ];
  const fallbackResult = resolveInventoryStatusMix({
    dashboardSummary: {
      inventory_status_mix: { in_stock: 0, low_stock: 0, expiring_soon: 0, out_of_stock: 0 },
    },
    inventoryOverview: null,
    medicines: liveMeds,
    nowMs: new Date('2026-11-27T00:00:00Z').getTime(),
  });

  assert.deepEqual(fallbackResult, {
    in_stock: 1,
    low_stock: 1,
    expiring_soon: 0,
    out_of_stock: 1,
  });
});

test('resolveInventoryStatusMix reconciles partial zero fields against overview and live signals', () => {
  const result = resolveInventoryStatusMix({
    dashboardSummary: {
      inventory_status_mix: {
        in_stock: 13,
        low_stock: 0,
        expiring_soon: 0,
        out_of_stock: 0,
      },
      expired_alerts: 2,
    },
    inventoryOverview: {
      in_stock_medicines: 13,
      low_stock_medicines: 1,
      expiring_medicines: 2,
      out_of_stock_medicines: 1,
    },
  });

  assert.deepEqual(result, {
    in_stock: 13,
    low_stock: 1,
    expiring_soon: 2,
    out_of_stock: 1,
  });
});

test('computeInventoryHealthProgress rejects mismatched or zero API progress and computes 100% consistent percentages', () => {
  const mix = { in_stock: 13, low_stock: 0, expiring_soon: 0, out_of_stock: 1 };

  // All-zero API progress (stalled/stale payload) must not produce 0%
  const fromZeroApi = computeInventoryHealthProgress(mix, {
    in_stock: 0,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 0,
  });
  assert.deepEqual(fromZeroApi, {
    in_stock: 92.86,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 7.14,
  });

  // Consistent positive API progress is accepted verbatim
  const fromConsistentApi = computeInventoryHealthProgress(mix, {
    in_stock: 92.86,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 7.14,
  });
  assert.deepEqual(fromConsistentApi, {
    in_stock: 92.86,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 7.14,
  });
});

test('computeLiveMedicineMix and empty state return exact zeros only when inventory is truly empty', () => {
  assert.deepEqual(computeLiveMedicineMix([]), {
    in_stock: 0,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 0,
  });

  const emptyResolved = resolveInventoryStatusMix({
    dashboardSummary: null,
    inventoryOverview: null,
    medicines: [],
    inventoryItems: [],
  });
  assert.deepEqual(emptyResolved, {
    in_stock: 0,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 0,
  });

  assert.deepEqual(computeInventoryHealthProgress(emptyResolved, null), {
    in_stock: 0,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 0,
  });
});

test('resolveBackendLowStockCount prioritizes exact backend low-stock total and enforces parity across mix and health progress', () => {
  assert.equal(
    resolveBackendLowStockCount({
      lowStockApiTotal: 3,
      contextLowStockCount: 0,
      contextLowStockSynced: true,
      dashboardSummary: { low_stock_alerts: 1 },
      inventoryOverview: { low_stock_medicines: 0 },
      medicines: [],
      isApiMode: true,
    }),
    3
  );

  // Genuine backend 0 is respected when synced, never inflated by client medicines guesses in API mode
  assert.equal(
    resolveBackendLowStockCount({
      lowStockApiTotal: 0,
      contextLowStockCount: 0,
      contextLowStockSynced: true,
      medicines: [{ id: '1', quantity: 2, reorderLevel: 10, status: 'Low Stock' }],
      isApiMode: true,
    }),
    0
  );

  // Falls back cleanly to dashboardSummary.low_stock_alerts -> inventoryOverview.low_stock_medicines
  assert.equal(
    resolveBackendLowStockCount({
      dashboardSummary: { low_stock_alerts: 2 },
      inventoryOverview: { low_stock_medicines: 1 },
    }),
    2
  );

  // When backend lowStockCount is 1 and mix has in_stock: 13, low_stock: 0, out_of_stock: 1,
  // statusMix must keep low_stock: 1 (not subtract out_of_stock) and healthProgress must reflect it
  const syncedMix = resolveInventoryStatusMix({
    dashboardSummary: {
      low_stock_alerts: 1,
      inventory_status_mix: { in_stock: 13, low_stock: 0, expiring_soon: 0, out_of_stock: 1 },
    },
    backendLowStockCount: 1,
  });
  assert.deepEqual(syncedMix, {
    in_stock: 13,
    low_stock: 1,
    expiring_soon: 0,
    out_of_stock: 1,
  });

  const syncedProgress = computeInventoryHealthProgress(syncedMix, {
    in_stock: 92.86,
    low_stock: 0,
    expiring_soon: 0,
    out_of_stock: 7.14,
  });
  assert.deepEqual(syncedProgress, {
    in_stock: 86.67,
    low_stock: 6.67,
    expiring_soon: 0,
    out_of_stock: 6.66,
  });
});
