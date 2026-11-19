export type NetworkStatus = 'online' | 'offline' | 'reconnecting';

export type NetworkStatusListener = (status: NetworkStatus) => void;

const RECONNECT_SETTLE_MS = 900;

let initialized = false;
let currentStatus: NetworkStatus = 'online';
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<NetworkStatusListener>();

function readNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function notify(status: NetworkStatus) {
  listeners.forEach((listener) => {
    try {
      listener(status);
    } catch (err) {
      console.warn('Network status listener failed:', err);
    }
  });
}

function setStatus(next: NetworkStatus) {
  if (currentStatus === next) return;
  currentStatus = next;
  notify(currentStatus);
}

function clearReconnectTimer() {
  if (reconnectTimer != null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function handleOffline() {
  clearReconnectTimer();
  setStatus('offline');
}

function handleOnline() {
  if (!readNavigatorOnline()) {
    handleOffline();
    return;
  }

  if (currentStatus === 'online') return;

  setStatus('reconnecting');
  clearReconnectTimer();
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (readNavigatorOnline()) {
      setStatus('online');
    } else {
      setStatus('offline');
    }
  }, RECONNECT_SETTLE_MS);
}

/**
 * Registers a single pair of window online/offline listeners for the whole app.
 * Safe to call many times; subsequent calls are no-ops.
 */
export function initNetworkConnectivity(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  currentStatus = readNavigatorOnline() ? 'online' : 'offline';
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
}

export function getNetworkStatus(): NetworkStatus {
  if (!initialized && typeof window !== 'undefined') {
    initNetworkConnectivity();
  }
  return currentStatus;
}

export function isBrowserOffline(): boolean {
  if (!initialized && typeof window !== 'undefined') {
    initNetworkConnectivity();
  }
  return currentStatus === 'offline' || !readNavigatorOnline();
}

export function isBrowserOnline(): boolean {
  return !isBrowserOffline();
}

export function subscribeNetworkStatus(listener: NetworkStatusListener): () => void {
  initNetworkConnectivity();
  listeners.add(listener);
  listener(currentStatus);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * True when the failure is connectivity/timeout, not an HTTP auth response.
 * A response with a status code (including 401) is never treated as a network failure.
 */
export function isNetworkFailureError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return isBrowserOffline();
  }

  const err = error as {
    code?: string;
    message?: string;
    status?: number;
    response?: { status?: number };
  };

  const httpStatus = err.response?.status ?? err.status;
  if (typeof httpStatus === 'number') return false;
  if (err.response) return false;

  const code = String(err.code || '');
  const message = String(err.message || '').toLowerCase();

  if (
    code === 'ERR_NETWORK' ||
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    code === 'ENETUNREACH' ||
    code === 'ERR_INTERNET_DISCONNECTED'
  ) {
    return true;
  }

  if (
    message.includes('network error') ||
    message.includes('failed to fetch') ||
    message.includes('timeout') ||
    message.includes('err_network') ||
    message.includes('internet disconnected')
  ) {
    return true;
  }

  return isBrowserOffline();
}
