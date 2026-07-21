import type { Prescription } from '../types';

export const initialPrescriptions: Prescription[] = [
  {
    id: 'RX-2026-001',
    doctor: 'Dr. Priya Nair',
    department: 'General Medicine',
    date: '2026-03-15',
    medicines: [
      { medicine: 'Paracetamol', dosage: '500mg', morning: true, afternoon: true, night: true, duration: '3 days' },
      { medicine: 'Vitamin C', dosage: '500mg', morning: true, afternoon: false, night: false, duration: '7 days' },
    ],
  },
  {
    id: 'RX-2026-002',
    doctor: 'Dr. Sneha Patel',
    department: 'Dermatology',
    date: '2026-03-08',
    medicines: [
      { medicine: 'Cetirizine', dosage: '10mg', morning: false, afternoon: false, night: true, duration: '5 days' },
      { medicine: 'Hydrocortisone Cream', dosage: '1%', morning: true, afternoon: true, night: true, duration: '7 days' },
    ],
  },
  {
    id: 'RX-2026-003',
    doctor: 'Dr. Rajesh Kumar',
    department: 'Endocrinology',
    date: '2026-01-20',
    medicines: [
      { medicine: 'Metformin', dosage: '500mg', morning: true, afternoon: false, night: true, duration: 'Ongoing' },
      { medicine: 'Vitamin D3', dosage: '60,000 IU', morning: false, afternoon: false, night: false, duration: 'Weekly x 8 weeks' },
    ],
  },
  {
    id: 'RX-2026-004',
    doctor: 'Dr. Ananya Mehta',
    department: 'Cardiology',
    date: '2026-01-05',
    medicines: [
      { medicine: 'Amlodipine', dosage: '5mg', morning: true, afternoon: false, night: false, duration: 'Ongoing' },
      { medicine: 'Aspirin', dosage: '75mg', morning: true, afternoon: false, night: false, duration: 'Ongoing' },
    ],
  },
];
