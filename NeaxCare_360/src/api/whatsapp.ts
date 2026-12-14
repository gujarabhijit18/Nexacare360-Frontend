import axios from "axios";
import api, { getApiErrorMessage } from "./api";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  "https://api-testing.nexacare360.com//api/v1";

// Helper to handle request using the centralized Axios instance
const handleRequest = async (requestFn: () => Promise<any>) => {
  try {
    const response = await requestFn();
    return response.data;
  } catch (error: any) {
    const data = error.response?.data;
    throw data ? { ...data, status: error.response?.status } : { message: getApiErrorMessage(error) };
  }
};

// Types & Interfaces
export interface WhatsappMessage {
  id: number;
  patient_id?: number | null;
  patient_name?: string;
  phone_number: string;
  message_type: string;
  message_content: string;
  media_url?: string | null;
  delivery_status: "sent" | "delivered" | "read" | "failed" | "pending" | string;
  sent_at?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
  failed_at?: string | null;
  created_at: string;
}

export interface SendMessagePayload {
  patient_id?: number | null;
  phone_number: string;
  message_content: string;
  message_type?: "text" | "media" | string;
  media_url?: string;
}

export interface SendTemplatePayload {
  patient_id?: number | null;
  phone_number: string;
  template_name: string;
  variables?: Record<string, string>;
  language?: string;
}

export interface SendMediaPayload {
  patient_id?: number | null;
  phone_number: string;
  message_type: "PDF" | "Image" | "Document" | string;
  file: File;
  caption?: string;
}

export interface SendReminderPayload {
  patient_id: number;
  appointment_id: number;
  phone_number: string;
}

export interface BroadcastCampaignPayload {
  campaign_name: string;
  message_content?: string;
  phone_numbers: string[];
  template_name?: string;
  scheduled_at?: string;
}

export interface ListMessagesParams {
  page: number;
  size: number;
  patient_id?: number | null;
  delivery_status?: string;
  phone_number?: string;
}

export interface DeliveryStatusDetail {
  message_id: number;
  delivery_status: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at?: string | null;
  error?: any;
  timeline?: Array<{
    status: string;
    provider_status: string | null;
    timestamp: string;
  }>;
}

export interface WhatsappAnalyticsData {
  total_sent: number;
  total_delivered: number;
  total_read: number;
  total_failed: number;
  delivery_rate: number;
  read_rate: number;
  message_type_breakdown: Array<{
    type?: string;
    message_type?: string;
    count?: number;
    total?: number;
    [key: string]: any;
  }>;
}

// API Calls
export const sendMessageApi = (payload: SendMessagePayload): Promise<{ success: boolean; data: WhatsappMessage }> =>
  handleRequest(() => api.post("/whatsapp/send-message", payload));

export const sendTemplateApi = (payload: SendTemplatePayload): Promise<{ success: boolean; message?: string; data?: WhatsappMessage }> =>
  handleRequest(() => api.post("/whatsapp/send-template", payload));

export const sendMediaApi = (payload: SendMediaPayload): Promise<{ success: boolean; message?: string; data?: WhatsappMessage }> =>
  handleRequest(() => {
    const formData = new FormData();
    if (payload.patient_id != null) formData.append("patient_id", String(payload.patient_id));
    formData.append("phone_number", payload.phone_number);
    formData.append("message_type", payload.message_type);
    formData.append("file", payload.file);
    if (payload.caption) formData.append("caption", payload.caption);
    return api.post("/whatsapp/send-media", formData, {
      transformRequest: [
        (data, headers) => {
          if (data instanceof FormData) {
            delete (headers as Record<string, unknown>)["Content-Type"];
          }
          return data;
        },
      ],
    });
  });

export const sendReminderApi = (payload: SendReminderPayload): Promise<{ success: boolean; message?: string; data?: WhatsappMessage }> =>
  handleRequest(() => api.post("/whatsapp/send-reminder", payload));

export const broadcastCampaignApi = (payload: BroadcastCampaignPayload): Promise<{ success: boolean; message?: string; data?: any }> =>
  handleRequest(() => api.post("/whatsapp/broadcast", payload));

export const listMessagesApi = (params: ListMessagesParams): Promise<{
  success: boolean;
  data: {
    items: WhatsappMessage[];
    total: number;
    page: number;
    size: number;
    pages: number;
  } | WhatsappMessage[];
}> => handleRequest(() => api.get("/whatsapp/messages", { params }));

export const getDeliveryStatusApi = (messageId: number | string): Promise<{ success: boolean; data: DeliveryStatusDetail }> =>
  handleRequest(() => api.get(`/whatsapp/delivery-status/${messageId}`));

export const getWhatsappAnalyticsApi = (): Promise<{ success: boolean; data: WhatsappAnalyticsData }> =>
  handleRequest(() => api.get("/whatsapp/analytics"));
