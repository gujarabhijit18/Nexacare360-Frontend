import type { UserRole } from './roles';

export interface AIInsight {
  id: string;
  title: string;
  description: string;
  confidence: number;
  trend: 'up' | 'down' | 'stable';
  category: string;
}

export interface AIRecommendation {
  id: string;
  title: string;
  action: string;
  priority: 'high' | 'medium' | 'low';
}

export const chatCannedResponses = [
  { role: 'assistant' as const, text: 'Hello! I\'m NexaCare AI. How can I assist you today?' },
  { role: 'assistant' as const, text: 'Based on current data, ICU occupancy is predicted to reach 92% by Friday.' },
  { role: 'assistant' as const, text: 'I\'ve identified 3 patients requiring follow-up within 48 hours.' },
  { role: 'assistant' as const, text: 'Revenue forecast shows 8.2% growth for next month with 94% confidence.' },
];

export const insightTicker: string[] = [
  'AI predicts 12% queue reduction if 2 doctors shift to afternoon slots',
  'Bed occupancy forecast: 88% by end of week',
  '3 critical lab reports require immediate review',
  'Pharmacy stock alert: Metoprolol below reorder point',
  'Insurance claim auto-verification saved 4.2 hrs today',
];

export const roleInsights: Record<UserRole, AIInsight[]> = {
  admin: [
    { id: 'ai-1', title: 'Bed Occupancy Alert', description: 'ICU predicted at 92% capacity by Friday', confidence: 91, trend: 'up', category: 'operations' },
    { id: 'ai-2', title: 'Revenue Uptick', description: 'Outpatient billing +12.4% vs last week', confidence: 88, trend: 'up', category: 'finance' },
    { id: 'ai-3', title: 'Staff Optimization', description: 'Shift 2 nurses to ER for peak hours', confidence: 85, trend: 'stable', category: 'staffing' },
  ],
  doctor: [
    { id: 'ai-d1', title: 'Follow-up Needed', description: '3 patients due for post-op check within 48h', confidence: 92, trend: 'up', category: 'clinical' },
    { id: 'ai-d2', title: 'Diagnosis Assist', description: 'Eleanor Vance: consider cardiac enzyme panel', confidence: 87, trend: 'stable', category: 'clinical' },
  ],
  nurse: [
    { id: 'ai-n1', title: 'Critical Vitals', description: 'Patient P-1001 SpO2 trending down', confidence: 94, trend: 'down', category: 'vitals' },
    { id: 'ai-n2', title: 'Medication Due', description: '4 medications due in next 30 minutes', confidence: 99, trend: 'stable', category: 'meds' },
  ],
  reception: [
    { id: 'ai-r1', title: 'Queue Peak', description: 'Expected 45min wait at 12PM — add token lane', confidence: 89, trend: 'up', category: 'queue' },
    { id: 'ai-r2', title: 'No-show Risk', description: '2 appointments high no-show probability', confidence: 76, trend: 'down', category: 'appointments' },
  ],
  accountant: [
    { id: 'ai-a1', title: 'Revenue Forecast', description: 'June projected at $268K (+8.2%)', confidence: 94, trend: 'up', category: 'finance' },
    { id: 'ai-a2', title: 'Claim Pending', description: '5 insurance claims awaiting verification', confidence: 91, trend: 'stable', category: 'billing' },
  ],
  pharmacy: [
    { id: 'ai-p1', title: 'Demand Spike', description: 'Metoprolol demand +22% next week', confidence: 88, trend: 'up', category: 'inventory' },
    { id: 'ai-p2', title: 'Expiry Alert', description: '8 items expiring within 30 days', confidence: 100, trend: 'stable', category: 'inventory' },
  ],
  lab: [
    { id: 'ai-l1', title: 'Critical Results', description: '2 STAT results require physician review', confidence: 100, trend: 'up', category: 'critical' },
    { id: 'ai-l2', title: 'OCR Ready', description: '3 handwritten reports queued for digitization', confidence: 96, trend: 'stable', category: 'ocr' },
  ],
  housekeeping: [
    { id: 'ai-h1', title: 'Cleaning Queue', description: '2 discharged beds awaiting sanitization', confidence: 95, trend: 'up', category: 'sanitization' },
  ],
  radiology: [
    { id: 'ai-rad1', title: 'STAT Scans', description: '1 STAT CT Scan queued for acquisition', confidence: 98, trend: 'up', category: 'imaging' },
  ],
};

export const roleRecommendations: Record<UserRole, AIRecommendation[]> = {
  admin: [
    { id: 'rec-1', title: 'Open overflow ward', action: 'Prepare Ward C for 12 beds', priority: 'high' },
    { id: 'rec-2', title: 'Schedule extra OR slot', action: 'Block OR-3 Thursday 2PM', priority: 'medium' },
  ],
  doctor: [
    { id: 'rec-d1', title: 'Order cardiac panel', action: 'For Eleanor Vance — STAT', priority: 'high' },
    { id: 'rec-d2', title: 'Send follow-up', action: 'Auto SMS to 3 patients', priority: 'medium' },
  ],
  nurse: [
    { id: 'rec-n1', title: 'Vitals check ICU-B3', action: 'Immediate SpO2 reassessment', priority: 'high' },
  ],
  reception: [
    { id: 'rec-r1', title: 'Open express lane', action: 'Token counter B for walk-ins', priority: 'high' },
  ],
  accountant: [
    { id: 'rec-a1', title: 'Batch verify claims', action: 'Run AI verification on 5 pending', priority: 'medium' },
  ],
  pharmacy: [
    { id: 'rec-p1', title: 'Reorder Metoprolol', action: 'PO for 500 units suggested', priority: 'high' },
  ],
  lab: [
    { id: 'rec-l1', title: 'Notify cardiology', action: 'STAT troponin for Tony Stark', priority: 'high' },
  ],
  housekeeping: [
    { id: 'rec-hk1', title: 'Sanitize Bed-301A', action: 'Mark completed to release bed', priority: 'high' },
  ],
  radiology: [
    { id: 'rec-rad1', title: 'Verify Brain CT', action: 'Finalize impression for Dr. Carter', priority: 'high' },
  ],
};
