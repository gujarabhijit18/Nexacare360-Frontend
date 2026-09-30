import axios from 'axios';
import { getApiAccessToken, getApiErrorMessage } from '@/api/api';
import {
  NotificationListResponse,
  NotificationCategoryCountsResponse,
  UnreadNotificationCountResponse,
  PushSubscribePayload,
  PushUnsubscribePayload,
  GetNotificationsParams,
  NotificationItem,
} from '@/types/notification';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? '/api/v1' : 'https://api-testing.nexacare360.com/api/v1');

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
    return config;
  });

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
  payload: PushSubscribePayload
): Promise<{ success: boolean; message: string; data: any }> =>
  handleApiResponse(() =>
    notificationApi.post('/notifications/push/subscribe', payload)
  );

export const unsubscribePushNotificationApi = (
  payload: PushUnsubscribePayload
): Promise<{ success: boolean; message: string; data: any }> =>
  handleApiResponse(() =>
    notificationApi.delete('/notifications/push/unsubscribe', { data: payload })
  );
