// Web Push Notification Utilities for NexaCare 360
import type { PushSubscribePayload, PushUnsubscribePayload } from '@/types/notification';

export const PUSH_SUBSCRIPTION_STORAGE_KEY = 'nexacare_web_push_subscription';
export const PUSH_SW_URL = '/push-sw.js';

export interface StoredPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
  subscribedAt?: string;
  hospitalId?: string | number | null;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function readStoredPushSubscription(): StoredPushSubscription | null {
  try {
    const raw = localStorage.getItem(PUSH_SUBSCRIPTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPushSubscription;
    if (parsed?.endpoint && parsed?.p256dh && parsed?.auth) return parsed;
  } catch {
    /* ignore parse errors */
  }
  return null;
}

export function writeStoredPushSubscription(payload: StoredPushSubscription | null) {
  if (!payload) {
    localStorage.removeItem(PUSH_SUBSCRIPTION_STORAGE_KEY);
    return;
  }
  localStorage.setItem(PUSH_SUBSCRIPTION_STORAGE_KEY, JSON.stringify(payload));
}

export function pushSubscriptionToPayload(subscription: PushSubscription): PushSubscribePayload {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
  };
}

export async function getPushServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) return existing;
    return await navigator.serviceWorker.register(PUSH_SW_URL, { scope: '/' });
  } catch (err) {
    console.warn('Service worker registration failed:', err);
    return null;
  }
}

export async function getActiveBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  const registration = await getPushServiceWorkerRegistration();
  if (!registration) return null;
  try {
    await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch (err) {
    console.warn('Failed getting browser push subscription:', err);
    return null;
  }
}

export function isBrowserPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}
