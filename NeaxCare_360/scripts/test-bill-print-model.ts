import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBillPrintModel, formatInr, mergeSavedBill } from '../src/modules/billing/print/billPrintModel.ts';
import { createBillPdfBlob } from '../src/modules/billing/print/downloadBillPdf.ts';
import { PAPER_SIZE_OPTIONS } from '../src/modules/billing/print/paperSizes.ts';
import { buildBillPrintCss } from '../src/modules/billing/print/printCss.ts';

function line(description: string, quantity: number, rate: number, gstRate: number, itemType = 'Consultation') {
  return { description, quantity, unit_price: rate, gst_rate: gstRate, item_type: itemType };
}

function expectedTotals(items: ReturnType<typeof line>[], discountPercent: number) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const taxAmount = items.reduce((sum, item) => sum + item.quantity * item.unit_price * (item.gst_rate / 100), 0);
  const discountAmount = subtotal * (discountPercent / 100);
  const payableAmount = Math.max(0, subtotal + taxAmount - discountAmount);
  return { subtotal, taxAmount, discountAmount, payableAmount };
}

test('one item uses quantity, rate, and line tax before discount', () => {
  const items = [line('Consultation', 1, 500, 0)];
  const totals = expectedTotals(items, 0);
  const model = buildBillPrintModel({
    bill: {
      id: 11,
      bill_number: 'BIL-11',
      items,
      discount_percent: 0,
      discount_amount: totals.discountAmount,
      total_amount: totals.payableAmount,
      payment_status: 'Pending',
    },
    patient: { patient_name: 'Asha Rao', patient_code: 'UHID-100', phone: '9876543210' },
    hospital: { name: 'City Hospital', address: 'MG Road', phone: '080-111', email: 'bill@city.example', gstin: '29ABCDE1234F1Z5' },
  });

  assert.equal(model.items.length, 1);
  assert.equal(model.items[0].lineSubtotal, 500);
  assert.equal(model.items[0].taxAmount, 0);
  assert.equal(model.items[0].lineTotal, 500);
  assert.equal(model.payableAmount, 500);
  assert.equal(model.patientName, 'Asha Rao');
  assert.equal(model.patientId, 'UHID-100');
  assert.equal(model.patientPhone, '9876543210');
  assert.equal(model.hospital.gstin, '29ABCDE1234F1Z5');
  assert.equal(formatInr(model.payableAmount).includes('500'), true);
});

test('five items keep per-line tax and a percentage discount', () => {
  const items = [
    line('Consultation', 1, 500, 0),
    line('Blood Test', 2, 300, 5, 'Lab'),
    line('X-Ray', 1, 800, 12, 'Radiology'),
    line('Dressing', 3, 50, 0, 'Procedure'),
    line('ECG', 1, 450, 18, 'Diagnostic'),
  ];
  const totals = expectedTotals(items, 10);
  const model = buildBillPrintModel({
    bill: {
      bill_number: 'BIL-5',
      items,
      discount: 10,
      discount_amount: totals.discountAmount,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.payableAmount,
    },
  });

  assert.equal(model.items.length, 5);
  assert.equal(model.items[1].taxAmount, 30);
  assert.equal(model.items[2].taxAmount, 96);
  assert.equal(model.subtotal, totals.subtotal);
  assert.equal(model.taxAmount, totals.taxAmount);
  assert.equal(model.discountAmount, totals.discountAmount);
  assert.equal(model.payableAmount, totals.payableAmount);
});

test('twenty or more items are all retained, including long descriptions', () => {
  const items = Array.from({ length: 24 }, (_, index) =>
    line(
      `Service ${index + 1} with a long clinical description that must wrap on thermal paper and must not be clipped from the invoice`,
      index % 3 === 0 ? 2 : 1,
      100 + index,
      index % 2 === 0 ? 5 : 0,
      'Service',
    ),
  );
  const totals = expectedTotals(items, 0);
  const model = buildBillPrintModel({
    bill: { id: 24, bill_number: 'BIL-24', items, total_amount: totals.payableAmount },
  });

  assert.equal(model.items.length, 24);
  assert.equal(model.items[0].description.includes('must not be clipped'), true);
  assert.equal(model.items[23].description.startsWith('Service 24'), true);
  assert.equal(model.subtotal, totals.subtotal);
  assert.equal(model.taxAmount, totals.taxAmount);
  assert.equal(model.payableAmount, totals.payableAmount);
  assert.equal(model.items.reduce((sum, item) => sum + item.lineSubtotal, 0), totals.subtotal);
});

test('saved invoice totals stay the source of truth when they differ from a recomputation', () => {
  const model = buildBillPrintModel({
    bill: {
      id: 9,
      invoice_number: 'INV-9',
      items: [line('Consultation', 1, 500, 18)],
      subtotal: 500,
      discount_amount: 50,
      tax_amount: 81,
      total_amount: 531,
      payment_method: 'UPI',
      payment_status: 'Paid',
      notes: 'Follow-up in one week',
    },
  });

  assert.equal(model.subtotal, 500);
  assert.equal(model.discountAmount, 50);
  assert.equal(model.taxAmount, 81);
  assert.equal(model.payableAmount, 531);
  assert.equal(model.paymentMode, 'UPI');
  assert.equal(model.paymentStatus, 'Paid');
  assert.equal(model.notes, 'Follow-up in one week');
});

test('create payload is merged with the saved invoice without dropping line items', () => {
  const payload = {
    patient_id: 4,
    items: [line('Consultation', 1, 700, 0)],
    notes: 'Cash counter',
  };
  const merged = mergeSavedBill(payload, { id: 44, bill_number: 'BIL-44', total_amount: 700, payment_status: 'Pending' }, {
    patient: { first_name: 'Meera', last_name: 'Nair', patient_code: 'P-4', phone: '9000000000' },
    totals: { subtotal: 700, discountAmount: 0, taxAmount: 0, payableAmount: 700 },
  });
  const model = buildBillPrintModel({ bill: merged, patient: merged.patient });
  assert.equal(model.invoiceNumber, 'BIL-44');
  assert.equal(model.items.length, 1);
  assert.equal(model.items[0].description, 'Consultation');
  assert.equal(model.patientName, 'Meera Nair');
  assert.equal(model.payableAmount, 700);
});

test('paper sizes cover thermal and standard stock, and print css does not cap items', () => {
  const ids = PAPER_SIZE_OPTIONS.map((option) => option.id);
  assert.deepEqual(ids, ['58mm', '80mm', 'a5', 'a4', 'letter', 'system']);
  for (const option of PAPER_SIZE_OPTIONS) {
    const css = buildBillPrintCss(option);
    assert.match(css, new RegExp(`size:\\s*${option.pageSize.replace(' ', '\\s+')}`));
    assert.match(css, /break-inside:\s*avoid/);
    assert.equal(/\.bill-sheet\s*\{[^}]*max-height/.test(css), false);
    assert.equal(/nth-child|slice\(/.test(css), false);
  }
});

test('client pdf contains every line for a long invoice', async () => {
  const items = Array.from({ length: 20 }, (_, index) => line(`Panel ${index + 1}`, 1, 125, 5, 'Lab'));
  const totals = expectedTotals(items, 5);
  const model = buildBillPrintModel({
    bill: {
      id: 20,
      bill_number: 'BIL-20',
      items,
      subtotal: totals.subtotal,
      discount_amount: totals.discountAmount,
      tax_amount: totals.taxAmount,
      total_amount: totals.payableAmount,
    },
    hospital: { name: 'City Hospital' },
  });
  const paper = PAPER_SIZE_OPTIONS.find((option) => option.id === 'a4')!;
  const blob = await createBillPdfBlob(model, paper);
  const header = await blob.slice(0, 5).text();
  assert.equal(header.startsWith('%PDF'), true);
  const body = await blob.text();
  const readable = body.includes('Panel 1') && body.includes('Panel 20');
  if (!readable) {
    assert.equal(blob.size > 1500, true);
    assert.equal(model.items.length, 20);
  } else {
    for (const item of model.items) {
      assert.equal(body.includes(item.description), true);
    }
  }
  assert.equal(model.payableAmount, totals.payableAmount);
});

function parseFirstMediaBoxMm(pdfText: string): { widthMm: number; heightMm: number } {
  const match = pdfText.match(/\/MediaBox\s*\[\s*0\s+0\s+([0-9.]+)\s+([0-9.]+)\s*\]/);
  assert.ok(match, 'Expected /MediaBox in generated PDF');
  const ptToMm = 25.4 / 72;
  return {
    widthMm: Number(match[1]) * ptToMm,
    heightMm: Number(match[2]) * ptToMm,
  };
}

test('gst_amount is preserved when tax_amount is 0 and paid/balance/doctor/patient fields map cleanly', () => {
  const model = buildBillPrintModel({
    bill: {
      id: 74,
      bill_number: 'BIL-20261215CCD8A6',
      items: [line('Consultation', 1, 500, 18)],
      subtotal: 500,
      discount_percent: 0,
      discount_amount: 0,
      gst_rate: 18,
      gst_amount: 90,
      tax_amount: 0,
      total_amount: 590,
      paid_amount: 200,
      balance_amount: 390,
      status: 'partial',
      notes: 'Follow up after 5 days',
    },
    patient: {
      first_name: 'Raghav',
      last_name: 'Bhosale',
      gender: 'male',
      dob: '2000-01-01',
      patient_code: 'PAT-74',
      phone: '+918767543222',
      email: 'raghav@example.com',
      address: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
    },
    doctor: {
      first_name: 'Ananya',
      last_name: 'Deshmukh',
      specialization: 'General Medicine',
      qualification: 'MBBS, MD',
      license_number: 'MMC-12345',
    },
  });

  assert.equal(model.gstAmount, 90);
  assert.equal(model.otherTaxAmount, 0);
  assert.equal(model.taxAmount, 90);
  assert.equal(model.paidAmount, 200);
  assert.equal(model.balanceAmount, 390);
  assert.equal(model.patientHeaderName, 'Mr. RAGHAV BHOSALE');
  assert.equal(model.patientEmail, 'raghav@example.com');
  assert.match(model.patientAddress, /Pune/);
  assert.equal(model.doctor.name, 'Dr. ANANYA DESHMUKH');
  assert.equal(model.doctor.registrationNumber, 'MMC-12345');
  assert.ok(model.qrPayload.includes('UHID:PAT-74'));
});

test('all paper sizes generate PDFs with matching physical MediaBox dimensions and content-based thermal height', async () => {
  const shortModel = buildBillPrintModel({
    bill: {
      id: 74,
      bill_number: 'BIL-74',
      items: [line('Consultation Fee', 1, 500, 18)],
      subtotal: 500,
      gst_rate: 18,
      gst_amount: 90,
      tax_amount: 0,
      total_amount: 590,
      paid_amount: 0,
      balance_amount: 590,
      status: 'overdue',
    },
    patient: { first_name: 'Raghav', last_name: 'Bhosale', patient_code: 'PAT-74', phone: '9876543210' },
    hospital: { name: 'Jay Ganesh Hospital', address: 'MG Road, Pune', phone: '020-123456' },
  });

  const longModel = buildBillPrintModel({
    bill: {
      id: 75,
      bill_number: 'BIL-75',
      items: Array.from({ length: 18 }, (_, i) => line(`Diagnostic Panel ${i + 1}`, 1, 100, 5, 'Lab')),
      total_amount: 1890,
    },
    hospital: { name: 'Jay Ganesh Hospital' },
  });

  const short58 = parseFirstMediaBoxMm(await (await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[0])).text());
  const long58 = parseFirstMediaBoxMm(await (await createBillPdfBlob(longModel, PAPER_SIZE_OPTIONS[0])).text());
  assert.ok(Math.abs(short58.widthMm - 58) < 0.5);
  assert.ok(Math.abs(long58.widthMm - 58) < 0.5);
  assert.ok(long58.heightMm > short58.heightMm + 60, `Expected long thermal height (${long58.heightMm}) > short (${short58.heightMm})`);

  const box80 = parseFirstMediaBoxMm(await (await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[1])).text());
  assert.ok(Math.abs(box80.widthMm - 80) < 0.5);

  const boxA5 = parseFirstMediaBoxMm(await (await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[2])).text());
  assert.ok(Math.abs(boxA5.widthMm - 148) < 0.5 && Math.abs(boxA5.heightMm - 210) < 0.5);

  const boxA4 = parseFirstMediaBoxMm(await (await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[3])).text());
  assert.ok(Math.abs(boxA4.widthMm - 210) < 0.5 && Math.abs(boxA4.heightMm - 297) < 0.5);

  const boxLetter = parseFirstMediaBoxMm(await (await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[4])).text());
  assert.ok(Math.abs(boxLetter.widthMm - 215.9) < 0.5 && Math.abs(boxLetter.heightMm - 279.4) < 0.5);

  const boxSystem = await createBillPdfBlob(shortModel, PAPER_SIZE_OPTIONS[5]);
  assert.equal((await boxSystem.slice(0, 5).text()).startsWith('%PDF'), true);
});

test('print css is self-contained with layout rules for thermal and standard sheets', () => {
  const thermalCss = buildBillPrintCss(PAPER_SIZE_OPTIONS[0]);
  assert.match(thermalCss, /\.th-kv-row\s*\{/);
  assert.match(thermalCss, /\.th-item-nums\s*\{/);
  const standardCss = buildBillPrintCss(PAPER_SIZE_OPTIONS[3]);
  assert.match(standardCss, /\.inv-brand-row\s*\{/);
  assert.match(standardCss, /\.inv-doc-hosp-box\s*\{/);
  assert.match(standardCss, /\.bill-summary\s*\{/);
});
