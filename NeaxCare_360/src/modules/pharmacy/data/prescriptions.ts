import type { Prescription } from '../types';

export const pharmacyPrescriptions: Prescription[] = [
  {
    id: 'RX-1201',
    patientName: 'Rohit Sharma',
    doctorName: 'Dr. Meera Nair',
    date: '2026-05-27',
    medicines: ['Dolo 650 Tablet', 'Azithromycin 500mg'],
    notes: 'Take after meals for 5 days.',
    status: 'Approved',
  },
  {
    id: 'RX-1202',
    patientName: 'Priya Verma',
    doctorName: 'Dr. Karan Patel',
    date: '2026-05-27',
    medicines: ['Pantoprazole 40mg', 'ORS Sachet'],
    notes: 'Hydration advised for 48 hours.',
    status: 'Pending',
  },
  {
    id: 'RX-1203',
    patientName: 'Anita Iyer',
    doctorName: 'Dr. Arjun Singh',
    date: '2026-05-26',
    medicines: ['Insulin Glargine Pen', 'Metformin 500mg'],
    notes: 'Maintain sugar log and follow-up in one week.',
    status: 'Completed',
  },
  {
    id: 'RX-1204',
    patientName: 'Suresh Menon',
    doctorName: 'Dr. Meera Nair',
    date: '2026-05-26',
    medicines: ['Cetirizine 10mg'],
    notes: 'Night dose for allergy symptoms.',
    status: 'Approved',
  },
];
