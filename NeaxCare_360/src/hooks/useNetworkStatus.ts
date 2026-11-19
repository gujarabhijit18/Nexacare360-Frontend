import { useEffect, useState } from 'react';
import {
  getNetworkStatus,
  initNetworkConnectivity,
  subscribeNetworkStatus,
  type NetworkStatus,
} from '@/utils/networkConnectivity';

export function useNetworkStatus() {
  const [status, setStatus] = useState<NetworkStatus>(() => getNetworkStatus());

  useEffect(() => {
    initNetworkConnectivity();
    return subscribeNetworkStatus(setStatus);
  }, []);

  return {
    status,
    isOnline: status === 'online',
    isOffline: status === 'offline',
    isReconnecting: status === 'reconnecting',
  };
}
