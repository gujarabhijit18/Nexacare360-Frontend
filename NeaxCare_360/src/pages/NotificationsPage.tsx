import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, BellOff, Search, RefreshCw, CheckCheck,
  Siren, Pill, Stethoscope, HeartPulse, User, ClipboardList, Server,
  Clock, Check, ChevronRight, X, AlertTriangle, ArrowUpDown, Volume2, VolumeX,
  Timer, CircleDot, Inbox, ChevronLeft, Loader2, Smartphone, Trash2
} from 'lucide-react';
import {
  CATEGORY_CONFIG, PRIORITY_CONFIG, STATUS_CONFIG,
  type NurseNotification, type NotificationCategory, type NotificationStatus,
  type NotificationAction, type NotificationPriority,
} from '@/data/nurseNotifications';
import {
  getNotificationsApi,
  getNotificationCategoryCountsApi,
  getUnreadNotificationCountApi,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  subscribePushNotificationApi,
  unsubscribePushNotificationApi,
} from '@/services/notificationService';
import type { NotificationItem, GetNotificationsParams } from '@/types/notification';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { useToast } from '@/hooks/useToast';

const PUSH_SUBSCRIPTION_STORAGE_KEY = 'nexacare_web_push_subscription';
const PUSH_SW_URL = '/push-sw.js';

type StoredPushSubscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function readStoredPushSubscription(): StoredPushSubscription | null {
  try {
    const raw = localStorage.getItem(PUSH_SUBSCRIPTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPushSubscription;
    if (parsed?.endpoint && parsed?.p256dh && parsed?.auth) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

function writeStoredPushSubscription(payload: StoredPushSubscription | null) {
  if (!payload) {
    localStorage.removeItem(PUSH_SUBSCRIPTION_STORAGE_KEY);
    return;
  }
  localStorage.setItem(PUSH_SUBSCRIPTION_STORAGE_KEY, JSON.stringify(payload));
}

function pushSubscriptionToPayload(subscription: PushSubscription): StoredPushSubscription {
  const json = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
  };
}

async function getPushServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;
  try {
    return await navigator.serviceWorker.register(PUSH_SW_URL, { scope: '/' });
  } catch {
    return null;
  }
}

async function getActiveBrowserPushSubscription(): Promise<PushSubscription | null> {
  const registration = await getPushServiceWorkerRegistration();
  if (!registration) return null;
  await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

type FilterTab = 'all' | NotificationCategory | 'completed' | 'unread';

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical Alerts' },
  { id: 'medication', label: 'Medication' },
  { id: 'doctor', label: 'Doctor Orders' },
  { id: 'vitals', label: 'Vitals' },
  { id: 'patient', label: 'Patient Updates' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'system', label: 'System' },
  { id: 'completed', label: 'Completed' },
  { id: 'unread', label: 'Unread' },
];

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  critical: Siren, medication: Pill, doctor: Stethoscope,
  vitals: HeartPulse, patient: User, tasks: ClipboardList, system: Server,
};

const PRIORITY_SORT: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return 'Just now';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    if (isNaN(diffMs) || diffMs < 0) return 'Just now';
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} min ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  } catch {
    return 'Just now';
  }
}

function mapApiNotificationToNurseNotification(item: NotificationItem): NurseNotification {
  const pRaw = (item.priority || 'NORMAL').toLowerCase();
  let priority: NotificationPriority = 'medium';
  if (pRaw.includes('crit')) priority = 'critical';
  else if (pRaw.includes('high')) priority = 'high';
  else if (pRaw.includes('low')) priority = 'low';
  else priority = 'medium';

  const typeRaw = (item.notification_type || '').toLowerCase();
  const titleRaw = (item.title || '').toLowerCase();
  const catRaw = (item.category || '').toLowerCase();

  let category: NotificationCategory = 'patient';
  if (catRaw === 'critical' || priority === 'critical' || typeRaw.includes('critical') || titleRaw.includes('critical')) {
    category = 'critical';
  } else if (catRaw === 'medication' || typeRaw.includes('med') || typeRaw.includes('prescript') || titleRaw.includes('medication')) {
    category = 'medication';
  } else if (catRaw === 'doctor' || catRaw === 'doctors' || typeRaw.includes('doctor') || typeRaw.includes('appoint') || titleRaw.includes('doctor') || titleRaw.includes('appointment')) {
    category = 'doctor';
  } else if (catRaw === 'vitals' || typeRaw.includes('vital') || titleRaw.includes('vital')) {
    category = 'vitals';
  } else if (catRaw === 'tasks' || typeRaw.includes('task') || titleRaw.includes('task')) {
    category = 'tasks';
  } else if (catRaw === 'system' || typeRaw.includes('system') || titleRaw.includes('system') || titleRaw.includes('server')) {
    category = 'system';
  } else {
    category = 'patient';
  }

  const status: NotificationStatus = item.is_read ? 'read' : 'unread';

  return {
    id: String(item.id),
    category,
    priority,
    status,
    title: item.title || 'Notification',
    description: item.message || '',
    timestamp: item.created_at || new Date().toISOString(),
    relativeTime: formatRelativeTime(item.created_at),
    actions: [
      { label: 'View Details', variant: 'primary' },
      { label: 'Acknowledge', variant: 'secondary' },
    ],
  };
}

// ─── Notification Card ─────────────────────────────────────────────
function NotificationCard({
  notification: n, isSelected, onSelect,
}: {
  notification: NurseNotification; isSelected: boolean; onSelect: (n: NurseNotification) => void;
}) {
  const cat = CATEGORY_CONFIG[n.category] || CATEGORY_CONFIG.system;
  const pri = PRIORITY_CONFIG[n.priority] || PRIORITY_CONFIG.low;
  const Icon = CATEGORY_ICONS[n.category] || Bell;
  const isUnread = n.status === 'unread';
  const isCritical = n.priority === 'critical';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2 }}
      onClick={() => onSelect(n)}
      className={`
        group relative flex gap-3 p-4 rounded-xl border cursor-pointer transition-all
        ${isSelected ? 'ring-1 ring-indigo-500/50 border-indigo-500/30 bg-indigo-500/5' : ''}
        ${isUnread
          ? `${cat.bg} ${cat.border} hover:border-opacity-60`
          : 'bg-white/[0.02] border-white/5 opacity-70 hover:opacity-100'
        }
        ${isCritical && isUnread ? 'animate-[pulse-border_2s_ease-in-out_infinite]' : ''}
      `}
    >
      {/* Unread dot */}
      {isUnread && (
        <div className="absolute top-3 right-3">
          <span className={`block h-2.5 w-2.5 rounded-full ${pri.dot} ${isCritical ? 'animate-ping' : ''}`} />
          <span className={`absolute top-0 block h-2.5 w-2.5 rounded-full ${pri.dot}`} />
        </div>
      )}

      {/* Icon */}
      <div className={`shrink-0 h-10 w-10 rounded-xl ${cat.bg} border ${cat.border} flex items-center justify-center ${cat.color} ${isCritical && isUnread ? 'animate-pulse' : ''}`}>
        <Icon size={18} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className={`text-sm font-bold ${isUnread ? 'text-white' : 'text-neutral-300'} truncate`}>{n.title}</h4>
          <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${pri.bg} ${pri.color}`}>{pri.label}</span>
        </div>

        {n.patient && (
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <img src={n.patient.photo} alt="" className="h-5 w-5 rounded-full bg-neutral-700" />
            <span className="font-semibold text-neutral-300">{n.patient.name}</span>
            <span className="text-neutral-500">·</span>
            <span>{n.patient.id}</span>
            <span className="text-neutral-500">·</span>
            <span>{n.patient.room}</span>
          </div>
        )}

        <p className="text-xs text-neutral-400 leading-relaxed">
          <ExpandableText text={n.description} maxLength={80} />
        </p>

        {n.medication && (
          <div className="flex items-center gap-3 text-[10px] font-mono text-blue-300/70 mt-1">
            <span className="flex items-center gap-1"><Pill size={10} />{n.medication.name}</span>
            <span>{n.medication.dosage}</span>
            <span>{n.medication.route}</span>
            <span className="flex items-center gap-1"><Timer size={10} />{n.medication.scheduledTime}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-neutral-500 flex items-center gap-1">
            <Clock size={10} /> {n.relativeTime}
          </span>
          <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
            {n.actions.slice(0, 2).map((a) => (
              <ActionButton key={a.label} action={a} size="sm" />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Action Button ─────────────────────────────────────────────────
function ActionButton({ action, size = 'md' }: { action: NotificationAction; size?: 'sm' | 'md' }) {
  const base = size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-1.5 text-xs';
  const variants: Record<string, string> = {
    primary: 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500/50',
    secondary: 'bg-white/5 hover:bg-white/10 text-neutral-300 border-white/10',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500/50',
    ghost: 'hover:bg-white/5 text-neutral-400 border-transparent',
  };
  return (
    <button
      onClick={(e) => e.stopPropagation()}
      className={`rounded-lg border font-semibold transition-colors cursor-pointer ${base} ${variants[action.variant]}`}
    >
      {action.label}
    </button>
  );
}

// ─── Detail Panel ──────────────────────────────────────────────────
function DetailPanel({ notification: n, onClose }: { notification: NurseNotification; onClose: () => void }) {
  const cat = CATEGORY_CONFIG[n.category] || CATEGORY_CONFIG.system;
  const pri = PRIORITY_CONFIG[n.priority] || PRIORITY_CONFIG.low;
  const statusCfg = STATUS_CONFIG[n.status] || STATUS_CONFIG.unread;
  const Icon = CATEGORY_ICONS[n.category] || Bell;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="h-full flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/5">
        <h3 className="text-sm font-bold text-white">Notification Details</h3>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/5 text-neutral-400 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Category + Priority */}
        <div className="flex items-center gap-2">
          <div className={`h-8 w-8 rounded-lg ${cat.bg} border ${cat.border} flex items-center justify-center ${cat.color}`}>
            <Icon size={16} />
          </div>
          <span className={`text-xs font-bold uppercase tracking-wider ${cat.color}`}>{cat.label}</span>
          <span className={`ml-auto text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${pri.bg} ${pri.color}`}>{pri.label}</span>
        </div>

        {/* Title */}
        <h2 className="text-lg font-bold text-white leading-tight">{n.title}</h2>
        <p className="text-sm text-neutral-400 leading-relaxed whitespace-pre-wrap break-words">
          {n.description}
        </p>

        {/* Patient Info */}
        {n.patient && (
          <div className="rounded-xl bg-white/[0.03] border border-white/5 p-4 space-y-3">
            <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">Patient Information</h4>
            <div className="flex items-center gap-3">
              <img src={n.patient.photo} alt="" className="h-12 w-12 rounded-xl bg-neutral-700" />
              <div>
                <p className="text-sm font-bold text-white">{n.patient.name}</p>
                <p className="text-xs text-neutral-400">{n.patient.id} · {n.patient.room}</p>
              </div>
            </div>
          </div>
        )}

        {/* Medication Details */}
        {n.medication && (
          <div className="rounded-xl bg-blue-500/5 border border-blue-500/20 p-4 space-y-2">
            <h4 className="text-xs font-bold text-blue-300 uppercase tracking-wider">Medication Details</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-neutral-500">Medicine:</span> <span className="text-blue-200 font-semibold">{n.medication.name}</span></div>
              <div><span className="text-neutral-500">Dosage:</span> <span className="text-blue-200 font-semibold">{n.medication.dosage}</span></div>
              <div><span className="text-neutral-500">Route:</span> <span className="text-blue-200 font-semibold">{n.medication.route}</span></div>
              <div><span className="text-neutral-500">Scheduled:</span> <span className="text-blue-200 font-semibold">{n.medication.scheduledTime}</span></div>
            </div>
            {n.medication.remainingMinutes <= 0 && (
              <div className="flex items-center gap-1 text-[10px] font-bold text-rose-400 mt-1">
                <AlertTriangle size={12} /> Overdue by {Math.abs(n.medication.remainingMinutes)} minutes
              </div>
            )}
          </div>
        )}

        {/* Status + Time */}
        <div className="flex items-center justify-between text-xs">
          <span className={`font-semibold ${statusCfg.color}`}>{statusCfg.label}</span>
          <span className="text-neutral-500 flex items-center gap-1"><Clock size={12} />{n.relativeTime}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 border-t border-white/5 space-y-2">
        {n.actions.map((a) => (
          <button
            key={a.label}
            className={`w-full rounded-xl border font-semibold text-sm py-2.5 transition-colors cursor-pointer ${a.variant === 'primary' ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500/50' :
                a.variant === 'danger' ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500/50' :
                  a.variant === 'secondary' ? 'bg-white/5 hover:bg-white/10 text-neutral-300 border-white/10' :
                    'hover:bg-white/5 text-neutral-400 border-white/5'
              }`}
          >
            {a.label}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

// ─── Category Sidebar ──────────────────────────────────────────────
function CategorySidebar({
  active, onChange, counts,
}: {
  active: FilterTab; onChange: (f: FilterTab) => void; counts: Record<string, number>;
}) {
  const items: { id: FilterTab; label: string; icon: React.ElementType; color: string }[] = [
    { id: 'all', label: 'All', icon: Inbox, color: 'text-neutral-400' },
    { id: 'critical', label: 'Critical', icon: Siren, color: 'text-rose-400' },
    { id: 'medication', label: 'Medication', icon: Pill, color: 'text-blue-400' },
    { id: 'doctor', label: 'Doctors', icon: Stethoscope, color: 'text-purple-400' },
    { id: 'vitals', label: 'Vitals', icon: HeartPulse, color: 'text-amber-400' },
    { id: 'patient', label: 'Updates', icon: User, color: 'text-emerald-400' },
    { id: 'tasks', label: 'Tasks', icon: ClipboardList, color: 'text-cyan-400' },
    { id: 'system', label: 'System', icon: Server, color: 'text-neutral-400' },
    { id: 'unread', label: 'Unread', icon: CircleDot, color: 'text-blue-400' },
    { id: 'completed', label: 'Completed', icon: Check, color: 'text-emerald-400' },
  ];

  return (
    <div className="space-y-1">
      {items.map((it) => {
        const isActive = active === it.id;
        const count = counts[it.id] || 0;
        return (
          <button
            key={it.id}
            onClick={() => onChange(it.id)}
            className={`
              w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer
              ${isActive ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30' : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'}
            `}
          >
            <it.icon size={14} className={isActive ? 'text-indigo-400' : it.color} />
            <span className="flex-1 text-left">{it.label}</span>
            {count > 0 && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${isActive ? 'bg-indigo-500/30 text-indigo-200' : 'bg-white/5 text-neutral-500'}`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── Skeleton Loader ───────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="flex gap-3 p-4 rounded-xl border border-white/5 bg-white/[0.02] animate-pulse">
      <div className="h-10 w-10 rounded-xl bg-white/5" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-3/4 bg-white/5 rounded" />
        <div className="h-2 w-1/2 bg-white/5 rounded" />
        <div className="h-2 w-full bg-white/5 rounded" />
      </div>
    </div>
  );
}

// ─── Browser Push Settings ─────────────────────────────────────────
function BrowserPushCard({
  pushEnabled,
  canUnsubscribe,
  pushPermission,
  pushSupported,
  pushBusy,
  vapidConfigured,
  onEnable,
  onUnsubscribe,
}: {
  pushEnabled: boolean;
  canUnsubscribe: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  pushSupported: boolean;
  pushBusy: boolean;
  vapidConfigured: boolean;
  onEnable: () => void;
  onUnsubscribe: () => void;
}) {
  const statusLabel =
    !pushSupported ? 'Not supported in this browser' :
      pushPermission === 'denied' ? 'Blocked in browser settings' :
        pushEnabled ? 'Subscribed — alerts on this device' :
          pushPermission === 'granted' ? 'Permission granted — not subscribed' :
            'Off — enable for real-time alerts';

  const statusTone =
    pushEnabled ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25' :
      pushPermission === 'denied' ? 'text-rose-400 bg-rose-500/10 border-rose-500/25' :
        'text-neutral-400 bg-white/[0.03] border-white/10';

  return (
    <div className="rounded-xl border border-white/5 bg-gradient-to-br from-indigo-500/[0.07] via-white/[0.02] to-transparent p-4 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className={`shrink-0 h-11 w-11 rounded-xl border flex items-center justify-center ${pushEnabled ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'}`}>
          {pushEnabled ? <Bell size={20} /> : <Smartphone size={20} />}
        </div>
        <div className="min-w-0 space-y-1">
          <h2 className="text-sm font-bold text-white">Browser push notifications</h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Get critical alerts and updates on this device even when NexaCare is in the background.
          </p>
          <span className={`inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-lg border text-[10px] font-semibold ${statusTone}`}>
            <CircleDot size={10} className={pushEnabled ? 'text-emerald-400' : ''} />
            {statusLabel}
          </span>
          {pushSupported && !vapidConfigured && !pushEnabled && (
            <p className="text-[10px] text-amber-400/90 mt-1">
              Server VAPID key is not set in the app environment (VITE_VAPID_PUBLIC_KEY).
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:items-end gap-2 shrink-0">
        {canUnsubscribe ? (
          <>
            <button
              type="button"
              onClick={onUnsubscribe}
              disabled={pushBusy}
              title="DELETE /notifications/push/unsubscribe — remove this device from push alerts"
              className="flex items-center justify-center gap-2 min-w-[11rem] px-4 py-2.5 rounded-xl border border-rose-500/50 bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-rose-950/30"
            >
              {pushBusy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Unsubscribe push
            </button>
            <p className="text-[10px] text-neutral-500 text-center sm:text-right max-w-[11rem]">
              Stops browser push on this device
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={onEnable}
            disabled={pushBusy || !pushSupported || !vapidConfigured || pushPermission === 'denied'}
            className="flex items-center justify-center gap-2 min-w-[11rem] px-4 py-2.5 rounded-xl border border-indigo-500/40 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-900/20"
          >
            {pushBusy ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
            Enable push
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="h-20 w-20 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-4">
        <BellOff size={32} className="text-neutral-600" />
      </div>
      <h3 className="text-lg font-bold text-neutral-300 mb-1">No Notifications</h3>
      <p className="text-sm text-neutral-500 max-w-xs">You're all caught up. New patient alerts, medication reminders, and updates will appear here.</p>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────
export const NotificationsPage: React.FC = () => {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<NurseNotification[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotification, setSelectedNotification] = useState<NurseNotification | null>(null);
  const [sortBy, setSortBy] = useState<'time' | 'priority'>('time');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  useOverlayScrollLock(showMobileDetail && !!selectedNotification);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [unreadCount, setUnreadCount] = useState(0);

  const pushSupported =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  const vapidConfigured = Boolean((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim());

  const [pushEnabled, setPushEnabled] = useState(false);
  const [canUnsubscribePush, setCanUnsubscribePush] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    pushSupported ? Notification.permission : 'unsupported'
  );
  const [pushBusy, setPushBusy] = useState(false);

  const syncPushState = useCallback(async () => {
    if (!pushSupported) {
      setPushEnabled(false);
      setCanUnsubscribePush(false);
      setPushPermission('unsupported');
      return;
    }
    setPushPermission(Notification.permission);
    const stored = readStoredPushSubscription();
    try {
      const browserSub = await getActiveBrowserPushSubscription();
      if (browserSub) {
        const payload = pushSubscriptionToPayload(browserSub);
        writeStoredPushSubscription(payload);
        setPushEnabled(true);
        setCanUnsubscribePush(true);
        return;
      }
    } catch {
      /* fall through to stored */
    }
    const hasStored = !!stored?.endpoint;
    setPushEnabled(hasStored);
    setCanUnsubscribePush(hasStored);
  }, [pushSupported]);

  useEffect(() => {
    void syncPushState();
  }, [syncPushState]);

  const handleEnablePush = useCallback(async () => {
    if (!pushSupported) {
      toast.error('Browser push is not supported on this device.');
      return;
    }
    const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
    if (!vapidPublicKey?.trim()) {
      toast.error('Push is not configured. Set VITE_VAPID_PUBLIC_KEY for this environment.');
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== 'granted') {
        toast.warning('Notification permission was not granted.');
        return;
      }

      const registration = await getPushServiceWorkerRegistration();
      if (!registration) {
        toast.error(
          'Could not register the push service worker. Add push-sw.js to the public folder and reload.'
        );
        return;
      }

      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey.trim()) as any,
        });
      }

      const payload = pushSubscriptionToPayload(subscription);
      if (!payload.p256dh || !payload.auth) {
        toast.error('Could not read push encryption keys from this browser.');
        return;
      }

      await subscribePushNotificationApi(payload);
      writeStoredPushSubscription(payload);
      setPushEnabled(true);
      setCanUnsubscribePush(true);
      toast.success('Browser push notifications enabled.');
    } catch (e) {
      console.error(e);
      const message = e instanceof Error ? e.message : 'Failed to enable push notifications.';
      toast.error(message);
    } finally {
      setPushBusy(false);
    }
  }, [pushSupported, toast]);

  const handleUnsubscribePush = useCallback(async () => {
    if (!window.confirm('Unsubscribe this device from browser push notifications?')) {
      return;
    }

    setPushBusy(true);
    try {
      const stored = readStoredPushSubscription();
      let endpoint = stored?.endpoint;

      try {
        const browserSub = await getActiveBrowserPushSubscription();
        if (browserSub) {
          const payload = pushSubscriptionToPayload(browserSub);
          endpoint = payload.endpoint;
          await browserSub.unsubscribe();
        }
      } catch (e) {
        console.error(e);
      }

      if (!endpoint) {
        toast.warning('No push subscription found on this device.');
        writeStoredPushSubscription(null);
        setPushEnabled(false);
        setCanUnsubscribePush(false);
        return;
      }

      await unsubscribePushNotificationApi({ endpoint });

      writeStoredPushSubscription(null);
      setPushEnabled(false);
      setCanUnsubscribePush(false);
      toast.success('Unsubscribed from push notifications.');
    } catch (e) {
      console.error(e);
      const message = e instanceof Error ? e.message : 'Failed to unsubscribe from push notifications.';
      toast.error(message);
    } finally {
      setPushBusy(false);
    }
  }, [toast]);

  const mapApiToUi = useCallback((apiItems: NotificationItem[]): NurseNotification[] => {
    return apiItems.map(api => {
      const type = api.notification_type || 'system';
      const normalizedCategory = type === 'doctors' ? 'doctor' : type === 'updates' ? 'patient' : type;
      return {
        id: String(api.id),
        category: (normalizedCategory as NotificationCategory),
        priority: (api.priority?.toLowerCase() as NotificationPriority) || 'low',
        status: api.is_read ? 'read' : 'unread',
        title: api.title,
        description: api.message,
        timestamp: api.created_at,
        relativeTime: new Date(api.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
        patient: api.reference_type === 'patient' && api.reference_id ? {
          name: 'Patient ' + api.reference_id,
          id: String(api.reference_id),
          photo: `https://api.dicebear.com/7.x/initials/svg?seed=Patient${api.reference_id}&backgroundColor=1e293b&textColor=94a3b8`,
          room: 'Unknown'
        } : undefined,
        actions: api.reference_id ? [{ label: 'View Details', variant: 'primary' }] : [],
      };
    });
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const [countRes, unreadRes] = await Promise.all([
        getNotificationCategoryCountsApi(),
        getUnreadNotificationCountApi()
      ]);
      const countsData = countRes.data;
      setCounts(prev => ({
        ...prev,
        critical: countsData.critical || 0,
        medication: countsData.medication || 0,
        doctor: countsData.doctors || 0,
        vitals: countsData.vitals || 0,
        patient: countsData.updates || 0,
        tasks: countsData.tasks || 0,
        system: countsData.system || 0,
        unread: countsData.unread || 0,
        completed: countsData.completed || 0,
      }));
      setUnreadCount(unreadRes.data.unread_count || 0);
    } catch (e) {
      console.error('Failed to load counts:', e);
    }
  }, []);

  const loadData = useCallback(async (page: number = 1) => {
    setIsLoading(true);
    try {
      const params: GetNotificationsParams = { page, limit: 20 };

      if (activeTab === 'unread') params.is_read = false;
      else if (activeTab === 'completed') params.category = 'completed';
      else if (activeTab !== 'all') {
        const catMap: Record<string, string> = { doctor: 'doctors', patient: 'updates' };
        params.category = catMap[activeTab] || activeTab;
      }

      const res = await getNotificationsApi(params);

      setNotifications(mapApiToUi(res.data.items || []));
      setTotalPages(res.data.pages || 1);
      setTotalItems(res.data.total || 0);
      setCurrentPage(res.data.page || 1);

      if (activeTab === 'all') {
        setCounts(prev => ({ ...prev, all: res.data.total || 0 }));
      }

      await refreshCounts();
    } catch (e) {
      console.error('Failed to load notifications:', e);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, mapApiToUi, refreshCounts]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const timer = setTimeout(() => loadData(1), 0);
    return () => clearTimeout(timer);
  }, [activeTab, loadData]);

  const handleRefresh = useCallback(() => {
    loadData(currentPage);
  }, [loadData, currentPage]);

  const handleMarkAllRead = useCallback(async () => {
    try {
      await markAllNotificationsAsReadApi();
      setNotifications(prev => prev.map(n => ({ ...n, status: 'read' as NotificationStatus })));
      await refreshCounts();
    } catch (e) {
      console.error(e);
    }
  }, [refreshCounts]);

  const handleSelect = useCallback(async (n: NurseNotification) => {
    setSelectedNotification(n);
    setShowMobileDetail(true);
    if (n.status === 'unread') {
      try {
        await markNotificationAsReadApi(Number(n.id));
        setNotifications((prev) => prev.map((x) => x.id === n.id ? { ...x, status: 'read' as NotificationStatus } : x));
        await refreshCounts();
      } catch (e) {
        console.error(e);
      }
    }
  }, [refreshCounts]);

  const filtered = useMemo(() => {
    let list = [...notifications];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((n) =>
        n.title.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) =>
      sortBy === 'priority'
        ? (PRIORITY_SORT[a.priority] || 9) - (PRIORITY_SORT[b.priority] || 9)
        : new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return list;
  }, [notifications, searchQuery, sortBy]);

  return (
    <ResponsiveLayout className="space-y-5 text-left" fullWidth padding="none" noOverflow>
      {/* ── Header ─────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Notifications</h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold animate-pulse">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-xs text-neutral-400 mt-1">Monitor patient alerts, medication reminders, and doctor instructions.</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notifications..."
              className="pl-9 pr-4 py-2 rounded-xl bg-white/[0.03] border border-white/5 text-xs text-white placeholder-neutral-500 outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 w-56 transition-colors"
            />
          </div>

          <button
            onClick={() => setSortBy(sortBy === 'time' ? 'priority' : 'time')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5 text-xs text-neutral-400 hover:text-white hover:border-white/10 transition-colors cursor-pointer"
            title={`Sort by ${sortBy === 'time' ? 'priority' : 'time'}`}
          >
            <ArrowUpDown size={13} />
            {sortBy === 'time' ? 'Latest' : 'Priority'}
          </button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 rounded-xl bg-white/[0.03] border border-white/5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            title={soundEnabled ? 'Mute' : 'Unmute'}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>

          <button
            onClick={handleRefresh}
            className={`p-2 rounded-xl bg-white/[0.03] border border-white/5 text-neutral-400 hover:text-white transition-colors cursor-pointer ${isRefreshing || isLoading ? 'animate-spin' : ''}`}
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>

          {canUnsubscribePush && (
            <button
              type="button"
              onClick={handleUnsubscribePush}
              disabled={pushBusy}
              title="Unsubscribe browser push (DELETE)"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/35 font-bold text-xs cursor-pointer transition-colors disabled:opacity-50"
            >
              {pushBusy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              Unsubscribe push
            </button>
          )}

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 font-bold text-xs cursor-pointer transition-colors"
            >
              <CheckCheck size={13} />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <BrowserPushCard
        pushEnabled={pushEnabled}
        canUnsubscribe={canUnsubscribePush}
        pushPermission={pushPermission}
        pushSupported={pushSupported}
        pushBusy={pushBusy}
        vapidConfigured={vapidConfigured}
        onEnable={handleEnablePush}
        onUnsubscribe={handleUnsubscribePush}
      />

      {/* ── Filter Tabs (mobile-friendly horizontal scroll) ── */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${activeTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'text-neutral-400 hover:text-white hover:bg-white/5 bg-white/[0.02]'
              }`}
          >
            {tab.label}
            {(counts[tab.id] || 0) > 0 && (
              <span className="ml-1.5 text-[9px] opacity-70">({counts[tab.id]})</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Main Layout ─────────────────────────────── */}
      <div className="flex gap-5 min-h-[calc(100vh-220px)]">
        {/* Left: Category sidebar (desktop) */}
        <div className="hidden lg:block w-48 shrink-0">
          <div className="sticky top-4 rounded-xl bg-white/[0.02] border border-white/5 p-3">
            <h3 className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-3 px-2">Categories</h3>
            <CategorySidebar active={activeTab} onChange={setActiveTab} counts={counts} />
          </div>
        </div>

        {/* Center: Notification list */}
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-2.5 max-h-[calc(100vh-240px)] overflow-y-auto pr-1 scrollbar-thin">
              <AnimatePresence mode="popLayout">
                {filtered.map((n) => (
                  <NotificationCard
                    key={n.id}
                    notification={n}
                    isSelected={selectedNotification?.id === n.id}
                    onSelect={handleSelect}
                  />
                ))}
              </AnimatePresence>

              <div className="flex items-center justify-between py-4 mt-2 border-t border-white/5">
                <button
                  onClick={() => loadData(currentPage - 1)}
                  disabled={currentPage <= 1 || isLoading}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} /> Previous
                </button>
                <p className="text-[10px] text-neutral-600">Showing page {currentPage} of {Math.max(totalPages, 1)} (Total: {totalItems})</p>
                <button
                  onClick={() => loadData(currentPage + 1)}
                  disabled={currentPage >= totalPages || isLoading}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Detail panel (desktop) */}
        <div className="hidden xl:block w-80 shrink-0">
          <div className="sticky top-4 rounded-xl bg-white/[0.02] border border-white/5 h-[calc(100vh-240px)] overflow-hidden">
            <AnimatePresence mode="wait">
              {selectedNotification ? (
                <DetailPanel
                  key={selectedNotification.id}
                  notification={selectedNotification}
                  onClose={() => setSelectedNotification(null)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-6">
                  <div className="h-14 w-14 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-3">
                    <Bell size={24} className="text-neutral-600" />
                  </div>
                  <p className="text-xs text-neutral-500">Select a notification to view details</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ── Mobile Detail Overlay ──────────────────── */}
      <AnimatePresence>
        {showMobileDetail && selectedNotification && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm xl:hidden"
            onClick={() => setShowMobileDetail(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 h-full w-full max-w-md bg-[#0a0e1a] border-l border-white/5"
              onClick={(e) => e.stopPropagation()}
            >
              <DetailPanel
                notification={selectedNotification}
                onClose={() => setShowMobileDetail(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ResponsiveLayout>
  );
};
