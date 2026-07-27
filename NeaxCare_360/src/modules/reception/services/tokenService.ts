import type { QueueToken, TokenStatus } from '../types';
import { getTodayAppointmentsApi, listAppointmentsApi, listPatientsApi, getPatientByIdApi, listDoctorsApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { getMockTokens } from '../data/mockTokens';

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

async function fetchDoctorsLookup(): Promise<Record<string, { name: string; specialization: string }>> {
  const lookup: Record<string, { name: string; specialization: string }> = {};
  try {
    const res = await listDoctorsApi({ page: 1, size: 1000 });
    const items = Array.isArray(res?.data) ? res.data : (res?.data?.items ?? []);
    if (Array.isArray(items)) {
      items.forEach((d: any) => {
        const name = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || '';
        const spec = d.specialization || d.specialty || d.department || '';
        if (name && !name.toLowerCase().startsWith('doctor #')) {
          const formattedName = name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
          lookup[String(d.id)] = { name: formattedName, specialization: spec };
        }
      });
    }
  } catch (err) {
    console.warn('Failed to fetch doctors list for queue lookups:', err);
  }
  return lookup;
}

async function fetchPatientsLookup(patientIds: string[]): Promise<Record<string, string>> {
  const lookup: Record<string, string> = {};
  try {
    const res = await listPatientsApi({ page: 1, size: 100 });
    const items = Array.isArray(res?.data)
      ? res.data
      : (res?.data?.items ?? []);
    if (Array.isArray(items)) {
      items.forEach((p: any) => {
        const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
        if (name) {
          lookup[String(p.id)] = name;
        }
      });
    }
  } catch (err) {
    console.warn('Failed to fetch patients list for queue lookups:', err);
  }

  // Fetch missing patient IDs individually
  const missingIds = patientIds.filter(id => id && !lookup[id] && /^\d+$/.test(id));
  if (missingIds.length > 0) {
    await Promise.all(
      missingIds.map(async (id) => {
        try {
          const res = await getPatientByIdApi(id);
          if (res?.success && res?.data) {
            const p = res.data;
            const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
            if (name) {
              lookup[id] = name;
            }
          }
        } catch (err) {
          console.warn(`Failed to fetch individual patient details for ID ${id}:`, err);
        }
      })
    );
  }

  return lookup;
}

export async function fetchTokens(doctorId?: string, departmentId?: string): Promise<QueueToken[]> {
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
      departmentName: resolveDoctorDesignation(docName, t.departmentName, idx),
      appointmentTime: t.appointmentTime || DEFAULT_TIMES[idx % DEFAULT_TIMES.length],
    };
  });
  storedTokens = ensureUniqueTokenNumbers(storedTokens);

  try {
    const params: Record<string, any> = { page: 1, size: 1000 };
    if (doctorId && doctorId !== 'All Doctors' && doctorId !== 'All') {
      params.doctor_id = doctorId;
    }
    if (departmentId && departmentId !== 'All Departments' && departmentId !== 'All') {
      params.department_id = departmentId;
    }
    const isFiltered = Boolean(params.doctor_id || params.department_id);

    const apptRes = isFiltered
      ? await listAppointmentsApi(params)
      : await getTodayAppointmentsApi();

    let items = Array.isArray(apptRes?.data)
      ? apptRes.data
      : ((apptRes?.data as any)?.items ?? []);

    if (!isFiltered && (!Array.isArray(items) || items.length === 0)) {
      const fallbackRes = await listAppointmentsApi({ page: 1, size: 1000 });
      if (fallbackRes?.success && fallbackRes?.data) {
        items = Array.isArray(fallbackRes.data)
          ? fallbackRes.data
          : ((fallbackRes.data as any)?.items ?? []);
      }
    }

    if (Array.isArray(items) && items.length > 0) {
      // Collect patient IDs
      const patientIds = items
        .map(item => String(item.patient_id || item.patientId || ''))
        .filter(Boolean);
      
      const [patientsLookup, doctorsLookup] = await Promise.all([
        fetchPatientsLookup(patientIds),
        fetchDoctorsLookup(),
      ]);
      const todayTokens: QueueToken[] = [];

      items.forEach((item, index) => {
        const appt = mapApiAppointmentToFrontend(item);
        
        let patientName = appt.patientName;
        const pId = String(item.patient_id || item.patientId || '');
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
        const departmentName = resolveDoctorDesignation(doctorName, docData?.specialization || appt.specialty, index);
        const deptId = String(item.department_id || item.departmentId || (appt as any).departmentId || '');
        const appointmentTime = appt.time || DEFAULT_TIMES[index % DEFAULT_TIMES.length];

        const existing = storedTokens.find((t) => t.appointmentId === appt.id || t.tokenId === `TK-${appt.id}`);
        const apptStatusLower = (appt.status || '').toLowerCase();
        const isApptCancelled = apptStatusLower === 'cancelled' || apptStatusLower === 'canceled';

        if (existing) {
          existing.patientName = patientName;
          if (docId) existing.doctorId = docId;
          if (deptId) existing.departmentId = deptId;
          existing.doctorName = doctorName;
          existing.departmentName = departmentName;
          existing.appointmentTime = existing.appointmentTime || appointmentTime;
          if (isApptCancelled) {
            existing.status = 'Cancelled';
            if (!existing.cancelReason) {
              const apptObj = appt as any;
              existing.cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || 'Cancelled by patient or reception';
            }
          } else if (apptStatusLower === 'completed') {
            existing.status = 'Completed';
          }
          todayTokens.push(existing);
        } else {
          let initialStatus: TokenStatus = 'Waiting';
          let cancelReason: string | undefined = undefined;
          if (apptStatusLower === 'completed') {
            initialStatus = 'Completed';
          } else if (isApptCancelled) {
            initialStatus = 'Cancelled';
            const apptObj = appt as any;
            cancelReason = apptObj.reason || apptObj.cancel_reason || apptObj.cancellation_reason || 'Cancelled by patient or reception';
          } else if (apptStatusLower === 'in-progress' || apptStatusLower === 'in_consultation') {
            initialStatus = 'In Consultation';
          }

          const tokenNumber = generateNextTokenNumber([...storedTokens, ...todayTokens]);
          
          todayTokens.push({
            tokenId: `TK-${appt.id}`,
            appointmentId: appt.id,
            tokenNumber,
            patientName,
            doctorId: docId || undefined,
            doctorName,
            departmentId: deptId || undefined,
            departmentName,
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

  // Fallback to mock tokens if no stored tokens or empty
  if (storedTokens.length === 0) {
    const mocks = ensureUniqueTokenNumbers(getMockTokens());
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mocks));
    return mocks;
  }

  const finalStored = ensureUniqueTokenNumbers(storedTokens);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(finalStored));
  return finalStored;
}

export async function generateToken(appointmentId: string, patientName: string, doctorName?: string, departmentName?: string, appointmentTime?: string): Promise<QueueToken> {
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
    const finalStored = ensureUniqueTokenNumbers(storedTokens);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(finalStored));
    return existing;
  }

  const tokenNumber = generateNextTokenNumber(storedTokens);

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
  return updatedToken;
}
