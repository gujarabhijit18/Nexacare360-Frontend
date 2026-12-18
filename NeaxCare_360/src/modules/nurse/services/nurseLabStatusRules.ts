/**
 * Pure helper functions for normalizing, unwrapping, and resolving laboratory
 * order and sample collection statuses. Kept strictly erasable TypeScript so
 * Node `--test` can import it directly without a build step.
 */

const COLLECTED_SAMPLE_STATUSES = new Set([
  'collected',
  'sample_collected',
  'sample collected',
  'in_transit',
  'in transit',
  'received',
  'in_progress',
  'in progress',
  'processing',
  'completed',
  'approved',
  'verified',
]);

const TERMINAL_ORDER_STATUSES = new Set([
  'completed',
  'approved',
  'cancelled',
  'canceled',
  'rejected',
]);

function normalizeStatusToken(status?: string | null): string {
  return typeof status === 'string' ? status.trim().toLowerCase() : '';
}

function isPlainRecord(value: any): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Unwraps nested API response object envelopes (`{ success, data }`,
 * `{ data: { success, data } }`, etc.) without unwrapping arrays.
 */
export function unwrapApiObject<T = Record<string, any>>(res: any): T | null {
  if (!isPlainRecord(res)) return null;

  let current: Record<string, any> = res;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!isPlainRecord(current.data)) {
      break;
    }
    const looksLikeEnvelope =
      'success' in current ||
      'message' in current ||
      ('data' in current.data && isPlainRecord(current.data.data)) ||
      Object.keys(current).length <= 3;

    if (!looksLikeEnvelope && current !== res) {
      break;
    }

    current = current.data;
  }

  return isPlainRecord(current) ? (current as T) : null;
}

/**
 * Unwraps paginated API list responses across single- or double-wrapped
 * envelopes and returns `{ items, total, page, pages, size }`.
 */
export function unwrapApiPaginated<T = any>(res: any): {
  items: T[];
  total: number;
  page: number;
  pages: number;
  size: number;
} {
  const candidates = [res?.data?.data, res?.data, res];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return {
        items: candidate as T[],
        total: candidate.length,
        page: 1,
        pages: 1,
        size: candidate.length || 20,
      };
    }

    if (isPlainRecord(candidate) && Array.isArray(candidate.items)) {
      const items = candidate.items as T[];
      const total = Number(candidate.total ?? items.length) || items.length;
      const size = Math.max(1, Number(candidate.size ?? (items.length || 20)) || 20);
      const page = Math.max(1, Number(candidate.page ?? 1) || 1);
      const pages = Math.max(
        1,
        Number(candidate.pages || Math.ceil(total / size) || 1) || 1
      );
      return { items, total, page, pages, size };
    }
  }

  return { items: [], total: 0, page: 1, pages: 1, size: 20 };
}

/**
 * Returns true if the given status represents a sample that has already been
 * collected or progressed beyond collection.
 */
export function isCollectedSampleStatus(status?: string | null): boolean {
  const normalized = normalizeStatusToken(status);
  if (!normalized) return false;
  return COLLECTED_SAMPLE_STATUSES.has(normalized);
}

/**
 * Resolves the effective status for a lab order / sample view so that once a
 * sample is collected, an upstream `"ordered"` / `"pending"` order status can
 * never overwrite `"collected"` or a later chain-of-custody state.
 */
export function resolveLabOrderEffectiveStatus(params: {
  orderStatus?: string | null;
  sampleStatus?: string | null;
  sampleCollected?: boolean;
}): string {
  const orderNorm = normalizeStatusToken(params.orderStatus);
  const sampleNorm = normalizeStatusToken(params.sampleStatus);
  const sampleCollected = Boolean(params.sampleCollected);

  if (orderNorm && TERMINAL_ORDER_STATUSES.has(orderNorm)) {
    return orderNorm;
  }

  if (sampleNorm && isCollectedSampleStatus(sampleNorm)) {
    return sampleNorm;
  }

  if (sampleNorm && sampleNorm !== 'ordered' && sampleNorm !== 'pending') {
    return sampleNorm;
  }

  if (sampleCollected) {
    return 'collected';
  }

  return orderNorm || sampleNorm || 'pending';
}

/**
 * Formats normalized lab order/sample status tokens into display labels.
 */
export function formatLabStatusLabel(status?: string | null): string {
  const normalized = normalizeStatusToken(status);
  switch (normalized) {
    case 'collected':
    case 'sample_collected':
    case 'sample collected':
      return 'Collected';
    case 'in_transit':
    case 'in transit':
      return 'In Transit';
    case 'in_progress':
    case 'in progress':
      return 'In Progress';
    case 'processing':
      return 'Processing';
    case 'received':
      return 'Received';
    case 'completed':
      return 'Completed';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'cancelled':
    case 'canceled':
      return 'Cancelled';
    case 'ordered':
      return 'Ordered';
    case 'pending':
    case '':
      return 'Pending';
    default:
      return normalized
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
}

function sampleTimestampScore(sample: any): number {
  const raw = sample?.collected_at || sample?.collection_date || sample?.created_at || '';
  if (!raw) return 0;
  const parsed = Date.parse(String(raw));
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Selects the most recent matching sample for a given test order ID (or sample code).
 */
export function selectBestSampleForOrder(
  samples: any[],
  orderId: number,
  sampleCode?: string | null
): any | null {
  if (!Array.isArray(samples) || samples.length === 0) return null;

  const cleanCode = sampleCode ? String(sampleCode).trim() : '';
  const matches = samples.filter((s) => {
    if (!s || typeof s !== 'object') return false;
    const sOrderId = Number(s.test_order_id ?? s.testOrderId ?? 0);
    if (orderId > 0 && sOrderId === orderId) return true;
    if (cleanCode && s.sample_code && String(s.sample_code).trim() === cleanCode) {
      return true;
    }
    return false;
  });

  if (matches.length === 0) return null;

  return matches.reduce((best, candidate) => {
    const bestId = Number(best?.id || 0);
    const candId = Number(candidate?.id || 0);
    if (candId !== bestId) {
      return candId > bestId ? candidate : best;
    }
    return sampleTimestampScore(candidate) >= sampleTimestampScore(best)
      ? candidate
      : best;
  });
}

/**
 * Builds clean query parameters for GET /api/v1/lab/orders.
 */
export function buildLabOrdersQueryParams(opts: {
  page?: number;
  size?: number;
  search?: string;
  priority?: string;
  status?: string;
  patient_id?: number | string | null;
}): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: Math.max(1, Number(opts.page || 1) || 1),
    size: Math.max(1, Number(opts.size || 20) || 20),
  };

  if (opts.patient_id !== undefined && opts.patient_id !== null && String(opts.patient_id).trim() !== '') {
    const parsedPatientId = Number(opts.patient_id);
    if (Number.isInteger(parsedPatientId) && parsedPatientId > 0) {
      params.patient_id = parsedPatientId;
    }
  }

  const trimmedSearch = typeof opts.search === 'string' ? opts.search.trim() : '';
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  const trimmedPriority = typeof opts.priority === 'string' ? opts.priority.trim() : '';
  if (trimmedPriority && trimmedPriority.toLowerCase() !== 'all') {
    params.priority = trimmedPriority.toLowerCase();
  }

  const trimmedStatus = typeof opts.status === 'string' ? opts.status.trim() : '';
  if (trimmedStatus && trimmedStatus.toLowerCase() !== 'all') {
    params.status = trimmedStatus.toLowerCase();
  }

  return params;
}

/**
 * Flattens Swagger `GET /api/v1/lab/orders` grouped responses
 * (`PatientLabOrderGroup[]` where each entry holds `tests: PatientGroupedTestOrderItem[]`)
 * into individual test order records while passing already-flat order objects through unchanged.
 */
export function flattenGroupedLabOrderItems<T = Record<string, any>>(items: T[]): any[] {
  if (!Array.isArray(items) || items.length === 0) return [];

  const flattened: any[] = [];

  for (const entry of items) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, any>;

    if (Array.isArray(record.tests)) {
      for (const testItem of record.tests) {
        if (!testItem || typeof testItem !== 'object') continue;
        const t = testItem as Record<string, any>;
        const resolvedId = t.id ?? t.test_order_id ?? t.order_id;
        flattened.push({
          ...t,
          id: resolvedId,
          test_order_id: t.test_order_id ?? resolvedId,
          patient_id: t.patient_id ?? record.patient_id,
          patient_name: t.patient_name ?? record.patient_name,
          patient_code: t.patient_code ?? record.patient_code,
          ordered_at: t.ordered_at ?? t.request_date ?? t.created_at ?? record.latest_ordered_at,
        });
      }
      continue;
    }

    flattened.push(record);
  }

  return flattened;
}

/**
 * Merges and deduplicates lab order lists across hospital-wide and per-patient
 * responses, preferring later/fresher entries for the same canonical order key.
 */
export function mergeLabOrderItems<T extends Record<string, any>>(lists: T[][]): T[] {
  const merged: T[] = [];
  const keyToIndex = new Map<string, number>();

  const resolveKey = (item: T): string => {
    if (!item || typeof item !== 'object') return '';
    const numericCandidate =
      item.testOrderId ?? item.id ?? item.order_id ?? item.test_order_id;
    if (
      numericCandidate !== undefined &&
      numericCandidate !== null &&
      String(numericCandidate).trim() !== ''
    ) {
      return `id:${String(numericCandidate).trim()}`;
    }
    const orderNumCandidate = item.orderNumber ?? item.order_number;
    if (
      orderNumCandidate !== undefined &&
      orderNumCandidate !== null &&
      String(orderNumCandidate).trim() !== ''
    ) {
      return `num:${String(orderNumCandidate).trim().toLowerCase()}`;
    }
    return '';
  };

  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    const flatList = flattenGroupedLabOrderItems(list) as T[];
    for (const item of flatList) {
      if (!item || typeof item !== 'object') continue;
      const key = resolveKey(item);
      if (!key) {
        merged.push(item);
        continue;
      }
      const existingIdx = keyToIndex.get(key);
      if (existingIdx !== undefined) {
        merged[existingIdx] = item;
      } else {
        keyToIndex.set(key, merged.length);
        merged.push(item);
      }
    }
  }

  return merged;
}

/**
 * Matches an order's priority against a selected priority filter value.
 */
export function matchesLabOrderPriority(
  orderPriority?: string | null,
  selectedPriority?: string | null
): boolean {
  const filterNorm = normalizeStatusToken(selectedPriority);
  if (!filterNorm || filterNorm === 'all') return true;

  const priorityNorm = normalizeStatusToken(orderPriority) || 'normal';
  if (filterNorm === 'low') {
    return priorityNorm === 'low';
  }
  if (filterNorm === 'normal' || filterNorm === 'routine') {
    return priorityNorm === 'normal' || priorityNorm === 'routine';
  }
  if (filterNorm === 'high') {
    return priorityNorm === 'high';
  }
  if (filterNorm === 'urgent') {
    return priorityNorm === 'urgent' || priorityNorm === 'stat' || priorityNorm === 'critical';
  }
  if (filterNorm === 'stat' || filterNorm === 'critical') {
    return priorityNorm === 'stat' || priorityNorm === 'critical';
  }
  return priorityNorm === filterNorm;
}

/**
 * Matches an order's resolved status against a selected status filter value.
 */
export function matchesLabOrderStatus(
  order: {
    status?: string | null;
    sampleStatus?: string | null;
    sampleCollected?: boolean;
  },
  selectedStatus?: string | null
): boolean {
  const filterNorm = normalizeStatusToken(selectedStatus);
  if (!filterNorm || filterNorm === 'all') return true;

  const effective = resolveLabOrderEffectiveStatus({
    orderStatus: order.status,
    sampleStatus: order.sampleStatus,
    sampleCollected: order.sampleCollected,
  });

  if (filterNorm === 'pending' || filterNorm === 'ordered') {
    return !order.sampleCollected && (effective === 'pending' || effective === 'ordered');
  }
  if (filterNorm === 'collected') {
    return Boolean(order.sampleCollected) && (effective === 'collected' || effective === 'sample_collected');
  }
  if (filterNorm === 'in_transit' || filterNorm === 'in transit') {
    return effective === 'in_transit' || effective === 'in transit';
  }
  if (filterNorm === 'in_progress' || filterNorm === 'in progress') {
    return effective === 'in_progress' || effective === 'in progress' || effective === 'processing';
  }
  if (filterNorm === 'completed') {
    return effective === 'completed';
  }
  if (filterNorm === 'approved') {
    return effective === 'approved' || effective === 'verified';
  }
  return effective === filterNorm;
}

/**
 * Filters a lab order against search text, priority filter, and status filter.
 */
export function matchesLabOrderFilters(
  order: {
    id?: string;
    orderNumber?: string;
    patientName?: string;
    patientCode?: string;
    sampleCode?: string;
    testType?: string;
    testCode?: string;
    doctorName?: string;
    doctorInstruction?: string;
    sampleType?: string;
    priority?: string;
    status?: string;
    sampleStatus?: string;
    sampleCollected?: boolean;
  },
  filters: {
    search?: string;
    priority?: string;
    status?: string;
  }
): boolean {
  if (!matchesLabOrderPriority(order.priority, filters.priority)) {
    return false;
  }
  if (!matchesLabOrderStatus(order, filters.status)) {
    return false;
  }

  const query = typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';
  if (!query) return true;

  const haystack = [
    order.orderNumber,
    order.id,
    order.patientName,
    order.patientCode,
    order.sampleCode,
    order.testType,
    order.testCode,
    order.doctorName,
    order.doctorInstruction,
    order.sampleType,
  ]
    .filter(Boolean)
    .map((val) => String(val).toLowerCase());

  return haystack.some((entry) => entry.includes(query));
}

/**
 * Selects the best matching lab report record from GET /api/v1/lab/reports
 * for a given order ID, report number, or report ID, preferring approved
 * reports, reports with a generated file path, and the newest numeric ID.
 */
export function selectBestLabReportForOrder<T extends Record<string, any>>(
  rawReports: T[],
  target: {
    testOrderId?: number;
    reportNumber?: string | null;
    reportId?: number | null;
  }
): T | undefined {
  if (!Array.isArray(rawReports) || rawReports.length === 0) return undefined;

  const targetReportId = Number(target.reportId || 0);
  const targetOrderId = Number(target.testOrderId || 0);
  const targetReportNum = String(target.reportNumber || '').trim().toLowerCase();

  const matches = rawReports.filter((r) => {
    if (!r || typeof r !== 'object') return false;
    const rId = Number(r.id || r.report_id || 0);
    if (targetReportId > 0 && rId === targetReportId) return true;
    const rOrderId = Number(r.test_order_id || r.order_id || 0);
    if (targetOrderId > 0 && rOrderId === targetOrderId) return true;
    const rNum = String(r.report_number || '').trim().toLowerCase();
    if (targetReportNum && rNum && rNum === targetReportNum) return true;
    return false;
  });

  if (matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0];

  const scoreReport = (r: Record<string, any>): number => {
    const st = normalizeStatusToken(r.status);
    let score = 0;
    if (st === 'approved') score += 100;
    else if (st === 'completed' || st === 'verified') score += 50;
    if (r.report_path) score += 20;
    return score;
  };

  return [...matches].sort((a, b) => {
    const scoreDiff = scoreReport(b) - scoreReport(a);
    if (scoreDiff !== 0) return scoreDiff;
    const bId = Number(b.id || b.report_id || 0);
    const aId = Number(a.id || a.report_id || 0);
    return bId - aId;
  })[0];
}
