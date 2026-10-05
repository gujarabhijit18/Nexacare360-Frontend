import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export type TelephonyProvider = 'Exotel' | 'Twilio';
export type VoiceGender = 'Male' | 'Female' | 'Neutral';
export type AiStatus = 'Active' | 'Inactive';
export type CallbackTicketStatus = 'Pending' | 'In Progress' | 'Completed' | 'Failed';
export type AnalyticsDateRange = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface VoiceConfiguration {
  provider: TelephonyProvider;
  voiceGender: VoiceGender;
  voiceProfile: string;
  defaultLanguage: string;
  receptionNumber: string;
  retryCount: number;
  fromNumber: string;
  inboundDid: string;
  exotelSid: string;
  exotelApiKey: string;
  exotelToken: string;
  exotelSubdomain: string;
  aiStatus: AiStatus;
}

export interface VoiceAiOverviewStats {
  aiStatus: AiStatus;
  provider: TelephonyProvider;
  defaultLanguage: string;
  receptionNumber: string;
  todaysCalls: number;
  successRate: number;
}

export interface VoiceFaq {
  id: string;
  question: string;
  answer: string;
  language: string;
  category: string;
  tags: string[];
  active: boolean;
  updatedAt: string;
}

export interface VoicePolicy {
  id: string;
  title: string;
  category: string;
  language: string;
  body: string;
  active: boolean;
  updatedAt: string;
}

export interface VoiceDocument {
  id: string;
  title: string;
  description: string;
  content: string;
  source: string;
  language: string;
  category: string;
  active: boolean;
  updatedAt: string;
}

export interface AnalyticsKpi {
  id: string;
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
  hint?: string;
}

export interface CallsOverTimePoint {
  day: string;
  calls: number;
  completed: number;
}

export interface BookingConversionPoint {
  day: string;
  bookings: number;
  attempts: number;
}

export interface LanguageDistributionItem {
  name: string;
  value: number;
  color?: string;
}

export interface ProviderBreakdownItem {
  provider: string;
  calls: number;
  percentage: number;
}

export interface CallOutcomeItem {
  name: string;
  value: number;
  color?: string;
}

export interface VoiceAnalyticsData {
  kpis: AnalyticsKpi[];
  callsOverTime: CallsOverTimePoint[];
  bookingConversion: BookingConversionPoint[];
  languageDistribution: LanguageDistributionItem[];
  providerBreakdown: ProviderBreakdownItem[];
  callOutcomes: CallOutcomeItem[];
}

export interface CallbackTicket {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  reason: string;
  status: CallbackTicketStatus;
  language: string;
  createdAt: string;
  assignedTo: string;
}

export type VoiceAiSectionId =
  | 'voice-configuration'
  | 'faqs'
  | 'policies'
  | 'documents'
  | 'analytics'
  | 'callback-tickets';

// ─── FAQ API Types ──────────────────────────────────────────────────────────

export interface VoiceFaqApiResponse {
  id: number;
  hospital_id: number;
  question: string;
  answer: string;
  language: string;
  tags: string;
  is_active: boolean;
  created_at: string;
}

export interface CreateFaqPayload {
  hospital_id: number;
  question: string;
  answer: string;
  language: string;
  tags: string;
  is_active: boolean;
}

export interface UpdateFaqPayload {
  question: string;
  answer: string;
  language: string;
  tags: string;
  is_active: boolean;
}

export const API_LANGUAGE_CODES: Record<string, string> = {
  en: 'English',
  mr: 'Marathi',
  hi: 'Hindi',
};

export const LANGUAGE_CODE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'mr', label: 'Marathi' },
  { value: 'hi', label: 'Hindi' },
] as const;

export const LANGUAGE_DISPLAY_TO_CODE: Record<string, string> = {
  English: 'en',
  Marathi: 'mr',
  Hindi: 'hi',
};

export const FAQ_LANGUAGE_OPTIONS = ['All', 'English', 'Marathi', 'Hindi'] as const;

// ─── Policy API Types ───────────────────────────────────────────────────────

export interface VoicePolicyApiResponse {
  id: number;
  hospital_id: number;
  title: string;
  body: string;
  language: string;
  category: string;
  is_active: boolean;
  created_at: string;
}

export interface CreatePolicyPayload {
  title: string;
  body: string;
  language: string;
  category: string;
  is_active: boolean;
}

export interface UpdatePolicyPayload {
  title: string;
  body: string;
  language: string;
  category: string;
  is_active: boolean;
}

// ─── Document API Types ─────────────────────────────────────────────────────

export interface VoiceDocumentApiResponse {
  id: number;
  hospital_id: number;
  title: string;
  content: string;
  source: string;
  language: string;
  is_active: boolean;
  created_at: string;
}

export interface CreateDocumentPayload {
  hospital_id: number;
  title: string;
  content: string;
  source: string;
  language: string;
  is_active: boolean;
}

export interface UpdateDocumentPayload {
  title: string;
  content: string;
  source: string;
  language: string;
  is_active: boolean;
}

// ─── Analytics API Types ───────────────────────────────────────────────────

export interface VoiceAnalyticsSummaryApiResponse {
  total_calls: number;
  booking_success: number;
  language_distribution: Array<{ language?: string; name?: string; count?: number; value?: number }> | Record<string, number>;
  transfer_count: number;
  avg_duration_seconds: number;
  faq_success: number;
  ai_fallback: number;
  retry_count: number;
  completed_calls: number;
  failed_calls: number;
  provider_breakdown: Array<{ provider?: string; name?: string; calls?: number; value?: number }> | Record<string, number>;
  twilio_calls: number;
  exotel_calls: number;
  twilio_success_rate: number;
  exotel_success_rate: number;
}

// ─── Callback Tickets API Types ──────────────────────────────────────────────

export interface CallbackTicketApiResponse {
  id: number;
  hospital_id: number;
  patient_id: number;
  call_id: number;
  phone: string;
  reason: string;
  status: string;
  language: string;
  created_at: string;
}

// ─── Voice Configuration API Types ──────────────────────────────────────────

export interface VoiceConfig {
  id: number;
  hospital_id: number;
  telephony_provider: string;
  voice_gender: string;
  voice_profile: string;
  default_language: string;
  reception_number: string;
  retry_count: number;
  from_number: string;
  inbound_did: string;
  external_sid: string;
  external_api_token: string;
  is_active: boolean;
  created_at: string;
}

export interface CreateVoiceConfigPayload {
  hospital_id: number;
  telephony_provider: string;
  voice_gender: string;
  voice_profile: string;
  default_language: string;
  reception_number: string;
  retry_count: number;
  from_number: string;
  inbound_did: string;
  external_sid: string;
  external_api_token: string;
  is_active: boolean;
}

export interface UpdateVoiceConfigPayload {
  telephony_provider: string;
  voice_gender: string;
  voice_profile: string;
  default_language: string;
  reception_number: string;
  retry_count: number;
  from_number: string;
  inbound_did: string;
  external_sid: string;
  external_api_token: string;
  is_active: boolean;
}

export interface VoiceConfigResponse {
  success: boolean;
  message: string;
  data: VoiceConfig;
}



