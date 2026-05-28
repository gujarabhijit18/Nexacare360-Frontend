import type { LucideIcon } from 'lucide-react';
import {
  Phone,
  CreditCard,
  FileText,
  UserCheck,
  Pill,
  ShieldCheck,
  BedDouble,
  TrendingUp,
  Smile,
  ScanLine,
  MessageCircle,
  HelpCircle,
  Lightbulb,
  LineChart,
} from 'lucide-react';

export type AIModulePath =
  | 'ai-voice-reminder'
  | 'ai-billing'
  | 'ai-smart-reports'
  | 'ai-followup'
  | 'ai-prescription-ocr'
  | 'ai-claims'
  | 'ai-bed-prediction'
  | 'ai-demand-forecast'
  | 'ai-sentiment'
  | 'ai-ocr'
  | 'ai-whatsapp'
  | 'ai-faq'
  | 'ai-insights'
  | 'ai-revenue-forecast';

export interface AIModuleConfig {
  path: AIModulePath;
  label: string;
  icon: LucideIcon;
  description?: string;
}

export const AI_HEALTHCARE_MODULES: AIModuleConfig[] = [
  { path: 'ai-voice-reminder', label: 'Voice Call Reminder', icon: Phone, description: 'Automated appointment voice reminders' },
  { path: 'ai-billing', label: 'Billing Suggestions', icon: CreditCard, description: 'Smart billing and payment predictions' },
  { path: 'ai-smart-reports', label: 'Smart Reports', icon: FileText, description: 'Auto-generated hospital analytics' },
  { path: 'ai-followup', label: 'Patient Follow-up', icon: UserCheck, description: 'Automated follow-up scheduling' },
  { path: 'ai-prescription-ocr', label: 'Prescription OCR', icon: Pill, description: 'Digitize handwritten prescriptions' },
  { path: 'ai-claims', label: 'Claim Verification', icon: ShieldCheck, description: 'Insurance claim AI verification' },
  { path: 'ai-bed-prediction', label: 'Bed Occupancy', icon: BedDouble, description: 'ICU and ward occupancy forecasting' },
  { path: 'ai-demand-forecast', label: 'Demand Forecast', icon: TrendingUp, description: 'Medicine and appointment demand' },
  { path: 'ai-sentiment', label: 'Sentiment Analysis', icon: Smile, description: 'Patient satisfaction monitoring' },
  { path: 'ai-ocr', label: 'Document Scanner', icon: ScanLine, description: 'Medical document OCR extraction' },
  { path: 'ai-whatsapp', label: 'WhatsApp Auto Reply', icon: MessageCircle, description: 'Automated patient messaging' },
  { path: 'ai-faq', label: 'FAQ Support Bot', icon: HelpCircle, description: 'AI-powered FAQ assistant' },
  { path: 'ai-insights', label: 'Dashboard Insights', icon: Lightbulb, description: 'AI hospital intelligence' },
  { path: 'ai-revenue-forecast', label: 'Revenue Forecast', icon: LineChart, description: 'Revenue and growth predictions' },
];
