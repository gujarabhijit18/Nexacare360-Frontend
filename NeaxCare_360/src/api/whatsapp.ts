import axios from "axios";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? "/api/v1" : "https://api-testing.nexacare360.com/api/v1");

const whatsappClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

whatsappClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

whatsappClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem("refresh_token");
        if (refreshToken) {
          const response = await axios.post(`${BASE_URL}/auth/refresh-token`, {
            refresh_token: refreshToken,
          });
          const newAccessToken = response.data?.data?.access_token || response.data?.access_token;
          if (newAccessToken) {
            localStorage.setItem("access_token", newAccessToken);
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return whatsappClient(originalRequest);
          }
        }
      } catch (refreshError) {
        console.error("WhatsApp Service: Refresh token expired or invalid", refreshError);
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("nexacare_session");
        if (window.location.pathname !== "/login" && window.location.pathname !== "/register") {
          window.location.replace("/login");
        }
      }
    }
    return Promise.reject(error);
  }
);

export const getWhatsappErrorMessage = (error: any): string => {
  const data = error?.response?.data ?? error;
  const status = error?.response?.status ?? error?.status;
  if (status === 403) {
    const detail = typeof data?.detail === "string" ? data.detail : data?.message;
    return detail || "Access denied. You do not have permissions for WhatsApp module.";
  }
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.detail)) {
    return data.detail
      .map((d: any) => {
        if (typeof d === "string") return d;
        if (d?.msg) return d.msg;
        if (d?.message) return d.message;
        return String(d);
      })
      .join(", ");
  }
  if (typeof data?.message === "string") return data.message;
  if (typeof error?.message === "string") return error.message;
  return "Something went wrong";
};

const handleRequest = async (requestFn: () => Promise<any>) => {
  try {
    const response = await requestFn();
    return response.data;
  } catch (error: any) {
    const data = error.response?.data;
    throw data ? { ...data, status: error.response?.status } : { message: getWhatsappErrorMessage(error) };
  }
};

// Types & Interfaces
export interface WhatsappMessage {
  id: number;
  patient_id?: number | null;
  patient_name?: string; // resolved in frontend if needed
  phone_number: string;
  message_type: string;
  message_content: string;
  media_url?: string | null;
  delivery_status: "Sent" | "Delivered" | "Read" | "Failed" | "Pending" | string;
  sent_at?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface SendMessagePayload {
  patient_id?: number | null;
  phone_number: string;
  message_content: string;
  message_type: "Text" | "Media" | string;
  media_url?: string;
}

export interface SendTemplatePayload {
  patient_id?: number | null;
  phone_number: string;
  template_name: string;
  variables?: Record<string, string>;
}

export interface SendMediaPayload {
  patient_id?: number | null;
  phone_number: string;
  message_type: "PDF" | "Image" | "Document" | string;
  media_url: string;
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
  timeline?: Array<{
    status: string;
    provider_status: string | null;
    timestamp: string;
  }>;
}

export interface WebhookStatus {
  status: string;
  url: string;
  active: boolean;
  latest_logs?: Array<{
    timestamp: string;
    event_type: string;
    payload: any;
  }>;
}

// API Calls
export const sendMessageApi = (payload: SendMessagePayload): Promise<{ success: boolean; data: WhatsappMessage }> =>
  handleRequest(() => whatsappClient.post("/whatsapp/send-message", payload));

export const sendTemplateApi = (payload: SendTemplatePayload): Promise<{ success: boolean; message: string }> =>
  handleRequest(() => whatsappClient.post("/whatsapp/send-template", payload));

export const sendMediaApi = (payload: SendMediaPayload): Promise<{ success: boolean; message: string }> =>
  handleRequest(() => whatsappClient.post("/whatsapp/send-media", payload));

export const sendReminderApi = (payload: SendReminderPayload): Promise<{ success: boolean; message: string }> =>
  handleRequest(() => whatsappClient.post("/whatsapp/send-reminder", payload));

export const broadcastCampaignApi = (payload: BroadcastCampaignPayload): Promise<{ success: boolean; message: string }> =>
  handleRequest(() => whatsappClient.post("/whatsapp/broadcast", payload));

export const listMessagesApi = (params: ListMessagesParams): Promise<{
  success: boolean;
  data: {
    items: WhatsappMessage[];
    total: number;
    page: number;
    size: number;
    pages: number;
  } | WhatsappMessage[]; // fallback in case api returns list directly
}> => handleRequest(() => whatsappClient.get("/whatsapp/messages", { params }));

export const getDeliveryStatusApi = (messageId: number | string): Promise<{ success: boolean; data: DeliveryStatusDetail }> =>
  handleRequest(() => whatsappClient.get(`/whatsapp/delivery-status/${messageId}`));

export const getWebhookStatusApi = (): Promise<{ success: boolean; data: WebhookStatus | any }> =>
  handleRequest(() => whatsappClient.get("/whatsapp/webhook"));
