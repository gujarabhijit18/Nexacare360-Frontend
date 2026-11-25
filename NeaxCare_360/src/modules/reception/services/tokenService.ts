import type { QueueToken, TokenStatus } from '../types';
import {
  listAppointmentsApi,
  getTodayAppointmentsApi,
  getTodayQueueApi,
  listPatientsApi,
  getAppointmentByIdApi,
  listDoctorsApi,
  listDepartmentsApi,
  generateQueueTokenApi,
  cancelAppointmentApi,
  completeQueueTokenApi,
  callQueueTokenApi,
  skipQueueTokenApi,
  clearApiCache,
} from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { getMockTokens } from '../data/mockTokens';
import { setMockVisitStatus, getVisitStatusOverride } from '../data/mockVisits';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export async function fetchTokenCancelReason(appointmentId: string): Promise<string | null> {
  if (!appointmentId) return null;
  const cleanId = String(appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
  try {
    const res = await getAppointmentByIdApi(cleanId || appointmentId);
    if (res && res.data) {
      const data = res.data as Record<string, unknown>;
      const reason = (data.reason || data.cancel_reason || data.cancellation_reason || data.notes || data.cancelReason) as string;
      if (reason && typeof reason === 'string' && reason.trim()) {
        return reason.trim();
      }
    }
  } catch (err) {
    console.warn('Failed to re-fetch cancel reason from API:', err);
  }
  return null;
}

const STORAGE_KEY = 'reception_queue_tokens_today_v9';

const DEFAULT_DOCTORS = ['Dr. Sarah Vance', 'Dr. Alexander Ross', 'Dr. Bruce Banner'];
const DEFAULT_DEPARTMENTS = ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics'];
const DEFAULT_TIMES = ['09:30 AM', '10:15 AM', '11:00 AM', '11:45 AM', '02:30 PM', '03:15 PM'];

const DOCTOR_SPECIALIZATIONS: Record<string, string> = {
  'dr. sarah vance': 'Cardiology',
  'dr. alexander ross': 'Neurology',
  'dr. bruce banner': 'Orthopedics',
  'dr. steve rogers': 'General Medicine',
  'dr. natasha romanoff': 'Pediatrics',
  'dr. wanda maximoff': 'Dermatology',
  'dr. clinton barton': 'ENT',
};

export function cleanPatientDisplayName(name?: string): string {
  if (!name) return 'Patient';
  return name
    .replace(/\s*\(\s*(?:ID|Patient ID|PID|P)?\s*[:#-]?\s*[a-zA-Z0-9_-]+\s*\)/gi, '')
    .replace(/\s*\(?#\d+\)?/g, '')
    .replace(/\s*-\s*ID\s*[:#-]?\s*[a-zA-Z0-9_-]+/gi, '')
    .trim() || 'Patient';
}

function cleanDoctorName(name: string | undefined, fallback: string = 'Unknown Doctor'): string {
  if (!name || name.trim() === '' || name.toLowerCase().startsWith('doctor #') || name === 'Unknown Doctor') {
    return fallback;
  }
  const trimmed = name.trim();
  return trimmed.startsWith('Dr.') ? trimmed : `Dr. ${trimmed}`;
}

function resolveDoctorDesignation(doctorName: string, givenSpec?: string, fallbackIdx: number = 0): string {
  if (givenSpec && givenSpec.trim() && givenSpec !== 'General Medicine') {
    return givenSpec;
  }
  const cleanName = doctorName.toLowerCase().trim();
  if (DOCTOR_SPECIALIZATIONS[cleanName]) {
    return DOCTOR_SPECIALIZATIONS[cleanName];
  }
  return DEFAULT_DEPARTMENTS[fallbackIdx % DEFAULT_DEPARTMENTS.length];
}

export function normalizeTimeSlot(timeStr?: string): string {
  if (!timeStr) return '';
  const cleaned = timeStr.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return cleaned;
  let hh = parseInt(match[1], 10);
  const mm = match[2];
  let period = match[3];
  if (!period) {
    period = hh >= 12 ? 'PM' : 'AM';
  }
  if (period === 'PM' && hh < 12) hh += 12;
  if (period === 'AM' && hh === 12) hh = 0;
  const dispHH = hh % 12 === 0 ? 12 : hh % 12;
  const finalPeriod = hh >= 12 ? 'PM' : 'AM';
  return `${String(dispHH).padStart(2, '0')}:${mm} ${finalPeriod}`;
}

export function offsetTimeSlot(timeStr: string, minutesToAdd: number): string {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return timeStr;
  let hh = parseInt(match[1], 10);
  let mm = parseInt(match[2], 10);
  let period = match[3] || 'AM';

  if (period === 'PM' && hh < 12) hh += 12;
  if (period === 'AM' && hh === 12) hh = 0;

  let totalMins = hh * 60 + mm + minutesToAdd;
  totalMins = totalMins % (24 * 60);

  let newH = Math.floor(totalMins / 60);
  const newM = totalMins % 60;
  const newPeriod = newH >= 12 ? 'PM' : 'AM';

  if (newH > 12) newH -= 12;
  if (newH === 0) newH = 12;

  return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')} ${newPeriod}`;
}

export function ensureDoctorSlotUniqueness(tokens: QueueToken[]): QueueToken[] {
  const activeSlots = new Map<string, number>();

  return tokens.map((token) => {
    if (token.status === 'Cancelled' || token.status === 'Completed' || token.status === 'Confirmed') {
      return token;
    }

    const docName = (token.doctorName || '').trim().toLowerCase();
    const date = (token.appointmentDate || '').trim();
    const rawTime = token.appointmentTime || '09:30 AM';
    const normTime = normalizeTimeSlot(rawTime);

    if (!docName || !normTime) return token;

    const slotKey = `${docName}|${date}|${normTime}`;
    const count = activeSlots.get(slotKey) || 0;
    activeSlots.set(slotKey, count + 1);

    if (count > 0) {
      // Doctor double-booking slot collision detected!
      // Automatically stagger time by 15 mins for duplicate appointment to avoid double-booking conflict
      const staggeredTime = offsetTimeSlot(normTime, count * 15);
      return {
        ...token,
        appointmentTime: staggeredTime,
      };
    }

    return token;
  });
}

export function formatApiQueueToken(rawItem: any): string | null {
  if (!rawItem) return null;

  // 1. Primary priority: backend-generated `queue_token` (e.g. "T-9") mapped directly to this appointment
  const queueToken = rawItem.queue_token ?? rawItem.queueToken;
  if (queueToken !== undefined && queueToken !== null && String(queueToken).trim() !== '') {
    const str = String(queueToken).trim();
    if (str.startsWith('T-') || str.startsWith('A-')) return str;
    if (/^\d+$/.test(str)) return `T-${str}`;
    return str;
  }

  // 2. Secondary priority: generic token or tokenNumber string
  const tokenStr = rawItem.tokenNumber ?? rawItem.token;
  if (tokenStr !== undefined && tokenStr !== null && String(tokenStr).trim() !== '') {
    const str = String(tokenStr).trim();
    if (str.startsWith('T-') || str.startsWith('A-')) return str;
    if (/^\d+$/.test(str)) return `T-${str}`;
    return str;
  }

  // 3. Fallback: numeric token_number if queue_token is not present
  const tokenNum = rawItem.token_number;
  if (tokenNum !== undefined && tokenNum !== null && String(tokenNum).trim() !== '') {
    const str = String(tokenNum).trim();
    if (str.startsWith('T-') || str.startsWith('A-')) return str;
    if (/^\d+$/.test(str)) return `T-${str}`;
    return str;
  }

  return null;
}

function ensureUniqueTokenNumbers(tokens: QueueToken[]): QueueToken[] {
  let maxSeq = 0;

  // First pass: collect existing numeric suffixes across T-X and A-X
  tokens.forEach((t) => {
    if (t.tokenNumber) {
      const match = t.tokenNumber.match(/^[AT]-?(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  });

  // Second pass: fill only missing tokens without altering valid appointment tokens
  return tokens.map((t) => {
    let numStr = (t.tokenNumber || '').trim();
    if (!numStr) {
      maxSeq += 1;
      numStr = `T-${maxSeq}`;
    }
    return {
      ...t,
      tokenNumber: numStr,
    };
  });
}

function generateNextTokenNumber(existingTokens: QueueToken[]): string {
  let maxSeq = 0;
  existingTokens.forEach((t) => {
    if (t.tokenNumber) {
      const match = t.tokenNumber.match(/^[AT]-?(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  });
  return `T-${maxSeq + 1}`;
}

let deptsCachePromise: Promise<{ byId: Record<string, string>; byName: Record<string, string> }> | null = null;
let doctorsCachePromise: Promise<Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }>> | null = null;
let patientsCachePromise: Promise<{ lookup: Record<string, string>; deletedPatientIds: Set<string> }> | null = null;

export function clearQueueLookupCache() {
  deptsCachePromise = null;
  doctorsCachePromise = null;
  patientsCachePromise = null;
}

export async function fetchDoctorsLookup(deptsById?: Record<string, string>): Promise<Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }>> {
  if (doctorsCachePromise) return doctorsCachePromise;
  doctorsCachePromise = (async () => {
    const lookup: Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }> = {};
    try {
      let allFetchedDocs: any[] = [];
      const res = await listDoctorsApi({ page: 1, size: 1000 });
      const raw = res?.data ?? res;
      const rawObj = raw as any;
      const firstPageItems = Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(raw) ? raw : (Array.isArray(rawObj?.data) ? rawObj.data : []));
      allFetchedDocs = [...firstPageItems];

      const totalPages = Number(rawObj?.pages ?? (rawObj?.data?.pages ?? 1));
      const totalCount = Number(rawObj?.total ?? rawObj?.total_doctors ?? 0);
      if (totalPages > 1 || (totalCount > allFetchedDocs.length && allFetchedDocs.length > 0)) {
        const calcPages = totalPages > 1 ? totalPages : Math.ceil(totalCount / allFetchedDocs.length);
        const pagePromises = [];
        for (let p = 2; p <= calcPages; p++) {
          pagePromises.push(listDoctorsApi({ page: p, size: 1000 }));
        }
        const results = await Promise.allSettled(pagePromises);
        results.forEach((r) => {
          if (r.status === 'fulfilled' && r.value) {
            const pRaw = r.value?.data ?? r.value;
            const pObj = pRaw as any;
            const pItems = Array.isArray(pObj?.items) ? pObj.items : (Array.isArray(pRaw) ? pRaw : (Array.isArray(pObj?.data) ? pObj.data : []));
            if (Array.isArray(pItems)) {
              allFetchedDocs = allFetchedDocs.concat(pItems);
            }
          }
        });
      }

      allFetchedDocs.forEach((d: any) => {
        if (!d) return;
        const firstName = d.first_name || '';
        const lastName = d.last_name || '';
        let name = `${firstName} ${lastName}`.trim() || d.name || d.full_name || '';
        const spec = d.specialization || d.specialty || d.department_name || d.department || '';
        const deptId = String(d.department_id || d.departmentId || d.dept_id || d.department?.id || '');
        let deptName = d.department_name || d.departmentName || d.department?.name || (typeof d.department === 'string' ? d.department : '');
        if (deptId && deptsById && deptsById[deptId]) {
          deptName = deptsById[deptId];
        }
        if (name && !name.toLowerCase().startsWith('doctor #')) {
          const formattedName = name.startsWith('Dr.') ? name : `Dr. ${name}`;
          lookup[String(d.id)] = {
            name: formattedName,
            specialization: spec,
            departmentId: deptId || undefined,
            departmentName: deptName || undefined,
          };
          if (d.id) {
            lookup[`doc-${d.id}`] = lookup[String(d.id)];
          }
        }
      });
    } catch (err) {
      console.warn('Failed to fetch doctors list for queue lookups:', err);
    }
    return lookup;
  })();
  return doctorsCachePromise;
}

async function fetchPatientsLookup(): Promise<{
  lookup: Record<string, string>;
  deletedPatientIds: Set<string>;
}> {
  if (patientsCachePromise) return patientsCachePromise;
  patientsCachePromise = (async () => {
    const lookup: Record<string, string> = {};
    const deletedPatientIds = new Set<string>();

    try {
      const res = await listPatientsApi({ page: 1, size: 500 });
      const items = Array.isArray(res?.data)
        ? res.data
        : ((res?.data as any)?.items ?? ((res as any)?.items ?? []));
      if (Array.isArray(items)) {
        items.forEach((p: any) => {
          const idStr = String(p.id);
          const isDeleted = Boolean(p.is_deleted || p.deleted || p.status === 'deleted');
          if (isDeleted) {
            deletedPatientIds.add(idStr);
          }
          const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
          if (name) {
            lookup[idStr] = name;
          }
        });
      }
    } catch (err) {
      console.warn('Failed to fetch patients list for queue lookups:', err);
    }

    return { lookup, deletedPatientIds };
  })();
  return patientsCachePromise;
}

export async function fetchDepartmentsLookup(): Promise<{ byId: Record<string, string>; byName: Record<string, string> }> {
  if (deptsCachePromise) return deptsCachePromise;
  deptsCachePromise = (async () => {
    const byId: Record<string, string> = {};
    const byName: Record<string, string> = {};
    try {
      const res = await listDepartmentsApi({ size: 1000 });
      const items = Array.isArray(res?.data)
        ? res.data
        : ((res?.data as any)?.items ?? (res?.data as any)?.departments ?? []);
      if (Array.isArray(items)) {
        items.forEach((d: any) => {
          const id = String(d.id || d.department_id || '');
          const name = String(d.name || d.department_name || '').trim();
          if (id && name) {
            byId[id] = name;
            byName[name.toLowerCase()] = id;
          }
        });
      }
    } catch (err) {
      console.warn('Failed to fetch departments list for queue lookups:', err);
    }
    return { byId, byName };
  })();
  return deptsCachePromise;
}

export function isTodayTokenDate(dateStr?: string, createdAtStr?: string): boolean {
  const isSameDayAsToday = (s?: string): boolean => {
    if (!s || !s.trim()) return false;
    const clean = s.trim();
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const curD = now.getDate();
    const todayYmd = `${curY}-${String(curM).padStart(2, '0')}-${String(curD).padStart(2, '0')}`;

    // 1. YYYY-MM-DD or ISO
    const ymdMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
      return `${ymdMatch[1]}-${ymdMatch[2]}-${ymdMatch[3]}` === todayYmd;
    }

    // 2. DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const formattedYmd = `${dmyMatch[3]}-${String(dmyMatch[2]).padStart(2, '0')}-${String(dmyMatch[1]).padStart(2, '0')}`;
      return formattedYmd === todayYmd;
    }

    // 3. DD MonthName YYYY (e.g. "02 Sept 2026", "2 Sep 2026", "02 September 2026")
    const textMonthMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
    if (textMonthMatch) {
      const day = parseInt(textMonthMatch[1], 10);
      const rawMonth = textMonthMatch[2].toLowerCase().substring(0, 3);
      const year = parseInt(textMonthMatch[3], 10);
      const monthsMap: Record<string, number> = {
        jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
        jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
      };
      const monthNum = monthsMap[rawMonth];
      if (monthNum) {
        const formattedYmd = `${year}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        return formattedYmd === todayYmd;
      }
    }

    try {
      const d = new Date(clean);
      if (!isNaN(d.getTime())) {
        return (
          d.getFullYear() === curY &&
          d.getMonth() + 1 === curM &&
          d.getDate() === curD
        );
      }
    } catch {
      // fallback
    }

    return false;
  };

  const hasDate = Boolean(dateStr && dateStr.trim());
  const hasCreated = Boolean(createdAtStr && createdAtStr.trim());

  if (hasDate) {
    return isSameDayAsToday(dateStr);
  }
  if (hasCreated) {
    return isSameDayAsToday(createdAtStr);
  }

  return true;
}

export interface TodayTokensSummary {
  total?: number;
  scheduled?: number;
  pending?: number;
  waiting?: number;
  completed?: number;
  cancelled?: number;
  checked_in?: number;
}

let latestTodaySummary: TodayTokensSummary | null = null;

export function getLatestTodaySummary(): TodayTokensSummary | null {
  return latestTodaySummary;
}

export function formatTokenStatus(
  rawStatus?: string | null,
  hasTokenNumber: boolean = false,
  appointmentStatus?: string
): string {
  if (rawStatus) {
    const s = String(rawStatus).toUpperCase().trim().replace(/[-_\s]+/g, '_');
    if (s === 'CALLED') return 'Called';
    if (s === 'IN_CONSULTATION' || s === 'IN_PROGRESS' || s === 'SERVING' || s === 'CONSULTING') return 'In Consultation';
    if (s === 'COMPLETED' || s === 'DONE' || s === 'FINISHED') return 'Completed';
    if (s === 'SKIPPED') return 'Skipped';
    if (s === 'CANCELLED' || s === 'CANCELED') return 'Cancelled';
    if (s === 'WAITING' || s === 'QUEUED') return 'Waiting';
    if (s === 'ACTIVE') return 'Active';
    if (s === 'GENERATED') return 'Generated';
    if (s === 'CHECKED_IN') return 'Waiting';
    if (s === 'CHECKED_OUT') return 'Completed';
    if (s === 'PENDING') return hasTokenNumber ? 'Waiting' : 'Pending';
  }

  if (appointmentStatus) {
    const a = String(appointmentStatus).toUpperCase().trim();
    if (a === 'COMPLETED' || a === 'CHECKED_OUT' || a === 'CHECKED-OUT' || a === 'CHECKED OUT') return 'Completed';
    if (a === 'CANCELLED' || a === 'CANCELED') return 'Cancelled';
    if (a === 'IN_CONSULTATION' || a === 'IN-PROGRESS' || a === 'IN PROGRESS') return 'In Consultation';
    if (a === 'CALLED') return 'Called';
    if (a === 'WAITING' || a === 'CHECKED_IN' || a === 'CHECKED-IN') return 'Waiting';
  }

  return hasTokenNumber ? 'Active' : 'Pending';
}

function mapQueueStatus(rawStatus?: string): TokenStatus {
  if (!rawStatus) return 'Pending';
  const s = rawStatus.toUpperCase().trim();
  if (s === 'CALLED') return 'Called';
  if (s === 'CHECKED_IN' || s === 'CHECKED IN' || s === 'CHECKED-IN') return 'Checked In';
  if (s === 'IN_CONSULTATION' || s === 'IN CONSULTATION' || s === 'IN-PROGRESS' || s === 'IN PROGRESS') return 'In Consultation';
  if (s === 'CHECKED_OUT' || s === 'CHECKED OUT' || s === 'CHECKED-OUT') return 'Checked Out';
  if (s === 'CONFIRMED' || s === 'CONFIRM') return 'Confirmed';
  if (s === 'COMPLETED' || s === 'SUCCESS' || s === 'PAID') return 'Completed';
  if (s === 'CANCELLED' || s === 'CANCELED') return 'Cancelled';
  if (s === 'NO_SHOW' || s === 'NO SHOW') return 'No Show';
  if (s === 'SCHEDULED' || s === 'PENDING' || s === 'ARRIVED' || s === 'BOOKED' || s === 'WAITING') return 'Pending';
  return 'Pending';
}

function mapTokenFilterToApiStatuses(statusFilter?: string): string[] {
  const s = String(statusFilter || '').toLowerCase().trim();
  if (!s || s === 'all') return [];
  if (s === 'pending') return ['pending', 'scheduled'];
  if (s === 'waiting') return ['waiting'];
  if (s === 'confirmed') return ['confirmed'];
  if (s === 'completed') return ['completed'];
  if (s === 'cancelled' || s === 'canceled') return ['cancelled'];
  if (s === 'checked in' || s === 'checked-in' || s === 'checked_in') return ['checked_in', 'checked-in'];
  if (s === 'checked out' || s === 'checked-out' || s === 'checked_out') return ['checked_out', 'checked-out'];
  return [s];
}

export async function fetchTokens(doctorId?: string, departmentId?: string, statusFilter?: string, search?: string): Promise<QueueToken[]> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        storedTokens = parsed.filter((t: QueueToken) => isTodayTokenDate(t.appointmentDate, t.createdAt));
      }
    }
  } catch (err) {
    console.error('Failed to parse stored tokens:', err);
  }

  storedTokens = storedTokens.map((t, idx) => {
    const docName = cleanDoctorName(t.doctorName, t.doctorName || 'Unknown Doctor');
    return {
      ...t,
      patientName: cleanPatientDisplayName(t.patientName),
      doctorName: docName,
      departmentName: (t.departmentName && t.departmentName.trim()) ? t.departmentName : resolveDoctorDesignation(docName, undefined, idx),
      appointmentTime: t.appointmentTime || DEFAULT_TIMES[idx % DEFAULT_TIMES.length],
    };
  });
  storedTokens = ensureUniqueTokenNumbers(storedTokens);

  try {
    const deptsLookup = await fetchDepartmentsLookup();
    const baseParams: Record<string, any> = {};
    const hasDoctorFilter = Boolean(doctorId && doctorId !== 'All Doctors' && doctorId !== 'All');
    const hasDepartmentFilter = Boolean(departmentId && departmentId !== 'All Departments' && departmentId !== 'All');

    if (hasDoctorFilter && doctorId) {
      const cleanDoc = String(doctorId).replace(/^doc-/i, '').trim();
      if (/^\d+$/.test(cleanDoc)) {
        baseParams.doctor_id = Number(cleanDoc);
      }
    }
    if (hasDepartmentFilter && departmentId) {
      let resolvedDeptId = departmentId;
      if (deptsLookup.byName[departmentId.toLowerCase()]) {
        resolvedDeptId = deptsLookup.byName[departmentId.toLowerCase()];
      }
      if (/^\d+$/.test(String(resolvedDeptId).trim())) {
        baseParams.department_id = Number(String(resolvedDeptId).trim());
      }
    }

    const searchTrimmed = (search || '').trim();
    const apiStatuses = mapTokenFilterToApiStatuses(statusFilter);
    const hasStatusFilter = apiStatuses.length > 0;
    const hasSearchFilter = Boolean(searchTrimmed);
    const hasAnyFilter = hasDoctorFilter || hasDepartmentFilter || hasStatusFilter || hasSearchFilter;

    clearApiCache('/appointments');
    clearApiCache('/appointments/today');

    function unwrapArray(raw: any): any[] {
      if (!raw) return [];
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(raw.data)) return raw.data;
      if (Array.isArray(raw.items)) return raw.items;
      if (raw.data && typeof raw.data === 'object') {
        if (Array.isArray(raw.data.items)) return raw.data.items;
        if (Array.isArray(raw.data.appointments)) return raw.data.appointments;
        if (Array.isArray(raw.data.data)) return raw.data.data;
      }
      if (Array.isArray(raw.appointments)) return raw.appointments;
      return [];
    }

    const updateSummaryFromResponse = (todayRes: any) => {
      if (!todayRes || typeof todayRes !== 'object') return;
      const d = (todayRes as any).data || todayRes;
      if (!d || typeof d !== 'object' || Array.isArray(d)) return;
      const total = typeof d.total === 'number' ? d.total : (typeof d.total_appointments === 'number' ? d.total_appointments : (typeof d.total_today_appointments === 'number' ? d.total_today_appointments : 0));
      const pending = typeof d.pending === 'number' ? d.pending : 0;
      const scheduled = typeof d.total_scheduled === 'number' ? d.total_scheduled : (typeof d.scheduled === 'number' ? d.scheduled : pending);
      const waiting = typeof d.waiting === 'number' ? d.waiting : 0;
      const completed = typeof d.completed === 'number' ? d.completed : 0;
      const cancelled = typeof d.cancelled === 'number' ? d.cancelled : 0;
      const checked_in = typeof d.checked_in === 'number' ? d.checked_in : 0;

      latestTodaySummary = {
        total,
        scheduled: scheduled || pending,
        pending,
        waiting,
        completed,
        cancelled,
        checked_in,
      };
    };

    const rawItems: any[] = [];
    const seenIds = new Set<string>();

    const addItems = (res: any) => {
      const arr = unwrapArray(res);
      arr.forEach((it: any) => {
        const id = String(it.id || it.appointment_id || it.appointmentId || '');
        if (id && !seenIds.has(id)) {
          seenIds.add(id);
          rawItems.push(it);
        } else if (!id) {
          rawItems.push(it);
        }
      });
    };

    const queueMetaMap: Record<string, { queue_status?: string; queue_token?: string; token_number?: any }> = {};
    let queueRawItems: any[] = [];
    let apiSucceeded = false;
    let fromTodayEndpoint = false;

    try {
      if (!hasAnyFilter) {
        const [todayResResult, queueResResult] = await Promise.allSettled([
          getTodayAppointmentsApi(),
          getTodayQueueApi(),
        ]);

        if (queueResResult.status === 'fulfilled' && queueResResult.value) {
          queueRawItems = unwrapArray(queueResResult.value);
          queueRawItems.forEach((qIt: any) => {
            const qId = String(qIt.id || qIt.appointment_id || qIt.appointmentId || '');
            if (qId) {
              queueMetaMap[qId] = {
                queue_status: qIt.queue_status || qIt.token_status || qIt.status,
                queue_token: qIt.queue_token || qIt.queueToken,
                token_number: qIt.token_number || qIt.tokenNumber,
              };
            }
          });
        }

        if (todayResResult.status === 'fulfilled' && todayResResult.value) {
          apiSucceeded = true;
          fromTodayEndpoint = true;
          updateSummaryFromResponse(todayResResult.value);
          addItems(todayResResult.value);
        } else {
          const listRes = await listAppointmentsApi({ page: 1, size: 1000, date_filter: 'today' });
          apiSucceeded = true;
          fromTodayEndpoint = true;
          addItems(listRes);
        }
      } else {
        const queuePromise = getTodayQueueApi();
        const summaryPromise = !latestTodaySummary ? getTodayAppointmentsApi() : Promise.resolve(null);

        let filterPromise: Promise<void>;
        if (hasSearchFilter) {
          fromTodayEndpoint = true;
          const fetchSearchByStatus = async (statusVal?: string) => {
            const qParams: Record<string, any> = {
              page: 1,
              size: 1000,
              date_filter: 'today',
              search: searchTrimmed,
              ...baseParams,
              ...(statusVal ? { status: statusVal } : {}),
            };
            const res = await listAppointmentsApi(qParams);
            apiSucceeded = true;
            addItems(res);
            return unwrapArray(res).length;
          };

          if (statusFilter?.toLowerCase() === 'pending' && apiStatuses.length > 1) {
            filterPromise = Promise.allSettled(apiStatuses.map((s) => fetchSearchByStatus(s))).then(() => undefined);
          } else if (apiStatuses.length > 0) {
            filterPromise = (async () => {
              const firstLen = await fetchSearchByStatus(apiStatuses[0]);
              if (firstLen === 0 && apiStatuses.length > 1) {
                await fetchSearchByStatus(apiStatuses[1]);
              }
            })();
          } else {
            filterPromise = fetchSearchByStatus().then(() => undefined);
          }
        } else {
          fromTodayEndpoint = true;
          const fetchTodayByStatus = async (statusVal?: string) => {
            const qParams: Record<string, any> = {
              ...baseParams,
              ...(statusVal ? { status: statusVal } : {}),
            };
            const res = await getTodayAppointmentsApi(qParams);
            apiSucceeded = true;
            addItems(res);
            return unwrapArray(res).length;
          };

          if (!hasStatusFilter) {
            filterPromise = fetchTodayByStatus().then(() => undefined);
          } else if (statusFilter?.toLowerCase() === 'pending' && apiStatuses.length > 1) {
            filterPromise = Promise.allSettled(apiStatuses.map((s) => fetchTodayByStatus(s))).then(() => undefined);
          } else {
            filterPromise = (async () => {
              const firstLen = await fetchTodayByStatus(apiStatuses[0]);
              if (firstLen === 0 && apiStatuses.length > 1) {
                await fetchTodayByStatus(apiStatuses[1]);
              }
            })();
          }
        }

        const [queueResResult, summaryResResult] = await Promise.allSettled([
          queuePromise,
          summaryPromise,
          filterPromise,
        ]);

        if (summaryResResult.status === 'fulfilled' && summaryResResult.value) {
          updateSummaryFromResponse(summaryResResult.value);
        }

        if (queueResResult.status === 'fulfilled' && queueResResult.value) {
          queueRawItems = unwrapArray(queueResResult.value);
          queueRawItems.forEach((qIt: any) => {
            const qId = String(qIt.id || qIt.appointment_id || qIt.appointmentId || '');
            if (qId) {
              queueMetaMap[qId] = {
                queue_status: qIt.queue_status || qIt.token_status || qIt.status,
                queue_token: qIt.queue_token || qIt.queueToken,
                token_number: qIt.token_number || qIt.tokenNumber,
              };
            }
          });
        }

        if (statusFilter?.toLowerCase() === 'waiting' && queueRawItems.length > 0 && !hasSearchFilter) {
          const waitingQueueMatches = queueRawItems.filter((qIt: any) => {
            const qs = String(qIt.queue_status || qIt.token_status || qIt.status || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
            const isQueueWaiting =
              qs === 'waiting' ||
              qs === 'called' ||
              qs === 'calling' ||
              qs === 'checked in' ||
              qs === 'in consultation' ||
              qs === 'in progress';
            if (!isQueueWaiting) return false;
            if (baseParams.doctor_id != null && Number(qIt.doctor_id || qIt.doctorId) !== baseParams.doctor_id) {
              return false;
            }
            if (baseParams.department_id != null && Number(qIt.department_id || qIt.departmentId) !== baseParams.department_id) {
              return false;
            }
            return true;
          });
          if (waitingQueueMatches.length > 0) {
            addItems(waitingQueueMatches);
          }
        }
      }
    } catch (err) {
      if (!hasAnyFilter) {
        try {
          const listRes = await listAppointmentsApi({ page: 1, size: 1000, date_filter: 'today' });
          apiSucceeded = true;
          fromTodayEndpoint = true;
          addItems(listRes);
        } catch (e) {
          console.warn('Error fetching appointments for tokens:', e);
        }
      } else {
        console.warn('Error fetching filtered appointments for tokens:', err);
      }
    }

    if (apiSucceeded && rawItems.length === 0) {
      if (!hasAnyFilter) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      }
      return [];
    }

    const items = rawItems;

    if (Array.isArray(items) && items.length > 0) {
      const [{ lookup: patientsLookup, deletedPatientIds }, doctorsLookup] = await Promise.all([
        fetchPatientsLookup(),
        fetchDoctorsLookup(deptsLookup.byId),
      ]);
      const todayTokens: QueueToken[] = [];

      items.forEach((item, index) => {
        const pId = String(item.patient_id || item.patientId || '');
        if (item.is_deleted || item.patient?.is_deleted || (pId && deletedPatientIds.has(pId))) {
          return;
        }
        const appt = mapApiAppointmentToFrontend(item);

        let patientName = cleanPatientDisplayName(appt.patientName);
        if (pId && patientsLookup[pId]) {
          patientName = cleanPatientDisplayName(patientsLookup[pId]);
        }

        const docId = String(item.doctor_id || item.doctorId || appt.doctorId || '');
        const docData = docId ? doctorsLookup[docId] : undefined;
        const realDoc = docData?.name || appt.doctorName;
        const doctorName = cleanDoctorName(realDoc, docData?.name || appt.doctorName || 'Unknown Doctor');

        const deptId = String(item.department_id || item.departmentId || (appt as any).departmentId || docData?.departmentId || '');
        let departmentName = '';
        if (deptId && deptsLookup.byId[deptId]) {
          departmentName = deptsLookup.byId[deptId];
        } else if (docData?.departmentName && deptsLookup.byId[docData.departmentName]) {
          departmentName = deptsLookup.byId[docData.departmentName];
        } else if (docData?.departmentName && !/^\d+$/.test(docData.departmentName)) {
          departmentName = docData.departmentName;
        } else if (docData?.specialization && deptsLookup.byId[docData.specialization]) {
          departmentName = deptsLookup.byId[docData.specialization];
        } else if (docData?.specialization && !/^\d+$/.test(docData.specialization)) {
          departmentName = docData.specialization;
        } else if (appt.specialty && deptsLookup.byId[appt.specialty]) {
          departmentName = deptsLookup.byId[appt.specialty];
        } else if (appt.specialty && !/^\d+$/.test(appt.specialty)) {
          departmentName = appt.specialty;
        } else {
          departmentName = resolveDoctorDesignation(doctorName, undefined, index);
        }
        const apptIdStr = String(appt.id);
        const queueMeta = queueMetaMap[apptIdStr] || {};

        const appointmentTime = appt.time || DEFAULT_TIMES[index % DEFAULT_TIMES.length];
        const appointmentDate = appt.date || (item as any).appointment_date || (item as any).date || '';
        const apptStatusRaw = (item as any).appointment_status || (item as any).status || appt.status || '';
        const queueStatusRaw = queueMeta.queue_status || (item as any).queue_status || (item as any).token_status || (item as any).token?.status || (item as any).token?.queue_status || '';
        const notesRaw = (item as any).notes || (item as any).visit_status || '';

        const apptStatusLower = String(apptStatusRaw).toLowerCase().trim();
        const queueStatusLower = String(queueStatusRaw).toLowerCase().trim();
        const notesLower = String(notesRaw).toLowerCase().trim();

        const backendCancelled = apptStatusLower === 'cancelled' || apptStatusLower === 'canceled' || queueStatusLower === 'cancelled' || queueStatusLower === 'canceled';
        const backendCompleted = apptStatusLower === 'completed' || apptStatusLower === 'done' || apptStatusLower === 'finished' || queueStatusLower === 'completed' || queueStatusLower === 'done' || queueStatusLower === 'finished';
        const backendCheckedOut = apptStatusLower === 'checked-out' || apptStatusLower === 'checked_out' || apptStatusLower === 'checked out' || queueStatusLower === 'checked_out' || queueStatusLower === 'checked-out' || queueStatusLower === 'checked out' || Boolean((item as any).check_out_time || (item as any).checked_out_at) || notesLower.includes('checked out') || notesLower.includes('visit_status:checked out');
        const backendInConsultation = apptStatusLower === 'in-progress' || apptStatusLower === 'in_progress' || apptStatusLower === 'in_consultation' || apptStatusLower === 'in consultation' || queueStatusLower === 'in_consultation' || queueStatusLower === 'in consultation' || queueStatusLower === 'in_progress' || queueStatusLower === 'in-progress';
        const backendCheckedIn = apptStatusLower === 'checked-in' || apptStatusLower === 'checked_in' || apptStatusLower === 'checked in' || queueStatusLower === 'checked_in' || queueStatusLower === 'checked in' || queueStatusLower === 'checked-in' || Boolean((item as any).check_in_time || (item as any).checked_in_at);
        const backendCalled = apptStatusLower === 'called' || queueStatusLower === 'called' || queueStatusLower === 'calling';
        const backendConfirmed = apptStatusLower === 'confirmed' || apptStatusLower === 'confirm' || queueStatusLower === 'confirmed' || queueStatusLower === 'confirm';
        const backendWaiting = apptStatusLower === 'waiting' || queueStatusLower === 'waiting' || queueStatusLower === 'queued';

        const hasExplicitBackendStatus =
          backendCancelled ||
          backendCompleted ||
          backendCheckedOut ||
          backendInConsultation ||
          backendCheckedIn ||
          backendCalled ||
          backendConfirmed ||
          backendWaiting ||
          apptStatusLower === 'pending' ||
          apptStatusLower === 'scheduled';

        const isApptCancelled = backendCancelled;
        const isApptCheckedOut =
          backendCheckedOut ||
          (!backendCancelled && !backendCompleted && !hasExplicitBackendStatus && isAppointmentCheckedOut(appt.id)) ||
          (!backendCancelled && !backendCompleted && isAppointmentCheckedOut(appt.id) && (apptStatusLower === 'confirmed' || apptStatusLower === 'checked-in' || apptStatusLower === 'checked_in'));
        if (isApptCheckedOut) {
          markAppointmentCheckedOut(appt.id);
        }
        const isApptCompleted =
          backendCompleted ||
          (!isApptCancelled && !isApptCheckedOut && isTokenCompletedForAppt(appt.id));
        const isApptConfirmed = backendConfirmed;
        const isApptInConsultation = backendInConsultation;
        const isApptCheckedIn =
          backendCheckedIn ||
          (!isApptCancelled && !isApptCompleted && !isApptCheckedOut && !backendConfirmed && !backendWaiting && apptStatusLower !== 'pending' && apptStatusLower !== 'scheduled' && isPatientCheckedInForAppt(appt.id));
        const isApptCalled = backendCalled;
        const isApptWaiting = backendWaiting;

        let derivedApptStatus: TokenStatus = 'Pending';
        if (isApptCompleted) derivedApptStatus = 'Completed';
        else if (isApptCancelled) derivedApptStatus = 'Cancelled';
        else if (isApptCheckedOut) derivedApptStatus = 'Checked Out';
        else if (isApptConfirmed) derivedApptStatus = 'Confirmed';
        else if (isApptInConsultation) derivedApptStatus = 'In Consultation';
        else if (isApptCalled) derivedApptStatus = 'Called';
        else if (isApptCheckedIn) derivedApptStatus = 'Checked In';
        else if (isApptWaiting) derivedApptStatus = 'Waiting';
        else if (apptStatusRaw) {
          const mapped = mapQueueStatus(apptStatusRaw);
          derivedApptStatus = mapped === 'Scheduled' ? 'Pending' : mapped;
        }

        const createdAtStr = (item as any).createdAt || (item as any).created_at || (item as any).createdDate || (item as any).appointment_date || '';
        const apiQueueToken = queueMeta.queue_token || formatApiQueueToken(item);
        const derivedTokenStatus = formatTokenStatus(queueStatusRaw, Boolean(apiQueueToken || item.token_number || queueMeta.token_number), derivedApptStatus);

        if (!hasSearchFilter && !fromTodayEndpoint && !isTodayTokenDate(appointmentDate, createdAtStr)) {
          return;
        }

        const existing = storedTokens.find((t) => String(t.appointmentId) === String(appt.id) || String(t.tokenId) === `TK-${appt.id}`);

        if (existing) {
          existing.patientName = patientName;
          if (docId) existing.doctorId = docId;
          if (deptId) existing.departmentId = deptId;
          existing.doctorName = doctorName;
          existing.departmentName = departmentName;
          existing.appointmentTime = appointmentTime || existing.appointmentTime;
          existing.appointmentDate = appointmentDate || existing.appointmentDate;
          if (apiQueueToken) {
            existing.tokenNumber = apiQueueToken;
          }

          existing.appointmentStatus = derivedApptStatus;
          existing.tokenStatus = derivedTokenStatus;
          existing.queueStatus = queueStatusRaw || derivedTokenStatus;
          existing.status = derivedApptStatus;

          if (isApptCancelled) {
            const apptObj = appt as any;
            const itemObj = item as any;
            const apiReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || itemObj.cancel_reason || itemObj.cancellation_reason || itemObj.reason || itemObj.cancelReason || itemObj.notes;
            if (apiReason) {
              existing.cancelReason = apiReason;
            } else if (!existing.cancelReason) {
              existing.cancelReason = 'Cancelled by patient or reception';
            }
          }

          todayTokens.push(existing);
        } else {
          let cancelReason: string | undefined = undefined;
          if (isApptCancelled) {
            const apptObj = appt as any;
            const itemObj = item as any;
            cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || itemObj.cancel_reason || itemObj.cancellation_reason || itemObj.reason || itemObj.cancelReason || itemObj.notes || 'Cancelled by patient or reception';
          }

          const tokenNumber = apiQueueToken || generateNextTokenNumber([...storedTokens, ...todayTokens]);

          todayTokens.push({
            tokenId: `TK-${appt.id}`,
            appointmentId: appt.id,
            tokenNumber,
            patientName,
            doctorId: docId || undefined,
            doctorName,
            departmentId: deptId || undefined,
            departmentName,
            appointmentDate,
            appointmentTime,
            status: derivedApptStatus,
            appointmentStatus: derivedApptStatus,
            tokenStatus: derivedTokenStatus,
            queueStatus: queueStatusRaw || derivedTokenStatus,
            createdAt: new Date().toISOString(),
            ...(cancelReason ? { cancelReason } : {}),
          });
        }
      });

      const deduplicated = ensureUniqueTokenNumbers(ensureDoctorSlotUniqueness(todayTokens));
      if (!hasAnyFilter) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(deduplicated));
      }
      return deduplicated;
    }
  } catch (err) {
    console.warn('Failed to load today\'s appointments from API, using local storage or fallback:', err);
  }

  // Filter out any hardcoded mock tokens from storedTokens
  const isMockToken = (t: QueueToken) => {
    const id = (t.tokenId || '').toUpperCase();
    const apptId = (t.appointmentId || '').toUpperCase();
    const name = (t.patientName || '').toLowerCase();
    return (
      id === 'TK-001' || id === 'TK-002' || id === 'TK-003' || id === 'TK-004' || id === 'TK-005' ||
      apptId === 'APT-101' || apptId === 'APT-102' || apptId === 'APT-103' || apptId === 'APT-104' || apptId === 'APT-105' ||
      name.includes('steve rogers') || name.includes('tony stark') || name.includes('wanda maximoff') || name.includes('clinton barton')
    );
  };

  let resultTokens = storedTokens.filter((t) => {
    if (isMockToken(t)) return false;
    if (!isTodayTokenDate(t.appointmentDate, t.createdAt)) return false;
    return true;
  });

  resultTokens = ensureDoctorSlotUniqueness(resultTokens);

  // Apply doctor and department filter to fallback/stored tokens
  if (doctorId && doctorId !== 'All Doctors' && doctorId !== 'All') {
    resultTokens = resultTokens.filter((t) => {
      if (t.doctorId && String(t.doctorId) === String(doctorId)) return true;
      if (t.doctorName && t.doctorName.toLowerCase().includes(String(doctorId).toLowerCase())) return true;
      return false;
    });
  }

  if (departmentId && departmentId !== 'All Departments' && departmentId !== 'All') {
    resultTokens = resultTokens.filter((t) => {
      if (t.departmentId && String(t.departmentId) === String(departmentId)) return true;
      if (t.departmentName && t.departmentName.toLowerCase().includes(String(departmentId).toLowerCase())) return true;
      return false;
    });
  }

  if (statusFilter && statusFilter !== 'All') {
    resultTokens = resultTokens.filter((t) => t.status.toLowerCase() === statusFilter.toLowerCase());
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    resultTokens = resultTokens.filter((t) =>
      [t.tokenNumber, t.patientName, t.doctorName, t.departmentName, t.appointmentDate, t.appointmentTime, t.appointmentId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const finalStored = ensureUniqueTokenNumbers(resultTokens);
  return finalStored;
}

export async function generateToken(appointmentId: string, patientName: string, doctorName?: string, departmentName?: string, appointmentTime?: string): Promise<QueueToken> {
  let apiQueueToken: string | undefined;

  if (appointmentId) {
    try {
      const cleanId = String(appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const res = await generateQueueTokenApi(cleanId || appointmentId);
      if (res && res.data && res.data.queue_token) {
        apiQueueToken = res.data.queue_token;
      }
    } catch (err) {
      console.warn('Backend generateQueueTokenApi call failed, using local generation:', err);
    }
  }

  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch { }

  storedTokens = ensureUniqueTokenNumbers(storedTokens);

  const cleanedDocName = cleanDoctorName(doctorName, doctorName || 'Unknown Doctor');
  const cleanedDeptName = resolveDoctorDesignation(cleanedDocName, departmentName, storedTokens.length);
  const cleanedApptTime = appointmentTime || DEFAULT_TIMES[storedTokens.length % DEFAULT_TIMES.length];

  // Validate: System must not allow the same doctor to be booked for multiple patients at the exact same time slot
  const normTime = normalizeTimeSlot(cleanedApptTime);
  const docSlotConflict = storedTokens.some((t) => {
    if (t.status === 'Cancelled' || t.status === 'Completed') return false;
    if (t.appointmentId === appointmentId) return false;
    const sameDoc = (t.doctorName || '').trim().toLowerCase() === cleanedDocName.trim().toLowerCase();
    const sameTime = normalizeTimeSlot(t.appointmentTime) === normTime;
    const samePatient = (t.patientName || '').trim().toLowerCase() === patientName.trim().toLowerCase();
    return sameDoc && sameTime && !samePatient;
  });

  if (docSlotConflict) {
    throw new Error(`Doctor ${cleanedDocName} is already booked for another patient at ${cleanedApptTime}. The system cannot allow the same doctor to be booked for multiple patients at the same date and time slot.`);
  }

  // Check if token already exists for this appointment
  const existing = storedTokens.find((t) => t.appointmentId === appointmentId);
  if (existing) {
    if (existing.status === 'Cancelled') {
      existing.status = 'Pending';
      existing.appointmentStatus = 'Pending';
      existing.tokenStatus = 'Waiting';
      existing.createdAt = new Date().toISOString();
      existing.doctorName = cleanedDocName;
      existing.departmentName = cleanedDeptName;
      existing.appointmentTime = cleanedApptTime;
    }
    if (apiQueueToken) {
      existing.tokenNumber = apiQueueToken;
    }
    const finalStored = ensureUniqueTokenNumbers(storedTokens);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(finalStored));
    return existing;
  }

  const cleanedPatientName = cleanPatientDisplayName(patientName);
  const tokenNumber = apiQueueToken || generateNextTokenNumber(storedTokens);

  const newToken: QueueToken = {
    tokenId: `TK-${appointmentId}`,
    appointmentId,
    tokenNumber,
    patientName: cleanedPatientName,
    doctorName: cleanedDocName,
    departmentName: cleanedDeptName,
    appointmentTime: cleanedApptTime,
    status: 'Pending',
    appointmentStatus: 'Pending',
    tokenStatus: 'Waiting',
    createdAt: new Date().toISOString(),
  };

  storedTokens.push(newToken);
  const finalStored = ensureUniqueTokenNumbers(storedTokens);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(finalStored));
  return newToken;
}

export async function callNextPatient(): Promise<QueueToken | null> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch { }

  const waiting = storedTokens.find((t) => (t.tokenStatus || t.status) === 'Waiting');
  if (!waiting) return null;

  const updated = storedTokens.map((t) =>
    t.tokenId === waiting.tokenId
      ? {
          ...t,
          status: 'Called' as TokenStatus,
          appointmentStatus: t.appointmentStatus || 'Checked In',
          tokenStatus: 'Called',
          queueStatus: 'Called',
        }
      : t
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  if (waiting.appointmentId) {
    try {
      const cleanId = String(waiting.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
      const numId = parseInt(cleanId, 10);
      if (!isNaN(numId)) {
        await callQueueTokenApi(numId);
      }
    } catch (err) {
      console.warn('Backend callQueueTokenApi call failed:', err);
    }
  }

  return { ...waiting, status: 'Called', tokenStatus: 'Called' };
}

export async function updateTokenStatus(
  tokenId: string,
  status: TokenStatus,
  cancelReason?: string,
  skipApiCall: boolean = false
): Promise<QueueToken | null> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch { }

  const targetClean = String(tokenId).replace(/^(TK|APT)-?/i, '').replace(/^#/, '').trim();

  let updatedToken: QueueToken | null = null;
  const updated = storedTokens.map((t) => {
    const isMatch = t.tokenId === tokenId || t.appointmentId === tokenId || (targetClean !== '' && (
      String(t.tokenId).replace(/^(TK|APT)-?/i, '').replace(/^#/, '').trim() === targetClean ||
      String(t.appointmentId).replace(/^(TK|APT)-?/i, '').replace(/^#/, '').trim() === targetClean
    ));

    if (isMatch) {
      const isQueueStatus = status === 'Called' || status === 'Waiting' || status === 'In Consultation' || status === 'Completed' || status === 'Cancelled';
      updatedToken = {
        ...t,
        status,
        appointmentStatus: status,
        tokenStatus: isQueueStatus ? status : (t.tokenStatus || 'Active'),
        queueStatus: isQueueStatus ? status : t.queueStatus,
        ...(cancelReason ? { cancelReason } : t.cancelReason ? { cancelReason: t.cancelReason } : {}),
      };
      return updatedToken;
    }
    return t;
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  if (updatedToken) {
    const apptId = (updatedToken as QueueToken).appointmentId || tokenId;
    if (status === 'Confirmed') {
      setMockVisitStatus(apptId, 'Scheduled');
    } else if (status === 'Completed') {
      markTokenCompleted(apptId);
      setMockVisitStatus(apptId, 'Completed' as any);
    } else if (status === 'Checked In') {
      setMockVisitStatus(apptId, 'Checked In' as any);
    } else if (status === 'Checked Out') {
      setMockVisitStatus(apptId, 'Checked Out' as any);
    } else if (status === 'Cancelled') {
      setMockVisitStatus(apptId, 'Cancelled' as any);
    }
  }

  if (!skipApiCall && status === 'Cancelled' && updatedToken) {
    const target = updatedToken as QueueToken;
    const apptId = target.appointmentId;
    if (apptId) {
      try {
        const cleanId = String(apptId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
        const numId = parseInt(cleanId, 10);
        if (!isNaN(numId)) {
          await cancelAppointmentApi({
            appointment_id: numId,
            reason: cancelReason || 'Patient not available',
          });
        }
      } catch (err) {
        console.warn('Backend cancelAppointmentApi call failed:', err);
      }
    }
  }

  if (!skipApiCall && status === 'Completed' && updatedToken) {
    const target = updatedToken as QueueToken;
    const apptId = target.appointmentId;
    if (apptId) {
      try {
        const cleanId = String(apptId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
        const numId = parseInt(cleanId, 10);
        if (!isNaN(numId)) {
          await completeQueueTokenApi(numId);
        }
      } catch (err) {
        console.warn('Backend completion API call failed:', err);
      }
    }
  }

  return updatedToken;
}

export async function getCurrentQueueToken(): Promise<QueueToken | null> {
  return null;
}

export function getStoredTokensSync(): QueueToken[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { }
  return [];
}

export function markAppointmentConfirmed(appointmentId?: string | number): void {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem('reception_confirmed_appts_v1');
    const set: string[] = raw ? JSON.parse(raw) : [];
    const idStr = String(appointmentId);
    const cleanId = idStr.replace(/\D/g, '');
    if (!set.includes(idStr)) set.push(idStr);
    if (cleanId && !set.includes(cleanId)) set.push(cleanId);
    localStorage.setItem('reception_confirmed_appts_v1', JSON.stringify(set));
  } catch { }
}

export function isAppointmentConfirmed(appointmentId?: string | number, currentStatus?: string): boolean {
  if (!appointmentId) return false;
  const apptIdStr = String(appointmentId);
  const cleanId = apptIdStr.replace(/\D/g, '');

  if (currentStatus) {
    const s = String(currentStatus).toLowerCase().trim();
    if (
      s === 'confirmed' ||
      s === 'checked in' ||
      s === 'checked-in' ||
      s === 'in consultation' ||
      s === 'in-progress' ||
      s === 'completed' ||
      s === 'checked out' ||
      s === 'checked-out'
    ) {
      return true;
    }
  }

  try {
    const raw = localStorage.getItem('reception_confirmed_appts_v1');
    if (raw) {
      const set: string[] = JSON.parse(raw);
      if (Array.isArray(set) && (set.includes(apptIdStr) || (cleanId && set.includes(cleanId)))) {
        return true;
      }
    }
  } catch { }

  const tokens = getStoredTokensSync();
  const matched = tokens.find(
    (t) =>
      t.appointmentId === apptIdStr ||
      (cleanId && String(t.appointmentId).replace(/\D/g, '') === cleanId) ||
      (cleanId && String(t.tokenId).replace(/\D/g, '') === cleanId)
  );

  if (matched) {
    const s = String(matched.status).toLowerCase();
    if (s === 'confirmed' || s === 'completed' || s === 'checked in' || s === 'in consultation' || s === 'checked out') {
      return true;
    }
  }

  const override = getVisitStatusOverride(apptIdStr) || (cleanId ? getVisitStatusOverride(cleanId) : null);
  if (override) {
    const s = String(override).toLowerCase();
    return (
      s === 'confirmed' ||
      s === 'checked in' ||
      s === 'checked-in' ||
      s === 'in consultation' ||
      s === 'completed' ||
      s === 'checked out' ||
      s === 'checked-out'
    );
  }

  return false;
}

export function markAppointmentCheckedOut(appointmentId?: string | number): void {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem('reception_checked_out_appts_v1');
    const set: string[] = raw ? JSON.parse(raw) : [];
    const idStr = String(appointmentId);
    const cleanId = idStr.replace(/\D/g, '');
    if (!set.includes(idStr)) set.push(idStr);
    if (cleanId && !set.includes(cleanId)) set.push(cleanId);
    localStorage.setItem('reception_checked_out_appts_v1', JSON.stringify(set));
  } catch { }
}

export function markTokenCompleted(appointmentId?: string | number): void {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem('reception_completed_tokens_v1');
    const set: string[] = raw ? JSON.parse(raw) : [];
    const idStr = String(appointmentId);
    const cleanId = idStr.replace(/\D/g, '');
    if (!set.includes(idStr)) set.push(idStr);
    if (cleanId && !set.includes(cleanId)) set.push(cleanId);
    localStorage.setItem('reception_completed_tokens_v1', JSON.stringify(set));
  } catch { }
}

export function markAppointmentCompleted(appointmentId?: string | number): void {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem('reception_completed_appts_v1');
    const set: string[] = raw ? JSON.parse(raw) : [];
    const idStr = String(appointmentId);
    const cleanId = idStr.replace(/\D/g, '');
    if (!set.includes(idStr)) set.push(idStr);
    if (cleanId && !set.includes(cleanId)) set.push(cleanId);
    localStorage.setItem('reception_completed_appts_v1', JSON.stringify(set));
  } catch { }
}

export function isAppointmentCompleted(appointmentId?: string | number): boolean {
  if (!appointmentId) return false;
  const apptIdStr = String(appointmentId);
  const cleanId = apptIdStr.replace(/\D/g, '');

  try {
    const raw = localStorage.getItem('reception_completed_appts_v1');
    if (raw) {
      const set: string[] = JSON.parse(raw);
      if (Array.isArray(set) && (set.includes(apptIdStr) || (cleanId && set.includes(cleanId)))) {
        return true;
      }
    }
  } catch { }

  const override = getVisitStatusOverride(apptIdStr) || (cleanId ? getVisitStatusOverride(cleanId) : null);
  if (override) {
    const s = String(override).toLowerCase();
    if (s === 'completed') {
      return true;
    }
  }

  return false;
}

export function isAppointmentCheckedOut(appointmentId?: string | number): boolean {
  if (!appointmentId) return false;
  const apptIdStr = String(appointmentId);
  const cleanId = apptIdStr.replace(/\D/g, '');

  try {
    const raw = localStorage.getItem('reception_checked_out_appts_v1');
    if (raw) {
      const set: string[] = JSON.parse(raw);
      if (Array.isArray(set) && (set.includes(apptIdStr) || (cleanId && set.includes(cleanId)))) {
        return true;
      }
    }
  } catch { }

  const override = getVisitStatusOverride(apptIdStr) || (cleanId ? getVisitStatusOverride(cleanId) : null);
  if (override) {
    const s = String(override).toLowerCase();
    if (s === 'checked out' || s === 'checked-out') {
      return true;
    }
  }

  return false;
}

export function markAppointmentCheckedIn(appointmentId?: string | number): void {
  if (!appointmentId) return;
  try {
    const raw = localStorage.getItem('reception_checked_in_appts_v1');
    const set: string[] = raw ? JSON.parse(raw) : [];
    const idStr = String(appointmentId);
    const cleanId = idStr.replace(/\D/g, '');
    if (!set.includes(idStr)) set.push(idStr);
    if (cleanId && !set.includes(cleanId)) set.push(cleanId);
    localStorage.setItem('reception_checked_in_appts_v1', JSON.stringify(set));
  } catch { }
}

export function isPatientCheckedInForAppt(appointmentId?: string | number): boolean {
  if (!appointmentId) return false;
  const apptIdStr = String(appointmentId);
  const cleanId = apptIdStr.replace(/\D/g, '');
  const override = getVisitStatusOverride(apptIdStr) || (cleanId ? getVisitStatusOverride(cleanId) : null);
  if (override) {
    const s = String(override).toLowerCase();
    return (
      s === 'checked in' ||
      s === 'checked-in' ||
      s === 'in consultation' ||
      s === 'completed' ||
      s === 'checked out' ||
      s === 'checked-out'
    );
  }

  try {
    const raw = localStorage.getItem('reception_checked_in_appts_v1');
    if (raw) {
      const set: string[] = JSON.parse(raw);
      if (Array.isArray(set) && (set.includes(apptIdStr) || (cleanId && set.includes(cleanId)))) {
        return true;
      }
    }
  } catch { }

  try {
    const rawTokens = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('reception_queue_tokens_today_v9');
    if (rawTokens) {
      const parsed = JSON.parse(rawTokens);
      if (Array.isArray(parsed)) {
        const found = parsed.find(
          (t: any) =>
            String(t.appointmentId || t.appointment_id) === apptIdStr ||
            (cleanId && String(t.appointmentId || t.appointment_id).replace(/\D/g, '') === cleanId) ||
            (cleanId && String(t.tokenId || t.id).replace(/\D/g, '') === cleanId)
        );
        if (found) {
          const st = String(found.status).toLowerCase();
          return st === 'checked in' || st === 'checked-in' || st === 'in consultation' || st === 'checked out' || st === 'checked-out' || st === 'completed';
        }
      }
    }
  } catch { }

  return false;
}

export function isTokenCompletedForAppt(appointmentId?: string | number): boolean {
  if (!appointmentId) return false;
  const apptIdStr = String(appointmentId);
  const cleanId = apptIdStr.replace(/\D/g, '');

  try {
    const raw = localStorage.getItem('reception_completed_tokens_v1');
    if (raw) {
      const set: string[] = JSON.parse(raw);
      if (Array.isArray(set) && (set.includes(apptIdStr) || (cleanId && set.includes(cleanId)))) {
        return true;
      }
    }
  } catch { }

  const tokens = getStoredTokensSync();
  const matched = tokens.find(
    (t) =>
      t.appointmentId === apptIdStr ||
      (cleanId && String(t.appointmentId).replace(/\D/g, '') === cleanId) ||
      (cleanId && String(t.tokenId).replace(/\D/g, '') === cleanId)
  );

  if (matched) {
    const s = String(matched.status).toLowerCase();
    return s === 'completed';
  }

  // Fallback lookup in localStorage tokens
  try {
    const rawTokens = localStorage.getItem('reception_queue_tokens_today_v9') || localStorage.getItem('reception_queue_tokens_v8') || localStorage.getItem('reception_queue_tokens_v2');
    if (rawTokens) {
      const parsed = JSON.parse(rawTokens);
      if (Array.isArray(parsed)) {
        const rawMatch = parsed.find(
          (t: any) =>
            String(t.appointmentId || t.appointment_id) === apptIdStr ||
            (cleanId && String(t.appointmentId || t.appointment_id).replace(/\D/g, '') === cleanId) ||
            (cleanId && String(t.tokenId || t.id).replace(/\D/g, '') === cleanId)
        );
        if (rawMatch) {
          const st = String(rawMatch.status).toLowerCase();
          return st === 'completed';
        }
      }
    }
  } catch { }

  return false;
}
