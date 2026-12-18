import test from 'node:test';
import assert from 'node:assert/strict';
import {
  unwrapApiObject,
  unwrapApiPaginated,
  isCollectedSampleStatus,
  resolveLabOrderEffectiveStatus,
  formatLabStatusLabel,
  selectBestSampleForOrder,
  selectBestLabReportForOrder,
  buildLabOrdersQueryParams,
  matchesLabOrderPriority,
  matchesLabOrderStatus,
  matchesLabOrderFilters,
  flattenGroupedLabOrderItems,
  mergeLabOrderItems,
} from '../src/modules/nurse/services/nurseLabStatusRules.ts';

test('unwrapApiObject extracts object across single and double envelopes', () => {
  const single = { success: true, data: { id: 1, status: 'collected', collected_by: 13 } };
  assert.deepEqual(unwrapApiObject(single), { id: 1, status: 'collected', collected_by: 13 });

  const doubleWrapped = {
    data: {
      success: true,
      message: 'Retrieved',
      data: { id: 24, status: 'collected', sample_code: 'SMP-1' },
    },
  };
  assert.deepEqual(unwrapApiObject(doubleWrapped), {
    id: 24,
    status: 'collected',
    sample_code: 'SMP-1',
  });

  const plain = { id: 5, status: 'ordered' };
  assert.deepEqual(unwrapApiObject(plain), { id: 5, status: 'ordered' });

  assert.equal(unwrapApiObject(null), null);
  assert.equal(unwrapApiObject([1, 2, 3]), null);
});

test('unwrapApiPaginated handles standard, double-wrapped, and flat arrays', () => {
  const paged = {
    success: true,
    data: {
      items: [{ id: 1 }, { id: 2 }],
      total: 45,
      page: 1,
      size: 20,
      pages: 3,
    },
  };
  assert.deepEqual(unwrapApiPaginated(paged), {
    items: [{ id: 1 }, { id: 2 }],
    total: 45,
    page: 1,
    pages: 3,
    size: 20,
  });

  const directItems = { items: [{ id: 10 }], total: 1, page: 1, size: 20, pages: 1 };
  assert.equal(unwrapApiPaginated(directItems).items.length, 1);

  const flatArray = [{ id: 7 }, { id: 8 }];
  const flatResult = unwrapApiPaginated(flatArray);
  assert.equal(flatResult.items.length, 2);
  assert.equal(flatResult.pages, 1);
});

test('resolveLabOrderEffectiveStatus prevents ordered/pending from overwriting collected sample', () => {
  assert.equal(
    resolveLabOrderEffectiveStatus({
      orderStatus: 'ordered',
      sampleStatus: 'collected',
      sampleCollected: true,
    }),
    'collected'
  );

  assert.equal(
    resolveLabOrderEffectiveStatus({
      orderStatus: 'ordered',
      sampleStatus: undefined,
      sampleCollected: true,
    }),
    'collected'
  );

  assert.equal(
    resolveLabOrderEffectiveStatus({
      orderStatus: 'ordered',
      sampleStatus: 'in_transit',
      sampleCollected: true,
    }),
    'in_transit'
  );

  assert.equal(
    resolveLabOrderEffectiveStatus({
      orderStatus: 'completed',
      sampleStatus: 'collected',
      sampleCollected: true,
    }),
    'completed'
  );

  assert.equal(
    resolveLabOrderEffectiveStatus({
      orderStatus: 'ordered',
      sampleStatus: undefined,
      sampleCollected: false,
    }),
    'ordered'
  );

  assert.equal(isCollectedSampleStatus('collected'), true);
  assert.equal(isCollectedSampleStatus('ordered'), false);
});

test('formatLabStatusLabel formats lab status tokens consistently', () => {
  assert.equal(formatLabStatusLabel('collected'), 'Collected');
  assert.equal(formatLabStatusLabel('in_transit'), 'In Transit');
  assert.equal(formatLabStatusLabel('in_progress'), 'In Progress');
  assert.equal(formatLabStatusLabel('ordered'), 'Ordered');
  assert.equal(formatLabStatusLabel('pending'), 'Pending');
  assert.equal(formatLabStatusLabel(''), 'Pending');
});

test('selectBestSampleForOrder selects most recent matching sample for order', () => {
  const samples = [
    { id: 1, test_order_id: 24, sample_code: 'SMP-OLD', collected_at: '2026-11-27T10:00:00Z' },
    { id: 3, test_order_id: 24, sample_code: 'SMP-NEW', collected_at: '2026-11-27T16:38:26Z' },
    { id: 2, test_order_id: 99, sample_code: 'SMP-OTHER', collected_at: '2026-11-27T17:00:00Z' },
  ];

  const selected = selectBestSampleForOrder(samples, 24);
  assert.equal(selected?.id, 3);
  assert.equal(selected?.sample_code, 'SMP-NEW');

  const byCode = selectBestSampleForOrder(samples, 999, 'SMP-OTHER');
  assert.equal(byCode?.id, 2);
});

test('buildLabOrdersQueryParams includes search, priority, and status only when active', () => {
  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 1, size: 20, search: '  bh  ', priority: 'All', status: 'All' }),
    { page: 1, size: 20, search: 'bh' }
  );

  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 2, size: 20, search: '', priority: 'Urgent', status: 'Collected' }),
    { page: 2, size: 20, priority: 'urgent', status: 'collected' }
  );
});

test('matchesLabOrderPriority handles low, normal/routine, high, and urgent', () => {
  assert.equal(matchesLabOrderPriority('low', 'low'), true);
  assert.equal(matchesLabOrderPriority('normal', 'low'), false);
  assert.equal(matchesLabOrderPriority('routine', 'normal'), true);
  assert.equal(matchesLabOrderPriority('normal', 'normal'), true);
  assert.equal(matchesLabOrderPriority('high', 'high'), true);
  assert.equal(matchesLabOrderPriority('high', 'urgent'), false);
  assert.equal(matchesLabOrderPriority('urgent', 'urgent'), true);
  assert.equal(matchesLabOrderPriority('stat', 'urgent'), true);
  assert.equal(matchesLabOrderPriority('stat', 'stat'), true);
  assert.equal(matchesLabOrderPriority('critical', 'stat'), true);
  assert.equal(matchesLabOrderPriority('normal', 'urgent'), false);
});

test('matchesLabOrderStatus matches pending/ordered vs collected vs chain-of-custody statuses', () => {
  assert.equal(
    matchesLabOrderStatus({ status: 'ordered', sampleStatus: 'ordered', sampleCollected: false }, 'pending'),
    true
  );
  assert.equal(
    matchesLabOrderStatus({ status: 'ordered', sampleStatus: 'collected', sampleCollected: true }, 'pending'),
    false
  );
  assert.equal(
    matchesLabOrderStatus({ status: 'ordered', sampleStatus: 'collected', sampleCollected: true }, 'collected'),
    true
  );
  assert.equal(
    matchesLabOrderStatus({ status: 'ordered', sampleStatus: 'in_transit', sampleCollected: true }, 'in_transit'),
    true
  );
  assert.equal(
    matchesLabOrderStatus({ status: 'completed', sampleStatus: 'completed', sampleCollected: true }, 'completed'),
    true
  );
});

test('matchesLabOrderFilters combines search query, priority, and status filters', () => {
  const order = {
    id: '24',
    orderNumber: 'LAB-20261127EFC6DF',
    patientName: 'Harshal Sule',
    patientCode: 'PAT-202611264F3E43',
    testType: 'Blood Hemoglobin (BH)',
    testCode: 'TST-BH01',
    doctorName: 'Dr. Anand',
    sampleType: 'Blood',
    priority: 'urgent',
    status: 'collected',
    sampleStatus: 'collected',
    sampleCollected: true,
  };

  assert.equal(matchesLabOrderFilters(order, { search: 'bh', priority: 'urgent', status: 'collected' }), true);
  assert.equal(matchesLabOrderFilters(order, { search: 'harshal', priority: 'normal', status: 'collected' }), false);
  assert.equal(matchesLabOrderFilters(order, { search: 'bh', priority: 'urgent', status: 'pending' }), false);
});

test('buildLabOrdersQueryParams includes positive patient_id and omits invalid values', () => {
  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 1, size: 20, patient_id: 86 }),
    { page: 1, size: 20, patient_id: 86 }
  );

  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 1, size: 20, patient_id: '86', search: 'veda' }),
    { page: 1, size: 20, patient_id: 86, search: 'veda' }
  );

  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 1, size: 20, patient_id: 0 }),
    { page: 1, size: 20 }
  );

  assert.deepEqual(
    buildLabOrdersQueryParams({ page: 1, size: 20, patient_id: null }),
    { page: 1, size: 20 }
  );
});

test('mergeLabOrderItems deduplicates across lists and prefers fresher entries', () => {
  const hospitalPage = [
    { id: 101, order_number: 'LAB-20261209DFA639', status: 'ordered' },
    { id: 102, order_number: 'LAB-20261209B51B69', status: 'ordered' },
  ];
  const perPatientPage = [
    { id: 102, order_number: 'LAB-20261209B51B69', status: 'collected' },
    { id: 103, order_number: 'LAB-202612099D4009', status: 'completed' },
  ];
  const mappedFresh = [
    { id: '101', testOrderId: 101, orderNumber: 'LAB-20261209DFA639', status: 'ordered' },
  ];

  const mergedRaw = mergeLabOrderItems([hospitalPage, perPatientPage]);
  assert.equal(mergedRaw.length, 3);
  assert.equal(mergedRaw[0].id, 101);
  assert.equal(mergedRaw[1].status, 'collected');
  assert.equal(mergedRaw[2].id, 103);

  const mergedMapped = mergeLabOrderItems([
    [
      { id: '101', testOrderId: 101, orderNumber: 'LAB-20261209DFA639', status: 'pending' },
      { id: '102', testOrderId: 102, orderNumber: 'LAB-20261209B51B69', status: 'ordered' },
    ],
    mappedFresh,
  ]);
  assert.equal(mergedMapped.length, 2);
  assert.equal(mergedMapped[0].status, 'ordered');
});

test('selectBestLabReportForOrder resolves matching report by test_order_id, order_id, or report_number preferring approved and newest', () => {
  const reports = [
    { id: 10, test_order_id: 24, report_number: 'REP-24-OLD', status: 'pending', report_path: null },
    { id: 12, test_order_id: 24, report_number: 'REP-24-APP', status: 'approved', report_path: '/files/rep-24.pdf' },
    { id: 15, order_id: 30, report_number: 'REP-30-ORD', status: 'completed', report_path: null },
    { id: 18, test_order_id: 99, report_number: 'ORD-40', status: 'approved', report_path: '/files/rep-40.pdf' },
  ];

  const byOrder = selectBestLabReportForOrder(reports, { testOrderId: 24 });
  assert.equal(byOrder?.id, 12);

  const byOrderIdAlt = selectBestLabReportForOrder(reports, { testOrderId: 30 });
  assert.equal(byOrderIdAlt?.id, 15);

  const byNumber = selectBestLabReportForOrder(reports, { testOrderId: 40, reportNumber: 'ORD-40' });
  assert.equal(byNumber?.id, 18);

  assert.equal(selectBestLabReportForOrder(reports, { testOrderId: 999, reportNumber: 'NONE' }), undefined);
});

test('flattenGroupedLabOrderItems expands Swagger PatientLabOrderGroup items into individual test orders', () => {
  const groupedPayload = [
    {
      patient_id: 50,
      patient_name: 'Rutika Deshmuk',
      patient_code: 'PAT-2026113047CA4F',
      total_tests: 2,
      latest_ordered_at: '2026-12-03T15:27:52+05:30',
      tests: [
        {
          test_order_id: 40,
          id: 40,
          order_number: 'LAB-2026120372E15F',
          lab_test_id: 19,
          test_name: 'DOOOOOOO',
          sample_type: 'stool',
          status: 'in_progress',
          priority: 'normal',
          ordered_at: '2026-12-03T15:27:52+05:30',
        },
        {
          test_order_id: 41,
          id: 41,
          order_number: 'LAB-20261203ABC123',
          lab_test_id: 20,
          test_name: 'CBC',
          sample_type: 'blood',
          status: 'ordered',
          priority: 'urgent',
        },
      ],
    },
    {
      patient_id: 51,
      patient_name: 'Empty Group Patient',
      patient_code: 'PAT-EMPTY',
      tests: [],
    },
    {
      id: 99,
      order_number: 'LAB-FLAT-99',
      patient_id: 52,
      sample_type: 'urine',
      ordered_at: '2026-12-10T10:00:00Z',
    },
  ];

  const flattened = flattenGroupedLabOrderItems(groupedPayload);
  assert.equal(flattened.length, 3);
  assert.equal(flattened[0].id, 40);
  assert.equal(flattened[0].patient_id, 50);
  assert.equal(flattened[0].patient_name, 'Rutika Deshmuk');
  assert.equal(flattened[0].patient_code, 'PAT-2026113047CA4F');
  assert.equal(flattened[0].sample_type, 'stool');
  assert.equal(flattened[0].ordered_at, '2026-12-03T15:27:52+05:30');
  assert.equal(flattened[1].id, 41);
  assert.equal(flattened[1].ordered_at, '2026-12-03T15:27:52+05:30');
  assert.equal(flattened[2].id, 99);
  assert.equal(flattened[2].sample_type, 'urine');
});

test('mergeLabOrderItems flattens and deduplicates grouped hospital and per-patient /lab/orders responses', () => {
  const hospitalGrouped = [
    {
      patient_id: 50,
      patient_name: 'Rutika Deshmuk',
      patient_code: 'PAT-2026113047CA4F',
      latest_ordered_at: '2026-12-03T15:27:52+05:30',
      tests: [
        {
          test_order_id: 40,
          id: 40,
          order_number: 'LAB-2026120372E15F',
          sample_type: 'stool',
          status: 'ordered',
          ordered_at: '2026-12-03T15:27:52+05:30',
        },
        {
          test_order_id: 41,
          id: 41,
          order_number: 'LAB-20261203ABC123',
          sample_type: 'blood',
          status: 'ordered',
          ordered_at: '2026-12-03T15:29:00+05:30',
        },
      ],
    },
  ];
  const perPatientGrouped = [
    {
      patient_id: 50,
      patient_name: 'Rutika Deshmuk',
      patient_code: 'PAT-2026113047CA4F',
      tests: [
        {
          test_order_id: 40,
          id: 40,
          order_number: 'LAB-2026120372E15F',
          sample_type: 'stool',
          status: 'collected',
          ordered_at: '2026-12-03T15:27:52+05:30',
        },
        {
          test_order_id: 42,
          id: 42,
          order_number: 'LAB-20261203XYZ999',
          sample_type: 'plasma',
          status: 'ordered',
          ordered_at: '2026-12-04T09:00:00+05:30',
        },
      ],
    },
  ];

  const merged = mergeLabOrderItems([hospitalGrouped, perPatientGrouped]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].test_order_id, 40);
  assert.equal(merged[0].status, 'collected');
  assert.equal(merged[0].patient_name, 'Rutika Deshmuk');
  assert.equal(merged[1].order_number, 'LAB-20261203ABC123');
  assert.equal(merged[2].sample_type, 'plasma');
});
