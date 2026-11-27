import test from 'node:test';
import assert from 'node:assert/strict';

import {
  aggregateTopMedicinesFromInvoices,
  buildMedicineNameLookup,
  enrichTopMedicinesWithCatalog,
  isInvoiceSummaryRow,
  normalizePharmacySalesReport,
} from '../src/modules/pharmacy/services/pharmacySalesReportMapper.ts';

test('keeps real medicine names from Swagger /api/v1/pharmacy/sales-reports top_medicines', () => {
  const apiResponse = {
    success: true,
    data: {
      period: 'monthly',
      total_sales: 2163.27,
      invoice_count: 12,
      top_medicines: [
        { medicine_id: 1, medicine_name: 'Amoxicillin 500mg', quantity_sold: 42, total_revenue: 1416 },
        { medicine_id: 2, medicine_name: 'Paracetamol 650mg', quantity_sold: 120, total_revenue: 747.27 },
      ],
    },
  };

  const report = normalizePharmacySalesReport({
    apiResponse,
    period: 'monthly',
  });

  assert.equal(report.total_sales, 2163.27);
  assert.equal(report.invoice_count, 12);
  assert.equal(report.top_medicines.length, 2);
  assert.equal(report.top_medicines[0].medicine_name, 'Amoxicillin 500mg');
  assert.equal(report.top_medicines[0].quantity_sold, 42);
  assert.equal(report.top_medicines[0].unit_price, 33.71);
  assert.equal(report.top_medicines[1].medicine_name, 'Paracetamol 650mg');
});

test('resolves medicine names from medicines/inventory catalog when backend returns only medicine_id or placeholder name', () => {
  const medicines = [
    { id: 'MED-10', dbId: 10, name: 'Azithromycin 500mg', price: 24 },
    { id: '15', name: 'Dolo 650', sku: 'SKU-DOLO', price: 2.5 },
  ];
  const inventoryItems = [
    { id: 22, item_name: 'Pantoprazole 40mg', sku: 'PAN-40' },
  ];

  const report = normalizePharmacySalesReport({
    apiResponse: {
      period: 'monthly',
      total_sales: 950,
      invoice_count: 3,
      top_medicines: [
        { medicine_id: 10, medicine_name: 'Medicine #1', quantity_sold: 10, total_revenue: 240 },
        { medicine_id: 15, quantity_sold: 4, total_revenue: 10 },
        { item_id: 22, units_sold: 5, total_price: 700 },
      ],
    },
    period: 'monthly',
    medicines,
    inventoryItems,
  });

  assert.deepEqual(
    report.top_medicines.map((m) => m.medicine_name),
    ['Pantoprazole 40mg', 'Azithromycin 500mg', 'Dolo 650']
  );
  assert.equal(report.top_medicines[0].quantity_sold, 5);
  assert.equal(report.top_medicines[1].quantity_sold, 10);
});

test('never maps Swagger /api/v1/reports/pharmacy/sales invoice summary rows into Medicine #1..#12', () => {
  const invoiceSummaryPayload = {
    total_sales: 2163.27,
    total_invoices: 12,
    average_invoice_value: 180.27,
    items: Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 100,
      invoice_number: `INV-2026-${idx + 1}`,
      invoice_date: '2026-11-10T10:00:00Z',
      patient_name: `Patient ${idx + 1}`,
      total_amount: idx === 2 ? 708 : 5.66,
      status: 'paid',
    })),
  };

  assert.equal(isInvoiceSummaryRow(invoiceSummaryPayload.items[0]), true);

  const reportWithoutInvoices = normalizePharmacySalesReport({
    apiResponse: invoiceSummaryPayload,
    period: 'monthly',
    invoices: [],
  });
  assert.equal(reportWithoutInvoices.total_sales, 2163.27);
  assert.equal(reportWithoutInvoices.invoice_count, 12);
  assert.equal(reportWithoutInvoices.top_medicines.length, 0);

  const now = new Date('2026-11-27T12:00:00Z');
  const invoices = [
    {
      id: 'INV-1',
      date: '2026-11-10T10:00:00Z',
      totalAmount: 708,
      items: [{ medicineId: '15', quantity: 6, totalPrice: 708 }],
    },
    {
      id: 'INV-2',
      date: '2026-11-12T10:00:00Z',
      totalAmount: 2.48,
      medicines: 'Cetirizine 10mg (2)',
    },
  ];
  const medicines = [{ id: '15', name: 'Augmentin 625 Duo', price: 118 }];

  const reportWithInvoices = normalizePharmacySalesReport({
    apiResponse: invoiceSummaryPayload,
    period: 'monthly',
    invoices,
    medicines,
    nowDate: now,
  });

  assert.equal(reportWithInvoices.total_sales, 2163.27);
  assert.equal(reportWithInvoices.invoice_count, 12);
  assert.deepEqual(reportWithInvoices.top_medicines, [
    {
      medicine_id: '15',
      medicine_name: 'Augmentin 625 Duo',
      quantity_sold: 6,
      total_revenue: 708,
      unit_price: 118,
    },
    {
      medicine_name: 'Cetirizine 10mg',
      quantity_sold: 2,
      total_revenue: 2.48,
      unit_price: 1.24,
    },
  ]);
});

test('preserves strict 1:1 backend medicine count (5 in backend = 5 in frontend), backfills 0 revenue, and excludes cancelled/placeholder invoices', () => {
  const apiResponse = {
    period: 'monthly',
    total_sales: 500,
    invoice_count: 5,
    top_medicines: [
      { medicine_id: 1, medicine_name: 'Amoxicillin 500mg', quantity_sold: 10, total_revenue: 0 },
      { medicine_id: 2, medicine_name: 'Dolo 650', quantity_sold: 5, total_revenue: 0 },
      { medicine_id: 3, medicine_name: 'Pan-D Capsule', quantity_sold: 4, total_revenue: 48 },
      { medicine_id: 4, medicine_name: 'Cetirizine 10mg', quantity_sold: 2, total_revenue: 10 },
      { medicine_id: 5, medicine_name: 'Azithromycin 500mg', quantity_sold: 1, total_revenue: 24 },
    ],
  };

  const medicines = [
    { id: 1, name: 'Amoxicillin 500mg', price: 15 },
    { id: 2, name: 'Dolo 650', price: 2.5 },
    { id: 3, name: 'Pan-D Capsule', price: 12 },
    { id: 4, name: 'Cetirizine 10mg', price: 5 },
    { id: 5, name: 'Azithromycin 500mg', price: 24 },
    { id: 6, name: 'Extra Unranked Med', price: 99 },
  ];

  const invoices = [
    {
      id: 101,
      created_at: '2026-11-18T09:00:00Z',
      total_amount: 162.5,
      status: 'paid',
      items: [
        { medicine_id: 1, quantity: 10, unit_price: 15, line_total: 150 },
        { medicine_id: 2, quantity: 5, unit_price: 2.5, line_total: 12.5 },
      ],
    },
    {
      id: 102,
      created_at: '2026-11-19T09:00:00Z',
      total_amount: 99,
      status: 'paid',
      items: [
        { medicine_id: 6, quantity: 1, unit_price: 99, line_total: 99 },
      ],
    },
    {
      id: 103,
      created_at: '2026-11-20T09:00:00Z',
      total_amount: 200,
      status: 'cancelled',
      items: [{ medicine_id: 6, quantity: 2, unit_price: 100, line_total: 200 }],
    },
    {
      id: 104,
      created_at: '2026-11-21T09:00:00Z',
      total_amount: 50,
      medicines: 'Prescribed Medicine',
    },
  ];

  const report = normalizePharmacySalesReport({
    apiResponse,
    period: 'monthly',
    invoices,
    medicines,
    nowDate: new Date('2026-11-27T12:00:00Z'),
  });

  // Strict 1:1 count parity with backend top_medicines (5, NOT 6 or 7)
  assert.equal(report.top_medicines.length, 5);
  assert.equal(report.top_medicines.some((m) => /extra|prescribed/i.test(m.medicine_name)), false);

  const amox = report.top_medicines.find((m) => m.medicine_name === 'Amoxicillin 500mg');
  const dolo = report.top_medicines.find((m) => m.medicine_name === 'Dolo 650');
  assert.equal(amox?.total_revenue, 150);
  assert.equal(amox?.unit_price, 15);
  assert.equal(dolo?.total_revenue, 12.5);
  assert.equal(dolo?.unit_price, 2.5);
});

test('falls back to catalog price/unit_cost when top_medicines has 0 revenue and no invoices loaded', () => {
  const report = normalizePharmacySalesReport({
    apiResponse: {
      period: 'monthly',
      total_sales: 0,
      invoice_count: 1,
      top_medicines: [
        { medicine_id: 7, medicine_name: 'Azithral 500', quantity_sold: 3, total_revenue: 0 },
      ],
    },
    period: 'monthly',
    inventoryItems: [{ id: 7, name: 'Azithral 500', unit_cost: 40 }],
  });

  assert.equal(report.top_medicines.length, 1);
  assert.equal(report.top_medicines[0].total_revenue, 120);
  assert.equal(report.top_medicines[0].unit_price, 40);
  assert.equal(report.total_sales, 120);
});

test('accounts for returned_quantity on Swagger PharmacyInvoiceItemResponse', () => {
  const lookup = buildMedicineNameLookup([{ id: 8, name: 'Cetirizine 10mg', price: 5 }], []);
  const result = aggregateTopMedicinesFromInvoices(
    [
      {
        id: 1,
        created_at: '2026-11-27T10:00:00Z',
        total_amount: 50,
        items: [{ medicine_id: 8, quantity: 10, returned_quantity: 4, unit_price: 5, line_total: 50 }],
      },
    ],
    'all',
    lookup
  );

  assert.equal(result.topMedicines.length, 1);
  assert.equal(result.topMedicines[0].quantity_sold, 6);
  assert.equal(result.topMedicines[0].total_revenue, 30);
  assert.equal(result.topMedicines[0].unit_price, 5);
});

test('supports nested medicine object and single-item total_sales fallback without TDZ errors', () => {
  const report = normalizePharmacySalesReport({
    apiResponse: {
      period: 'weekly',
      total_sales: 450,
      invoice_count: 2,
      top_medicines: [
        { medicine: { id: 9, name: 'Metformin 500mg', generic_name: 'Metformin' }, quantity: 15, total_revenue: 0 },
      ],
    },
    period: 'weekly',
  });

  assert.equal(report.top_medicines.length, 1);
  assert.equal(report.top_medicines[0].medicine_name, 'Metformin 500mg');
  assert.equal(report.top_medicines[0].quantity_sold, 15);
  assert.equal(report.top_medicines[0].total_revenue, 450);
  assert.equal(report.top_medicines[0].unit_price, 30);
});

test('enrichTopMedicinesWithCatalog upgrades Medicine #<id> entries and backfills 0 revenue once catalog/invoices load', () => {
  const lookup = buildMedicineNameLookup([{ id: 42, name: 'Atorvastatin 10mg', price: 15 }], []);
  const enriched = enrichTopMedicinesWithCatalog(
    [{ medicine_id: 42, medicine_name: 'Medicine #42', quantity_sold: 10, total_revenue: 0 }],
    lookup
  );

  assert.equal(enriched.length, 1);
  assert.equal(enriched[0].medicine_name, 'Atorvastatin 10mg');
  assert.equal(enriched[0].total_revenue, 150);
  assert.equal(enriched[0].unit_price, 15);
});
