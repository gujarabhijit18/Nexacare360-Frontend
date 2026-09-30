import type {
  CallbackTicket,
  VoiceAnalyticsData,
  VoiceConfiguration,
  VoiceDocument,
  VoiceFaq,
  VoicePolicy,
  VoiceAiOverviewStats,
} from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const VOICE_PROFILES = [
  'Professional Female',
  'Warm Healthcare Assistant',
  'Professional Male',
] as const;

export const VOICE_LANGUAGES = [
  'English',
  'Hindi',
  'Marathi',
  'English + Hindi',
  'English + Marathi',
] as const;

export const FAQ_CATEGORIES = [
  'Visiting Hours',
  'Appointments',
  'Emergency',
  'Pharmacy',
  'Insurance',
  'General',
] as const;

export const POLICY_CATEGORIES = [
  'Appointment',
  'Cancellation',
  'Emergency',
  'Billing',
  'Pharmacy',
  'Privacy',
  'Visiting Hours',
  'Insurance',
] as const;

export const DOCUMENT_SOURCES = [
  'Hospital Admin',
  'Reception Desk',
  'Clinical Ops',
  'Pharmacy',
  'Billing',
] as const;

export const initialVoiceConfiguration: VoiceConfiguration = {
  provider: 'Exotel',
  voiceGender: 'Female',
  voiceProfile: 'Warm Healthcare Assistant',
  defaultLanguage: 'English + Hindi',
  receptionNumber: '+91 98765 43210',
  retryCount: 2,
  fromNumber: '+91 22 4000 1200',
  inboundDid: '+91 22 4000 1201',
  exotelSid: 'nexacare_exotel_sid_demo',
  exotelApiKey: 'nxc_api_key_demo_masked',
  exotelToken: 'nxc_token_demo_masked',
  exotelSubdomain: 'nexacare1',
  aiStatus: 'Active',
};

export const initialOverviewStats: VoiceAiOverviewStats = {
  aiStatus: 'Active',
  provider: 'Exotel',
  defaultLanguage: 'English + Hindi',
  receptionNumber: '+91 98765 43210',
  todaysCalls: 248,
  successRate: 91.8,
};

export const initialFaqs: VoiceFaq[] = [
  {
    id: 'faq-1',
    question: 'What are your hospital visiting hours?',
    answer:
      'General ward visiting hours are 10:00 AM–12:00 PM and 4:00 PM–7:00 PM. ICU visits are limited to 15 minutes with prior nurse approval.',
    language: 'English',
    category: 'Visiting Hours',
    tags: ['visiting', 'icu', 'wards'],
    active: true,
    updatedAt: '2026-08-08T09:30:00',
  },
  {
    id: 'faq-2',
    question: 'How can I book an appointment?',
    answer:
      'You can book through our reception number, the NexaCare patient app, or by asking the Voice AI assistant to schedule with your preferred doctor and department.',
    language: 'English',
    category: 'Appointments',
    tags: ['booking', 'doctor', 'schedule'],
    active: true,
    updatedAt: '2026-08-09T11:15:00',
  },
  {
    id: 'faq-3',
    question: 'Where is the emergency department?',
    answer:
      'The Emergency Department is on the ground floor near Gate A. Ambulances should use the red emergency bay. Call 102 for emergency ambulance support.',
    language: 'English',
    category: 'Emergency',
    tags: ['emergency', 'location', 'ambulance'],
    active: true,
    updatedAt: '2026-08-07T16:40:00',
  },
  {
    id: 'faq-4',
    question: 'How can I contact the pharmacy?',
    answer:
      'The hospital pharmacy is open 24/7 near the outpatient lobby. You can also ask Voice AI to transfer you to the pharmacy desk.',
    language: 'Hindi',
    category: 'Pharmacy',
    tags: ['pharmacy', 'medicines'],
    active: true,
    updatedAt: '2026-08-06T14:05:00',
  },
  {
    id: 'faq-5',
    question: 'Do you accept health insurance?',
    answer:
      'Yes. We accept major cashless insurers. Please carry your policy card and government ID. Pre-authorization typically takes 30–90 minutes.',
    language: 'English',
    category: 'Insurance',
    tags: ['insurance', 'cashless', 'billing'],
    active: true,
    updatedAt: '2026-08-05T10:20:00',
  },
  {
    id: 'faq-6',
    question: 'How can I cancel my appointment?',
    answer:
      'Cancel at least 2 hours before the scheduled time via Voice AI, the patient app, or reception. Late cancellations may affect priority booking.',
    language: 'Marathi',
    category: 'Appointments',
    tags: ['cancel', 'appointment'],
    active: false,
    updatedAt: '2026-08-04T18:55:00',
  },
];

export const seedFaqs: VoiceFaq[] = [
  {
    id: 'faq-seed-1',
    question: 'What documents are required for admission?',
    answer:
      'Bring a government photo ID, referral letter if available, insurance card, and previous medical reports. A family contact number is mandatory.',
    language: 'English',
    category: 'General',
    tags: ['admission', 'documents'],
    active: true,
    updatedAt: '2026-08-10T08:00:00',
  },
  {
    id: 'faq-seed-2',
    question: 'Is parking available for patients?',
    answer:
      'Yes. Basement parking is available for patients and visitors. Valet support is offered near Gate B during OPD hours.',
    language: 'English',
    category: 'General',
    tags: ['parking', 'visitors'],
    active: true,
    updatedAt: '2026-08-10T08:00:00',
  },
];

export const initialPolicies: VoicePolicy[] = [
  {
    id: 'pol-1',
    title: 'Appointment Booking Policy',
    category: 'Appointment',
    language: 'English',
    body:
      'Patients may book appointments up to 30 days in advance. Same-day slots are released at 7:00 AM. Voice AI confirms name, phone, department, and preferred time before locking a slot.',
    active: true,
    updatedAt: '2026-08-08T12:00:00',
  },
  {
    id: 'pol-2',
    title: 'Cancellation & Reschedule Policy',
    category: 'Cancellation',
    language: 'English',
    body:
      'Cancellations must be requested at least 2 hours before the visit. Patients may reschedule once without penalty. Repeated no-shows may require receptionist confirmation for future bookings.',
    active: true,
    updatedAt: '2026-08-07T09:45:00',
  },
  {
    id: 'pol-3',
    title: 'Emergency Triage Policy',
    category: 'Emergency',
    language: 'English',
    body:
      'Calls indicating chest pain, breathing difficulty, stroke symptoms, trauma, or labor pain are escalated immediately to the Emergency desk. Voice AI never delays emergency routing for FAQ answers.',
    active: true,
    updatedAt: '2026-08-09T15:10:00',
  },
  {
    id: 'pol-4',
    title: 'Billing Inquiry Policy',
    category: 'Billing',
    language: 'Hindi',
    body:
      'Voice AI may share estimated OPD consultation ranges and payment modes. Exact invoices, refunds, and package approvals are handled only by Billing staff after identity verification.',
    active: true,
    updatedAt: '2026-08-06T11:25:00',
  },
  {
    id: 'pol-5',
    title: 'Patient Privacy Policy',
    category: 'Privacy',
    language: 'English',
    body:
      'Voice AI does not disclose diagnosis details, lab results, or inpatient location without verified patient identifiers. Sensitive health information is never read aloud to unverified callers.',
    active: true,
    updatedAt: '2026-08-03T17:30:00',
  },
  {
    id: 'pol-6',
    title: 'Visiting Hours Policy',
    category: 'Visiting Hours',
    language: 'Marathi',
    body:
      'Only two visitors are allowed per patient during visiting windows. Children under 12 are restricted from ICU and isolation wards unless approved by the treating doctor.',
    active: false,
    updatedAt: '2026-08-02T13:00:00',
  },
];

export const initialDocuments: VoiceDocument[] = [
  {
    id: 'doc-1',
    title: 'Hospital General Information',
    description: 'Overview of departments, timings, and contact channels for Voice AI answers.',
    content:
      'NexaCare Multispecialty Hospital operates 24/7 emergency care with specialty OPDs from Monday to Saturday. Key departments include Cardiology, Orthopedics, Pediatrics, Obstetrics, and Internal Medicine. Reception: +91 98765 43210.',
    source: 'Hospital Admin',
    language: 'English',
    category: 'General',
    active: true,
    updatedAt: '2026-08-09T10:00:00',
  },
  {
    id: 'doc-2',
    title: 'Emergency Department Guidelines',
    description: 'Triage scripts and location guidance for urgent callers.',
    content:
      'Direct urgent cases to Gate A Emergency Bay. Share that a triage nurse will assess severity on arrival. For ambulance, advise dialing 102 and inform hospital of ETA when possible.',
    source: 'Clinical Ops',
    language: 'English',
    category: 'Emergency',
    active: true,
    updatedAt: '2026-08-08T14:20:00',
  },
  {
    id: 'doc-3',
    title: 'Appointment Booking Guide',
    description: 'Step-by-step booking flow used by the AI assistant.',
    content:
      'Collect patient name, phone, preferred doctor or specialty, preferred date, and language. Confirm slot availability, then summarize booking details and offer SMS confirmation.',
    source: 'Reception Desk',
    language: 'English',
    category: 'Appointments',
    active: true,
    updatedAt: '2026-08-07T09:10:00',
  },
  {
    id: 'doc-4',
    title: 'Insurance Policy Guide',
    description: 'Cashless process and documents required at admission.',
    content:
      'Accepted insurers include major TPA partners. Patients should present policy card, employee ID if corporate, and government ID. Cashless desk opens at 8:00 AM daily.',
    source: 'Billing',
    language: 'Hindi',
    category: 'Insurance',
    active: true,
    updatedAt: '2026-08-06T16:45:00',
  },
  {
    id: 'doc-5',
    title: 'Pharmacy Information',
    description: 'Pharmacy hours, refill process, and prescription rules.',
    content:
      'In-house pharmacy is open 24/7. Prescriptions must include doctor name and registration number. Controlled medicines require original prescription and ID verification.',
    source: 'Pharmacy',
    language: 'English',
    category: 'Pharmacy',
    active: true,
    updatedAt: '2026-08-05T12:35:00',
  },
  {
    id: 'doc-6',
    title: 'Visiting Hours Policy',
    description: 'Visitor limits and ICU guidance for callers.',
    content:
      'General wards: 10 AM–12 PM and 4 PM–7 PM. ICU: 15-minute slots with nursing approval. Isolation wards follow infection-control restrictions shared by the ward nurse.',
    source: 'Hospital Admin',
    language: 'Marathi',
    category: 'Visiting Hours',
    active: true,
    updatedAt: '2026-08-04T08:50:00',
  },
  {
    id: 'doc-7',
    title: 'Patient Registration Guide',
    description: 'First-visit registration checklist for Voice AI callbacks.',
    content:
      'New patients need full name, date of birth, phone, address, emergency contact, and ID proof. Create a temporary patient ID if registration cannot be completed on the call.',
    source: 'Reception Desk',
    language: 'English',
    category: 'General',
    active: false,
    updatedAt: '2026-08-01T19:00:00',
  },
];

export const analyticsByRange: Record<'today' | '7d' | '30d' | '90d', VoiceAnalyticsData> = {
  today: {
    kpis: [
      { id: 'total', label: 'Total Calls', value: '248', trend: '+8.4%', trendUp: true },
      { id: 'booking', label: 'Booking Success Rate', value: '91.8%', trend: '+2.1%', trendUp: true },
      { id: 'fallback', label: 'AI Fallback Rate', value: '4.6%', trend: '-0.8%', trendUp: false },
      { id: 'duration', label: 'Average Call Duration', value: '03:42', hint: 'Today' },
      { id: 'completed', label: 'Completed Calls', value: '228', hint: 'Today' },
      { id: 'failed', label: 'Failed Calls', value: '20', hint: 'Today' },
    ],
    callsOverTime: [
      { day: '08:00', calls: 18, completed: 16 },
      { day: '10:00', calls: 42, completed: 39 },
      { day: '12:00', calls: 55, completed: 50 },
      { day: '14:00', calls: 48, completed: 44 },
      { day: '16:00', calls: 52, completed: 48 },
      { day: '18:00', calls: 33, completed: 31 },
    ],
    bookingConversion: [
      { day: 'Morning', bookings: 62, attempts: 70 },
      { day: 'Afternoon', bookings: 78, attempts: 88 },
      { day: 'Evening', bookings: 41, attempts: 48 },
    ],
    languageDistribution: [
      { name: 'English', value: 52, color: '#6366f1' },
      { name: 'Hindi', value: 28, color: '#06b6d4' },
      { name: 'Marathi', value: 15, color: '#10b981' },
      { name: 'Other', value: 5, color: '#94a3b8' },
    ],
    providerBreakdown: [
      { provider: 'Exotel', calls: 196, percentage: 79 },
      { provider: 'Twilio', calls: 52, percentage: 21 },
    ],
    callOutcomes: [
      { name: 'Completed', value: 228, color: '#10b981' },
      { name: 'Transferred', value: 12, color: '#6366f1' },
      { name: 'Fallback', value: 11, color: '#f59e0b' },
      { name: 'Failed', value: 20, color: '#f43f5e' },
    ],
  },
  '7d': {
    kpis: [
      { id: 'total', label: 'Total Calls', value: '1,642', trend: '+10.2%', trendUp: true },
      { id: 'booking', label: 'Booking Success Rate', value: '90.4%', trend: '+3.5%', trendUp: true },
      { id: 'fallback', label: 'AI Fallback Rate', value: '5.1%', trend: '-1.0%', trendUp: false },
      { id: 'duration', label: 'Average Call Duration', value: '03:38', hint: '7 days' },
      { id: 'completed', label: 'Completed Calls', value: '1,508', hint: '7 days' },
      { id: 'failed', label: 'Failed Calls', value: '134', hint: '7 days' },
    ],
    callsOverTime: [
      { day: 'Mon', calls: 210, completed: 192 },
      { day: 'Tue', calls: 238, completed: 220 },
      { day: 'Wed', calls: 251, completed: 231 },
      { day: 'Thu', calls: 244, completed: 225 },
      { day: 'Fri', calls: 268, completed: 246 },
      { day: 'Sat', calls: 231, completed: 214 },
      { day: 'Sun', calls: 200, completed: 180 },
    ],
    bookingConversion: [
      { day: 'Mon', bookings: 88, attempts: 102 },
      { day: 'Tue', bookings: 96, attempts: 110 },
      { day: 'Wed', bookings: 102, attempts: 118 },
      { day: 'Thu', bookings: 98, attempts: 112 },
      { day: 'Fri', bookings: 110, attempts: 124 },
      { day: 'Sat', bookings: 92, attempts: 108 },
      { day: 'Sun', bookings: 74, attempts: 90 },
    ],
    languageDistribution: [
      { name: 'English', value: 50, color: '#6366f1' },
      { name: 'Hindi', value: 30, color: '#06b6d4' },
      { name: 'Marathi', value: 14, color: '#10b981' },
      { name: 'Other', value: 6, color: '#94a3b8' },
    ],
    providerBreakdown: [
      { provider: 'Exotel', calls: 1280, percentage: 78 },
      { provider: 'Twilio', calls: 362, percentage: 22 },
    ],
    callOutcomes: [
      { name: 'Completed', value: 1508, color: '#10b981' },
      { name: 'Transferred', value: 84, color: '#6366f1' },
      { name: 'Fallback', value: 84, color: '#f59e0b' },
      { name: 'Failed', value: 134, color: '#f43f5e' },
    ],
  },
  '30d': {
    kpis: [
      { id: 'total', label: 'Total Calls', value: '8,426', trend: '+12.8%', trendUp: true },
      { id: 'booking', label: 'Booking Success Rate', value: '91.8%', trend: '+4.2%', trendUp: true },
      { id: 'fallback', label: 'AI Fallback Rate', value: '4.6%', trend: '-1.3%', trendUp: false },
      { id: 'duration', label: 'Average Call Duration', value: '03:42', hint: '30 days' },
      { id: 'completed', label: 'Completed Calls', value: '7,842', hint: '30 days' },
      { id: 'failed', label: 'Failed Calls', value: '584', hint: '30 days' },
    ],
    callsOverTime: [
      { day: 'Week 1', calls: 1980, completed: 1840 },
      { day: 'Week 2', calls: 2105, completed: 1960 },
      { day: 'Week 3', calls: 2210, completed: 2055 },
      { day: 'Week 4', calls: 2131, completed: 1987 },
    ],
    bookingConversion: [
      { day: 'Week 1', bookings: 720, attempts: 810 },
      { day: 'Week 2', bookings: 760, attempts: 845 },
      { day: 'Week 3', bookings: 802, attempts: 880 },
      { day: 'Week 4', bookings: 790, attempts: 860 },
    ],
    languageDistribution: [
      { name: 'English', value: 52, color: '#6366f1' },
      { name: 'Hindi', value: 28, color: '#06b6d4' },
      { name: 'Marathi', value: 15, color: '#10b981' },
      { name: 'Other', value: 5, color: '#94a3b8' },
    ],
    providerBreakdown: [
      { provider: 'Exotel', calls: 6650, percentage: 79 },
      { provider: 'Twilio', calls: 1776, percentage: 21 },
    ],
    callOutcomes: [
      { name: 'Completed', value: 7842, color: '#10b981' },
      { name: 'Transferred', value: 420, color: '#6366f1' },
      { name: 'Fallback', value: 388, color: '#f59e0b' },
      { name: 'Failed', value: 584, color: '#f43f5e' },
    ],
  },
  '90d': {
    kpis: [
      { id: 'total', label: 'Total Calls', value: '24,180', trend: '+9.6%', trendUp: true },
      { id: 'booking', label: 'Booking Success Rate', value: '90.1%', trend: '+3.0%', trendUp: true },
      { id: 'fallback', label: 'AI Fallback Rate', value: '5.4%', trend: '-0.6%', trendUp: false },
      { id: 'duration', label: 'Average Call Duration', value: '03:51', hint: '90 days' },
      { id: 'completed', label: 'Completed Calls', value: '22,210', hint: '90 days' },
      { id: 'failed', label: 'Failed Calls', value: '1,970', hint: '90 days' },
    ],
    callsOverTime: [
      { day: 'Jun', calls: 7420, completed: 6800 },
      { day: 'Jul', calls: 8120, completed: 7480 },
      { day: 'Aug', calls: 8640, completed: 7930 },
    ],
    bookingConversion: [
      { day: 'Jun', bookings: 2480, attempts: 2860 },
      { day: 'Jul', bookings: 2710, attempts: 3050 },
      { day: 'Aug', bookings: 2890, attempts: 3180 },
    ],
    languageDistribution: [
      { name: 'English', value: 49, color: '#6366f1' },
      { name: 'Hindi', value: 31, color: '#06b6d4' },
      { name: 'Marathi', value: 15, color: '#10b981' },
      { name: 'Other', value: 5, color: '#94a3b8' },
    ],
    providerBreakdown: [
      { provider: 'Exotel', calls: 18860, percentage: 78 },
      { provider: 'Twilio', calls: 5320, percentage: 22 },
    ],
    callOutcomes: [
      { name: 'Completed', value: 22210, color: '#10b981' },
      { name: 'Transferred', value: 1180, color: '#6366f1' },
      { name: 'Fallback', value: 1305, color: '#f59e0b' },
      { name: 'Failed', value: 1970, color: '#f43f5e' },
    ],
  },
};

export const initialCallbackTickets: CallbackTicket[] = [
  {
    id: 'CB-1024',
    patientId: 'PAT-8842',
    patientName: 'Ananya Sharma',
    phone: '+91 98200 11223',
    reason: 'Requested callback regarding appointment availability with Cardiology.',
    status: 'Pending',
    language: 'Marathi',
    createdAt: '2026-08-10T11:42:00',
    assignedTo: 'Reception Desk',
  },
  {
    id: 'CB-1023',
    patientId: 'PAT-7711',
    patientName: 'Rahul Mehta',
    phone: '+91 98111 33445',
    reason: 'Needs help rescheduling orthopedic follow-up after missed slot.',
    status: 'In Progress',
    language: 'Hindi',
    createdAt: '2026-08-10T10:15:00',
    assignedTo: 'Priya Nair',
  },
  {
    id: 'CB-1022',
    patientId: 'PAT-6502',
    patientName: 'Fatima Khan',
    phone: '+91 97655 22110',
    reason: 'Insurance pre-authorization status unclear before admission.',
    status: 'Pending',
    language: 'English',
    createdAt: '2026-08-10T09:05:00',
    assignedTo: 'Billing Desk',
  },
  {
    id: 'CB-1021',
    patientId: 'PAT-4490',
    patientName: 'Suresh Patil',
    phone: '+91 98989 55667',
    reason: 'Asked for pharmacy refill guidance for chronic medication.',
    status: 'Completed',
    language: 'Marathi',
    createdAt: '2026-08-09T17:40:00',
    assignedTo: 'Pharmacy Desk',
  },
  {
    id: 'CB-1020',
    patientId: 'PAT-3388',
    patientName: 'Neha Joshi',
    phone: '+91 99000 77889',
    reason: 'Could not complete Voice AI booking; requested human callback.',
    status: 'Failed',
    language: 'English',
    createdAt: '2026-08-09T15:22:00',
    assignedTo: 'Reception Desk',
  },
  {
    id: 'CB-1019',
    patientId: 'PAT-2201',
    patientName: 'Vikram Desai',
    phone: '+91 98765 00112',
    reason: 'Needs visiting hours clarification for ICU patient.',
    status: 'Completed',
    language: 'Hindi',
    createdAt: '2026-08-09T12:08:00',
    assignedTo: 'Ward Coordination',
  },
];
