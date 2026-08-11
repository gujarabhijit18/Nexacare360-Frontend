import type { QueueToken, TokenStatus } from '../types';
import {
  listAppointmentsApi,
  getTodayAppointmentsApi,
  listPatientsApi,
  getPatientByIdApi,
  getAppointmentByIdApi,
  listDoctorsApi,
  listDepartmentsApi,
  generateQueueTokenApi,
  cancelAppointmentApi,
  completeQueueTokenApi,
  clearApiCache,
} from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { getMockTokens } from '../data/mockTokens';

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

const STORAGE_KEY = 'reception_queue_tokens_v8';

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

function cleanDoctorName(name: string | undefined, fallback: string): string {
  if (!name || name.trim() === '' || name.toLowerCase().startsWith('doctor #') || name === 'Unknown Doctor') {
    return fallback;
  }
  return name.startsWith('Dr.') ? name : `Dr. ${name}`;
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

function ensureUniqueTokenNumbers(tokens: QueueToken[]): QueueToken[] {
  const usedNumbers = new Set<string>();
  let maxSeq = 0;

  // First pass: collect existing numeric suffixes
  tokens.forEach((t) => {
    if (t.tokenNumber) {
      const match = t.tokenNumber.match(/^A-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  });

  // Second pass: reassign duplicates sequentially
  return tokens.map((t) => {
    let numStr = (t.tokenNumber || '').trim().toUpperCase();
    if (!numStr || usedNumbers.has(numStr)) {
      maxSeq += 1;
      numStr = `A-${String(maxSeq).padStart(2, '0')}`;
    }
    usedNumbers.add(numStr);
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
      const match = t.tokenNumber.match(/^A-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  });
  return `A-${String(maxSeq + 1).padStart(2, '0')}`;
}

let deptsCachePromise: Promise<{ byId: Record<string, string>; byName: Record<string, string> }> | null = null;
let doctorsCachePromise: Promise<Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }>> | null = null;
let patientsCachePromise: Promise<{ lookup: Record<string, string>; deletedPatientIds: Set<string> }> | null = null;

export function clearQueueLookupCache() {
  deptsCachePromise = null;
  doctorsCachePromise = null;
  patientsCachePromise = null;
}

async function fetchDoctorsLookup(deptsById?: Record<string, string>): Promise<Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }>> {
  if (doctorsCachePromise) return doctorsCachePromise;
  doctorsCachePromise = (async () => {
    const lookup: Record<string, { name: string; specialization: string; departmentId?: string; departmentName?: string }> = {};
    try {
      const res = await listDoctorsApi({ page: 1, size: 1000 });
      const items = Array.isArray(res?.data) ? res.data : (res?.data?.items ?? []);
      if (Array.isArray(items)) {
        items.forEach((d: any) => {
          const name = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || '';
          const spec = d.specialization || d.specialty || d.department_name || d.department || '';
          const deptId = String(d.department_id || d.departmentId || d.dept_id || d.department?.id || '');
          let deptName = d.department_name || d.departmentName || d.department?.name || (typeof d.department === 'string' ? d.department : '');
          if (deptId && deptsById && deptsById[deptId]) {
            deptName = deptsById[deptId];
          }
          if (name && !name.toLowerCase().startsWith('doctor #')) {
            const formattedName = name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
            lookup[String(d.id)] = {
              name: formattedName,
              specialization: spec,
              departmentId: deptId || undefined,
              departmentName: deptName || undefined,
            };
          }
        });
      }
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

async function fetchDepartmentsLookup(): Promise<{ byId: Record<string, string>; byName: Record<string, string> }> {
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
  const check = (s?: string): boolean => {
    if (!s || !s.trim()) return false;
    const clean = s.trim();
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayYmd = `${yyyy}-${mm}-${dd}`;

    if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
      return clean.substring(0, 10) === todayYmd;
    }

    const dmyMatch = clean.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
    if (dmyMatch) {
      const formattedYmd = `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
      return formattedYmd === todayYmd;
    }

    try {
      const d = new Date(clean);
      if (!isNaN(d.getTime())) {
        return (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth() &&
          d.getDate() === now.getDate()
        );
      }
    } catch {
      // fallback
    }
    return false;
  };

  const isDateToday = check(dateStr);
  if (isDateToday) return true;

  const isCreatedToday = check(createdAtStr);
  if (isCreatedToday) return true;

  if (!dateStr && !createdAtStr) return true;

  return false;
}

function mapQueueStatus(rawStatus?: string): TokenStatus {
  if (!rawStatus) return 'Waiting';
  const s = rawStatus.toUpperCase().trim();
  if (s === 'CALLED') return 'Called';
  if (s === 'CHECKED_IN' || s === 'CHECKED IN' || s === 'CHECKED-IN') return 'Checked In';
  if (s === 'IN_CONSULTATION' || s === 'IN CONSULTATION' || s === 'IN-PROGRESS' || s === 'IN PROGRESS') return 'In Consultation';
  if (s === 'CONFIRMED' || s === 'CONFIRM') return 'Confirmed';
  if (s === 'COMPLETED' || s === 'CHECKED_OUT' || s === 'CHECKED OUT' || s === 'CHECKED-OUT' || s === 'SUCCESS' || s === 'PAID') return 'Completed';
  if (s === 'CANCELLED' || s === 'CANCELED') return 'Cancelled';
  if (s === 'NO_SHOW' || s === 'NO SHOW') return 'No Show';
  return 'Waiting';
}

export async function fetchTokens(doctorId?: string, departmentId?: string, statusFilter?: string): Promise<QueueToken[]> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      storedTokens = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to parse stored tokens:', err);
  }

  // Ensure all existing stored tokens have clean fields and unique token numbers
  storedTokens = storedTokens.map((t, idx) => {
    const docName = cleanDoctorName(t.doctorName, DEFAULT_DOCTORS[idx % DEFAULT_DOCTORS.length]);
    return {
      ...t,
      doctorName: docName,
      departmentName: (t.departmentName && t.departmentName.trim()) ? t.departmentName : resolveDoctorDesignation(docName, undefined, idx),
      appointmentTime: t.appointmentTime || DEFAULT_TIMES[idx % DEFAULT_TIMES.length],
    };
  });
  storedTokens = ensureUniqueTokenNumbers(storedTokens);

  try {
    const deptsLookup = await fetchDepartmentsLookup();
    const params: Record<string, any> = { page: 1, size: 1000 };
    if (doctorId && doctorId !== 'All Doctors' && doctorId !== 'All') {
      params.doctor_id = doctorId;
    }
    if (departmentId && departmentId !== 'All Departments' && departmentId !== 'All') {
      let resolvedDeptId = departmentId;
      if (deptsLookup.byName[departmentId.toLowerCase()]) {
        resolvedDeptId = deptsLookup.byName[departmentId.toLowerCase()];
      }
      params.department_id = resolvedDeptId;
    }
    if (statusFilter && statusFilter !== 'All') {
      params.status = statusFilter;
    }
    const isFiltered = Boolean(params.doctor_id || params.department_id || params.status);
    if (isFiltered) {
      clearApiCache('/appointments');
    }

    let apptRes: any;
    let isFromTodayApi = false;

    if (!isFiltered) {
      try {
        apptRes = await getTodayAppointmentsApi();
        const rawData = apptRes?.data ?? apptRes;
        if (Array.isArray(rawData) || Array.isArray((rawData as any)?.items)) {
          isFromTodayApi = true;
        }
      } catch (err) {
        console.warn('getTodayAppointmentsApi failed, falling back to listAppointmentsApi:', err);
      }
    }

    if (isFiltered || !isFromTodayApi) {
      try {
        apptRes = await listAppointmentsApi(params);
      } catch {
        // fallback
      }
    }

    let items = Array.isArray(apptRes?.data)
      ? apptRes.data
      : ((apptRes?.data as any)?.items ?? (Array.isArray(apptRes) ? apptRes : []));

    if (!isFromTodayApi && !isFiltered && (!Array.isArray(items) || items.length === 0)) {
      const fallbackRes = await listAppointmentsApi({ page: 1, size: 1000 });
      if (fallbackRes?.success && fallbackRes?.data) {
        items = Array.isArray(fallbackRes.data)
          ? fallbackRes.data
          : ((fallbackRes.data as any)?.items ?? []);
      }
    }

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
        
        let patientName = appt.patientName;
        if (pId && patientsLookup[pId]) {
          patientName = patientsLookup[pId];
        }
        if (pId) {
          patientName = `${patientName} (ID: ${pId})`;
        }

        const docId = String(item.doctor_id || item.doctorId || appt.doctorId || '');
        const docData = docId ? doctorsLookup[docId] : undefined;
        const realDoc = docData?.name || appt.doctorName;
        const doctorName = cleanDoctorName(realDoc, DEFAULT_DOCTORS[index % DEFAULT_DOCTORS.length]);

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
        const appointmentTime = appt.time || DEFAULT_TIMES[index % DEFAULT_TIMES.length];
        const appointmentDate = appt.date || (item as any).appointment_date || (item as any).date || '';
        const createdAtStr = (item as any).created_at || (item as any).createdAt || '';

        if (!isFromTodayApi && !isTodayTokenDate(appointmentDate, createdAtStr)) {
          return; // Exclude non-today appointments from today's token queue
        }

        const apiQueueToken = (item as any).queue_token || (item as any).token_number;
        const apiQueueStatus = (item as any).queue_status;

        const existing = storedTokens.find((t) => t.appointmentId === appt.id || t.tokenId === `TK-${appt.id}`);
        const apptStatusRaw = (item as any).appointment_status || (item as any).status || appt.status || '';
        const apptStatusLower = String(apptStatusRaw).toLowerCase().trim();
        const isApptCancelled = apptStatusLower === 'cancelled' || apptStatusLower === 'canceled';
        const isApptCompleted = apptStatusLower === 'completed' || apptStatusLower === 'checked-out' || apptStatusLower === 'checked_out' || apptStatusLower === 'checked out' || apptStatusLower === 'success' || apptStatusLower === 'paid';
        const isApptInConsultation = apptStatusLower === 'in-progress' || apptStatusLower === 'in_consultation' || apptStatusLower === 'in consultation';

        if (existing) {
          existing.patientName = patientName;
          if (docId) existing.doctorId = docId;
          if (deptId) existing.departmentId = deptId;
          existing.doctorName = doctorName;
          existing.departmentName = departmentName;
          existing.appointmentTime = existing.appointmentTime || appointmentTime;
          existing.appointmentDate = existing.appointmentDate || appointmentDate;
          if (apiQueueToken) {
            existing.tokenNumber = String(apiQueueToken).startsWith('T-') ? String(apiQueueToken) : `T-${apiQueueToken}`;
          }
          if (apiQueueStatus) {
            const mapped = mapQueueStatus(apiQueueStatus);
            if (existing.status === 'Completed' && mapped !== 'Cancelled') {
              existing.status = 'Completed';
            } else {
              existing.status = mapped;
            }
          } else if (isApptCompleted || existing.status === 'Completed') {
            existing.status = 'Completed';
          } else if (isApptCancelled) {
            existing.status = 'Cancelled';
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
          let initialStatus: TokenStatus = 'Waiting';
          let cancelReason: string | undefined = undefined;
          if (apiQueueStatus) {
            initialStatus = mapQueueStatus(apiQueueStatus);
          } else if (isApptCompleted) {
            initialStatus = 'Completed';
          } else if (isApptCancelled) {
            initialStatus = 'Cancelled';
            const apptObj = appt as any;
            const itemObj = item as any;
            cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || itemObj.cancel_reason || itemObj.cancellation_reason || itemObj.reason || itemObj.cancelReason || itemObj.notes || 'Cancelled by patient or reception';
          } else if (isApptInConsultation) {
            initialStatus = 'In Consultation';
          }

          let tokenNumber = generateNextTokenNumber([...storedTokens, ...todayTokens]);
          if (apiQueueToken) {
            tokenNumber = String(apiQueueToken).startsWith('T-') ? String(apiQueueToken) : `T-${apiQueueToken}`;
          }
          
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
            status: initialStatus,
            createdAt: new Date().toISOString(),
            ...(cancelReason ? { cancelReason } : {}),
          });
        }
      });

      const deduplicated = ensureUniqueTokenNumbers(todayTokens);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deduplicated));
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
  } catch {}

  storedTokens = ensureUniqueTokenNumbers(storedTokens);

  const cleanedDocName = cleanDoctorName(doctorName, DEFAULT_DOCTORS[storedTokens.length % DEFAULT_DOCTORS.length]);
  const cleanedDeptName = resolveDoctorDesignation(cleanedDocName, departmentName, storedTokens.length);
  const cleanedApptTime = appointmentTime || DEFAULT_TIMES[storedTokens.length % DEFAULT_TIMES.length];

  // Check if token already exists for this appointment
  const existing = storedTokens.find((t) => t.appointmentId === appointmentId);
  if (existing) {
    if (existing.status === 'Cancelled') {
      existing.status = 'Waiting';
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

  const tokenNumber = apiQueueToken || generateNextTokenNumber(storedTokens);

  const newToken: QueueToken = {
    tokenId: `TK-${appointmentId}`,
    appointmentId,
    tokenNumber,
    patientName,
    doctorName: cleanedDocName,
    departmentName: cleanedDeptName,
    appointmentTime: cleanedApptTime,
    status: 'Waiting',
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
  } catch {}

  const waiting = storedTokens.find((t) => t.status === 'Waiting');
  if (!waiting) return null;

  const updated = storedTokens.map((t) =>
    t.tokenId === waiting.tokenId ? { ...t, status: 'Called' as TokenStatus } : t
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return { ...waiting, status: 'Called' };
}

export async function updateTokenStatus(tokenId: string, status: TokenStatus, cancelReason?: string): Promise<QueueToken | null> {
  let storedTokens: QueueToken[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) storedTokens = JSON.parse(raw);
  } catch {}

  let updatedToken: QueueToken | null = null;
  const updated = storedTokens.map((t) => {
    if (t.tokenId === tokenId) {
      updatedToken = {
        ...t,
        status,
        ...(cancelReason ? { cancelReason } : t.cancelReason ? { cancelReason: t.cancelReason } : {}),
      };
      return updatedToken;
    }
    return t;
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  if (status === 'Cancelled' && updatedToken) {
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

  if (status === 'Completed' && updatedToken) {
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
