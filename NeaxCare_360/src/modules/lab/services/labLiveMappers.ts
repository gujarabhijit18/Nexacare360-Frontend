/* eslint-disable @typescript-eslint/no-explicit-any */

export function isPlaceholderName(name?: string | null): boolean {
  if (!name) return true;
  const trimmed = String(name).trim();
  if (!trimmed) return true;
  return (
    /^patient\s*#/i.test(trimmed) ||
    /^doctor\s*#/i.test(trimmed) ||
    /^unknown(\s|$)/i.test(trimmed) ||
    /^technician\s*#/i.test(trimmed) ||
    trimmed === '#'
  );
}

function extractPersonName(obj: any): string {
  if (!obj || typeof obj !== 'object') return '';
  const user = obj.user || {};
  const fromParts = `${obj.first_name || user.first_name || ''} ${obj.last_name || user.last_name || ''}`.trim();
  return (
    fromParts ||
    obj.name ||
    obj.full_name ||
    obj.patient_name ||
    obj.doctor_name ||
    user.name ||
    user.full_name ||
    ''
  );
}

function firstRealName(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    const name = String(candidate || '').trim();
    if (name && !isPlaceholderName(name)) return name;
  }
  return '';
}

export function resolveLivePatientName(item: any, patients: any[] = []): string {
  if (!item) return '';

  const nested = extractPersonName(item.patient);
  const fromList = (() => {
    const patientId = item.patient_id ?? item.patientId;
    if (patientId == null || !patients.length) return '';
    const match = patients.find(
      (p) =>
        p &&
        (String(p.id) === String(patientId) ||
          String(p.dbId) === String(patientId) ||
          String(p.patient_id) === String(patientId))
    );
    return extractPersonName(match) || match?.name || '';
  })();

  return firstRealName(item.patient_name, item.patientName, nested, fromList);
}

export function formatDoctorDisplayName(name?: string | null): string {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '';
  return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`;
}

export function liveDoctorId(value: unknown): string {
  const id = String(value ?? '').trim();
  if (!id || id === 'undefined' || id === 'null') return '';
  if (/^doc-/i.test(id) || /^d-\d+$/i.test(id)) return '';
  return id;
}

export function resolveLiveDoctorName(item: any, doctors: any[] = []): string {
  if (!item) return '';

  const doctorId = liveDoctorId(item.doctor_id ?? item.doctorId);
  const fromList = doctorId
    ? doctors.find(
        (doc) =>
          doc &&
          (String(doc.id) === doctorId ||
            String(doc.doctor_id) === doctorId ||
            String(doc.dbId) === doctorId)
      )
    : undefined;

  const liveName = firstRealName(
    formatListedDoctorName(fromList),
    item.doctor_name,
    item.doctorName,
    extractPersonName(item.doctor),
    item.created_by_name
  );

  return liveName ? formatDoctorDisplayName(liveName) : '';
}

function formatListedDoctorName(doc: any): string {
  if (!doc) return '';
  return extractPersonName(doc);
}

export function resolveLiveTestName(item: any, tests: any[] = []): string {
  if (!item) return '';

  const multiTests = Array.isArray(item.lab_tests)
    ? item.lab_tests
    : Array.isArray(item.tests)
      ? item.tests
      : null;

  if (multiTests && multiTests.length > 0) {
    const names = multiTests
      .map((entry: any) => {
        if (typeof entry === 'string') return entry.trim();
        const entryId = entry?.id ?? entry?.lab_test_id;
        const catalogMatch = entryId != null
          ? (tests || []).find((t) => t && Number(t.id) === Number(entryId))
          : undefined;
        return String(
          entry?.test_name || entry?.name || catalogMatch?.test_name || ''
        ).trim();
      })
      .filter((name: string) => name && !isPlaceholderName(name));
    if (names.length > 0) return Array.from(new Set(names)).join(', ');
  }

  if (Array.isArray(item.lab_test_ids) && item.lab_test_ids.length > 0) {
    const names = item.lab_test_ids
      .map((id: any) => {
        const catalogMatch = (tests || []).find((t) => t && Number(t.id) === Number(id));
        return String(catalogMatch?.test_name || '').trim();
      })
      .filter((name: string) => name && !isPlaceholderName(name));
    if (names.length > 0) return Array.from(new Set(names)).join(', ');
  }

  const matched = (tests || []).find(
    (t) =>
      t &&
      (Number(t.id) === Number(item.lab_test_id) ||
        Number(t.id) === Number(item.lab_test?.id) ||
        (item.test_name && String(t.test_name).toLowerCase() === String(item.test_name).toLowerCase()) ||
        (item.testType && String(t.test_name).toLowerCase() === String(item.testType).toLowerCase()))
  );
  return firstRealName(
    item.test_name,
    item.testName,
    item.testType,
    item.lab_test?.test_name,
    item.lab_test?.name,
    matched?.test_name
  );
}

export function resolveLiveOrderNumber(item: any, testOrderId?: unknown): string {
  if (item?.order_number) return String(item.order_number);
  if (item?.id && typeof item.id === 'string' && !/^\d+$/.test(item.id) && item.id !== 'undefined') {
    return item.id;
  }
  const numeric = item?.id ?? item?.dbId ?? testOrderId;
  if (numeric != null && numeric !== '' && String(numeric) !== 'undefined') {
    return `ORD-${numeric}`;
  }
  return '';
}

export function findLiveOrder(orders: any[], testOrderId: unknown): any | undefined {
  if (testOrderId == null || testOrderId === '') return undefined;
  const asString = String(testOrderId);
  return (orders || []).find(
    (o) =>
      o &&
      (Number(o.id) === Number(testOrderId) ||
        Number(o.dbId) === Number(testOrderId) ||
        String(o.order_number) === asString ||
        String(o.id) === asString)
  );
}

export function resolveNamesFromOrder(order: any, tests: any[] = [], doctors: any[] = [], patients: any[] = []) {
  return {
    orderNumber: resolveLiveOrderNumber(order),
    patientName: resolveLivePatientName(order, patients),
    doctorName: resolveLiveDoctorName(order, doctors),
    testName: resolveLiveTestName(order, tests),
  };
}
