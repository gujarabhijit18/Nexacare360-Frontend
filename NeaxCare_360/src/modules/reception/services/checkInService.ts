import { listAppointmentsApi, getTodayAppointmentsApi, getAppointmentByIdApi, updateAppointmentApi, listDoctorsApi, checkInAppointmentApi, checkOutAppointmentApi, completeQueueTokenApi, clearApiCache } from '@/api/api';
import { normalizeVisitTrackingDetail, cleanVisitNotes } from './visitTrackingRules';
import { mapApiAppointmentToFrontend, demoAppointments } from '@/data/appointments';
import type { DoctorOption, VisitAppointment, VisitStatus } from '../types';
import { getMockVisits, setMockVisitStatus, setMockVisits, getVisitStatusOverride } from '../data/mockVisits';
import {
  updateTokenStatus,
  markAppointmentConfirmed,
  markAppointmentCheckedIn,
  markAppointmentCheckedOut,
  isAppointmentConfirmed,
  isAppointmentCheckedOut,
  isPatientCheckedInForAppt,
  isTokenCompletedForAppt,
  isAppointmentCompleted,
  markAppointmentCompleted,
  markTokenCompleted
} from './tokenService';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


const VISIT_PREFIX = '[VISIT_STATUS:';

export function parseVisitStatusFromNotes(notes?: string | null): VisitStatus | null {
  if (!notes || typeof notes !== 'string') return null;
  const match = notes.match(/\[VISIT_STATUS:([^\]]+)\]/);
  if (!match) return null;
  return match[1] as VisitStatus;
}

export function appendVisitStatusToNotes(notes: string | undefined | null, status: VisitStatus): string {
  const safeNotes = notes ? String(notes) : '';
  const cleaned = safeNotes.replace(/\[VISIT_STATUS:[^\]]+\]\s*/g, '').trim();
  return `${VISIT_PREFIX}${status}] ${cleaned}`.trim();
}

function getCancelledApptIdsFromStorage(): Set<string> {
  const cancelledIds = new Set<string>();
  try {
    const raw = localStorage.getItem('reception_queue_tokens_today_v9') || localStorage.getItem('reception_queue_tokens_v8') || localStorage.getItem('reception_queue_tokens_v2');
    if (raw) {
      const tokens = JSON.parse(raw);
      if (Array.isArray(tokens)) {
        tokens.forEach((t: any) => {
          if (t.status === 'Cancelled' || String(t.status).toLowerCase() === 'cancelled') {
            if (t.appointmentId) cancelledIds.add(String(t.appointmentId));
            if (t.tokenId) cancelledIds.add(String(t.tokenId).replace(/^TK-?/i, ''));
          }
        });
      }
    }
  } catch (err) {
    console.warn('Error reading cancelled queue tokens:', err);
  }
  return cancelledIds;
}

export interface TodayVisitsSummary {
  total?: number;
  total_appointments?: number;
  total_today_appointments?: number;
  total_today_tokens?: number;
  today_appointments?: number;
  checked_in?: number;
  checked_out?: number;
  completed?: number;
  waiting?: number;
  pending?: number;
  confirmed?: number;
  in_progress?: number;
  cancelled?: number;
  admitted?: number;
  [key: string]: any;
}

let cachedTodaySummary: TodayVisitsSummary | null = null;

export function getTodayVisitsSummary(): TodayVisitsSummary | null {
  return cachedTodaySummary;
}

function deriveVisitStatusFromAppointment(
  apiStatus: string,
  notes: string,
  doctorId?: string,
  isCancelledByAppt?: boolean,
  apptId?: string,
  rawItem?: any
): VisitStatus {
  const visitStatusRaw = String(
    rawItem?.visit_status ||
    rawItem?.visitStatus ||
    rawItem?.check_in_status ||
    rawItem?.queue_status ||
    rawItem?.token_status ||
    ''
  ).toLowerCase().trim();

  const s = String(apiStatus || rawItem?.status || rawItem?.appointment_status || '').toLowerCase().trim();

  if (
    isCancelledByAppt ||
    s === 'cancelled' ||
    s === 'canceled' ||
    visitStatusRaw === 'cancelled' ||
    visitStatusRaw === 'canceled'
  ) {
    return 'Cancelled';
  }

  // 1. Live backend terminal/workflow states take priority over stale localStorage flags
  if (s === 'completed' || s === 'done' || s === 'finished' || s === 'success' || s === 'paid' || visitStatusRaw === 'completed') {
    return 'Completed';
  }

  const isLiveCheckedOut =
    Boolean(rawItem?.checked_out_at) ||
    Boolean(rawItem?.check_out_time) ||
    rawItem?.checked_out === true ||
    s === 'checked-out' ||
    s === 'checked_out' ||
    s === 'checked out' ||
    visitStatusRaw === 'checked-out' ||
    visitStatusRaw === 'checked_out' ||
    visitStatusRaw === 'checked out';

  if (isLiveCheckedOut) {
    return apptId && isAppointmentCompleted(apptId) ? 'Completed' : 'Checked Out';
  }

  if (
    s === 'in-progress' ||
    s === 'in_progress' ||
    s === 'in_consultation' ||
    s === 'in consultation' ||
    s === 'consulting' ||
    visitStatusRaw === 'in-progress' ||
    visitStatusRaw === 'in_progress' ||
    visitStatusRaw === 'in_consultation' ||
    visitStatusRaw === 'in consultation' ||
    visitStatusRaw === 'calling'
  ) {
    return 'In Consultation';
  }

  const isLiveCheckedIn =
    Boolean(rawItem?.checked_in_at) ||
    Boolean(rawItem?.check_in_time) ||
    rawItem?.checked_in === true ||
    rawItem?.is_checked_in === true ||
    s === 'checked-in' ||
    s === 'checked_in' ||
    s === 'checked in' ||
    visitStatusRaw === 'checked-in' ||
    visitStatusRaw === 'checked_in' ||
    visitStatusRaw === 'checked in';

  if (isLiveCheckedIn) {
    return 'Checked In';
  }

  if (
    s === 'confirmed' ||
    s === 'confirm' ||
    visitStatusRaw === 'confirmed'
  ) {
    return 'Confirmed';
  }

  // 2. Local storage fallback checks only when live backend did not report a specific workflow status above
  if (apptId) {
    const cancelledIds = getCancelledApptIdsFromStorage();
    if (cancelledIds.has(String(apptId))) {
      return 'Cancelled';
    }
    if (isAppointmentCompleted(apptId) || isTokenCompletedForAppt(apptId)) {
      return 'Completed';
    }
    if (isAppointmentCheckedOut(apptId)) {
      return 'Checked Out';
    }
    if (s !== 'scheduled' && s !== 'pending' && s !== 'arrived' && isPatientCheckedInForAppt(apptId)) {
      return 'Checked In';
    }
    if (s !== 'scheduled' && s !== 'pending' && s !== 'arrived' && isAppointmentConfirmed(apptId)) {
      return 'Confirmed';
    }
  }

  // 3. Embedded visit status in notes tag [VISIT_STATUS:...]
  const fromNotes = parseVisitStatusFromNotes(notes);
  if (fromNotes) {
    return fromNotes;
  }

  // 4. Fallback override from storage when backend reports no status or only generic pending/scheduled
  if (apptId && s !== 'scheduled' && s !== 'pending') {
    const override = getVisitStatusOverride(String(apptId));
    if (override) {
      return override;
    }
  }

  if (s === 'scheduled' || s === 'pending' || s === 'waiting') {
    return doctorId ? 'Scheduled' : 'Arrived';
  }
  return 'Arrived';
}

export function isTodayDate(dateStr?: string, createdAtStr?: string): boolean {
  const isSameDayAsToday = (s?: string): boolean => {
    if (!s || !s.trim()) return false;
    const clean = s.trim();
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const curD = now.getDate();
    const todayYmd = `${curY}-${String(curM).padStart(2, '0')}-${String(curD).padStart(2, '0')}`;

    // 1. YYYY-MM-DD or ISO
    const ymdMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymdMatch) {
      const m = String(ymdMatch[2]).padStart(2, '0');
      const d = String(ymdMatch[3]).padStart(2, '0');
      return `${ymdMatch[1]}-${m}-${d}` === todayYmd;
    }

    // 2. DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const m = String(dmyMatch[2]).padStart(2, '0');
      const d = String(dmyMatch[1]).padStart(2, '0');
      return `${dmyMatch[3]}-${m}-${d}` === todayYmd;
    }

    // 3. DD MonthName YYYY (e.g., "04 Sept 2026", "2 Sep 2026", "02 September 2026")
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

    // 4. MonthName DD, YYYY (e.g., "Sep 04, 2026", "September 04, 2026")
    const textMonthFirstMatch = clean.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
    if (textMonthFirstMatch) {
      const rawMonth = textMonthFirstMatch[1].toLowerCase().substring(0, 3);
      const day = parseInt(textMonthFirstMatch[2], 10);
      const year = parseInt(textMonthFirstMatch[3], 10);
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

  if (dateStr && isSameDayAsToday(dateStr)) return true;
  if (createdAtStr && isSameDayAsToday(createdAtStr)) return true;
  return false;
}

function unwrapAppointmentList(raw: unknown): VisitAppointment[] {
  const data = raw as Record<string, unknown>;
  const items = (data?.items ?? data?.appointments ?? data?.data ?? raw) as Record<string, unknown>[];
  if (!Array.isArray(items)) return [];

  const cancelledIds = getCancelledApptIdsFromStorage();

  return items.map((item: any, idx: number) => {
    const appt = mapApiAppointmentToFrontend(item);
    const pId = String(item.patient_id || item.patientId || appt.patientId || `P-${idx + 1}`);
    const dId = String(item.doctor_id || item.doctorId || appt.doctorId || '');
    const notes = String(item.notes || (appt as any).reason || '');

    const isCancelledStorage = cancelledIds.has(String(appt.id)) || cancelledIds.has(String(item.id));
    const visitStatus = deriveVisitStatusFromAppointment(
      String(item.appointment_status || item.status || appt.status || 'Pending'),
      notes,
      dId,
      isCancelledStorage,
      String(appt.id || item.id),
      item
    );

    const rawDate = item.appointment_date || item.appointmentDate || item.date || item.scheduled_date || (item as any).created_at || (item as any).createdAt || appt.date || '';
    const rawTime = item.appointment_time || item.appointmentTime || item.time || item.scheduled_time || appt.time || '09:30 AM';

    return {
      appointmentId: String(appt.id || item.id || `APT-${idx + 1}`),
      appointmentNumber: (appt as any).appointmentNumber || item.appointment_number || item.appointmentNumber || `APT-${appt.id || item.id || idx + 1}`,
      patientId: pId,
      patientName: appt.patientName || item.patient_name || item.patientName || `Patient #${pId}`,
      doctorId: dId || undefined,
      doctorName: appt.doctorName || item.doctor_name || item.doctorName || 'Unknown Doctor',
      appointmentTime: rawTime,
      appointmentDate: rawDate,
      visitStatus,
      checkInTime: item.check_in_time || item.checked_in_at || undefined,
      checkOutTime: item.check_out_time || item.checked_out_at || undefined,
      queueToken: item.queue_token || item.token_number || undefined,
      queueStatus: item.queue_status || undefined,
      departmentName: item.department_name || item.department?.name || undefined,
      appointmentType: item.appointment_type || item.visit_type || undefined,
      symptoms: item.symptoms || undefined,
      reason: item.reason || undefined,
      notes: cleanVisitNotes(notes) || undefined,
      admissionStatus: item.admission_status || undefined,
      admissionNumber: item.admission_number || undefined,
      admissionRecommended: item.admission_recommended !== undefined ? Boolean(item.admission_recommended) : undefined,
      recommendedWard: item.recommended_ward || undefined,
      allocatedBedName: item.allocated_bed_name || undefined,
      createdAt: item.created_at || item.createdAt || undefined,
      updatedAt: item.updated_at || item.updatedAt || undefined,
      rawStatus: item.status || item.appointment_status || undefined,
    };
  });
}

async function withVisitMockFallback<T>(apiFn: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    const result = await apiFn();
    if (Array.isArray(result) && result.length === 0) return fallback();
    return result;
  } catch {
    return fallback();
  }
}

function getDemoVisitsForToday(): VisitAppointment[] {
  const cancelledIds = getCancelledApptIdsFromStorage();
  return demoAppointments
    .filter((a) => isTodayDate(a.date))
    .map((a) => {
      const isCancelledStorage = cancelledIds.has(String(a.id));
      const visitStatus = deriveVisitStatusFromAppointment(
        a.status,
        a.notes || '',
        a.doctorId,
        isCancelledStorage,
        a.id,
        a
      );
      return {
        appointmentId: a.id,
        appointmentNumber: (a as any).appointmentNumber || `APT-${a.id}`,
        patientId: a.patientId,
        patientName: a.patientName,
        doctorId: a.doctorId,
        doctorName: a.doctorName,
        appointmentTime: a.time,
        appointmentDate: a.date,
        visitStatus,
      };
    })
    .filter((v) => v.visitStatus !== 'Cancelled');
}

export interface VisitFilterOptions {
  status?: string;
  search?: string;
}

function mapVisitStatusToApiStatuses(status?: string): string[] {
  const s = String(status || '').toLowerCase().trim();
  if (!s || s === 'all') return [];
  if (s === 'scheduled') return ['scheduled', 'pending'];
  if (s === 'confirmed') return ['confirmed'];
  if (s === 'checked in' || s === 'checked-in' || s === 'checked_in') return ['checked_in', 'checked-in'];
  if (s === 'checked out' || s === 'checked-out' || s === 'checked_out') return ['checked_out', 'checked-out'];
  if (s === 'completed') return ['completed'];
  if (s === 'arrived') return ['arrived'];
  if (s === 'in consultation' || s === 'in-progress' || s === 'in_progress') return ['in_progress', 'in-progress'];
  return [s.replace(/\s+/g, '_')];
}

export async function fetchTodayVisits(filters?: VisitFilterOptions): Promise<VisitAppointment[]> {
  try {
    const rawItems: any[] = [];
    const seenIds = new Set<string>();
    const hasStatusFilter = Boolean(filters?.status && filters.status !== 'ALL');
    const searchTrimmed = (filters?.search || '').trim();
    const hasSearchFilter = Boolean(searchTrimmed);
    const hasFilter = hasStatusFilter || hasSearchFilter;

    clearApiCache('/appointments');
    clearApiCache('/appointments/today');

    const unwrapItems = (res: any): any[] => {
      const raw = res?.data ?? res;
      const rawObj = raw as any;
      if (Array.isArray(raw)) return raw;
      if (Array.isArray(rawObj?.items)) return rawObj.items;
      if (Array.isArray(rawObj?.appointments)) return rawObj.appointments;
      if (Array.isArray(rawObj?.data)) return rawObj.data;
      return [];
    };

    const addItems = (res: any): number => {
      const items = unwrapItems(res);
      items.forEach((it: any) => {
        const id = String(it?.id || it?.appointment_id || it?.appointmentId || '');
        if (id && !seenIds.has(id)) {
          seenIds.add(id);
          rawItems.push(it);
        } else if (!id) {
          rawItems.push(it);
        }
      });
      return items.length;
    };

    const extractSummary = (res: any) => {
      const raw = res?.data ?? res;
      const rawObj = raw as any;
      if (rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj)) {
        cachedTodaySummary = {
          total: typeof rawObj.total === 'number' ? rawObj.total : rawObj.total_today_appointments,
          total_appointments: rawObj.total_appointments,
          total_today_appointments: rawObj.total_today_appointments,
          total_today_tokens: rawObj.total_today_tokens,
          today_appointments: rawObj.today_appointments,
          checked_in: rawObj.checked_in,
          checked_out: rawObj.checked_out,
          completed: rawObj.completed,
          waiting: rawObj.waiting,
          pending: rawObj.pending,
          confirmed: rawObj.confirmed,
          in_progress: rawObj.in_progress,
          cancelled: rawObj.cancelled,
          admitted: rawObj.admitted,
        };
      }
    };

    let apiSucceeded = false;

    if (!hasFilter) {
      try {
        const res: any = await getTodayAppointmentsApi();
        extractSummary(res);
        addItems(res);
        apiSucceeded = true;
      } catch (err) {
        console.warn('getTodayAppointmentsApi error:', err);
      }

      if (!apiSucceeded) {
        try {
          const res: any = await listAppointmentsApi({ page: 1, size: 1000, date_filter: 'today' } as any);
          const allItems = unwrapItems(res);
          const todayFiltered = allItems.filter((it: any) => {
            const rawDate = it.appointment_date || it.appointmentDate || it.date || it.scheduled_date || it.scheduled_time || '';
            const createdDate = it.created_at || it.createdAt || '';
            return isTodayDate(rawDate, createdDate);
          });
          todayFiltered.forEach((it: any) => {
            const id = String(it?.id || it?.appointment_id || it?.appointmentId || '');
            if (id && !seenIds.has(id)) {
              seenIds.add(id);
              rawItems.push(it);
            } else if (!id) {
              rawItems.push(it);
            }
          });
          apiSucceeded = true;
        } catch (err) {
          console.warn('listAppointmentsApi fallback error:', err);
        }
      }

      // Include local appointments for today only on unfiltered view
      try {
        const rawLocal = localStorage.getItem('nexacare_local_appointments_v1');
        if (rawLocal) {
          const localAppts = JSON.parse(rawLocal);
          if (Array.isArray(localAppts)) {
            for (const loc of localAppts) {
              const locDate = loc.appointment_date || loc.appointmentDate || loc.date || loc.scheduled_date || '';
              const locCreated = loc.created_at || loc.createdAt || '';
              const locId = String(loc.id || loc.appointment_id || loc.appointmentId || '');
              if (!seenIds.has(locId) && isTodayDate(locDate, locCreated)) {
                rawItems.push(loc);
                seenIds.add(locId);
              }
            }
          }
        }
      } catch { }
    } else {
      const apiStatuses = hasStatusFilter ? mapVisitStatusToApiStatuses(filters?.status) : [];
      const summaryPromise = !cachedTodaySummary ? getTodayAppointmentsApi() : Promise.resolve(null);

      let filterPromise: Promise<void>;
      if (hasSearchFilter) {
        const fetchSearchByStatus = async (statusVal?: string) => {
          const queryParams: Record<string, any> = {
            date_filter: 'today',
            page: 1,
            size: 1000,
            search: searchTrimmed,
            ...(statusVal ? { status: statusVal } : {}),
          };
          const filterRes: any = await listAppointmentsApi(queryParams);
          apiSucceeded = true;
          return addItems(filterRes);
        };

        if (filters?.status === 'Scheduled' && apiStatuses.length > 1) {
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
        const fetchTodayByStatus = async (statusVal: string) => {
          const filterRes: any = await getTodayAppointmentsApi({ status: statusVal });
          apiSucceeded = true;
          return addItems(filterRes);
        };

        if (filters?.status === 'Scheduled' && apiStatuses.length > 1) {
          filterPromise = Promise.allSettled(apiStatuses.map((s) => fetchTodayByStatus(s))).then(() => undefined);
        } else if (apiStatuses.length > 0) {
          filterPromise = (async () => {
            const firstLen = await fetchTodayByStatus(apiStatuses[0]);
            if (firstLen === 0 && apiStatuses.length > 1) {
              await fetchTodayByStatus(apiStatuses[1]);
            }
          })();
        } else {
          filterPromise = Promise.resolve();
        }
      }

      const [summaryResult] = await Promise.allSettled([summaryPromise, filterPromise]);
      if (summaryResult.status === 'fulfilled' && summaryResult.value) {
        extractSummary(summaryResult.value);
      }
    }

    const visits = rawItems.length > 0 ? unwrapAppointmentList(rawItems) : [];
    const activeVisits = visits.filter(
      (v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled'
    );
    if (cachedTodaySummary) {
      (activeVisits as any).summary = cachedTodaySummary;
    }
    return activeVisits;
  } catch (err) {
    console.warn("Failed to fetch today's visits from API:", err);
  }
  return [];
}

export async function fetchTodayVisitsWithSummary(filters?: VisitFilterOptions): Promise<{ visits: VisitAppointment[]; summary: TodayVisitsSummary | null }> {
  const visits = await fetchTodayVisits(filters);
  return {
    visits,
    summary: cachedTodaySummary,
  };
}

export async function searchVisits(query: string): Promise<VisitAppointment[]> {
  const allToday = await fetchTodayVisits();
  if (!query.trim()) return allToday;

  let extraVisits: VisitAppointment[] = [];
  try {
    const res = await listAppointmentsApi({ search: query, page: 1, size: 1000 });
    const raw = res?.data ?? res;
    const rawObj = raw as any;
    const items = Array.isArray(raw)
      ? raw
      : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.appointments) ? rawObj.appointments : []));
    if (items.length > 0) {
      extraVisits = unwrapAppointmentList(items).filter(
        (v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled'
      );
    }
  } catch {
    // Fallback if listAppointmentsApi search fails
  }

  const map = new Map<string, VisitAppointment>();
  allToday.forEach((v) => {
    if (v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled') {
      map.set(v.appointmentId, v);
    }
  });
  extraVisits.forEach((v) => {
    if (!map.has(v.appointmentId) && v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled') {
      map.set(v.appointmentId, v);
    }
  });

  return Array.from(map.values());
}

export async function fetchDoctors(): Promise<DoctorOption[]> {
  try {
    let allFetched: any[] = [];
    const res = await listDoctorsApi({ page: 1, size: 1000 });
    const raw = res?.data ?? res;
    const dataObj = raw as Record<string, unknown>;
    const items = (dataObj?.items ?? dataObj?.doctors ?? dataObj?.data ?? raw) as Record<string, unknown>[];
    if (Array.isArray(items)) {
      allFetched = [...items];
      const totalPages = Number(dataObj?.pages ?? 1);
      const totalCount = Number(dataObj?.total ?? dataObj?.total_doctors ?? 0);
      if (totalPages > 1 || (totalCount > allFetched.length && allFetched.length > 0)) {
        const calcPages = totalPages > 1 ? totalPages : Math.ceil(totalCount / allFetched.length);
        const pagePromises = [];
        for (let p = 2; p <= calcPages; p++) {
          pagePromises.push(listDoctorsApi({ page: p, size: 1000 }));
        }
        const results = await Promise.allSettled(pagePromises);
        results.forEach((r) => {
          if (r.status === 'fulfilled' && r.value) {
            const pRaw = r.value?.data ?? r.value;
            const pObj = pRaw as Record<string, unknown>;
            const pItems = (pObj?.items ?? pObj?.doctors ?? pObj?.data ?? pRaw) as Record<string, unknown>[];
            if (Array.isArray(pItems)) {
              allFetched = allFetched.concat(pItems);
            }
          }
        });
      }

      const map = new Map<string, DoctorOption>();
      allFetched.forEach((d: any) => {
        if (d && d.id) {
          const rawFee = d.consultation_fee ?? d.consultationFee ?? d.fee;
          map.set(String(d.id), {
            id: String(d.id),
            name: `Dr. ${String(d.first_name ?? '')} ${String(d.last_name ?? '')}`.trim(),
            specialization: String(d.specialization ?? d.specialty ?? 'General Medicine'),
            consultation_fee: rawFee != null ? Number(rawFee) : undefined,
          });
        }
      });
      return Array.from(map.values());
    }
  } catch {
    // fallback
  }

  return [];
}

export function isAppointmentBeforeScheduledTime(dateStr?: string, timeStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;

  const now = new Date();
  const cleanDate = dateStr.trim();
  const cleanTime = (timeStr || '').trim();

  let scheduledDate: Date | null = null;

  if (cleanDate.includes('T')) {
    try {
      const d = new Date(cleanDate);
      if (!isNaN(d.getTime())) {
        scheduledDate = d;
      }
    } catch { }
  }

  if (!scheduledDate) {
    let year = now.getFullYear();
    let month = now.getMonth();
    let day = now.getDate();
    let hasDate = false;

    const ymdMatch = cleanDate.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymdMatch) {
      year = parseInt(ymdMatch[1], 10);
      month = parseInt(ymdMatch[2], 10) - 1;
      day = parseInt(ymdMatch[3], 10);
      hasDate = true;
    } else {
      const dmyMatch = cleanDate.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
      if (dmyMatch) {
        day = parseInt(dmyMatch[1], 10);
        month = parseInt(dmyMatch[2], 10) - 1;
        year = parseInt(dmyMatch[3], 10);
        hasDate = true;
      } else {
        const textMonthMatch = cleanDate.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
        if (textMonthMatch) {
          day = parseInt(textMonthMatch[1], 10);
          const rawMonth = textMonthMatch[2].toLowerCase().substring(0, 3);
          year = parseInt(textMonthMatch[3], 10);
          const monthsMap: Record<string, number> = {
            jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
            jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
          };
          if (rawMonth in monthsMap) {
            month = monthsMap[rawMonth];
            hasDate = true;
          }
        }
      }
    }

    if (!hasDate) {
      const d = new Date(cleanDate);
      if (!isNaN(d.getTime())) {
        year = d.getFullYear();
        month = d.getMonth();
        day = d.getDate();
        hasDate = true;
      }
    }

    if (!hasDate) return false;

    let hours = 0;
    let minutes = 0;
    let hasTime = false;

    if (cleanTime) {
      const timeMatch = cleanTime.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
      if (timeMatch) {
        let h = parseInt(timeMatch[1], 10);
        const m = parseInt(timeMatch[2], 10);
        const ampm = (timeMatch[3] || '').toUpperCase();
        if (ampm === 'PM' && h < 12) h += 12;
        if (ampm === 'AM' && h === 12) h = 0;
        hours = h;
        minutes = m;
        hasTime = true;
      }
    }

    if (hasTime) {
      scheduledDate = new Date(year, month, day, hours, minutes);
    } else {
      scheduledDate = new Date(year, month, day);
    }
  }

  if (!scheduledDate || isNaN(scheduledDate.getTime())) return false;

  return now.getTime() < scheduledDate.getTime();
}

const NEXT_STATUS: Partial<Record<VisitStatus, VisitStatus>> = {
  Confirmed: 'Checked In',
  Scheduled: 'Checked In',
  Arrived: 'Checked In',
  'Checked In': 'Checked Out',
  'In Consultation': 'Checked Out',
};

export function getNextVisitStatus(current: VisitStatus): VisitStatus | null {
  return NEXT_STATUS[current] ?? null;
}

export async function advanceVisitStatus(
  visit: VisitAppointment,
  newStatus: VisitStatus,
  extra?: { doctorId?: string; doctorName?: string; notes?: string }
): Promise<VisitAppointment> {
  if (newStatus === 'Checked Out') {
    if (isAppointmentBeforeScheduledTime(visit.appointmentDate, visit.appointmentTime)) {
      throw new Error(`Appointment cannot complete before scheduled time (${visit.appointmentTime || 'scheduled time'}).`);
    }
  }

  const updated: VisitAppointment = {
    ...visit,
    visitStatus: newStatus,
    doctorId: extra?.doctorId ?? visit.doctorId,
    doctorName: extra?.doctorName ?? visit.doctorName,
  };

  const cleanId = String(visit.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
  const targetId = cleanId || visit.appointmentId;

  if (newStatus === 'Checked In') {
    markAppointmentConfirmed(visit.appointmentId);
    markAppointmentConfirmed(targetId);
    markAppointmentCheckedIn(visit.appointmentId);
    markAppointmentCheckedIn(targetId);
    clearApiCache('/appointments');

    const payload: Record<string, unknown> = {};
    if (extra?.notes) payload.notes = appendVisitStatusToNotes(extra.notes, newStatus);
    if (extra?.doctorId) payload.doctor_id = extra.doctorId;
    try {
      const ciRes: any = await checkInAppointmentApi(targetId, payload);
      const ciData = ciRes?.data?.data ?? ciRes?.data ?? ciRes;
      updated.checkInTime =
        ciData?.check_in_time || ciData?.checked_in_at || updated.checkInTime || new Date().toISOString();
    } catch {
      updated.checkInTime = updated.checkInTime || new Date().toISOString();
      try {
        await updateAppointmentApi(targetId, {
          notes: appendVisitStatusToNotes(extra?.notes ?? '', newStatus),
          appointment_status: 'Checked-In',
          ...(extra?.doctorId ? { doctor_id: extra.doctorId } : {}),
        } as any);
      } catch {
        // Fallback
      }
    }
  } else if (newStatus === 'Checked Out') {
    markAppointmentCheckedOut(visit.appointmentId);
    markAppointmentCheckedOut(targetId);
    updateTokenStatus(visit.appointmentId, 'Checked Out');
    updateTokenStatus(targetId, 'Checked Out');
    clearApiCache('/appointments');

    let apiError: any = null;
    let apiSuccess = false;

    const payload: Record<string, unknown> = {};
    if (extra?.notes) payload.notes = appendVisitStatusToNotes(extra.notes, 'Checked Out');

    try {
      const coRes: any = await checkOutAppointmentApi(targetId, payload);
      const coData = coRes?.data?.data ?? coRes?.data ?? coRes;
      updated.checkOutTime =
        coData?.check_out_time || coData?.checked_out_at || updated.checkOutTime || new Date().toISOString();
      apiSuccess = true;
    } catch (err) {
      apiError = err;
      console.warn(`checkOutAppointmentApi failed for ${targetId}, attempting fallback:`, err);
      try {
        await updateAppointmentApi(targetId, {
          notes: appendVisitStatusToNotes(extra?.notes ?? '', 'Checked Out'),
          appointment_status: 'Checked-Out',
        } as any);
        updated.checkOutTime = updated.checkOutTime || new Date().toISOString();
        apiSuccess = true;
      } catch (fallbackErr) {
        apiError = fallbackErr || err;
      }
    }

    if (!apiSuccess && apiError) {
      throw apiError;
    }
  } else if (newStatus === 'Completed') {
    markAppointmentCompleted(visit.appointmentId);
    markAppointmentCompleted(targetId);
    markTokenCompleted(visit.appointmentId);
    markTokenCompleted(targetId);
    clearApiCache('/appointments');

    try {
      await completeQueueTokenApi(targetId);
    } catch (err) {
      console.warn(`completeQueueTokenApi failed for ${targetId}:`, err);
    }

    try {
      const payload: Record<string, unknown> = {
        notes: appendVisitStatusToNotes(extra?.notes ?? '', 'Completed'),
        appointment_status: 'Completed',
      };
      if (extra?.doctorId) payload.doctor_id = extra.doctorId;
      await updateAppointmentApi(targetId, payload as any);
    } catch (updateErr) {
      console.warn(`updateAppointmentApi for Completed failed for ${targetId}:`, updateErr);
    }
  } else {
    try {
      const payload: Record<string, unknown> = {
        notes: appendVisitStatusToNotes(extra?.notes ?? '', newStatus),
      };
      if (extra?.doctorId) payload.doctor_id = extra.doctorId;
      if (newStatus === 'In Consultation') payload.appointment_status = 'in-progress';

      await updateAppointmentApi(targetId, payload);
    } catch {
      // Fallback
    }
  }

  setMockVisitStatus(visit.appointmentId, newStatus);
  const mocks = getMockVisits();
  setMockVisits(
    mocks.map((v) => (v.appointmentId === visit.appointmentId ? updated : v))
  );

  return updated;
}

/**
 * Fetches live appointment/visit tracking details via GET /api/v1/appointments/{id}.
 */
export async function fetchVisitTrackingDetail(visit: VisitAppointment): Promise<VisitAppointment> {
  const cleanId = String(visit.appointmentId).replace(/^APT-?/i, '').replace(/^#/, '').trim();
  const targetId = cleanId || visit.appointmentId;
  if (!targetId) return normalizeVisitTrackingDetail(visit);

  try {
    const res = await getAppointmentByIdApi(targetId);
    return normalizeVisitTrackingDetail(visit, res);
  } catch {
    return normalizeVisitTrackingDetail(visit);
  }
}

