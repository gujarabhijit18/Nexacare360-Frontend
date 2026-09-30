export interface Department {
  id: string;
  name: string;
  head: string;
  beds: number;
  occupancy: number;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  department: string;
  email: string;
  phone: string;
  availability: 'available' | 'busy' | 'off-duty';
  patientsToday: number;
  rating: number;
  consultation_fee?: number;
  consultationFee?: number;
  fee?: number;
}

export const demoDepartments: Department[] = [
  { id: 'd-1', name: 'Cardiology', head: 'Dr. Alexander Ross', beds: 40, occupancy: 87 },
  { id: 'd-2', name: 'Emergency', head: 'Dr. Sarah Vance', beds: 30, occupancy: 92 },
  { id: 'd-3', name: 'Pediatrics', head: 'Dr. Emily Chen', beds: 25, occupancy: 68 },
  { id: 'd-4', name: 'Orthopedics', head: 'Dr. James Wilson', beds: 35, occupancy: 74 },
  { id: 'd-5', name: 'Neurology', head: 'Dr. Lisa Park', beds: 20, occupancy: 81 },
];

export const demoDoctors: Doctor[] = [
  { id: 'doc-1', name: 'Dr. Alexander Ross', specialty: 'Cardiology', department: 'Cardiology', email: 'ross@nexacare.ai', phone: '+1 555-0101', availability: 'available', patientsToday: 12, rating: 4.9, consultation_fee: 500, fee: 500 },
  { id: 'doc-2', name: 'Dr. Sarah Vance', specialty: 'Emergency Medicine', department: 'Emergency', email: 'vance@nexacare.ai', phone: '+1 555-0102', availability: 'busy', patientsToday: 18, rating: 4.8, consultation_fee: 650, fee: 650 },
  { id: 'doc-3', name: 'Dr. Emily Chen', specialty: 'Pediatrics', department: 'Pediatrics', email: 'chen@nexacare.ai', phone: '+1 555-0103', availability: 'available', patientsToday: 9, rating: 4.95, consultation_fee: 450, fee: 450 },
  { id: 'doc-4', name: 'Dr. James Wilson', specialty: 'Orthopedics', department: 'Orthopedics', email: 'wilson@nexacare.ai', phone: '+1 555-0104', availability: 'off-duty', patientsToday: 0, rating: 4.7, consultation_fee: 600, fee: 600 },
  { id: 'doc-5', name: 'Dr. Lisa Park', specialty: 'Neurology', department: 'Neurology', email: 'park@nexacare.ai', phone: '+1 555-0105', availability: 'available', patientsToday: 7, rating: 4.85, consultation_fee: 550, fee: 550 },
];
