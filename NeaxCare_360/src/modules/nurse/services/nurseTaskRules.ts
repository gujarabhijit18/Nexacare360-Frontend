/**
 * Pure task due-date rollover and tab-partitioning helpers for Nurse Tasks.
 * Kept framework-free with erasable TypeScript so Node `--test` can run directly.
 */

export interface TaskDateCandidate {
  id?: string | number | null;
  dueDate?: string | null;
  due_date?: string | null;
}

function getLocalTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractIsoDateOnly(value?: string | null): string | null {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export function isTaskDueDateOver(
  dueDate?: string | null,
  todayIso: string = getLocalTodayIsoDate()
): boolean {
  const normalizedDueDate = extractIsoDateOnly(dueDate);
  const normalizedToday = extractIsoDateOnly(todayIso) ?? getLocalTodayIsoDate();
  if (!normalizedDueDate) return false;
  return normalizedDueDate < normalizedToday;
}

export function filterDailyActiveTasks<T extends TaskDateCandidate>(
  tasks: T[],
  options?: { todayIso?: string; explicitDateFilter?: string }
): T[] {
  if (!Array.isArray(tasks)) return [];
  const explicitDate = extractIsoDateOnly(options?.explicitDateFilter);
  if (explicitDate) {
    return tasks.filter((task) => {
      const taskDate = extractIsoDateOnly(task?.dueDate ?? task?.due_date);
      return !taskDate || taskDate === explicitDate;
    });
  }
  const todayIso = extractIsoDateOnly(options?.todayIso) ?? getLocalTodayIsoDate();
  return tasks.filter(
    (task) => !isTaskDueDateOver(task?.dueDate ?? task?.due_date, todayIso)
  );
}

export function mergeTasksForHistory<T extends TaskDateCandidate>(
  allAssignedTasks: T[],
  dailyTasks: T[] = []
): T[] {
  const merged: T[] = [];
  const seen = new Set<string>();

  for (const task of [...(Array.isArray(allAssignedTasks) ? allAssignedTasks : []), ...(Array.isArray(dailyTasks) ? dailyTasks : [])]) {
    if (!task) continue;
    const rawId = task.id !== undefined && task.id !== null ? String(task.id).trim() : '';
    if (rawId) {
      if (seen.has(rawId)) continue;
      seen.add(rawId);
    }
    merged.push(task);
  }

  return merged;
}

export function isPlaceholderPatientName(name?: string | null): boolean {
  if (!name) return true;
  const trimmed = String(name).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return true;
  return /^patient\s*#?\s*\d+$/i.test(trimmed);
}

export function extractPatientDisplayName(patient: any): string {
  if (!patient || typeof patient !== 'object') return '';

  const firstLast = `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
  const candidates = [
    patient.full_name,
    patient.patient_name,
    patient.patientName,
    firstLast,
    patient.name,
    patient.user?.full_name,
  ];

  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const str = String(candidate).trim();
      if (str && !isPlaceholderPatientName(str)) {
        return str;
      }
    }
  }
  return '';
}

export function extractPatientRoom(patient: any): string {
  if (!patient || typeof patient !== 'object') return '';
  const candidates = [
    patient.bed_allocation?.bed_number,
    patient.bed_allocation?.room_number,
    patient.bed_allocation?.ward_name,
    patient.room,
    patient.room_number,
    patient.ward,
  ];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const str = String(candidate).trim();
      if (str && str !== '—' && str !== '-') {
        return str;
      }
    }
  }
  return '';
}

export interface PatientLookupEntry {
  name: string;
  room?: string;
}

export function enrichTaskWithPatientLookup<
  T extends { patientId?: number | string; patientName: string; room: string }
>(task: T, lookup: Map<string, PatientLookupEntry>): T {
  if (task.patientId === undefined || task.patientId === null) return task;
  const entry = lookup.get(String(task.patientId).trim());
  if (!entry) return task;

  const nextName =
    isPlaceholderPatientName(task.patientName) && entry.name ? entry.name : task.patientName;
  const nextRoom =
    (!task.room || task.room === '—' || task.room === '-') && entry.room ? entry.room : task.room;

  if (nextName === task.patientName && nextRoom === task.room) {
    return task;
  }
  return {
    ...task,
    patientName: nextName,
    room: nextRoom,
  };
}

export interface NurseDailyTasksQueryInput {
  date?: string | null;
  page?: number;
  size?: number;
  patient_id?: number | string | null;
  status?: string | null;
  priority?: string | null;
  search?: string | null;
}

/**
 * Builds clean query parameters for GET /api/v1/nurses/{nurse_id}/tasks.
 */
export function buildNurseDailyTasksQueryParams(
  opts: NurseDailyTasksQueryInput
): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: Math.max(1, Number(opts.page || 1) || 1),
    size: Math.max(1, Number(opts.size || 20) || 20),
  };

  const validDate = extractIsoDateOnly(opts.date);
  if (validDate) {
    params.date = validDate;
  }

  if (
    opts.patient_id !== undefined &&
    opts.patient_id !== null &&
    String(opts.patient_id).trim() !== '' &&
    String(opts.patient_id).trim().toLowerCase() !== 'all'
  ) {
    const parsedPatientId = Number(opts.patient_id);
    if (Number.isInteger(parsedPatientId) && parsedPatientId > 0) {
      params.patient_id = parsedPatientId;
    }
  }

  const trimmedStatus = typeof opts.status === 'string' ? opts.status.trim() : '';
  if (trimmedStatus && trimmedStatus.toLowerCase() !== 'all') {
    params.status = trimmedStatus;
  }

  const trimmedPriority = typeof opts.priority === 'string' ? opts.priority.trim() : '';
  if (trimmedPriority && trimmedPriority.toLowerCase() !== 'all') {
    params.priority = trimmedPriority.toLowerCase();
  }

  const trimmedSearch = typeof opts.search === 'string' ? opts.search.trim() : '';
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  return params;
}

export interface NurseTaskCountsSummary {
  total: number;
  pending: number;
  completed: number;
  delayed: number;
}

/**
 * Extracts canonical task counts from NurseTaskListWithCountsResponse (`total_tasks`,
 * `pending_tasks`, `completed_tasks`, `delayed_tasks`) and falls back to computing
 * counts from `fallbackTasks` when summary fields are absent or inconsistent.
 */
export function extractNurseTaskCounts(
  dataObj: any,
  fallbackTasks: Array<{ status?: string | null }> = []
): NurseTaskCountsSummary {
  const safeList = Array.isArray(fallbackTasks) ? fallbackTasks : [];
  const computed: NurseTaskCountsSummary = {
    total: safeList.length,
    pending: safeList.filter((t) => String(t?.status || '').toLowerCase() === 'pending').length,
    completed: safeList.filter((t) => String(t?.status || '').toLowerCase() === 'completed').length,
    delayed: safeList.filter((t) => String(t?.status || '').toLowerCase() === 'delayed').length,
  };

  if (!dataObj || typeof dataObj !== 'object') {
    return computed;
  }

  const hasSummaryFields =
    typeof dataObj.total_tasks === 'number' ||
    typeof dataObj.pending_tasks === 'number' ||
    typeof dataObj.completed_tasks === 'number' ||
    typeof dataObj.delayed_tasks === 'number';

  if (!hasSummaryFields) {
    const apiTotalOnly = Number(dataObj.total);
    if (Number.isFinite(apiTotalOnly) && apiTotalOnly > 0 && safeList.length === 0) {
      return { ...computed, total: apiTotalOnly };
    }
    return computed;
  }

  const apiTotal = Number(dataObj.total_tasks ?? dataObj.total ?? 0) || 0;
  const apiPending = Number(dataObj.pending_tasks ?? 0) || 0;
  const apiCompleted = Number(dataObj.completed_tasks ?? 0) || 0;
  const apiDelayed = Number(dataObj.delayed_tasks ?? 0) || 0;

  if (apiTotal === 0 && safeList.length > 0) {
    return computed;
  }

  return {
    total: Math.max(apiTotal, apiPending + apiCompleted + apiDelayed),
    pending: apiPending,
    completed: apiCompleted,
    delayed: apiDelayed,
  };
}

/**
 * Sanitizes task description / notes text by stripping literal backend
 * placeholder tokens ("string", "null", "undefined", "N/A", "none").
 */
export function cleanTaskDescription(raw?: string | null): string {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed || /^(?:string|null|undefined|n\/a|none)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}
