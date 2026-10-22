import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Copy,
  ExternalLink,
  Info,
  Key,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Smartphone,
  Trash2,
  X,
  AlertCircle,
  Building,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/useToast';
import {
  subscribePushNotificationApi,
  unsubscribePushNotificationApi,
} from '@/services/notificationService';
import {
  isBrowserPushSupported,
  readStoredPushSubscription,
  writeStoredPushSubscription,
  pushSubscriptionToPayload,
  getPushServiceWorkerRegistration,
  getActiveBrowserPushSubscription,
  urlBase64ToUint8Array,
  StoredPushSubscription,
} from '@/utils/pushNotification';

interface PushSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'subscribe' | 'unsubscribe' | 'info';
  onSubscriptionChange?: () => void;
}

export const PushSubscriptionModal: React.FC<PushSubscriptionModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'subscribe',
  onSubscriptionChange,
}) => {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'subscribe' | 'unsubscribe' | 'info'>(initialTab);
  const [subscribeMode, setSubscribeMode] = useState<'quick' | 'manual'>('quick');

  // Form States - Subscribe
  const [subEndpoint, setSubEndpoint] = useState('');
  const [subP256dh, setSubP256dh] = useState('');
  const [subAuth, setSubAuth] = useState('');
  const [subHospitalId, setSubHospitalId] = useState('');
  const [customVapidKey, setCustomVapidKey] = useState('');
  const [showVapidInput, setShowVapidInput] = useState(false);

  // Form States - Unsubscribe
  const [unsubEndpoint, setUnsubEndpoint] = useState('');
  const [unsubHospitalId, setUnsubHospitalId] = useState('');

  // Status & Loading states
  const [loading, setLoading] = useState(false);
  const [storedSub, setStoredSub] = useState<StoredPushSubscription | null>(null);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [browserSupported, setBrowserSupported] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const envVapid = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() || '';

  // Initialize and check status
  const checkStatus = useCallback(async () => {
    const supported = isBrowserPushSupported();
    setBrowserSupported(supported);

    if (supported) {
      setBrowserPermission(Notification.permission);
      try {
        const browserSub = await getActiveBrowserPushSubscription();
        if (browserSub) {
          const payload = pushSubscriptionToPayload(browserSub);
          const full: StoredPushSubscription = {
            ...payload,
            subscribedAt: new Date().toISOString(),
          };
          writeStoredPushSubscription(full);
          setStoredSub(full);
          setUnsubEndpoint(payload.endpoint);
          return;
        }
      } catch (err) {
        console.warn('Error reading browser subscription:', err);
      }
    } else {
      setBrowserPermission('unsupported');
    }

    const stored = readStoredPushSubscription();
    setStoredSub(stored);
    if (stored?.endpoint) {
      setUnsubEndpoint(stored.endpoint);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      void checkStatus();

      // Prefill hospital id from localStorage if present
      const storedHId = localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId') || '';
      if (storedHId) {
        setSubHospitalId(storedHId);
        setUnsubHospitalId(storedHId);
      }
    }
  }, [isOpen, initialTab, checkStatus]);

  const copyToClipboard = (text: string, fieldId: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Helper: auto-fill form from browser subscription if exists
  const handleAutoFillFromBrowser = async () => {
    try {
      const browserSub = await getActiveBrowserPushSubscription();
      if (!browserSub) {
        const stored = readStoredPushSubscription();
        if (stored) {
          setSubEndpoint(stored.endpoint);
          setSubP256dh(stored.p256dh);
          setSubAuth(stored.auth);
          toast.success('Filled with stored device subscription credentials.');
          return;
        }
        toast.warning('No active push subscription detected in this browser.');
        return;
      }
      const payload = pushSubscriptionToPayload(browserSub);
      setSubEndpoint(payload.endpoint);
      setSubP256dh(payload.p256dh);
      setSubAuth(payload.auth);
      toast.success('Successfully populated keys from browser push manager!');
    } catch (err) {
      toast.error('Failed reading browser subscription.');
    }
  };

  // 1. ONE-CLICK BROWSER SUBSCRIBE (POST /api/v1/notifications/push/subscribe)
  const handleOneClickSubscribe = async () => {
    if (!browserSupported) {
      toast.error('Push notifications are not supported in this browser.');
      return;
    }

    const activeVapid = customVapidKey.trim() || envVapid;
    if (!activeVapid) {
      setShowVapidInput(true);
      toast.warning('Please enter a VAPID Public Key to subscribe this browser.');
      return;
    }

    setLoading(true);
    try {
      // 1. Request permission
      const perm = await Notification.requestPermission();
      setBrowserPermission(perm);
      if (perm !== 'granted') {
        toast.error('Notification permission was blocked or denied in the browser.');
        return;
      }

      // 2. Register Service Worker
      const registration = await getPushServiceWorkerRegistration();
      if (!registration) {
        toast.error('Could not register service worker /push-sw.js.');
        return;
      }

      await navigator.serviceWorker.ready;

      // 3. Subscribe or get existing
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(activeVapid) as any,
        });
      }

      const payload = pushSubscriptionToPayload(subscription);
      if (!payload.endpoint || !payload.p256dh || !payload.auth) {
        toast.error('Failed to extract encryption keys from browser PushManager.');
        return;
      }

      // 4. API Request: POST /api/v1/notifications/push/subscribe
      const res = await subscribePushNotificationApi(
        payload,
        subHospitalId.trim() ? subHospitalId.trim() : null
      );

      const savedData: StoredPushSubscription = {
        ...payload,
        subscribedAt: new Date().toISOString(),
        hospitalId: subHospitalId.trim() || undefined,
      };

      writeStoredPushSubscription(savedData);
      setStoredSub(savedData);
      setUnsubEndpoint(payload.endpoint);

      toast.success(res.message || 'Successfully subscribed to push notifications!');
      onSubscriptionChange?.();
      setActiveTab('info');
    } catch (error: any) {
      console.error('Subscription error:', error);
      const msg = error?.message || 'Failed to subscribe to push notifications.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // 2. MANUAL SUBSCRIBE FORM (POST /api/v1/notifications/push/subscribe)
  const handleManualSubscribeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subEndpoint.trim()) {
      toast.error('Please enter the Push Endpoint URL.');
      return;
    }
    if (!subP256dh.trim()) {
      toast.error('Please enter the p256dh key.');
      return;
    }
    if (!subAuth.trim()) {
      toast.error('Please enter the auth key.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        endpoint: subEndpoint.trim(),
        p256dh: subP256dh.trim(),
        auth: subAuth.trim(),
      };

      // API Request: POST /api/v1/notifications/push/subscribe
      const res = await subscribePushNotificationApi(
        payload,
        subHospitalId.trim() ? subHospitalId.trim() : null
      );

      const savedData: StoredPushSubscription = {
        ...payload,
        subscribedAt: new Date().toISOString(),
        hospitalId: subHospitalId.trim() || undefined,
      };

      writeStoredPushSubscription(savedData);
      setStoredSub(savedData);
      setUnsubEndpoint(payload.endpoint);

      toast.success(res.message || 'Successfully subscribed to push notifications!');
      onSubscriptionChange?.();
      setActiveTab('info');
    } catch (error: any) {
      console.error('Push subscribe failed:', error);
      const msg = error?.message || 'Failed to subscribe push notification.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // 3. UNSUBSCRIBE (DELETE /api/v1/notifications/push/unsubscribe)
  const handleUnsubscribeSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const targetEndpoint = unsubEndpoint.trim() || storedSub?.endpoint?.trim();
    if (!targetEndpoint) {
      toast.error('Please specify an endpoint URL to unsubscribe.');
      return;
    }

    setLoading(true);
    try {
      // Step 1: Also unregister from browser PushManager if this is the active browser
      try {
        const browserSub = await getActiveBrowserPushSubscription();
        if (browserSub && (browserSub.endpoint === targetEndpoint || !unsubEndpoint.trim())) {
          await browserSub.unsubscribe();
        }
      } catch (browserErr) {
        console.warn('Browser unsubscription skipped/failed:', browserErr);
      }

      // Step 2: Call API DELETE /api/v1/notifications/push/unsubscribe
      const res = await unsubscribePushNotificationApi(
        { endpoint: targetEndpoint },
        unsubHospitalId.trim() ? unsubHospitalId.trim() : null
      );

      // Step 3: Clear local storage if matching
      if (storedSub?.endpoint === targetEndpoint || !storedSub) {
        writeStoredPushSubscription(null);
        setStoredSub(null);
        setUnsubEndpoint('');
      }

      toast.success(res.message || 'Successfully unsubscribed from push notifications!');
      onSubscriptionChange?.();
      onClose();
    } catch (error: any) {
      console.error('Push unsubscribe failed:', error);
      const msg = error?.message || 'Failed to unsubscribe from push notifications.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Send a test local notification to preview
  const handleTestLocalNotification = () => {
    if (!('Notification' in window)) {
      toast.error('Browser does not support desktop notifications.');
      return;
    }
    if (Notification.permission !== 'granted') {
      toast.warning('Notification permission is not granted in your browser.');
      return;
    }
    try {
      new Notification('NexaCare 360 Test Alert', {
        body: 'Push alerts are working perfectly! You will receive patient alarms & vital updates here.',
        icon: '/favicon.svg',
      });
      toast.success('Test notification triggered!');
    } catch (e) {
      toast.error('Could not trigger test notification.');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto bg-[#0b101b] border border-white/10 text-white p-0 gap-0 rounded-2xl shadow-2xl">
        {/* Modal Header */}
        <div className="relative p-6 border-b border-white/10 bg-gradient-to-r from-indigo-950/40 via-blue-950/30 to-purple-950/20">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
              <BellRing size={20} />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
                Push Notification Settings
                {storedSub?.endpoint ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Subscribed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Not Subscribed
                  </span>
                )}
              </DialogTitle>
              <p className="text-xs text-neutral-400 mt-0.5">
                Manage browser push subscription endpoints (<code className="text-indigo-300 text-[11px]">/notifications/push/*</code>)
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 mt-5 p-1 rounded-xl bg-black/40 border border-white/5">
            <button
              type="button"
              onClick={() => setActiveTab('subscribe')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'subscribe'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Plus size={13} />
              Subscribe (POST)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('unsubscribe')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'unsubscribe'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Trash2 size={13} />
              Unsubscribe (DELETE)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'info'
                  ? 'bg-white/10 text-white'
                  : 'text-neutral-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Info size={13} />
              Status & Keys
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* TAB 1: SUBSCRIBE (POST) */}
          {activeTab === 'subscribe' && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* API Route Info Banner */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300">
                <span className="font-mono text-[11px] flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">POST</span>
                  /api/v1/notifications/push/subscribe
                </span>
                <span className="text-[10px] text-neutral-400">application/json</span>
              </div>

              {/* Mode Switcher */}
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <div className="text-xs font-semibold text-neutral-300">Subscription Mode:</div>
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSubscribeMode('quick')}
                    className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                      subscribeMode === 'quick' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    One-Click Browser
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubscribeMode('manual')}
                    className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                      subscribeMode === 'manual' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Manual Form
                  </button>
                </div>
              </div>

              {/* OPTION A: ONE-CLICK QUICK SUBSCRIBE */}
              {subscribeMode === 'quick' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400 shrink-0">
                        <Smartphone size={20} />
                      </div>
                      <div className="text-xs space-y-1">
                        <h4 className="font-bold text-white text-sm">Register Active Device</h4>
                        <p className="text-neutral-400 leading-relaxed">
                          Automatically generates the browser push subscription keys (<code className="text-indigo-300">endpoint</code>, <code className="text-indigo-300">p256dh</code>, <code className="text-indigo-300">auth</code>) and syncs them directly to the backend.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5 text-xs">
                      <div>
                        <span className="text-neutral-500">Browser Push Support:</span>{' '}
                        <span className={browserSupported ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {browserSupported ? 'Supported' : 'Unsupported'}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Permission:</span>{' '}
                        <span className="capitalize font-semibold text-neutral-300">{browserPermission}</span>
                      </div>
                    </div>
                  </div>

                  {/* Optional Super Admin Hospital ID Header */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-neutral-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Building size={12} className="text-neutral-400" />
                        X-Hospital-Id <span className="text-[10px] text-neutral-500 font-normal">(Optional header override)</span>
                      </span>
                    </label>
                    <Input
                      type="text"
                      placeholder="e.g. 1"
                      value={subHospitalId}
                      onChange={(e) => setSubHospitalId(e.target.value)}
                      className="bg-black/30 border-white/10 text-xs h-9"
                    />
                  </div>

                  {/* VAPID Public Key Config */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400 flex items-center gap-1">
                        <Key size={12} />
                        VAPID Public Key
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowVapidInput(!showVapidInput)}
                        className="text-indigo-400 hover:text-indigo-300 text-[11px] underline cursor-pointer"
                      >
                        {showVapidInput ? 'Hide key input' : envVapid ? 'Custom Key override' : 'Enter VAPID Key'}
                      </button>
                    </div>

                    {showVapidInput || !envVapid ? (
                      <Input
                        type="text"
                        placeholder="Paste application server VAPID public key"
                        value={customVapidKey}
                        onChange={(e) => setCustomVapidKey(e.target.value)}
                        className="bg-black/30 border-white/10 text-xs font-mono h-9"
                      />
                    ) : (
                      <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
                        <Check size={12} className="text-emerald-400" /> Loaded from environment variable (<code className="text-neutral-400">VITE_VAPID_PUBLIC_KEY</code>)
                      </div>
                    )}
                  </div>

                  {/* One click submit button */}
                  <Button
                    type="button"
                    onClick={handleOneClickSubscribe}
                    disabled={loading || !browserSupported}
                    className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 text-white font-bold text-xs py-3 rounded-xl shadow-lg shadow-indigo-900/30 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={15} className="animate-spin mr-1.5" />
                        Subscribing Browser...
                      </>
                    ) : (
                      <>
                        <Bell size={15} className="mr-1.5" />
                        Subscribe Current Browser Device
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                /* OPTION B: MANUAL FORM */
                <form onSubmit={handleManualSubscribeSubmit} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-neutral-400">Provide push credentials directly:</span>
                    <button
                      type="button"
                      onClick={handleAutoFillFromBrowser}
                      className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <RefreshCw size={11} /> Auto-fill from Browser
                    </button>
                  </div>

                  {/* Endpoint Input */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-300 flex items-center justify-between">
                      <span>Endpoint URL <span className="text-rose-400">*</span></span>
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="https://fcm.googleapis.com/fcm/send/..."
                      value={subEndpoint}
                      onChange={(e) => setSubEndpoint(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0b0f19] p-2.5 text-xs font-mono text-neutral-200 placeholder:text-neutral-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 resize-none"
                    />
                  </div>

                  {/* p256dh and auth Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-300">
                        p256dh Key <span className="text-rose-400">*</span>
                      </label>
                      <Input
                        required
                        type="text"
                        placeholder="Public client key..."
                        value={subP256dh}
                        onChange={(e) => setSubP256dh(e.target.value)}
                        className="bg-black/30 border-white/10 text-xs font-mono h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-neutral-300">
                        auth Secret <span className="text-rose-400">*</span>
                      </label>
                      <Input
                        required
                        type="text"
                        placeholder="Authentication secret..."
                        value={subAuth}
                        onChange={(e) => setSubAuth(e.target.value)}
                        className="bg-black/30 border-white/10 text-xs font-mono h-9"
                      />
                    </div>
                  </div>

                  {/* X-Hospital-Id Input */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-300">
                      X-Hospital-Id <span className="text-[10px] text-neutral-500 font-normal">(Tenant ID Header, optional)</span>
                    </label>
                    <Input
                      type="text"
                      placeholder="e.g. 1"
                      value={subHospitalId}
                      onChange={(e) => setSubHospitalId(e.target.value)}
                      className="bg-black/30 border-white/10 text-xs h-9"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs py-2.5 rounded-xl shadow-lg shadow-indigo-900/30 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={14} className="animate-spin mr-1.5" />
                          Submitting Payload...
                        </>
                      ) : (
                        <>
                          <Plus size={14} className="mr-1.5" />
                          POST Subscribe Notification
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </motion.div>
          )}

          {/* TAB 2: UNSUBSCRIBE (DELETE) */}
          {activeTab === 'unsubscribe' && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* API Route Info Banner */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                <span className="font-mono text-[11px] flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">DELETE</span>
                  /api/v1/notifications/push/unsubscribe
                </span>
                <span className="text-[10px] text-neutral-400">application/json</span>
              </div>

              <div className="p-3.5 rounded-xl border border-rose-500/20 bg-rose-500/5 text-xs text-rose-300 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertCircle size={14} className="text-rose-400" />
                  Remove Device Subscription
                </p>
                <p className="text-[11px] text-neutral-400">
                  Unsubscribing removes your browser registration endpoint from receiving push alerts for patient vitals, medications, and emergency alerts.
                </p>
              </div>

              <form onSubmit={handleUnsubscribeSubmit} className="space-y-3.5">
                {/* Endpoint to Unsubscribe */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-neutral-300">
                      Target Endpoint <span className="text-rose-400">*</span>
                    </label>
                    {storedSub?.endpoint && (
                      <button
                        type="button"
                        onClick={() => setUnsubEndpoint(storedSub.endpoint)}
                        className="text-[11px] text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
                      >
                        Reset to current device
                      </button>
                    )}
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="https://fcm.googleapis.com/fcm/send/..."
                    value={unsubEndpoint}
                    onChange={(e) => setUnsubEndpoint(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0f19] p-2.5 text-xs font-mono text-neutral-200 placeholder:text-neutral-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500 resize-none"
                  />
                </div>

                {/* X-Hospital-Id Header */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-300">
                    X-Hospital-Id <span className="text-[10px] text-neutral-500 font-normal">(Tenant ID Header, optional)</span>
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. 1"
                    value={unsubHospitalId}
                    onChange={(e) => setUnsubHospitalId(e.target.value)}
                    className="bg-black/30 border-white/10 text-xs h-9"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={loading || !unsubEndpoint.trim()}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-3 rounded-xl shadow-lg shadow-rose-950/40 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={14} className="animate-spin mr-1.5" />
                        Unsubscribing Endpoint...
                      </>
                    ) : (
                      <>
                        <Trash2 size={14} className="mr-1.5" />
                        DELETE /notifications/push/unsubscribe
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}

          {/* TAB 3: STATUS & KEYS */}
          {activeTab === 'info' && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* Device Overview Card */}
              <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">Current Device State</h4>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={checkStatus}
                    className="h-7 text-[11px] gap-1 px-2 border-white/10 text-neutral-300 cursor-pointer"
                  >
                    <RefreshCw size={11} /> Refresh
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 space-y-0.5">
                    <span className="text-neutral-500 text-[11px]">Permission</span>
                    <p className="font-semibold text-white capitalize">{browserPermission}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-black/30 border border-white/5 space-y-0.5">
                    <span className="text-neutral-500 text-[11px]">Local Subscription</span>
                    <p className={`font-semibold ${storedSub?.endpoint ? 'text-emerald-400' : 'text-neutral-400'}`}>
                      {storedSub?.endpoint ? 'Active' : 'None'}
                    </p>
                  </div>
                </div>

                {storedSub?.subscribedAt && (
                  <p className="text-[11px] text-neutral-500">
                    Subscribed at: <span className="text-neutral-300 font-mono">{new Date(storedSub.subscribedAt).toLocaleString()}</span>
                  </p>
                )}
              </div>

              {/* Active Subscription Details */}
              {storedSub?.endpoint ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-400 font-semibold">Active Endpoint</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(storedSub.endpoint, 'endpoint')}
                        className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 text-[11px] cursor-pointer"
                      >
                        {copiedField === 'endpoint' ? <Check size={11} /> : <Copy size={11} />}
                        {copiedField === 'endpoint' ? 'Copied' : 'Copy URL'}
                      </button>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 font-mono text-[11px] text-neutral-300 break-all select-all">
                      {storedSub.endpoint}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-neutral-400">
                        <span className="text-[11px]">p256dh</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(storedSub.p256dh, 'p256dh')}
                          className="hover:text-white cursor-pointer"
                        >
                          {copiedField === 'p256dh' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                        </button>
                      </div>
                      <div className="p-2 rounded-lg bg-black/40 border border-white/5 font-mono text-[10px] text-neutral-400 truncate">
                        {storedSub.p256dh}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-neutral-400">
                        <span className="text-[11px]">auth</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(storedSub.auth, 'auth')}
                          className="hover:text-white cursor-pointer"
                        >
                          {copiedField === 'auth' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                        </button>
                      </div>
                      <div className="p-2 rounded-lg bg-black/40 border border-white/5 font-mono text-[10px] text-neutral-400 truncate">
                        {storedSub.auth}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleTestLocalNotification}
                      className="flex-1 text-xs gap-1.5 cursor-pointer"
                    >
                      <Send size={12} /> Test Browser Notification
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => handleUnsubscribeSubmit()}
                      disabled={loading}
                      className="flex-1 text-xs gap-1.5 cursor-pointer"
                    >
                      {loading ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                      Unsubscribe Device
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-white/10 rounded-xl space-y-2">
                  <BellOff size={24} className="mx-auto text-neutral-600" />
                  <p className="text-xs text-neutral-400">No active push subscription registered on this device.</p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setActiveTab('subscribe')}
                    className="bg-indigo-600 hover:bg-indigo-500 text-xs text-white cursor-pointer"
                  >
                    Subscribe Now
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
