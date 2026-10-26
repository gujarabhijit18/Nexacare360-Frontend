export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  notification_type: string;
  reference_type?: string | null;
  reference_id?: string | number | null;
  priority: string;
  is_read: boolean;
  category?: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationListResponse {
  success: boolean;
  message: string;
  data: {
    items: NotificationItem[];
    total: number;
    page: number;
    pages: number;
  };
}

export interface NotificationCategoryCounts {
  critical: number;
  medication: number;
  doctors: number;
  vitals: number;
  updates: number;
  tasks: number;
  system: number;
  unread: number;
  completed: number;
}

export interface NotificationCategoryCountsResponse {
  success: boolean;
  message: string;
  data: NotificationCategoryCounts;
}

export interface UnreadNotificationCountResponse {
  success: boolean;
  message: string;
  data: {
    unread_count: number;
  };
}

export interface PushSubscribePayload {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushUnsubscribePayload {
  endpoint: string;
}

export interface PushApiResponse {
  success: boolean;
  message: string;
  data?: {
    message?: string;
    [key: string]: any;
  };
}

export interface GetNotificationsParams {
  page?: number;
  limit?: number;
  is_read?: boolean;
  notification_type?: string;
  category?: string;
}
