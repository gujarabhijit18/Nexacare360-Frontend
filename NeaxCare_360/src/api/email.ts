import api, { getApiErrorMessage } from "./api";

const handleRequest = async (requestFn: () => Promise<any>) => {
  try {
    const response = await requestFn();
    return response.data;
  } catch (error: any) {
    const data = error.response?.data;
    throw data ? { ...data, status: error.response?.status } : { message: getApiErrorMessage(error) };
  }
};

export type EmailMediaType = "TEXT" | "HTML" | "TEMPLATE" | "PDF" | "IMAGE" | "ATTACHMENT";

export interface EmailDeliveryLog {
  id: number;
  status: string;
  details?: string | null;
  created_at: string;
}

export interface EmailMessage {
  id: number;
  hospital_id?: number | null;
  batch_id?: string | null;
  campaign_id?: number | null;
  patient_id?: number | null;
  appointment_id?: number | null;
  discharge_id?: number | null;
  recipient_email: string;
  subject: string;
  body_html: string;
  body_text?: string | null;
  media_url?: string | null;
  message_type: string;
  source_type: string;
  target_follow_up_date?: string | null;
  status: string;
  failure_reason?: string | null;
  sent_at?: string | null;
  created_at: string;
  deliveries?: EmailDeliveryLog[];
}

export interface EmailMessageCounts {
  total_tracked: number;
  emails_sent: number;
  sent: number;
  delivered: number;
  delivery_rate: number;
  read_rate: number;
  opened: number;
  in_queue: number;
  pending: number;
  queued: number;
  failed: number;
  skipped: number;
  patients_engaged: number;
  by_status?: Record<string, number>;
  by_source_type?: Record<string, number>;
  by_message_type?: Record<string, number>;
}

export interface EmailPaginatedMessages {
  items: EmailMessage[];
  total: number;
  page: number;
  size: number;
  pages: number;
  counts?: EmailMessageCounts;
}

export interface EmailBatchResponse {
  batch_id: string;
  is_async: boolean;
  total_patients: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  results: unknown[];
  message: string;
}

export interface BroadcastEmailResponse {
  campaign_id: number;
  campaign_name: string;
  status?: string;
  scheduled_at?: string | null;
  total_recipients: number;
  message?: string;
}

export interface SendTemplateEmailPayload {
  patient_ids: number[];
  template_id?: number | null;
  template_name?: string | null;
  language?: string;
  variables?: Record<string, string>;
}

export interface EmailTemplate {
  id: number;
  hospital_id?: number | null;
  name: string;
  subject: string;
  body_html: string;
  body_text?: string | null;
  language: string;
  variables?: string[] | null;
  category?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplateCounts {
  total: number;
  active: number;
  inactive: number;
  system_wide: number;
  hospital_custom: number;
  by_language?: Record<string, number>;
  by_category?: Record<string, number>;
}

export interface EmailPaginatedTemplates {
  items: EmailTemplate[];
  total: number;
  page: number;
  size: number;
  pages: number;
  counts?: EmailTemplateCounts;
}

export interface ListEmailTemplatesParams {
  page?: number;
  size?: number;
  language?: string;
  category?: string;
  is_active?: boolean;
  scope?: "hospital" | "system";
  search?: string;
  start_date?: string;
  end_date?: string;
}

export interface SendMediaEmailPayload {
  patient_ids: number[];
  file: File;
  message_type?: EmailMediaType;
  caption?: string | null;
}

const postMultipart = (url: string, formData: FormData) =>
  api.post(url, formData, {
    transformRequest: [
      (data, headers) => {
        if (data instanceof FormData) {
          delete (headers as Record<string, unknown>)["Content-Type"];
        }
        return data;
      },
    ],
  });

export interface SendEmailReminderPayload {
  patient_ids: number[];
  custom_notes?: string | null;
  force_async?: boolean;
}

export interface BroadcastEmailPayload {
  campaign_name: string;
  emails: string[];
  message_content?: string | null;
  template_name?: string | null;
  scheduled_at?: string | null;
}

export interface SendDirectEmailPayload {
  to_email: string;
  subject: string;
  body_html: string;
  body_text?: string | null;
}

export interface ListEmailMessagesParams {
  page?: number;
  size?: number;
  status?: string;
  patient_id?: number;
  source_type?: string;
  message_type?: string;
  batch_id?: string;
  campaign_id?: number;
  appointment_id?: number;
  discharge_id?: number;
  follow_up_date?: string;
  recipient_email?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
}

export const sendTemplateEmailApi = (
  payload: SendTemplateEmailPayload
): Promise<{ success: boolean; message?: string; data?: EmailBatchResponse }> =>
  handleRequest(() => api.post("/email/send-template", payload));

export const sendMediaEmailApi = (
  payload: SendMediaEmailPayload
): Promise<{ success: boolean; message?: string; data?: EmailBatchResponse }> =>
  handleRequest(() => {
    const formData = new FormData();
    payload.patient_ids.forEach((id) => formData.append("patient_ids", String(id)));
    formData.append("file", payload.file);
    if (payload.message_type) formData.append("message_type", payload.message_type);
    if (payload.caption) formData.append("caption", payload.caption);
    return postMultipart("/email/send-media", formData);
  });

export const sendEmailReminderApi = (
  payload: SendEmailReminderPayload
): Promise<{ success: boolean; message?: string; data?: EmailBatchResponse }> =>
  handleRequest(() => api.post("/email/send-reminder", payload));

export const broadcastEmailApi = (
  payload: BroadcastEmailPayload
): Promise<{ success: boolean; message?: string; data?: BroadcastEmailResponse }> =>
  handleRequest(() => api.post("/email/broadcast", payload));

export const sendDirectEmailApi = (
  payload: SendDirectEmailPayload
): Promise<{ success: boolean; message?: string; data?: EmailMessage }> =>
  handleRequest(() => api.post("/email/send-message", payload));

export const listEmailTemplatesApi = (
  params: ListEmailTemplatesParams = {}
): Promise<{
  success: boolean;
  data: EmailPaginatedTemplates | EmailTemplate[];
}> => handleRequest(() => api.get("/email/templates", { params }));

export const listEmailMessagesApi = (
  params: ListEmailMessagesParams
): Promise<{
  success: boolean;
  data: EmailPaginatedMessages | EmailMessage[];
}> => handleRequest(() => api.get("/email/messages", { params }));

export const listEmailRemindersApi = (
  params: ListEmailMessagesParams
): Promise<{
  success: boolean;
  data: EmailPaginatedMessages | EmailMessage[];
}> => handleRequest(() => api.get("/email/reminders", { params }));

export const getEmailMessageApi = (
  messageId: number | string
): Promise<{ success: boolean; data: EmailMessage }> =>
  handleRequest(() => api.get(`/email/messages/${messageId}`));
