import axios from 'axios';
import { getApiAccessToken, getApiErrorMessage, installSessionExpiryInterceptor } from '@/api/api';
import {
  NotificationListResponse,
  NotificationCategoryCountsResponse,
  UnreadNotificationCountResponse,
  PushSubscribePayload,
  PushUnsubscribePayload,
  PushApiResponse,
  GetNotificationsParams,
  NotificationItem,
} from '@/types/notification';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  'https://api-testing.nexacare360.com//api/v1';

const createNotificationApi = () => {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 20000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use((config) => {
    const token = getApiAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const storedHospitalId = localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId');
    if (storedHospitalId && !config.headers['X-Hospital-Id']) {
      config.headers['X-Hospital-Id'] = storedHospitalId;
    }
    return config;
  });

  installSessionExpiryInterceptor(instance);
  return instance;
};

const notificationApi = createNotificationApi();

const handleApiResponse = async <T>(
  requestFn: () => Promise<any>
): Promise<T> => {
  try {
    const response = await requestFn();
    if (response?.data) {
      return response.data;
    }
    return response as any;
  } catch (error: any) {
    const data = error.response?.data;
    const message = data?.message || getApiErrorMessage(error);
    throw {
      success: false,
      message,
      status: error.response?.status,
      detail: data?.detail,
      sessionExpired: error.sessionExpired === true,
    };
  }
};

export const getNotificationsApi = (
  params?: GetNotificationsParams
): Promise<NotificationListResponse> =>
  handleApiResponse(() => notificationApi.get('/notifications', { params }));

export const getNotificationCategoryCountsApi = (): Promise<NotificationCategoryCountsResponse> =>
  handleApiResponse(() => notificationApi.get('/notifications/category-counts'));

export const getUnreadNotificationCountApi = (): Promise<UnreadNotificationCountResponse> =>
  handleApiResponse(() => notificationApi.get('/notifications/unread-count'));

export const markNotificationAsReadApi = (
  notificationId: number
): Promise<{ success: boolean; message: string; data: NotificationItem }> =>
  handleApiResponse(() =>
    notificationApi.patch(`/notifications/${notificationId}/read`)
  );

export const markAllNotificationsAsReadApi = (): Promise<{ success: boolean; message: string; data: any }> =>
  handleApiResponse(() => notificationApi.patch('/notifications/read-all'));

export const subscribePushNotificationApi = (
  payload: PushSubscribePayload,
  hospitalId?: number | string | null
): Promise<PushApiResponse> => {
  const headers: Record<string, string> = {};
  if (hospitalId !== undefined && hospitalId !== null && String(hospitalId).trim() !== '') {
    headers['X-Hospital-Id'] = String(hospitalId).trim();
  }
  return handleApiResponse(() =>
    notificationApi.post('/notifications/push/subscribe', payload, { headers })
  );
};

export const unsubscribePushNotificationApi = (
  payload: PushUnsubscribePayload,
  hospitalId?: number | string | null
): Promise<PushApiResponse> => {
  const headers: Record<string, string> = {};
  if (hospitalId !== undefined && hospitalId !== null && String(hospitalId).trim() !== '') {
    headers['X-Hospital-Id'] = String(hospitalId).trim();
  }
  return handleApiResponse(() =>
    notificationApi.delete('/notifications/push/unsubscribe', { data: payload, headers })
  );
};
