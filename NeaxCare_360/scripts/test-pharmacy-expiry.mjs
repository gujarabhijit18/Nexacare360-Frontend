import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDaysUntilExpiry,
  computeExpiryIntelligenceMetrics,
  mergeLiveExpiryItems,
} from '../src/modules/pharmacy/services/pharmacyExpiryRules.ts';

test('mergeLiveExpiryItems returns empty array when backend returns no expiry data (zero hardcoded fallback)', () => {
  const empty = mergeLiveExpiryItems({
    expiryReportItems: [],
    expiryAlertItems: [],
    inventoryItems: [
      { id: 1, name: 'Safe Med', expiry_date: '2030-01-01', stock_quantity: 50, unit_price: 20 },
    ],
    medicines: [],
    nowMs: new Date('2026-12-09T10:00:00Z').getTime(),
  });
  assert.deepEqual(empty, []);

  const metrics = computeExpiryIntelligenceMetrics({
    mergedItems: empty,
    expiryApiData: null,
    inventoryTotalMedicines: 1,
    medicinesCount: 1,
  });
  assert.deepEqual(metrics, {
    totalMeds: 1,
    expiredMeds: 0,
    expiring30: 0,
    expiring60: 0,
    expiring90: 0,
    wastageLoss: 0,
  });
});

test('mergeLiveExpiryItems merges /reports/pharmacy/expiry, /pharmacy/expiry-alerts, and enriches unit prices for wastage loss', () => {
  const nowMs = new Date('2026-12-09T10:00:00Z').getTime();

  const merged = mergeLiveExpiryItems({
    expiryReportItems: [
      {
        id: 10,
        name: 'Dolo 650',
        sku: 'MED-010',
        batch_number: 'B-10',
        stock_quantity: 40,
        expiry_date: '2026-12-01',
        status: 'Expired',
      },
    ],
    expiryAlertItems: [
      // Duplicate of Dolo 650 from expiry-alerts should deduplicate rather than double count
      {
        medicine_id: 10,
        name: 'Dolo 650',
        sku: 'MED-010',
        expiry_date: '2026-12-01',
        stock_quantity: 40,
        days_until_expiry: -8,
      },
      // Additional item returned by /pharmacy/expiry-alerts missing from /reports/pharmacy/expiry
      {
        medicine_id: 15,
        name: 'Paracetamol 500mg',
        sku: 'MED-13245',
        expiry_date: '2026-12-24',
        stock_quantity: 10,
        days_until_expiry: 15,
      },
    ],
    inventoryItems: [
      {
        id: 10,
        name: 'Dolo 650',
        sku: 'MED-010',
        unit_price: 25,
        stock_quantity: 40,
        expiry_date: '2026-12-01',
      },
      {
        id: 22,
        name: 'Azithromycin 500mg',
        sku: 'MED-022',
        batch_number: 'AZ-22',
        unit_price: 60,
        stock_quantity: 12,
        expiry_date: '2027-02-01', // ~54 days from 2026-12-09
      },
    ],
    nowMs,
  });

  assert.equal(merged.length, 3);
  assert.equal(merged[0].name, 'Dolo 650');
  assert.equal(merged[0].price, 25);
  assert.equal(merged[0].days_until_expiry, -8);

  assert.equal(merged[1].name, 'Paracetamol 500mg');
  assert.equal(merged[1].days_until_expiry, 15);

  assert.equal(merged[2].name, 'Azithromycin 500mg');
  assert.equal(computeDaysUntilExpiry('2027-02-01', nowMs), 54);

  const metrics = computeExpiryIntelligenceMetrics({
    mergedItems: merged,
    expiryApiData: {
      total_medicines: 17,
      expired_medicines: 0, // Partial summary understated compared to merged live items
      expiring_30_days: 1,
      expiring_60_days: 0,
      expiring_90_days: 0,
    },
    inventoryTotalMedicines: 17,
    medicinesCount: 17,
  });

  assert.equal(metrics.totalMeds, 17);
  assert.equal(metrics.expiredMeds, 1);
  assert.equal(metrics.expiring30, 1);
  assert.equal(metrics.expiring60, 1);
  assert.equal(metrics.expiring90, 0);
  // Wastage loss = 40 units * Rs. 25 = Rs. 1000
  assert.equal(metrics.wastageLoss, 1000);
});
