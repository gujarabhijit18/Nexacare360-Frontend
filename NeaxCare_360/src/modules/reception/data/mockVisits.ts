import type { VisitAppointment, VisitStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const STORAGE_KEY = 'reception_visit_status_overrides_v1';

function getStoredOverrides(): Record<string, VisitStatus> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // fallback
  }
  return {};
}

function saveStoredOverrides(overrides: Record<string, VisitStatus>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // fallback
  }
}

export const initialMockVisits: VisitAppointment[] = [];

let mockVisitStore: VisitAppointment[] = [...initialMockVisits];
let visitStatusOverrides: Record<string, VisitStatus> = getStoredOverrides();

export function getMockVisits(): VisitAppointment[] {
  return mockVisitStore.map((v) => ({
    ...v,
    visitStatus: getVisitStatusOverride(v.appointmentId) ?? v.visitStatus,
  }));
}

export function setMockVisitStatus(appointmentId: string, status: VisitStatus): void {
  const cleanId = String(appointmentId).replace(/\D/g, '');
  visitStatusOverrides[appointmentId] = status;
  if (cleanId) {
    visitStatusOverrides[cleanId] = status;
  }
  saveStoredOverrides(visitStatusOverrides);

  mockVisitStore = mockVisitStore.map((v) =>
    v.appointmentId === appointmentId || String(v.appointmentId).replace(/\D/g, '') === cleanId
      ? { ...v, visitStatus: status }
      : v
  );
}

export function getVisitStatusOverride(appointmentId: string): VisitStatus | null {
  const cleanId = String(appointmentId).replace(/\D/g, '');
  return visitStatusOverrides[appointmentId] ?? (cleanId ? visitStatusOverrides[cleanId] : null) ?? null;
}

export function setMockVisits(visits: VisitAppointment[]): void {
  mockVisitStore = [...visits];
}
