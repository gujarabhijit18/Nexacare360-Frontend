export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'emergency' | 'warning' | 'info' | 'success';
  category: 'clinical' | 'system' | 'billing' | 'inventory' | 'lab';
  read: boolean;
  roleScope?: string[];
}

export const demoNotifications: SystemNotification[] = [
  {
    id: 'NTF-001',
    title: 'CRITICAL ALERT: ICU Room B3 Vitals Drop',
    message: 'Patient Eleanor Vance heart rate exceeded 130 bpm. Blood pressure elevated.',
    time: '2 mins ago',
    type: 'emergency',
    category: 'clinical',
    read: false,
    roleScope: ['doctor', 'nurse', 'admin']
  },
  {
    id: 'NTF-002',
    title: 'Critical Lab Results Ready',
    message: 'Chemistry panel for Arthur Dent is completed with critical electrolyte status.',
    time: '15 mins ago',
    type: 'warning',
    category: 'lab',
    read: false,
    roleScope: ['doctor', 'lab']
  },
  {
    id: 'NTF-003',
    title: 'Out of Stock: N95 Respirator Masks',
    message: 'Safety storage reports 0 units left for N95 masks. Automated reorder triggered.',
    time: '45 mins ago',
    type: 'warning',
    category: 'inventory',
    read: false,
    roleScope: ['admin', 'pharmacy']
  },
  {
    id: 'NTF-004',
    title: 'New Patient Registered',
    message: 'Reception registered Peter Parker as Outpatient for Dr. Alexander Ross.',
    time: '1 hour ago',
    type: 'info',
    category: 'clinical',
    read: true,
    roleScope: ['admin', 'doctor', 'reception']
  },
  {
    id: 'NTF-005',
    title: 'Insurance Claim Approved',
    message: 'Claim CLM-7890 for Eleanor Vance was approved for $1,450.00 by Blue Cross.',
    time: '2 hours ago',
    type: 'success',
    category: 'billing',
    read: true,
    roleScope: ['accountant', 'admin']
  },
  {
    id: 'NTF-006',
    title: 'System Backup Completed',
    message: 'Automated server state backup saved successfully to NexaCloud Server NY-3.',
    time: '4 hours ago',
    type: 'success',
    category: 'system',
    read: true,
    roleScope: ['admin']
  },
  {
    id: 'NTF-007',
    title: 'High Temperature Warning: Pharmacy Refrigerator 2',
    message: 'Refrigerated medicine storage sensor reports 8.2°C (exceeds 8°C max limit).',
    time: '5 hours ago',
    type: 'emergency',
    category: 'inventory',
    read: false,
    roleScope: ['admin', 'pharmacy']
  }
];

export const labTestsMock = [
  { id: 'LAB-501', patientName: 'Eleanor Vance', testType: 'Troponin I (Cardiac)', status: 'Urgent', room: 'ICU-B3', progress: 40, statusText: 'In Progress' },
  { id: 'LAB-502', patientName: 'Arthur Dent', testType: 'Comprehensive Metabolic Panel', status: 'Routine', room: 'Ward-204', progress: 100, statusText: 'Completed' },
  { id: 'LAB-503', patientName: 'Sarah Connor', testType: 'Complete Blood Count', status: 'Routine', room: 'Ward-210', progress: 95, statusText: 'Pending Verification' },
  { id: 'LAB-504', patientName: 'Wanda Maximoff', testType: 'Toxicology Screen', status: 'Urgent', room: 'Outpatient', progress: 15, statusText: 'Sample Received' },
  { id: 'LAB-505', patientName: 'Bruce Wayne', testType: 'MRI Lumbar Spine', status: 'Routine', room: 'Outpatient', progress: 100, statusText: 'Completed' }
];
