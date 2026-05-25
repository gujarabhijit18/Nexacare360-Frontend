import { ScanLine, Pill, FileText, CheckCircle, Upload } from 'lucide-react';
import type { AIRecommendation } from './aiInsights';
import type { ActivityItem } from '@/components/ai/AIActivityFeed';

export const ocrKpis = [
  { title: 'Scans Today', value: 18, trend: '+4 vs yesterday', icon: ScanLine, color: 'indigo' as const },
  { title: 'Avg Confidence', value: '93%', trend: 'OCR engine v4', icon: CheckCircle, color: 'emerald' as const },
  { title: 'Prescriptions', value: 12, trend: 'Digitized today', icon: Pill, color: 'purple' as const },
  { title: 'Documents', value: 6, trend: 'Medical records', icon: FileText, color: 'blue' as const },
  { title: 'Queue', value: 3, trend: 'Processing', icon: Upload, color: 'amber' as const },
];

export const prescriptionScans = [
  { id: 'OCR-P1', patient: 'Eleanor Vance', medicines: ['Metoprolol 25mg BID', 'Aspirin 81mg OD'], confidence: 94 },
  { id: 'OCR-P2', patient: 'Arthur Dent', medicines: ['Acetaminophen 500mg PRN'], confidence: 88 },
  { id: 'OCR-P3', patient: 'Tony Stark', medicines: ['Insulin glargine 10u', 'Lisinopril 10mg'], confidence: 91 },
];

export const documentScans = [
  { id: 'OCR-D1', fileName: 'discharge_summary_vance.pdf', type: 'Discharge', confidence: 96, extractedLines: 42 },
  { id: 'OCR-D2', fileName: 'lab_report_stark.pdf', type: 'Lab Report', confidence: 92, extractedLines: 28 },
];

export const ocrPreviewText = `Patient: Eleanor Vance
DOB: 1985-03-12
Medications:
- Metoprolol 25mg — Twice daily
- Aspirin 81mg — Once daily
Prescribed by: Dr. Alexander Ross
Date: 2026-05-22`;

export const ocrRecommendations: AIRecommendation[] = [
  { id: 'ocr-1', title: 'Review low confidence', action: '1 scan below 90% — manual verify', priority: 'medium' },
];

export const ocrActivity: ActivityItem[] = [
  { id: 'ocra-1', title: 'Prescription digitized — Eleanor Vance', time: '20 min ago', icon: Pill, type: 'success' },
  { id: 'ocra-2', title: 'Document scanned — lab_report_stark.pdf', time: '1 hr ago', icon: FileText, type: 'info' },
];
