export interface UserSettings {
  id: number;
  user_id: number;
  theme: string;
  language: string;
  email_notifications: boolean;
  sms_notifications: boolean;
  compact_mode: boolean;
  push_notifications: boolean;
  critical_emergency_alerts: boolean;
  created_at: string;
  updated_at: string;
}

export type UserSettingsUpdate = Partial<Omit<UserSettings, 'id' | 'user_id' | 'created_at' | 'updated_at'>>;

export interface AppointmentSettings {
  id: number;
  hospital_id: number;
  operation_mode: string;
  slot_duration_minutes: number;
  working_start_time: string;
  working_end_time: string;
  lunch_break_enabled: boolean;
  lunch_start_time: string;
  lunch_end_time: string;
  max_advance_booking_days: number;
  allow_overlapping: boolean;
  auto_cancel_no_show_minutes: number;
  weekend_booking_enabled: boolean;
  buffer_between_slots_minutes: number;
  allow_walk_in: boolean;
  created_at?: string;
  updated_at?: string;
}

export type AppointmentSettingsUpdate = Omit<AppointmentSettings, 'id' | 'hospital_id' | 'created_at' | 'updated_at'>;

export interface BillingSettings {
  id: number;
  hospital_id: number;
  currency: string;
  currency_symbol: string;
  gst_percentage: number;
  invoice_prefix: string;
  receipt_prefix: string;
  default_payment_mode: string;
  round_off_rule: string;
  created_at?: string;
  updated_at?: string;
}

export type BillingSettingsUpdate = Partial<Omit<BillingSettings, 'id' | 'hospital_id' | 'created_at' | 'updated_at'>>;
