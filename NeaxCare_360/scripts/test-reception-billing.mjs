import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEffectiveReceptionBillStatus,
  getLocalTodayDateStr,
  isDeletedBillRecord,
  isPharmacyBill,
  matchesReceptionStatusFilter,
  normalizePaymentStatus,
} from '../src/modules/reception/services/receptionBillingRules.ts';

const REF_DATE = new Date(2026, 10, 25, 14, 30, 0); // 2026-11-25 local time

test('getLocalTodayDateStr returns local YYYY-MM-DD', () => {
  assert.equal(getLocalTodayDateStr(REF_DATE), '2026-11-25');
});

test('isPharmacyBill keeps all non-pharmacy consultation bills regardless of notes or source', () => {
  const apiBills = [
    {
      id: 1,
      bill_number: 'BIL-20261125E2A2F3',
      patient_id: 999,
      patient_name: 'Jon Snow',
      source: 'billing',
      bill_type: 'consultation',
      notes: 'Prescribed medicine & injection follow-up consultation',
      total_amount: 24123,
      paid_amount: 0,
      balance_amount: 24123,
      status: 'pending',
    },
    {
      id: 2,
      bill_number: 'BIL-20261120A5C463',
      patient_id: 1001,
      source: 'billing',
      // Missing bill_type and patient_name, mentions clinical drug/tablet words in notes
      notes: 'OPD follow-up for fever tablet reaction',
      items: [{ description: 'Specialist consultation (qty: 1)', unit_price: 350, line_total: 332.5, item_type: 'consultation' }],
      total_amount: 332.5,
      paid_amount: 0,
      balance_amount: 332.5,
      status: 'pending',
    },
    {
      id: 3,
      bill_number: 'REC-20261118AA5ACD',
      patient_id: 10,
      source: 'reception',
      bill_type: 'consultation',
      total_amount: 1050,
      paid_amount: 50,
      balance_amount: 1000,
      status: 'partially_paid',
    },
    {
      id: 4,
      bill_number: 'BIL-20261115OLD001',
      patient_id: 404,
      source: 'billing',
      bill_type: 'ipd',
      total_amount: 5000,
      paid_amount: 5000,
      balance_amount: 0,
      status: 'paid',
    },
  ];

  const nonDeletedActive = apiBills.filter((b) => !isDeletedBillRecord(b) && !isPharmacyBill(b));
  assert.equal(nonDeletedActive.length, 4);
});

test('isPharmacyBill excludes explicit pharmacy bills', () => {
  assert.equal(isPharmacyBill({ id: 10, is_pharmacy: true }), true);
  assert.equal(isPharmacyBill({ id: 11, bill_type: 'pharmacy', source: 'pharmacy' }), true);
  assert.equal(isPharmacyBill({ id: 12, bill_number: 'PHR-20261125001' }), true);
  assert.equal(isPharmacyBill({ id: 13, prescription_id: 44 }), true);
  assert.equal(
    isPharmacyBill({
      id: 14,
      items: [{ item_type: 'pharmacy_item', medicine_id: 5, description: 'Paracetamol' }],
    }),
    true
  );
  // Explicit consultation bill remains reception even if text says pharmacy/medicine
  assert.equal(
    isPharmacyBill({
      id: 15,
      bill_type: 'consultation',
      source: 'billing',
      notes: 'Consultation with prescription discussion',
    }),
    false
  );
});

test('getEffectiveReceptionBillStatus and matchesReceptionStatusFilter stay 1:1 across all statuses and synonyms', () => {
  const bills = [
    {
      id: 1,
      status: 'pending',
      totalAmount: 1000,
      paidAmount: 0,
      balanceAmount: 1000,
      dueDate: '2026-11-28',
    },
    {
      id: 2,
      status: 'paid',
      totalAmount: 500,
      paidAmount: 500,
      balanceAmount: 0,
      dueDate: '2026-11-20',
    },
    {
      id: 3,
      status: 'partially_paid',
      totalAmount: 1050,
      paidAmount: 50,
      balanceAmount: 1000,
      dueDate: '2026-11-18', // Past due partial payment must classify cleanly as Partial everywhere
    },
    {
      id: 4,
      status: 'pending',
      totalAmount: 2000,
      paidAmount: 0,
      balanceAmount: 2000,
      dueDate: '2026-11-20', // Past due unpaid must classify as Overdue
    },
    {
      id: 5,
      status: 'canceled',
      totalAmount: 800,
      paidAmount: 0,
      balanceAmount: 0,
      dueDate: '2026-11-20',
    },
    {
      id: 6,
      status: 'paid',
      totalAmount: 600,
      paidAmount: 600,
      balanceAmount: 0,
      refundAmount: 600,
    },
  ];

  const expectedStatuses = ['Pending', 'Paid', 'Partial', 'Overdue', 'Cancelled', 'Refunded'];
  assert.deepEqual(
    bills.map((b) => getEffectiveReceptionBillStatus(b, REF_DATE)),
    expectedStatuses
  );

  for (const expected of expectedStatuses) {
    const matched = bills.filter((b) => matchesReceptionStatusFilter(b, expected, REF_DATE));
    assert.equal(matched.length, 1, `Expected 1 bill for status filter "${expected}"`);
    assert.equal(getEffectiveReceptionBillStatus(matched[0], REF_DATE), expected);
  }

  assert.equal(
    bills.filter((b) => matchesReceptionStatusFilter(b, 'All', REF_DATE)).length,
    bills.length
  );
  assert.equal(normalizePaymentStatus('partially_paid'), 'Partial');
  assert.equal(normalizePaymentStatus('Partially Paid'), 'Partial');
  assert.equal(normalizePaymentStatus('unpaid'), 'Pending');
  assert.equal(normalizePaymentStatus('canceled'), 'Cancelled');
});

test('isDeletedBillRecord only flags explicitly deleted bills', () => {
  assert.equal(isDeletedBillRecord({ id: 1, status: 'pending' }), false);
  assert.equal(isDeletedBillRecord({ id: 2, is_deleted: true }), true);
  assert.equal(isDeletedBillRecord({ id: 3, deleted: true }), true);
  assert.equal(isDeletedBillRecord({ id: 4, status: 'deleted' }), true);
  assert.equal(isDeletedBillRecord({ id: 5, patient: { is_deleted: true } }), true);
});
