import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PHARMACY_INVOICE_CREATE_KEYS,
  PHARMACY_INVOICE_ITEM_KEYS,
  buildCreatePharmacyInvoicePayload,
  buildUpdatePharmacyInvoicePayload,
  normalizeInvoicePaymentMode,
  normalizeInvoicePaymentStatus,
  resolveMedicineDbId,
  resolvePatientDbId,
  resolvePrescriptionDbId,
  sanitizeBatchNumber,
} from '../src/modules/pharmacy/services/pharmacyInvoicePayload.ts';

const sampleMedicines = [
  { id: '12', dbId: 12, name: 'Aspirin 75mg', price: 25.5, batchNumber: '-' },
  { id: 'MED-19', dbId: 19, name: 'Paracetamol 500mg', price: 15, batchNumber: 'BAT-2026-A' },
  { id: 'MED-13', name: 'Zerodol SP 500mg', price: 600, batchNumber: 'BAT-Z13' },
  { id: '44', dbId: 44, name: 'Amoxicillin 250mg', price: 80, batch_number: 'N/A' },
];

const samplePatients = [
  { id: 7, name: 'Kushal Kumar' },
  { id: 21, first_name: 'Reema', last_name: 'Sate' },
  { id: 'PAT-202611264F3E43', dbId: 22, name: 'Harshal Sule' },
];

const samplePrescriptions = [
  { id: 'PRSC-9', dbId: 9 },
  { id: 'RX-202611260001', dbId: undefined },
  { id: 'RX-202611260002', dbId: 33 },
];

test('sanitizeBatchNumber converts placeholders to null and preserves real batches', () => {
  assert.equal(sanitizeBatchNumber('-'), null);
  assert.equal(sanitizeBatchNumber('—'), null);
  assert.equal(sanitizeBatchNumber('N/A'), null);
  assert.equal(sanitizeBatchNumber('  '), null);
  assert.equal(sanitizeBatchNumber(undefined), null);
  assert.equal(sanitizeBatchNumber('  BAT-1002-X  '), 'BAT-1002-X');
});

test('payment mode and status normalization match Swagger constraints', () => {
  assert.equal(normalizeInvoicePaymentMode('net banking'), 'Net Banking');
  assert.equal(normalizeInvoicePaymentMode('online'), 'Online');
  assert.equal(normalizeInvoicePaymentMode('upi'), 'UPI');
  assert.equal(normalizeInvoicePaymentMode('card'), 'Card');
  assert.equal(normalizeInvoicePaymentMode(''), 'Cash');

  assert.equal(normalizeInvoicePaymentStatus('Paid'), 'paid');
  assert.equal(normalizeInvoicePaymentStatus('Pending'), 'pending');
  assert.equal(normalizeInvoicePaymentStatus('Cancelled'), 'cancelled');
  assert.equal(normalizeInvoicePaymentStatus('Completed'), 'paid');
});

test('patient, prescription, and medicine DB ID resolution reject timestamps & date codes', () => {
  assert.equal(resolvePatientDbId({ patientId: 7, patientName: 'Anyone', patients: samplePatients }), 7);
  assert.equal(resolvePatientDbId({ patientName: 'Reema Sate (#21)', patients: samplePatients }), 21);
  assert.equal(resolvePatientDbId({ patientName: 'Kushal Kumar', patients: samplePatients }), 7);
  assert.equal(resolvePatientDbId({ patientName: 'Walk-in Patient', patients: samplePatients }), null);

  assert.equal(resolvePrescriptionDbId({ prescriptionId: 'PRSC-9', prescriptions: samplePrescriptions }), 9);
  assert.equal(resolvePrescriptionDbId({ prescriptionId: 'RX-202611260001', prescriptions: samplePrescriptions }), null);
  assert.equal(resolvePrescriptionDbId({ prescriptionId: 'RX-202611260002', prescriptions: samplePrescriptions }), 33);
  assert.equal(resolvePrescriptionDbId({ prescriptionDbId: 55, prescriptionId: 'RX-9999999999' }), 55);

  assert.equal(resolveMedicineDbId({ medicineId: '12' }, sampleMedicines), 12);
  assert.equal(resolveMedicineDbId({ medicineId: 'MED-19' }, sampleMedicines), 19);
  assert.equal(resolveMedicineDbId({ medicineId: 'MED-TEMP-1795678399890', medicineName: 'Unknown Drug' }, sampleMedicines), null);
  assert.equal(resolveMedicineDbId({ medicineId: 'MED-TEMP-1795678399890', medicineName: 'Paracetamol 500mg' }, sampleMedicines), 19);
});

test('buildCreatePharmacyInvoicePayload emits exact Swagger PharmacyInvoiceCreate shape', () => {
  const { payload, errors } = buildCreatePharmacyInvoicePayload({
    patientName: 'Reema Sate (#21)',
    prescriptionId: 'RX-202611260002',
    paymentMethod: 'Net Banking',
    paymentStatus: 'Pending',
    discountPercent: 10,
    taxPercent: 5,
    items: [
      { medicineId: '12', medicineName: 'Aspirin 75mg', quantity: 2, unitPrice: 25.5 },
      { medicineId: 'MED-19', medicineName: 'Paracetamol 500mg', quantity: 4, unitPrice: 15 },
    ],
    patients: samplePatients,
    prescriptions: samplePrescriptions,
    medicines: sampleMedicines,
  });

  assert.deepEqual(errors, []);
  // Subtotal = 2*25.5 + 4*15 = 51 + 60 = 111
  assert.deepEqual(payload, {
    patient_id: 21,
    prescription_id: 33,
    payment_mode: 'Net Banking',
    payment_status: 'pending',
    discount_amount: 11.1,
    discount_percentage: 10,
    tax_percentage: 5,
    tax_amount: 5.55,
    items: [
      { medicine_id: 12, quantity: 2, unit_price: 25.5, batch_number: null },
      { medicine_id: 19, quantity: 4, unit_price: 15, batch_number: 'BAT-2026-A' },
    ],
  });

  assert.deepEqual(
    Object.keys(payload).sort(),
    [...PHARMACY_INVOICE_CREATE_KEYS].sort()
  );
  for (const forbiddenKey of ['gst_amount', 'paid_amount', 'payment_method', 'status', 'subtotal', 'total_amount']) {
    assert.equal(forbiddenKey in payload, false, `Forbidden key '${forbiddenKey}' must not exist in create payload`);
  }
  for (const item of payload.items) {
    assert.deepEqual(Object.keys(item).sort(), [...PHARMACY_INVOICE_ITEM_KEYS].sort());
  }
});

test('buildCreatePharmacyInvoicePayload resolves alphanumeric patient code via dbId, prefixed MED-13 batch/price, and zero-placeholder reconciliation', () => {
  const { payload, errors } = buildCreatePharmacyInvoicePayload({
    patientName: 'Harshal Sule',
    paymentMethod: 'Cash',
    paymentStatus: 'Paid',
    discountPercent: 10,
    discountAmount: 0,
    taxPercent: 0,
    taxAmount: 30,
    items: [{ medicineId: 'MED-13', medicineName: 'Zerodol SP 500mg', quantity: 1 }],
    patients: samplePatients,
    medicines: sampleMedicines,
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(payload, {
    patient_id: 22,
    prescription_id: null,
    payment_mode: 'Cash',
    payment_status: 'paid',
    discount_amount: 60,
    discount_percentage: 10,
    tax_percentage: 5,
    tax_amount: 30,
    items: [
      { medicine_id: 13, quantity: 1, unit_price: 600, batch_number: 'BAT-Z13' },
    ],
  });
});

test('buildCreatePharmacyInvoicePayload rejects unresolvable medicine IDs, zero prices, and empty invoices', () => {
  const missingMed = buildCreatePharmacyInvoicePayload({
    patientName: 'Walk-in Patient',
    items: [{ medicineId: '', medicineName: 'Missing Med', quantity: 1, unitPrice: 10 }],
    medicines: sampleMedicines,
  });
  assert.equal(missingMed.errors.length, 1);
  assert.match(missingMed.errors[0], /Missing Med/);

  const zeroPrice = buildCreatePharmacyInvoicePayload({
    patientId: 7,
    items: [{ medicineId: '12', medicineName: 'Aspirin 75mg', quantity: 1, unitPrice: 0 }],
    medicines: sampleMedicines,
  });
  assert.equal(zeroPrice.errors.length, 1);
  assert.match(zeroPrice.errors[0], /greater than 0/i);

  const emptyDirect = buildCreatePharmacyInvoicePayload({
    patientId: 7,
    items: [],
    medicines: sampleMedicines,
  });
  assert.equal(emptyDirect.errors.length, 1);
  assert.match(emptyDirect.errors[0], /at least one medicine/i);
});

test('buildUpdatePharmacyInvoicePayload calculates consistent discount_percentage from discount amount', () => {
  const { payload, errors } = buildUpdatePharmacyInvoicePayload({
    patientId: 7,
    paymentMethod: 'UPI',
    paymentStatus: 'Cancelled',
    discount: 20,
    taxPercent: 18,
    items: [{ medicineId: '44', medicineName: 'Amoxicillin 250mg', quantity: 2, unitPrice: 100 }],
    medicines: sampleMedicines,
    patients: samplePatients,
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(payload, {
    patient_id: 7,
    prescription_id: null,
    payment_mode: 'UPI',
    payment_status: 'cancelled',
    status: 'cancelled',
    discount_amount: 20,
    discount_percentage: 10,
    tax_percentage: 18,
    tax_amount: 36,
    items: [
      { medicine_id: 44, quantity: 2, unit_price: 100, batch_number: null },
    ],
  });
});
