export interface LabReport {
  id: string;
  patientId: string;
  patientName: string;
  testType: string;
  orderedBy: string;
  status: 'pending' | 'processing' | 'completed' | 'critical';
  result?: string;
  date: string;
  critical: boolean;
}

export interface TestOrder {
  id: string;
  patientName: string;
  testType: string;
  priority: 'routine' | 'urgent' | 'stat';
  sampleCollected: boolean;
  eta: string;
}

export const demoLabReports: LabReport[] = [
  { id: 'LAB-001', patientId: 'P-1001', patientName: 'Eleanor Vance', testType: 'Complete Blood Count', orderedBy: 'Dr. Alexander Ross', status: 'critical', result: 'WBC elevated - 14.2', date: '2026-05-23', critical: true },
  { id: 'LAB-002', patientId: 'P-1002', patientName: 'Arthur Dent', testType: 'CT Scan Brain', orderedBy: 'Dr. Sarah Vance', status: 'completed', result: 'No acute findings', date: '2026-05-22', critical: false },
  { id: 'LAB-003', patientId: 'P-1003', patientName: 'Sarah Connor', testType: 'Lipid Panel', orderedBy: 'Dr. Alexander Ross', status: 'processing', date: '2026-05-23', critical: false },
  { id: 'LAB-004', patientId: 'P-1004', patientName: 'Peter Parker', testType: 'X-Ray Chest', orderedBy: 'Dr. Emily Chen', status: 'pending', date: '2026-05-23', critical: false },
  { id: 'LAB-005', patientId: 'P-1005', patientName: 'Tony Stark', testType: 'Troponin', orderedBy: 'Dr. Alexander Ross', status: 'critical', result: 'Troponin I: 2.8 ng/mL', date: '2026-05-23', critical: true },
];

export const demoTestOrders: TestOrder[] = [
  { id: 'TO-101', patientName: 'Eleanor Vance', testType: 'CBC + Diff', priority: 'stat', sampleCollected: true, eta: '45 min' },
  { id: 'TO-102', patientName: 'Peter Parker', testType: 'X-Ray Chest', priority: 'urgent', sampleCollected: false, eta: '2 hrs' },
  { id: 'TO-103', patientName: 'Sarah Connor', testType: 'Lipid Panel', priority: 'routine', sampleCollected: true, eta: '4 hrs' },
];
