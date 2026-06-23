import type { LucideIcon } from 'lucide-react';
import {
  Phone,
  MessageSquare,
  MessageCircle,
  PhoneIncoming,
} from 'lucide-react';

export type AIModulePath =
  | 'ai-whatsapp'
  | 'ai-message-reminder'
  | 'ai-voice-reminder'
  | 'ai-incoming-call';

export interface AIModuleConfig {
  path: AIModulePath;
  label: string;
  icon: LucideIcon;
  description?: string;
}

export const AI_HEALTHCARE_MODULES: AIModuleConfig[] = [
  { path: 'ai-whatsapp', label: 'WhatsApp Reminder', icon: MessageCircle, description: 'Automated appointment whatsapp reminders' },
  { path: 'ai-message-reminder', label: 'Message Reminder', icon: MessageSquare, description: 'Automated appointment sms/message reminders' },
  { path: 'ai-voice-reminder', label: 'Calling Reminder', icon: Phone, description: 'Automated appointment calling reminders' },
  { path: 'ai-incoming-call', label: 'Incoming Call Router', icon: PhoneIncoming, description: 'AI voice receptionist and call triage' },
];
