export interface Prescription {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  medications: { name: string; dosage: string; frequency: string }[];
  date: string;
  status: 'active' | 'completed' | 'pending';
  aiDigitized: boolean;
}

export const demoPrescriptions: Prescription[] = [
  { id: 'RX-001', patientId: 'P-1001', patientName: 'Eleanor Vance', doctorName: 'Dr. Alexander Ross', medications: [{ name: 'Metoprolol', dosage: '25mg', frequency: 'Twice daily' }, { name: 'Aspirin', dosage: '81mg', frequency: 'Once daily' }], date: '2026-05-22', status: 'active', aiDigitized: true },
  { id: 'RX-002', patientId: 'P-1002', patientName: 'Arthur Dent', doctorName: 'Dr. Alexander Ross', medications: [{ name: 'Acetaminophen', dosage: '500mg', frequency: 'As needed' }], date: '2026-05-21', status: 'active', aiDigitized: false },
  { id: 'RX-003', patientId: 'P-1003', patientName: 'Sarah Connor', doctorName: 'Dr. Sarah Vance', medications: [{ name: 'Ibuprofen', dosage: '400mg', frequency: 'Three times daily' }], date: '2026-05-20', status: 'completed', aiDigitized: true },
];

export const ocrMockResult = {
  patientName: 'Eleanor Vance',
  confidence: 94,
  medications: ['Metoprolol 25mg BID', 'Aspirin 81mg OD'],
  extractedAt: '2026-05-23T10:30:00Z',
};
