import type { VisitAppointment, VisitStatus } from '../types';

export const initialMockVisits: VisitAppointment[] = [
  {
    appointmentId: 'APT-201',
    appointmentNumber: 'APT-201',
    patientId: 'P-001',
    patientName: 'Steve Rogers',
    doctorId: 'D-01',
    doctorName: 'Dr. Sarah Vance',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '09:00 AM',
    visitStatus: 'Scheduled',
  },
  {
    appointmentId: 'APT-202',
    appointmentNumber: 'APT-202',
    patientId: 'P-002',
    patientName: 'Natasha Romanoff',
    doctorId: 'D-02',
    doctorName: 'Dr. Alexander Ross',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '09:30 AM',
    visitStatus: 'Arrived',
  },
  {
    appointmentId: 'APT-203',
    appointmentNumber: 'APT-203',
    patientId: 'P-003',
    patientName: 'Tony Stark',
    doctorId: 'D-01',
    doctorName: 'Dr. Sarah Vance',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '10:00 AM',
    visitStatus: 'Checked In',
  },
  {
    appointmentId: 'APT-204',
    appointmentNumber: 'APT-204',
    patientId: 'P-004',
    patientName: 'Wanda Maximoff',
    doctorId: 'D-03',
    doctorName: 'Dr. Bruce Banner',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '10:30 AM',
    visitStatus: 'In Consultation',
  },
  {
    appointmentId: 'APT-205',
    appointmentNumber: 'APT-205',
    patientId: 'P-005',
    patientName: 'Clinton Barton',
    doctorId: 'D-02',
    doctorName: 'Dr. Alexander Ross',
    appointmentDate: new Date().toISOString().slice(0, 10),
    appointmentTime: '11:00 AM',
    visitStatus: 'Checked Out',
  },
];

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
