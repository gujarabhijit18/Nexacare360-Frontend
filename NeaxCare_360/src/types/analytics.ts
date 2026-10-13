export interface DashboardChartItem {
  label: string;
  value: number;
  metadata?: unknown;
}

export interface DashboardChart {
  name: string;
  data: DashboardChartItem[];
}

export interface AnalyticsDashboard {
  revenue: number;
  appointments_today: number;
  total_patients: number;
  total_doctors: number;
  pending_appointments: number;
  ai_chat_sessions: number;
  voice_calls_today: number;
  whatsapp_messages_today: number;
  charts: DashboardChart[];
}

export interface RevenueDateRange {
  start_date?: string;
  end_date?: string;
}

export type AnalyticsDateRange = RevenueDateRange;

export interface PaymentMethodBreakdownItem {
  label?: string;
  method?: string;
  name?: string;
  value?: number;
  amount?: number;
  count?: number;
  metadata?: unknown;
}

export interface RevenueAnalytics {
  total_revenue: number;
  paid_amount: number;
  pending_amount: number;
  daily_revenue: DashboardChartItem[];
  payment_method_breakdown: PaymentMethodBreakdownItem[];
}

export interface AppointmentAnalytics {
  total: number;
  completed: number;
  cancelled: number;
  no_show: number;
  status_breakdown: DashboardChartItem[];
  daily_trend: DashboardChartItem[];
  department_breakdown: DashboardChartItem[];
}

export interface TopDoctor {
  doctor_id: number;
  name: string;
  appointments: number;
}

export interface DoctorAnalytics {
  total_doctors: number;
  avg_appointments_per_doctor: number;
  top_doctors: TopDoctor[];
  availability_breakdown: DashboardChartItem[];
}

export interface PatientAnalytics {
  total_patients: number;
  new_patients: number;
  active_patients: number;
  gender_breakdown: DashboardChartItem[];
  registration_trend: DashboardChartItem[];
}

export interface AiChatbotMetrics {
  total_sessions: number;
  active_sessions: number;
  escalated_sessions: number;
  total_messages: number;
  top_intents: DashboardChartItem[];
  avg_messages_per_session: number;
  booking_conversions: number;
  booking_conversion_rate: number;
}

export interface AiChatbotAnalytics {
  module: string;
  period_start: string;
  period_end: string;
  metrics: AiChatbotMetrics;
  charts: DashboardChart[];
}

export interface VoiceReminderStatusItem {
  status: string;
  count: number;
}

export interface VoiceReminderLanguageItem {
  language: string;
  count: number;
}

export interface VoiceReminderMetrics {
  total_calls: number;
  completed_calls: number;
  failed_calls: number;
  pending_calls: number;
  status_breakdown: VoiceReminderStatusItem[];
  language_breakdown: VoiceReminderLanguageItem[];
}

export interface VoiceReminderAnalytics {
  module: string;
  period_start: string;
  period_end: string;
  metrics: VoiceReminderMetrics;
  charts: DashboardChart[];
}

export interface WhatsappMessageTypeItem {
  type: string;
  count: number;
}

export interface WhatsappMetrics {
  total_sent: number;
  total_delivered: number;
  total_read: number;
  total_failed: number;
  delivery_rate: number;
  read_rate: number;
  message_type_breakdown: WhatsappMessageTypeItem[];
}

export interface WhatsappAnalytics {
  module: string;
  period_start: string;
  period_end: string;
  metrics: WhatsappMetrics;
  charts: DashboardChart[];
}

export interface KpiItem {
  id: number;
  kpi_name: string;
  category: string;
  current_value: number;
  target_value: number;
  status: 'on_track' | 'at_risk' | 'off_track' | string;
  unit: string;
  updated_at: string;
}

export interface AnalyticsReportItem {
  id: number;
  report_name: string;
  report_type: string;
  status?: string;
  period_start: string;
  period_end: string;
  created_at: string;
}

export interface AnalyticsReportResponse {
  items: AnalyticsReportItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface ExportHistoryItem {
  id: number;
  report_type: string;
  status?: string;
  file_url?: string;
  created_at: string;
  [key: string]: unknown; // Allow other properties since exact schema is unknown
}

export interface ExportHistoryResponse {
  items: ExportHistoryItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}
