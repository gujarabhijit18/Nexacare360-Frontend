import type { QueueToken } from '../types';

const now = new Date();

function minutesAgo(mins: number): string {
  const d = new Date(now.getTime() - mins * 60_000);
  return d.toISOString();
}

export const initialMockTokens: QueueToken[] = [
  {
    tokenId: 'TK-001',
    appointmentId: 'APT-101',
    tokenNumber: 'A-12',
    patientName: 'Steve Rogers',
    doctorId: '1',
    doctorName: 'Dr. Sarah Vance',
    departmentId: '1',
    departmentName: 'Cardiology',
    appointmentTime: '09:30 AM',
    status: 'Waiting',
    createdAt: minutesAgo(25),
  },
  {
    tokenId: 'TK-002',
    appointmentId: 'APT-102',
    tokenNumber: 'A-13',
    patientName: 'Natasha Romanoff',
    doctorId: '2',
    doctorName: 'Dr. Alexander Ross',
    departmentId: '2',
    departmentName: 'Neurology',
    appointmentTime: '10:15 AM',
    status: 'Waiting',
    createdAt: minutesAgo(18),
  },
  {
    tokenId: 'TK-003',
    appointmentId: 'APT-103',
    tokenNumber: 'A-11',
    patientName: 'Tony Stark',
    doctorId: '3',
    doctorName: 'Dr. Bruce Banner',
    departmentId: '3',
    departmentName: 'Orthopedics',
    appointmentTime: '11:00 AM',
    status: 'Called',
    createdAt: minutesAgo(35),
  },
  {
    tokenId: 'TK-004',
    appointmentId: 'APT-104',
    tokenNumber: 'A-10',
    patientName: 'Wanda Maximoff',
    doctorId: '1',
    doctorName: 'Dr. Sarah Vance',
    departmentId: '1',
    departmentName: 'Cardiology',
    appointmentTime: '11:45 AM',
    status: 'In Consultation',
    createdAt: minutesAgo(50),
  },
  {
    tokenId: 'TK-005',
    appointmentId: 'APT-105',
    tokenNumber: 'A-09',
    patientName: 'Clinton Barton',
    doctorId: '2',
    doctorName: 'Dr. Alexander Ross',
    departmentId: '2',
    departmentName: 'Neurology',
    appointmentTime: '02:30 PM',
    status: 'Completed',
    createdAt: minutesAgo(90),
  },
];

let mockTokenStore: QueueToken[] = [...initialMockTokens];

export function getMockTokens(): QueueToken[] {
  return [...mockTokenStore];
}

export function setMockTokens(tokens: QueueToken[]): void {
  mockTokenStore = [...tokens];
}

export function resetMockTokens(): void {
  mockTokenStore = [...initialMockTokens];
}
