import {
  BedDouble,
  Heart,
  AlertTriangle,
  Users,
  Activity,
  Thermometer,
  Droplets,
  Wind,
  BellRing,
  CheckCircle,
  Monitor,
  Stethoscope,
  FileBarChart,
} from 'lucide-react';
import type { AIModuleKpi } from '@/components/ai/AIModulePageShell';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export type VitalStatus = 'normal' | 'warning' | 'critical';

export interface CMSDevice {
  id: string;
  name: string;
  type: 'heart_rate' | 'ecg' | 'spo2' | 'bp' | 'ventilator';
  serialNumber: string;
  connected: boolean;
}

export interface CMSPatientVitals {
  heartRate: number;
  systolicBp: number;
  diastolicBp: number;
  spo2: number;
  temperature: number;
  respiratoryRate: number;
  status: VitalStatus;
  source: 'machine' | 'manual';
  recordedAt: string;
}

export interface CMSPatient {
  id: string;
  name: string;
  age: number;
  gender: string;
  ward: string;
  bedNumber: string;
  admissionDate: string;
  primaryDoctor: string;
  monitoringMode: 'machine' | 'manual' | 'mixed';
  vitals: CMSPatientVitals;
  devices: CMSDevice[];
}

export interface CMSAlert {
  id: string;
  patientId: string;
  patientName: string;
  bedNumber: string;
  alertType:
    | 'Low SpO₂'
    | 'High Heart Rate'
    | 'Low Heart Rate'
    | 'High Blood Pressure'
    | 'Low Blood Pressure'
    | 'High Temperature'
    | 'Emergency';
  severity: 'warning' | 'critical';
  message: string;
  alertTime: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
}

export interface CMSVitalHistoryPoint {
  time: string;
  heartRate: number;
  systolicBp: number;
  diastolicBp: number;
  spo2: number;
  temperature: number;
  respiratoryRate: number;
}

export const icuDashboardKpis: AIModuleKpi[] = [
  { title: 'Total ICU Beds', value: 20, trend: 'ICU + Ventilator wards', icon: BedDouble, color: 'indigo' },
  { title: 'Occupied Beds', value: 16, trend: '80% utilization', icon: Users, color: 'amber' },
  { title: 'Available Beds', value: 4, trend: '2 reserved', icon: CheckCircle, color: 'emerald' },
  { title: 'Critical Patients', value: 3, trend: 'Requires immediate attention', icon: AlertTriangle, color: 'rose' },
  { title: 'Active Alerts', value: 5, trend: '2 unacknowledged', icon: BellRing, color: 'purple' },
];

export const cmsPatients: CMSPatient[] = [
  {
    id: 'P-1001',
    name: 'Eleanor Vance',
    age: 34,
    gender: 'Female',
    ward: 'ICU-A',
    bedNumber: 'ICU-A-03',
    admissionDate: '2026-06-08',
    primaryDoctor: 'Dr. Alexander Ross',
    monitoringMode: 'machine',
    vitals: {
      heartRate: 112,
      systolicBp: 148,
      diastolicBp: 92,
      spo2: 89,
      temperature: 38.4,
      respiratoryRate: 24,
      status: 'critical',
      source: 'machine',
      recordedAt: new Date().toISOString(),
    },
    devices: [
      { id: 'D-01', name: 'Heart Rate Monitor', type: 'heart_rate', serialNumber: 'HR-ICU-003', connected: true },
      { id: 'D-02', name: 'ECG Machine', type: 'ecg', serialNumber: 'ECG-ICU-003', connected: true },
      { id: 'D-03', name: 'Pulse Oximeter', type: 'spo2', serialNumber: 'SPO2-ICU-003', connected: true },
      { id: 'D-04', name: 'BP Machine', type: 'bp', serialNumber: 'BP-ICU-003', connected: true },
      { id: 'D-05', name: 'Ventilator', type: 'ventilator', serialNumber: 'VENT-ICU-003', connected: true },
    ],
  },
  {
    id: 'P-1002',
    name: 'Arthur Dent',
    age: 42,
    gender: 'Male',
    ward: 'ICU-B',
    bedNumber: 'ICU-B-01',
    admissionDate: '2026-06-09',
    primaryDoctor: 'Dr. Sarah Taylor',
    monitoringMode: 'machine',
    vitals: {
      heartRate: 88,
      systolicBp: 128,
      diastolicBp: 82,
      spo2: 96,
      temperature: 37.2,
      respiratoryRate: 18,
      status: 'normal',
      source: 'machine',
      recordedAt: new Date().toISOString(),
    },
    devices: [
      { id: 'D-06', name: 'Heart Rate Monitor', type: 'heart_rate', serialNumber: 'HR-ICU-011', connected: true },
      { id: 'D-07', name: 'Pulse Oximeter', type: 'spo2', serialNumber: 'SPO2-ICU-011', connected: true },
      { id: 'D-08', name: 'BP Machine', type: 'bp', serialNumber: 'BP-ICU-011', connected: true },
    ],
  },
  {
    id: 'P-1003',
    name: 'Rohit Sharma',
    age: 58,
    gender: 'Male',
    ward: 'General Ward',
    bedNumber: 'GW-102-B',
    admissionDate: '2026-06-10',
    primaryDoctor: 'Dr. Priya Nair',
    monitoringMode: 'manual',
    vitals: {
      heartRate: 76,
      systolicBp: 132,
      diastolicBp: 86,
      spo2: 97,
      temperature: 37.0,
      respiratoryRate: 16,
      status: 'normal',
      source: 'manual',
      recordedAt: new Date().toISOString(),
    },
    devices: [
      { id: 'D-09', name: 'BP Machine', type: 'bp', serialNumber: 'BP-GW-102', connected: false },
    ],
  },
  {
    id: 'P-1004',
    name: 'Meera Patel',
    age: 29,
    gender: 'Female',
    ward: 'ICU-A',
    bedNumber: 'ICU-A-07',
    admissionDate: '2026-06-07',
    primaryDoctor: 'Dr. Alexander Ross',
    monitoringMode: 'mixed',
    vitals: {
      heartRate: 102,
      systolicBp: 118,
      diastolicBp: 78,
      spo2: 93,
      temperature: 37.8,
      respiratoryRate: 22,
      status: 'warning',
      source: 'machine',
      recordedAt: new Date().toISOString(),
    },
    devices: [
      { id: 'D-10', name: 'Heart Rate Monitor', type: 'heart_rate', serialNumber: 'HR-ICU-007', connected: true },
      { id: 'D-11', name: 'ECG Machine', type: 'ecg', serialNumber: 'ECG-ICU-007', connected: true },
      { id: 'D-12', name: 'Pulse Oximeter', type: 'spo2', serialNumber: 'SPO2-ICU-007', connected: true },
      { id: 'D-13', name: 'BP Machine', type: 'bp', serialNumber: 'BP-ICU-007', connected: true },
    ],
  },
];

export const cmsAlerts: CMSAlert[] = [
  {
    id: 'ALT-001',
    patientId: 'P-1001',
    patientName: 'Eleanor Vance',
    bedNumber: 'ICU-A-03',
    alertType: 'Low SpO₂',
    severity: 'critical',
    message: 'SpO₂ dropped to 89% — below critical threshold (92%)',
    alertTime: '2026-06-11T12:42:00',
    acknowledged: false,
  },
  {
    id: 'ALT-002',
    patientId: 'P-1001',
    patientName: 'Eleanor Vance',
    bedNumber: 'ICU-A-03',
    alertType: 'High Heart Rate',
    severity: 'critical',
    message: 'Heart rate 112 bpm — above critical threshold (110)',
    alertTime: '2026-06-11T12:40:00',
    acknowledged: false,
  },
  {
    id: 'ALT-003',
    patientId: 'P-1004',
    patientName: 'Meera Patel',
    bedNumber: 'ICU-A-07',
    alertType: 'High Temperature',
    severity: 'warning',
    message: 'Temperature 37.8°C — slight elevation detected',
    alertTime: '2026-06-11T12:35:00',
    acknowledged: true,
    acknowledgedBy: 'Nurse Anita',
  },
  {
    id: 'ALT-004',
    patientId: 'P-1004',
    patientName: 'Meera Patel',
    bedNumber: 'ICU-A-07',
    alertType: 'Low SpO₂',
    severity: 'warning',
    message: 'SpO₂ at 93% — monitor closely',
    alertTime: '2026-06-11T12:20:00',
    acknowledged: true,
    acknowledgedBy: 'Dr. Ross',
  },
  {
    id: 'ALT-005',
    patientId: 'P-1002',
    patientName: 'Arthur Dent',
    bedNumber: 'ICU-B-01',
    alertType: 'Emergency',
    severity: 'critical',
    message: 'Code response drill — ventilator pressure anomaly resolved',
    alertTime: '2026-06-11T11:55:00',
    acknowledged: true,
    acknowledgedBy: 'Admin',
  },
];

export const vitalHistoryDaily: CMSVitalHistoryPoint[] = [
  { time: '00:00', heartRate: 82, systolicBp: 120, diastolicBp: 78, spo2: 97, temperature: 36.8, respiratoryRate: 16 },
  { time: '04:00', heartRate: 78, systolicBp: 118, diastolicBp: 76, spo2: 98, temperature: 36.7, respiratoryRate: 15 },
  { time: '08:00', heartRate: 88, systolicBp: 125, diastolicBp: 80, spo2: 96, temperature: 37.0, respiratoryRate: 17 },
  { time: '12:00', heartRate: 95, systolicBp: 132, diastolicBp: 85, spo2: 94, temperature: 37.4, respiratoryRate: 19 },
  { time: '16:00', heartRate: 102, systolicBp: 138, diastolicBp: 88, spo2: 91, temperature: 37.8, respiratoryRate: 21 },
  { time: '20:00', heartRate: 108, systolicBp: 142, diastolicBp: 90, spo2: 89, temperature: 38.2, respiratoryRate: 23 },
];

export const vitalHistoryWeekly = [
  { day: 'Mon', avgHr: 82, avgSpo2: 96 },
  { day: 'Tue', avgHr: 85, avgSpo2: 95 },
  { day: 'Wed', avgHr: 88, avgSpo2: 94 },
  { day: 'Thu', avgHr: 92, avgSpo2: 93 },
  { day: 'Fri', avgHr: 96, avgSpo2: 91 },
  { day: 'Sat', avgHr: 98, avgSpo2: 90 },
  { day: 'Sun', avgHr: 102, avgSpo2: 89 },
];

export const cmsRecentActivity: ActivityItem[] = [
  { id: 'cms-a1', title: 'Low SpO₂ alert — Eleanor Vance (ICU-A-03)', time: '2 min ago', icon: Droplets, type: 'warning' },
  { id: 'cms-a2', title: 'Vitals updated manually — Rohit Sharma', time: '15 min ago', icon: Stethoscope, type: 'info' },
  { id: 'cms-a3', title: 'Alert acknowledged — Meera Patel', time: '32 min ago', icon: CheckCircle, type: 'success' },
  { id: 'cms-a4', title: 'ECG connected — ICU-A-07', time: '1 hr ago', icon: Monitor, type: 'info' },
];

export const liveMonitoringKpis: AIModuleKpi[] = [
  { title: 'Monitored Patients', value: 4, trend: '3 ICU · 1 General', icon: Users, color: 'indigo' },
  { title: 'Machine-Fed', value: 3, trend: 'ICU continuous', icon: Monitor, color: 'cyan' },
  { title: 'Manual Entry', value: 1, trend: 'General ward', icon: Stethoscope, color: 'amber' },
  { title: 'Critical Status', value: 1, trend: 'Immediate review', icon: AlertTriangle, color: 'rose' },
  { title: 'Devices Online', value: '11/12', trend: '92% connectivity', icon: Activity, color: 'emerald' },
];

export const criticalAlertsKpis: AIModuleKpi[] = [
  { title: 'Active Alerts', value: 2, trend: 'Unacknowledged', icon: BellRing, color: 'rose' },
  { title: 'Critical', value: 2, trend: 'Requires action', icon: AlertTriangle, color: 'rose' },
  { title: 'Warning', value: 2, trend: 'Under observation', icon: Activity, color: 'amber' },
  { title: 'Acknowledged Today', value: 3, trend: 'Response rate 60%', icon: CheckCircle, color: 'emerald' },
  { title: 'Avg Response', value: '4.2m', trend: 'Last 24 hours', icon: Heart, color: 'indigo' },
];

export const vitalHistoryKpis: AIModuleKpi[] = [
  { title: 'Records Today', value: 144, trend: '24 readings/patient', icon: Activity, color: 'indigo' },
  { title: 'Patients Tracked', value: 4, trend: 'All inpatients', icon: Users, color: 'cyan' },
  { title: 'Trend Alerts', value: 3, trend: 'Declining SpO₂', icon: Droplets, color: 'rose' },
  { title: 'Comparisons', value: 12, trend: 'This week', icon: Thermometer, color: 'amber' },
  { title: 'Data Points', value: '2.4k', trend: 'Last 30 days', icon: Wind, color: 'emerald' },
];

export const cmsReportsKpis: AIModuleKpi[] = [
  { title: 'Reports Generated', value: 28, trend: 'This month', icon: FileBarChart, color: 'indigo' },
  { title: 'ICU Occupancy', value: '80%', trend: 'Latest report', icon: BedDouble, color: 'amber' },
  { title: 'Alert Summary', value: 47, trend: 'Last 7 days', icon: BellRing, color: 'rose' },
  { title: 'Device Uptime', value: '98.2%', trend: 'All ICU devices', icon: Monitor, color: 'emerald' },
  { title: 'Exports', value: 15, trend: 'PDF · Excel · CSV', icon: CheckCircle, color: 'purple' },
];

export const cmsReportTypes = [
  { id: 'patient', name: 'Patient Report', description: 'Individual patient vital summary and clinical notes' },
  { id: 'occupancy', name: 'ICU Occupancy Report', description: 'Bed utilization from bed allocation data' },
  { id: 'alerts', name: 'Alert Report', description: 'Critical and warning alerts with response times' },
  { id: 'vitals', name: 'Vital Trends Report', description: 'Daily, weekly, and monthly vital analytics' },
  { id: 'devices', name: 'Device Performance Report', description: 'Connectivity, uptime, and device health' },
];

export const statusStyles: Record<VitalStatus, { label: string; bg: string; text: string; border: string }> = {
  normal: { label: 'Normal', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  warning: { label: 'Warning', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  critical: { label: 'Critical', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
};

export function getVitalStatus(vitals: Omit<CMSPatientVitals, 'status' | 'source' | 'recordedAt'>): VitalStatus {
  if (vitals.spo2 < 92 || vitals.heartRate > 110 || vitals.heartRate < 50 || vitals.systolicBp > 140 || vitals.systolicBp < 90 || vitals.temperature > 38.5) {
    return 'critical';
  }
  if (vitals.spo2 < 95 || vitals.heartRate > 100 || vitals.systolicBp > 130 || vitals.temperature > 37.5) {
    return 'warning';
  }
  return 'normal';
}
