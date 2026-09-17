export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low';
export type NotificationStatus = 'unread' | 'read' | 'acknowledged' | 'completed' | 'expired';

export type NotificationCategory =
  | 'critical'
  | 'medication'
  | 'doctor'
  | 'vitals'
  | 'patient'
  | 'tasks'
  | 'system';

export interface NurseNotification {
  id: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  status: NotificationStatus;
  title: string;
  description: string;
  timestamp: string;
  relativeTime: string;
  patient?: {
    name: string;
    id: string;
    photo: string;
    room: string;
  };
  medication?: {
    name: string;
    dosage: string;
    route: string;
    scheduledTime: string;
    remainingMinutes: number;
  };
  actions: NotificationAction[];
}

export interface NotificationAction {
  label: string;
  variant: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: string;
}

const avatarUrl = (seed: string) =>
  `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(seed)}&backgroundColor=1e293b&textColor=94a3b8&fontSize=42`;

export const nurseNotifications: NurseNotification[] = [
  // ── Critical Alerts ──────────────────────────────
  {
    id: 'NN-001',
    category: 'critical',
    priority: 'critical',
    status: 'unread',
    title: 'Oxygen Level Critically Low',
    description: 'SpO₂ dropped to 82%. Immediate intervention required. Patient showing signs of cyanosis.',
    timestamp: '2026-07-27T12:34:00',
    relativeTime: '2 min ago',
    patient: { name: 'John Smith', id: 'PAT-2045', photo: avatarUrl('John Smith'), room: 'ICU - Bed 04' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-002',
    category: 'critical',
    priority: 'critical',
    status: 'unread',
    title: 'Cardiac Arrest Alert',
    description: 'Flatline detected on ECG monitor. Code Blue initiated automatically. Crash cart dispatched.',
    timestamp: '2026-07-27T12:30:00',
    relativeTime: '6 min ago',
    patient: { name: 'Eleanor Vance', id: 'PAT-1892', photo: avatarUrl('Eleanor Vance'), room: 'ICU - Bed 02' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-003',
    category: 'critical',
    priority: 'critical',
    status: 'unread',
    title: 'High Heart Rate Detected',
    description: 'Heart rate spiked to 165 bpm (tachycardia). Sustained for 3 minutes. Possible arrhythmia.',
    timestamp: '2026-07-27T12:25:00',
    relativeTime: '11 min ago',
    patient: { name: 'Robert Chen', id: 'PAT-2101', photo: avatarUrl('Robert Chen'), room: 'Ward 3 - Bed 12' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-004',
    category: 'critical',
    priority: 'critical',
    status: 'acknowledged',
    title: 'Patient Fall Detected',
    description: 'Motion sensor triggered fall alert. Patient found on floor near bathroom. Awaiting assessment.',
    timestamp: '2026-07-27T12:10:00',
    relativeTime: '26 min ago',
    patient: { name: 'Margaret Wilson', id: 'PAT-1756', photo: avatarUrl('Margaret Wilson'), room: 'Ward 2 - Bed 08' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Mark Completed', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-005',
    category: 'critical',
    priority: 'high',
    status: 'unread',
    title: 'Low Blood Pressure Warning',
    description: 'BP reading 78/45 mmHg. Hypotension detected. IV fluids may be required.',
    timestamp: '2026-07-27T11:55:00',
    relativeTime: '41 min ago',
    patient: { name: 'David Park', id: 'PAT-2203', photo: avatarUrl('David Park'), room: 'ICU - Bed 06' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-006',
    category: 'critical',
    priority: 'high',
    status: 'unread',
    title: 'Emergency Button Pressed',
    description: 'Patient pressed bedside emergency call button. Requesting immediate nurse assistance.',
    timestamp: '2026-07-27T11:48:00',
    relativeTime: '48 min ago',
    patient: { name: 'Sarah Connor', id: 'PAT-1934', photo: avatarUrl('Sarah Connor'), room: 'Ward 1 - Bed 03' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
    ],
  },

  // ── Medication Reminders ─────────────────────────
  {
    id: 'NN-007',
    category: 'medication',
    priority: 'high',
    status: 'unread',
    title: 'Insulin Injection Due',
    description: 'Sliding scale insulin injection scheduled. Pre-meal blood glucose check required before administration.',
    timestamp: '2026-07-27T12:30:00',
    relativeTime: '6 min ago',
    patient: { name: 'James Rodriguez', id: 'PAT-2067', photo: avatarUrl('James Rodriguez'), room: 'Ward 4 - Bed 15' },
    medication: { name: 'Insulin Lispro', dosage: '8 units', route: 'Subcutaneous', scheduledTime: '12:30 PM', remainingMinutes: 0 },
    actions: [
      { label: 'Administer', variant: 'primary' },
      { label: 'Snooze 15m', variant: 'secondary' },
      { label: 'Skip', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-008',
    category: 'medication',
    priority: 'medium',
    status: 'unread',
    title: 'Antibiotics Due',
    description: 'IV Ceftriaxone scheduled for administration. Verify allergy status before proceeding.',
    timestamp: '2026-07-27T12:20:00',
    relativeTime: '16 min ago',
    patient: { name: 'Lisa Thompson', id: 'PAT-1823', photo: avatarUrl('Lisa Thompson'), room: 'Ward 2 - Bed 05' },
    medication: { name: 'Ceftriaxone', dosage: '1g', route: 'IV Infusion', scheduledTime: '12:30 PM', remainingMinutes: 10 },
    actions: [
      { label: 'Administer', variant: 'primary' },
      { label: 'Snooze 15m', variant: 'secondary' },
      { label: 'Skip', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-009',
    category: 'medication',
    priority: 'medium',
    status: 'unread',
    title: 'Pain Medication Overdue',
    description: 'Morphine PCA dose was scheduled 20 minutes ago. Patient reported pain level 7/10.',
    timestamp: '2026-07-27T12:10:00',
    relativeTime: '26 min ago',
    patient: { name: 'Arthur Dent', id: 'PAT-1645', photo: avatarUrl('Arthur Dent'), room: 'Ward 3 - Bed 09' },
    medication: { name: 'Morphine Sulfate', dosage: '4mg', route: 'IV Push', scheduledTime: '12:00 PM', remainingMinutes: -20 },
    actions: [
      { label: 'Administer', variant: 'primary' },
      { label: 'View Medication', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-010',
    category: 'medication',
    priority: 'low',
    status: 'unread',
    title: 'Vitamin D Supplement Due',
    description: 'Daily Vitamin D3 supplement scheduled with lunch meal tray.',
    timestamp: '2026-07-27T12:00:00',
    relativeTime: '36 min ago',
    patient: { name: 'Priya Sharma', id: 'PAT-2145', photo: avatarUrl('Priya Sharma'), room: 'Ward 1 - Bed 11' },
    medication: { name: 'Cholecalciferol', dosage: '2000 IU', route: 'Oral', scheduledTime: '12:00 PM', remainingMinutes: -30 },
    actions: [
      { label: 'Administer', variant: 'primary' },
      { label: 'Skip', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-011',
    category: 'medication',
    priority: 'high',
    status: 'completed',
    title: 'IV Fluid Change Required',
    description: 'Normal Saline 0.9% bag nearly empty. New bag needs to be hung within 15 minutes.',
    timestamp: '2026-07-27T11:30:00',
    relativeTime: '1 hr ago',
    patient: { name: 'Eleanor Vance', id: 'PAT-1892', photo: avatarUrl('Eleanor Vance'), room: 'ICU - Bed 02' },
    medication: { name: 'Normal Saline 0.9%', dosage: '1000mL', route: 'IV Drip', scheduledTime: '11:30 AM', remainingMinutes: -60 },
    actions: [
      { label: 'View Medication', variant: 'secondary' },
    ],
  },

  // ── Doctor Instructions ──────────────────────────
  {
    id: 'NN-012',
    category: 'doctor',
    priority: 'high',
    status: 'unread',
    title: 'New Doctor Order: Prepare for Surgery',
    description: 'Dr. Alexander Ross ordered NPO status and pre-op prep for appendectomy. Surgery at 3:00 PM.',
    timestamp: '2026-07-27T12:15:00',
    relativeTime: '21 min ago',
    patient: { name: 'Michael Brown', id: 'PAT-2089', photo: avatarUrl('Michael Brown'), room: 'Pre-Op - Bed 01' },
    actions: [
      { label: 'Accept', variant: 'primary' },
      { label: 'View Details', variant: 'secondary' },
      { label: 'Reply', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-013',
    category: 'doctor',
    priority: 'medium',
    status: 'unread',
    title: 'Update Medication: Increase Dosage',
    description: 'Dr. Patel increased Metoprolol from 25mg to 50mg BID. Update MAR and verify next dose.',
    timestamp: '2026-07-27T11:50:00',
    relativeTime: '46 min ago',
    patient: { name: 'Robert Chen', id: 'PAT-2101', photo: avatarUrl('Robert Chen'), room: 'Ward 3 - Bed 12' },
    actions: [
      { label: 'Accept', variant: 'primary' },
      { label: 'View Details', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-014',
    category: 'doctor',
    priority: 'medium',
    status: 'unread',
    title: 'Order Lab Test: CBC + CMP',
    description: 'Dr. Kim ordered stat CBC and Comprehensive Metabolic Panel. Draw blood within the hour.',
    timestamp: '2026-07-27T11:40:00',
    relativeTime: '56 min ago',
    patient: { name: 'Lisa Thompson', id: 'PAT-1823', photo: avatarUrl('Lisa Thompson'), room: 'Ward 2 - Bed 05' },
    actions: [
      { label: 'Accept', variant: 'primary' },
      { label: 'View Details', variant: 'secondary' },
      { label: 'Mark Completed', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-015',
    category: 'doctor',
    priority: 'low',
    status: 'read',
    title: 'Consult Specialist: Cardiology',
    description: 'Dr. Ross requested cardiology consult for persistent arrhythmia. Contact Dr. Gupta.',
    timestamp: '2026-07-27T11:00:00',
    relativeTime: '1 hr 36 min ago',
    patient: { name: 'David Park', id: 'PAT-2203', photo: avatarUrl('David Park'), room: 'ICU - Bed 06' },
    actions: [
      { label: 'View Details', variant: 'secondary' },
      { label: 'Mark Completed', variant: 'ghost' },
    ],
  },

  // ── Vitals ───────────────────────────────────────
  {
    id: 'NN-016',
    category: 'vitals',
    priority: 'high',
    status: 'unread',
    title: 'High Temperature Alert',
    description: 'Temperature recorded at 103.2°F (39.6°C). Fever persisting for 4 hours. Antipyretics may be needed.',
    timestamp: '2026-07-27T12:22:00',
    relativeTime: '14 min ago',
    patient: { name: 'Wanda Maximoff', id: 'PAT-1978', photo: avatarUrl('Wanda Maximoff'), room: 'Ward 5 - Bed 02' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-017',
    category: 'vitals',
    priority: 'medium',
    status: 'unread',
    title: 'Respiratory Rate Elevated',
    description: 'Respiratory rate 28 breaths/min. Above normal range. Monitor closely for distress signs.',
    timestamp: '2026-07-27T11:45:00',
    relativeTime: '51 min ago',
    patient: { name: 'Arthur Dent', id: 'PAT-1645', photo: avatarUrl('Arthur Dent'), room: 'Ward 3 - Bed 09' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'secondary' },
    ],
  },

  // ── Patient Updates ──────────────────────────────
  {
    id: 'NN-018',
    category: 'patient',
    priority: 'low',
    status: 'unread',
    title: 'Lab Report Ready',
    description: 'Complete Blood Count results available. All values within normal range.',
    timestamp: '2026-07-27T11:35:00',
    relativeTime: '1 hr 1 min ago',
    patient: { name: 'Priya Sharma', id: 'PAT-2145', photo: avatarUrl('Priya Sharma'), room: 'Ward 1 - Bed 11' },
    actions: [
      { label: 'Open Record', variant: 'primary' },
      { label: 'View Timeline', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-019',
    category: 'patient',
    priority: 'low',
    status: 'read',
    title: 'Patient Discharged',
    description: 'Bruce Wayne has been discharged. Final paperwork completed. Bed now available for cleaning.',
    timestamp: '2026-07-27T11:00:00',
    relativeTime: '1 hr 36 min ago',
    patient: { name: 'Bruce Wayne', id: 'PAT-1567', photo: avatarUrl('Bruce Wayne'), room: 'Ward 4 - Bed 07' },
    actions: [
      { label: 'Open Record', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-020',
    category: 'patient',
    priority: 'medium',
    status: 'unread',
    title: 'Patient Transferred to ICU',
    description: 'Maria Garcia transferred from Ward 2 to ICU Bed 05 due to deteriorating respiratory status.',
    timestamp: '2026-07-27T10:45:00',
    relativeTime: '1 hr 51 min ago',
    patient: { name: 'Maria Garcia', id: 'PAT-2034', photo: avatarUrl('Maria Garcia'), room: 'ICU - Bed 05' },
    actions: [
      { label: 'Open Record', variant: 'primary' },
      { label: 'View Timeline', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-021',
    category: 'patient',
    priority: 'low',
    status: 'completed',
    title: 'Observation Completed',
    description: '24-hour post-surgery observation period completed. Vitals stable throughout.',
    timestamp: '2026-07-27T10:00:00',
    relativeTime: '2 hr 36 min ago',
    patient: { name: 'Kevin Hart', id: 'PAT-1890', photo: avatarUrl('Kevin Hart'), room: 'Ward 3 - Bed 14' },
    actions: [
      { label: 'Open Record', variant: 'secondary' },
    ],
  },

  // ── Tasks ────────────────────────────────────────
  {
    id: 'NN-022',
    category: 'tasks',
    priority: 'medium',
    status: 'unread',
    title: 'Wound Dressing Change',
    description: 'Scheduled wound dressing change for post-operative incision site. Assess for signs of infection.',
    timestamp: '2026-07-27T12:00:00',
    relativeTime: '36 min ago',
    patient: { name: 'Kevin Hart', id: 'PAT-1890', photo: avatarUrl('Kevin Hart'), room: 'Ward 3 - Bed 14' },
    actions: [
      { label: 'Start Task', variant: 'primary' },
      { label: 'View Details', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-023',
    category: 'tasks',
    priority: 'low',
    status: 'unread',
    title: 'Patient Education Session',
    description: 'Diabetic education session scheduled. Cover insulin self-administration and dietary guidelines.',
    timestamp: '2026-07-27T11:15:00',
    relativeTime: '1 hr 21 min ago',
    patient: { name: 'James Rodriguez', id: 'PAT-2067', photo: avatarUrl('James Rodriguez'), room: 'Ward 4 - Bed 15' },
    actions: [
      { label: 'Start Task', variant: 'primary' },
      { label: 'Reschedule', variant: 'ghost' },
    ],
  },

  // ── System Notifications ─────────────────────────
  {
    id: 'NN-024',
    category: 'system',
    priority: 'low',
    status: 'read',
    title: 'Shift Started',
    description: 'Your morning shift (7:00 AM - 3:00 PM) has started. 14 patients assigned to your care.',
    timestamp: '2026-07-27T07:00:00',
    relativeTime: '5 hr 36 min ago',
    actions: [
      { label: 'View Schedule', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-025',
    category: 'system',
    priority: 'medium',
    status: 'unread',
    title: 'Shift Ending in 30 Minutes',
    description: 'Prepare handover notes. 3 pending tasks need to be transferred or completed.',
    timestamp: '2026-07-27T12:30:00',
    relativeTime: '6 min ago',
    actions: [
      { label: 'View Handover', variant: 'primary' },
      { label: 'View Tasks', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-026',
    category: 'system',
    priority: 'low',
    status: 'read',
    title: 'Network Restored',
    description: 'Hospital WiFi connection restored after brief outage. All monitoring systems back online.',
    timestamp: '2026-07-27T09:15:00',
    relativeTime: '3 hr 21 min ago',
    actions: [
      { label: 'Dismiss', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-027',
    category: 'system',
    priority: 'low',
    status: 'read',
    title: 'Software Update Available',
    description: 'NexaCare 360 v3.2.1 available. Includes improved vital sign charting and bug fixes.',
    timestamp: '2026-07-27T08:00:00',
    relativeTime: '4 hr 36 min ago',
    actions: [
      { label: 'View Details', variant: 'secondary' },
      { label: 'Dismiss', variant: 'ghost' },
    ],
  },
  {
    id: 'NN-028',
    category: 'critical',
    priority: 'high',
    status: 'unread',
    title: 'Respiratory Failure Warning',
    description: 'Ventilator alarm triggered. Tidal volume dropping below threshold. Immediate assessment needed.',
    timestamp: '2026-07-27T12:32:00',
    relativeTime: '4 min ago',
    patient: { name: 'Maria Garcia', id: 'PAT-2034', photo: avatarUrl('Maria Garcia'), room: 'ICU - Bed 05' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
  {
    id: 'NN-029',
    category: 'critical',
    priority: 'critical',
    status: 'unread',
    title: 'Critical ECG Changes',
    description: 'ST-segment elevation detected on continuous monitoring. Possible acute MI. Cardiology alerted.',
    timestamp: '2026-07-27T12:28:00',
    relativeTime: '8 min ago',
    patient: { name: 'David Park', id: 'PAT-2203', photo: avatarUrl('David Park'), room: 'ICU - Bed 06' },
    actions: [
      { label: 'View Patient', variant: 'primary' },
      { label: 'Acknowledge', variant: 'danger' },
      { label: 'Call Doctor', variant: 'secondary' },
    ],
  },
];

export const CATEGORY_CONFIG: Record<NotificationCategory, { label: string; color: string; bg: string; border: string; icon: string }> = {
  critical: { label: 'Critical Alerts', color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30', icon: 'Siren' },
  medication: { label: 'Medication', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: 'Pill' },
  doctor: { label: 'Doctor Orders', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30', icon: 'Stethoscope' },
  vitals: { label: 'Vitals', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30', icon: 'HeartPulse' },
  patient: { label: 'Patient Updates', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', icon: 'User' },
  tasks: { label: 'Tasks', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', icon: 'ClipboardList' },
  system: { label: 'System', color: 'text-neutral-400', bg: 'bg-neutral-500/10', border: 'border-neutral-500/30', icon: 'Server' },
};

export const PRIORITY_CONFIG: Record<NotificationPriority, { label: string; color: string; bg: string; dot: string }> = {
  critical: { label: 'Critical', color: 'text-rose-300', bg: 'bg-rose-500/20 border-rose-500/40', dot: 'bg-rose-500' },
  high: { label: 'High', color: 'text-orange-300', bg: 'bg-orange-500/20 border-orange-500/40', dot: 'bg-orange-500' },
  medium: { label: 'Medium', color: 'text-amber-300', bg: 'bg-amber-500/20 border-amber-500/40', dot: 'bg-amber-500' },
  low: { label: 'Low', color: 'text-neutral-400', bg: 'bg-neutral-500/20 border-neutral-500/40', dot: 'bg-neutral-500' },
};

export const STATUS_CONFIG: Record<NotificationStatus, { label: string; color: string }> = {
  unread: { label: 'Unread', color: 'text-blue-400' },
  read: { label: 'Read', color: 'text-neutral-400' },
  acknowledged: { label: 'Acknowledged', color: 'text-amber-400' },
  completed: { label: 'Completed', color: 'text-emerald-400' },
  expired: { label: 'Expired', color: 'text-neutral-500' },
};
