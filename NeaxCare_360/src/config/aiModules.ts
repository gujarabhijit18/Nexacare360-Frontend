import type { LucideIcon } from 'lucide-react';
import {
  Phone,
  MessageSquare,
  MessageCircle,
  PhoneIncoming,
  Mic,
  Mail,
  Bot,
  ChartNoAxesCombined,
  TrendingUp,
} from 'lucide-react';

export type AIModulePath =
  | 'ai-whatsapp'
  | 'ai-message-reminder'
  | 'ai-email-reminder'
  | 'ai-voice-reminder'
  | 'ai-incoming-call'
  | 'ai-faq'
  | 'ai-insights'
  | 'ai-revenue-forecast'
  | 'voice-ai';

export interface AIModuleConfig {
  path: AIModulePath;
  label: string;
  icon: LucideIcon;
  description?: string;
  /** When set, only these roles see the module in the sidebar */
  roles?: Array<'admin' | 'reception' | 'doctor'>;
}

export const AI_HEALTHCARE_MODULES: AIModuleConfig[] = [
  { path: 'voice-ai', label: 'Voice AI', icon: Mic, description: 'Hospital Voice AI control center', roles: ['admin'] },
  { path: 'ai-faq', label: 'AI Assistant', icon: Bot, description: 'AI FAQ and clinical assistant' },
  { path: 'ai-insights', label: 'AI Insights', icon: ChartNoAxesCombined, description: 'AI dashboard insights' },
  { path: 'ai-revenue-forecast', label: 'Revenue Forecast', icon: TrendingUp, description: 'AI revenue forecasting' },
  { path: 'ai-whatsapp', label: 'WhatsApp Reminder', icon: MessageCircle, description: 'Automated appointment whatsapp reminders' },
  { path: 'ai-message-reminder', label: 'Message Reminder', icon: MessageSquare, description: 'Automated appointment sms/message reminders' },
  { path: 'ai-email-reminder', label: 'Email Reminder', icon: Mail, description: 'Automated appointment email reminders' },
  { path: 'ai-voice-reminder', label: 'Calling Reminder', icon: Phone, description: 'Automated appointment calling reminders' },
  { path: 'ai-incoming-call', label: 'Incoming Call Router', icon: PhoneIncoming, description: 'AI voice receptionist and call triage' },
];
