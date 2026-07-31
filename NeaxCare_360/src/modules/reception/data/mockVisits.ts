import type { VisitAppointment, VisitStatus } from '../types';

export const initialMockVisits: VisitAppointment[] = [];

let mockVisitStore: VisitAppointment[] = [...initialMockVisits];
const visitStatusOverrides: Record<string, VisitStatus> = {};

export function getMockVisits(): VisitAppointment[] {
  return mockVisitStore.map((v) => ({
    ...v,
    visitStatus: visitStatusOverrides[v.appointmentId] ?? v.visitStatus,
  }));
}

export function setMockVisitStatus(appointmentId: string, status: VisitStatus): void {
  visitStatusOverrides[appointmentId] = status;
  mockVisitStore = mockVisitStore.map((v) =>
    v.appointmentId === appointmentId ? { ...v, visitStatus: status } : v
  );
}

export function setMockVisits(visits: VisitAppointment[]): void {
  mockVisitStore = [...visits];
}
