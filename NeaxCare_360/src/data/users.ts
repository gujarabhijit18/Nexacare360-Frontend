import type { UserRole } from './roles';

export type { UserRole };

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatar: string;
  specialty?: string;
  hospitalName?: string;
  shift?: string;
  status: 'active' | 'inactive';
  dbId?: number | string;
  nurseId?: string | number;
  userCode?: string;
  /** `backend` = hospital JWT session; `demo` = labeled Demo Mode only. */
  authSource?: 'backend' | 'demo';
}

export const demoUsers: User[] = [
  { id: 'u-1', email: 'admin@nexacare.ai', name: 'Marcus Brody', role: 'admin', avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=120', hospitalName: 'Metro Health Hospital Center', status: 'active' },
  { id: 'u-2', email: 'doctor@nexacare.ai', name: 'Dr. Alexander Ross', role: 'doctor', avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=120', specialty: 'Cardiology', hospitalName: 'Metro Health Hospital Center', status: 'active' },
  { id: 'u-3', email: 'nurse@nexacare.ai', name: 'Nurse Clara Oswald', role: 'nurse', avatar: 'https://images.unsplash.com/photo-1594824813573-246434335961?auto=format&fit=crop&q=80&w=120', shift: 'Day Shift (07:00 AM - 07:00 PM)', hospitalName: 'Metro Health Hospital Center', status: 'active', dbId: 1, nurseId: 'NUR-101' },
  { id: 'u-4', email: 'reception@nexacare.ai', name: 'Emily Watson', role: 'reception', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=120', hospitalName: 'Metro Health Hospital Center', status: 'active' },
  { id: 'u-5', email: 'accountant@nexacare.ai', name: 'Christian Bale', role: 'accountant', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=120', hospitalName: 'Metro Health Hospital Center', status: 'active' },
  { id: 'u-6', email: 'pharmacy@nexacare.ai', name: 'Jared Leto', role: 'pharmacy', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=120', hospitalName: 'Metro Health Hospital Center', status: 'active' },
  { id: 'u-7', email: 'lab@nexacare.ai', name: 'Dr. Bruce Banner', role: 'lab', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=120', hospitalName: 'Metro Health Hospital Center', status: 'active' },
];

export const systemHospitals = [
  { id: 'h-1', name: 'Metro Health Hospital Center', city: 'New York', status: 'online', doctorsCount: 142, patientsCount: 1045, revenue: '$2.4M', safetyScore: '98%' },
  { id: 'h-2', name: 'NexaCare Clinic Downtown', city: 'Boston', status: 'online', doctorsCount: 38, patientsCount: 290, revenue: '$620K', safetyScore: '99%' },
  { id: 'h-3', name: 'St. Jude General Hospital', city: 'Chicago', status: 'online', doctorsCount: 88, patientsCount: 712, revenue: '$1.8M', safetyScore: '95%' },
  { id: 'h-4', name: 'Valley Childrens Clinic', city: 'San Francisco', status: 'maintenance', doctorsCount: 24, patientsCount: 145, revenue: '$290K', safetyScore: '97%' },
];
