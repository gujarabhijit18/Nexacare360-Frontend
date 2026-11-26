import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCreateStockTransactionPayload,
  buildUpdateStockTransactionPayload,
  normalizeStockTransactionType,
  resolvePositiveInt,
} from '../src/modules/pharmacy/services/stockTransactionPayload.ts';

const EXPECTED_CREATE_KEYS = [
  'batch_id',
  'item_id',
  'notes',
  'quantity',
  'reference_id',
  'reference_type',
  'target_warehouse_id',
  'transaction_type',
  'type',
  'unit_cost',
  'warehouse_id',
];

const EXPECTED_UPDATE_KEYS = [
  'item_id',
  'notes',
  'quantity',
  'reference_id',
  'reference_type',
  'transaction_type',
  'type',
  'unit_cost',
  'warehouse_id',
];

test('resolvePositiveInt accepts valid DB integers and rejects timestamps/zeros/non-ints', () => {
  assert.equal(resolvePositiveInt(14), 14);
  assert.equal(resolvePositiveInt('7'), 7);
  assert.equal(resolvePositiveInt(0), null);
  assert.equal(resolvePositiveInt(-3), null);
  assert.equal(resolvePositiveInt(''), null);
  assert.equal(resolvePositiveInt(Date.now()), null);
});

test('normalizeStockTransactionType maps legacy labels to Swagger canonical types', () => {
  assert.equal(normalizeStockTransactionType('Stock In'), 'INWARD');
  assert.equal(normalizeStockTransactionType('stock_out'), 'OUTWARD');
  assert.equal(normalizeStockTransactionType('adjustment'), 'ADJUSTMENT');
  assert.equal(normalizeStockTransactionType('transfer'), 'TRANSFER');
  assert.equal(normalizeStockTransactionType('return'), 'RETURN');
  assert.equal(normalizeStockTransactionType(''), 'INWARD');
});

test('buildCreateStockTransactionPayload emits exact 11 Swagger StockTransactionCreate keys with null optionals', () => {
  const { payload, errors } = buildCreateStockTransactionPayload({
    item_id: 14,
    warehouse_id: 1,
    batch_id: '',
    transaction_type: 'INWARD',
    quantity: 50,
    unit_cost: 12.345,
    reference_type: 'purchase_order',
    reference_id: '',
    notes: '   ',
    target_warehouse_id: '',
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(payload).sort(), EXPECTED_CREATE_KEYS);
  assert.deepEqual(payload, {
    item_id: 14,
    warehouse_id: 1,
    batch_id: null,
    transaction_type: 'INWARD',
    type: 'INWARD',
    quantity: 50,
    unit_cost: 12.35,
    reference_type: 'PURCHASE_ORDER',
    reference_id: null,
    notes: null,
    target_warehouse_id: null,
  });
});

test('buildCreateStockTransactionPayload preserves batch_id, reference_id, and target_warehouse_id when set', () => {
  const { payload, errors } = buildCreateStockTransactionPayload({
    item_id: '5',
    warehouse_id: '1',
    batch_id: '42',
    transaction_type: 'TRANSFER',
    quantity: 10,
    unit_cost: 0,
    reference_type: 'STOCK_TRANSFER',
    reference_id: '1001',
    notes: 'Transferred to ICU Sub-store',
    target_warehouse_id: '2',
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(payload, {
    item_id: 5,
    warehouse_id: 1,
    batch_id: 42,
    transaction_type: 'TRANSFER',
    type: 'TRANSFER',
    quantity: 10,
    unit_cost: 0,
    reference_type: 'STOCK_TRANSFER',
    reference_id: 1001,
    notes: 'Transferred to ICU Sub-store',
    target_warehouse_id: 2,
  });
});

test('buildCreateStockTransactionPayload enforces valid TRANSFER targets and required fields', () => {
  const missingTarget = buildCreateStockTransactionPayload({
    item_id: 5,
    warehouse_id: 1,
    transaction_type: 'TRANSFER',
    quantity: 10,
  });
  assert.equal(missingTarget.errors.length, 1);
  assert.match(missingTarget.errors[0], /Target Warehouse/i);

  const sameWarehouse = buildCreateStockTransactionPayload({
    item_id: 5,
    warehouse_id: 2,
    target_warehouse_id: 2,
    transaction_type: 'TRANSFER',
    quantity: 10,
  });
  assert.equal(sameWarehouse.errors.length, 1);
  assert.match(sameWarehouse.errors[0], /different from Source Warehouse/i);

  const invalidItemAndQty = buildCreateStockTransactionPayload({
    item_id: 0,
    quantity: 0,
    unit_cost: -5,
  });
  assert.equal(invalidItemAndQty.errors.length, 3);
});

test('buildUpdateStockTransactionPayload emits exact 9 Swagger StockTransactionUpdate keys', () => {
  const { payload, errors } = buildUpdateStockTransactionPayload({
    item_id: 14,
    warehouse_id: 1,
    batch_id: 99,
    target_warehouse_id: 2,
    transaction_type: 'ADJUSTMENT',
    quantity: 25,
    unit_cost: 5,
    reference_type: 'AUDIT',
    reference_id: 77,
    notes: 'Physical count correction',
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(payload).sort(), EXPECTED_UPDATE_KEYS);
  assert.equal('batch_id' in payload, false);
  assert.equal('target_warehouse_id' in payload, false);
  assert.deepEqual(payload, {
    item_id: 14,
    warehouse_id: 1,
    transaction_type: 'ADJUSTMENT',
    type: 'ADJUSTMENT',
    quantity: 25,
    unit_cost: 5,
    reference_type: 'AUDIT',
    reference_id: 77,
    notes: 'Physical count correction',
  });
});
