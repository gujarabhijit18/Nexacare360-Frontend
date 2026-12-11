import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, BellOff, Search, CheckCheck,
  Siren, Pill, Stethoscope, HeartPulse, User, ClipboardList, Server,
  Clock, Check, ChevronRight, X, AlertTriangle, ArrowUpDown,
  Timer, CircleDot, Inbox, ChevronLeft, Smartphone, Trash2, Plus, BellRing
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
import { PageTitleBlock } from '@/components/ui/typography';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { PushSubscriptionModal } from '@/components/notifications/PushSubscriptionModal';
import {
  readStoredPushSubscription,
  writeStoredPushSubscription,
  pushSubscriptionToPayload,
  getPushServiceWorkerRegistration,
  getActiveBrowserPushSubscription,
  isBrowserPushSupported,
  urlBase64ToUint8Array,
} from '@/utils/pushNotification';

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
        group relative flex gap-3 p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all
        bg-white dark:bg-slate-900/70 shadow-sm
        ${isSelected
          ? 'border-indigo-300 dark:border-indigo-500/40 ring-2 ring-indigo-500/15 bg-indigo-50/70 dark:bg-indigo-500/10'
          : isUnread
            ? `${cat.border} hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-500/30`
            : 'border-neutral-200 dark:border-white/10 hover:border-neutral-300 dark:hover:border-white/20 hover:shadow-md'
        }
        ${!isUnread && !isSelected ? 'opacity-90' : ''}
      `}
    >
      {isUnread && (
        <span className={`absolute left-0 top-4 bottom-4 w-1 rounded-r-full ${isCritical ? 'bg-rose-500' : 'bg-indigo-500'}`} />
      )}

      {isUnread && (
        <div className="absolute top-3.5 right-3.5">
          <span className={`block h-2 w-2 rounded-full ${pri.dot} ${isCritical ? 'animate-ping' : ''}`} />
          <span className={`absolute top-0 block h-2 w-2 rounded-full ${pri.dot}`} />
        </div>
      )}

      <div className={`shrink-0 h-10 w-10 rounded-xl ${cat.bg} border ${cat.border} flex items-center justify-center ${cat.color}`}>
        <Icon size={18} />
      </div>

      <div className="flex-1 min-w-0 space-y-1.5 pr-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className={`text-sm font-semibold truncate ${isUnread ? 'text-neutral-900 dark:text-white' : 'text-neutral-700 dark:text-neutral-300'}`}>
            {n.title}
          </h4>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border ${pri.bg} ${pri.color}`}>
            {pri.label}
          </span>
        </div>

        {n.patient && (
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <img src={n.patient.photo} alt="" className="h-5 w-5 rounded-full bg-neutral-200 dark:bg-neutral-700" />
            <span className="font-semibold text-neutral-700 dark:text-neutral-200">{n.patient.name}</span>
            <span className="text-neutral-300 dark:text-neutral-600">·</span>
            <span>{n.patient.id}</span>
            <span className="text-neutral-300 dark:text-neutral-600">·</span>
            <span>{n.patient.room}</span>
          </div>
        )}

        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
          <ExpandableText text={n.description} maxLength={90} />
        </p>

        {n.medication && (
          <div className="flex items-center gap-3 text-[10px] font-mono text-blue-600 dark:text-blue-300/80 mt-1">
            <span className="flex items-center gap-1"><Pill size={10} />{n.medication.name}</span>
            <span>{n.medication.dosage}</span>
            <span>{n.medication.route}</span>
            <span className="flex items-center gap-1"><Timer size={10} />{n.medication.scheduledTime}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[11px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1">
            <Clock size={11} /> {n.relativeTime}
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
  const base = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1.5 text-xs';
  const variants: Record<string, string> = {
    primary: 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500/50',
    secondary: 'bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500/50',
    ghost: 'hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 border-transparent',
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
  const { t } = useTranslation();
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
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-200 dark:border-white/10">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{t('notificationsPage.details.title', 'Notification Details')}</h3>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <div className="flex items-center gap-2">
          <div className={`h-9 w-9 rounded-xl ${cat.bg} border ${cat.border} flex items-center justify-center ${cat.color}`}>
            <Icon size={16} />
          </div>
          <span className={`text-xs font-bold uppercase tracking-wider ${cat.color}`}>{cat.label}</span>
          <span className={`ml-auto text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${pri.bg} ${pri.color}`}>{pri.label}</span>
        </div>

        <h2 className="text-lg font-bold text-neutral-900 dark:text-white leading-tight">{n.title}</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed whitespace-pre-wrap break-words">
          {n.description}
        </p>

        {n.patient && (
          <div className="rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/5 p-4 space-y-3">
            <h4 className="text-xs font-bold text-neutral-500 dark:text-neutral-300 uppercase tracking-wider">{t('notificationsPage.details.patientInfo', 'Patient Information')}</h4>
            <div className="flex items-center gap-3">
              <img src={n.patient.photo} alt="" className="h-12 w-12 rounded-xl bg-neutral-200 dark:bg-neutral-700" />
              <div>
                <p className="text-sm font-bold text-neutral-900 dark:text-white">{n.patient.name}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{n.patient.id} · {n.patient.room}</p>
              </div>
            </div>
          </div>
        )}

        {n.medication && (
          <div className="rounded-xl bg-blue-50 dark:bg-blue-500/5 border border-blue-100 dark:border-blue-500/20 p-4 space-y-2">
            <h4 className="text-xs font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">{t('notificationsPage.details.medicationDetails', 'Medication Details')}</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-neutral-500">{t('notificationsPage.details.medicine', 'Medicine')}:</span> <span className="text-blue-800 dark:text-blue-200 font-semibold">{n.medication.name}</span></div>
              <div><span className="text-neutral-500">{t('notificationsPage.details.dosage', 'Dosage')}:</span> <span className="text-blue-800 dark:text-blue-200 font-semibold">{n.medication.dosage}</span></div>
              <div><span className="text-neutral-500">{t('notificationsPage.details.route', 'Route')}:</span> <span className="text-blue-800 dark:text-blue-200 font-semibold">{n.medication.route}</span></div>
              <div><span className="text-neutral-500">{t('notificationsPage.details.scheduled', 'Scheduled')}:</span> <span className="text-blue-800 dark:text-blue-200 font-semibold">{n.medication.scheduledTime}</span></div>
            </div>
            {n.medication.remainingMinutes <= 0 && (
              <div className="flex items-center gap-1 text-[10px] font-bold text-rose-500 dark:text-rose-400 mt-1">
                <AlertTriangle size={12} /> {t('notificationsPage.details.overdueBy', 'Overdue by {{minutes}} minutes', { minutes: Math.abs(n.medication.remainingMinutes) })}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between text-xs">
          <span className={`font-semibold ${statusCfg.color}`}>{statusCfg.label}</span>
          <span className="text-neutral-400 dark:text-neutral-500 flex items-center gap-1"><Clock size={12} />{n.relativeTime}</span>
        </div>
      </div>

      {n.actions.length > 0 && (
        <div className="p-4 border-t border-neutral-200 dark:border-white/10 space-y-2">
          {n.actions.map((a) => (
            <button
              key={a.label}
              className={`w-full rounded-xl border font-semibold text-sm py-2.5 transition-colors cursor-pointer ${a.variant === 'primary' ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500/50' :
                a.variant === 'danger' ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500/50' :
                  a.variant === 'secondary' ? 'bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10' :
                    'hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 border-neutral-200 dark:border-white/5'
                }`}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── Category Sidebar ──────────────────────────────────────────────
function CategorySidebar({
  active, onChange, counts,
}: {
  active: FilterTab; onChange: (f: FilterTab) => void; counts: Record<string, number>;
}) {
  const { t } = useTranslation();
  const items: { id: FilterTab; label: string; icon: React.ElementType; color: string }[] = [
    { id: 'all', label: t('notificationsPage.sidebarCategories.all', 'All'), icon: Inbox, color: 'text-neutral-500 dark:text-neutral-400' },
    { id: 'critical', label: t('notificationsPage.sidebarCategories.critical', 'Critical'), icon: Siren, color: 'text-rose-500 dark:text-rose-400' },
    { id: 'medication', label: t('notificationsPage.sidebarCategories.medication', 'Medication'), icon: Pill, color: 'text-blue-500 dark:text-blue-400' },
    { id: 'doctor', label: t('notificationsPage.sidebarCategories.doctor', 'Doctors'), icon: Stethoscope, color: 'text-purple-500 dark:text-purple-400' },
    { id: 'vitals', label: t('notificationsPage.sidebarCategories.vitals', 'Vitals'), icon: HeartPulse, color: 'text-amber-500 dark:text-amber-400' },
    { id: 'patient', label: t('notificationsPage.sidebarCategories.patient', 'Updates'), icon: User, color: 'text-emerald-500 dark:text-emerald-400' },
    { id: 'tasks', label: t('notificationsPage.sidebarCategories.tasks', 'Tasks'), icon: ClipboardList, color: 'text-cyan-500 dark:text-cyan-400' },
    { id: 'system', label: t('notificationsPage.sidebarCategories.system', 'System'), icon: Server, color: 'text-neutral-500 dark:text-neutral-400' },
    { id: 'unread', label: t('notificationsPage.sidebarCategories.unread', 'Unread'), icon: CircleDot, color: 'text-indigo-500 dark:text-blue-400' },
    { id: 'completed', label: t('notificationsPage.sidebarCategories.completed', 'Completed'), icon: Check, color: 'text-emerald-500 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-0.5">
      {items.map((it) => {
        const isActive = active === it.id;
        const count = counts[it.id] || 0;
        return (
          <button
            key={it.id}
            onClick={() => onChange(it.id)}
            className={`
              w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer
              ${isActive
                ? 'bg-indigo-50 dark:bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-white/5 border border-transparent'}
            `}
          >
            <it.icon size={14} className={isActive ? 'text-indigo-600 dark:text-indigo-400' : it.color} />
            <span className="flex-1 text-left">{it.label}</span>
            {count > 0 && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${isActive ? 'bg-indigo-100 dark:bg-indigo-500/30 text-indigo-700 dark:text-indigo-200' : 'bg-neutral-100 dark:bg-white/5 text-neutral-500'}`}>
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
    <div className="flex gap-3 p-4 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/60 animate-pulse">
      <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-white/5" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-3/4 bg-neutral-100 dark:bg-white/5 rounded" />
        <div className="h-2 w-1/2 bg-neutral-100 dark:bg-white/5 rounded" />
        <div className="h-2 w-full bg-neutral-100 dark:bg-white/5 rounded" />
      </div>
    </div>
  );
}

// ─── Browser Push Status Banner ───────────────────────────────────
function BrowserPushStatusBanner({

  pushEnabled,
  onOpenSubscribe,
  onOpenUnsubscribe,
  onOpenInfo,
}: {
  pushEnabled: boolean;
  onOpenSubscribe: () => void;
  onOpenUnsubscribe: () => void;
  onOpenInfo: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-500/20 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className={`shrink-0 h-11 w-11 rounded-xl flex items-center justify-center shadow-sm ${
            pushEnabled
              ? 'bg-emerald-600 text-white'
              : 'bg-indigo-600 text-white'
          }`}
        >
          {pushEnabled
            ? <BellRing size={20} className="text-white" strokeWidth={2} />
            : <Bell size={20} className="text-white" strokeWidth={2} />}
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white tracking-tight">
              Web Push Notifications
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                pushEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${pushEnabled ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {pushEnabled ? 'Active Device' : 'Not Subscribed'}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-2xl leading-relaxed">
            {pushEnabled
              ? t('notificationsPage.pushBanner.activeDesc', 'This device is registered to receive instant browser push alerts for emergency alarms, medication schedules, and vitals updates.')
              : t('notificationsPage.pushBanner.inactiveDesc', 'Subscribe this device to receive real-time push alerts even when the browser tab or NexaCare 360 is in the background.')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:self-center shrink-0 flex-wrap pl-[3.25rem] sm:pl-0">
        <button
          type="button"
          onClick={onOpenSubscribe}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm cursor-pointer transition-all active:scale-95"
        >
          <Plus size={14} />
          {pushEnabled ? t('notificationsPage.pushBanner.newCustom', 'New / Custom Subscription') : t('notificationsPage.pushBanner.subscribeDevice', 'Subscribe This Device')}
        </button>

        {pushEnabled && (
          <>
            <button
              type="button"
              onClick={onOpenInfo}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-white/10 font-semibold text-xs cursor-pointer transition-colors"
            >
              <Smartphone size={13} />
              {t('notificationsPage.pushBanner.keysInfo', 'Keys & Info')}
            </button>
            <button
              type="button"
              onClick={onOpenUnsubscribe}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-semibold text-xs cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              {t('notificationsPage.pushBanner.unsubscribe', 'Unsubscribe')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Empty State ───────────────────────────────────────────────────
function EmptyState() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="h-16 w-16 rounded-2xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/5 flex items-center justify-center mb-4">
        <BellOff size={28} className="text-neutral-400 dark:text-neutral-500" />
      </div>
      <h3 className="text-base font-bold text-neutral-800 dark:text-neutral-200 mb-1">{t('notificationsPage.noNotifications', 'No Notifications')}</h3>
      <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-xs">{t('notificationsPage.allCaughtUp', "You're all caught up. New patient alerts, medication reminders, and updates will appear here.")}</p>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────
export const NotificationsPage: React.FC = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<NurseNotification[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotification, setSelectedNotification] = useState<NurseNotification | null>(null);
  const [sortBy, setSortBy] = useState<'time' | 'priority'>('time');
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
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushModalTab, setPushModalTab] = useState<'subscribe' | 'unsubscribe' | 'info'>('subscribe');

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
        priority: (() => {
          const pRaw = (api.priority || '').toLowerCase();
          if (pRaw.includes('crit')) return 'critical' as NotificationPriority;
          if (pRaw.includes('high')) return 'high' as NotificationPriority;
          if (pRaw.includes('low')) return 'low' as NotificationPriority;
          return 'medium' as NotificationPriority;
        })(),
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
    <ResponsiveLayout className="space-y-5 text-left" fullWidth padding="default" noOverflow>
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <PageTitleBlock
          className="min-w-0"
          title={t('notificationsPage.title', 'Notifications')}
          subtitle={t('notificationsPage.subtitle', 'Monitor patient alerts, medication reminders, and doctor instructions.')}
        />

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <RefreshButton onRefresh={handleRefresh} isRefreshing={isRefreshing || isLoading} />

          <button
            type="button"
            onClick={() => {
              setPushModalTab('subscribe');
              setPushModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs cursor-pointer transition-all shadow-sm active:scale-95"
          >
            <Plus size={14} />
            {t('notificationsPage.addPushSubscription', 'Add Push Subscription')}
          </button>

          {canUnsubscribePush && (
            <button
              type="button"
              onClick={() => {
                setPushModalTab('unsubscribe');
                setPushModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35 font-semibold text-xs cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              {t('notificationsPage.unsubscribePush', 'Unsubscribe push')}
            </button>
          )}

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-white dark:bg-indigo-500/10 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 font-semibold text-xs cursor-pointer transition-colors"
            >
              <CheckCheck size={13} />
              {t('notificationsPage.markAllRead', 'Mark All Read')}
            </button>
          )}
        </div>
      </div>

      {/* ── Browser Push Banner ─────────────────────── */}
      <BrowserPushStatusBanner
        pushEnabled={pushEnabled}
        onOpenSubscribe={() => {
          setPushModalTab('subscribe');
          setPushModalOpen(true);
        }}
        onOpenUnsubscribe={() => {
          setPushModalTab('unsubscribe');
          setPushModalOpen(true);
        }}
        onOpenInfo={() => {
          setPushModalTab('info');
          setPushModalOpen(true);
        }}
      />

      {/* ── Filter Tabs (mobile-friendly horizontal scroll) ── */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden scrollbar-thin">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${activeTab === tab.id
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-white/5 bg-white dark:bg-white/[0.02] border-neutral-200 dark:border-white/10'
              }`}
          >
            {t('notificationsPage.categories.' + tab.id, tab.label)}
            {(counts[tab.id] || 0) > 0 && (
              <span className="ml-1.5 text-[9px] opacity-70">({counts[tab.id]})</span>
            )}
          </button>
        ))}
      </div>

      <div className="flex gap-4 lg:gap-5 min-h-[calc(100vh-280px)] items-start">
        <div className="hidden lg:block w-52 shrink-0">
          <div className="sticky top-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-neutral-200 dark:border-white/10 p-3 shadow-sm">
            <h3 className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest mb-2 px-2">{t('notificationsPage.categoriesTitle', 'Categories')}</h3>
            <CategorySidebar active={activeTab} onChange={setActiveTab} counts={counts} />
          </div>
        </div>

        <div className="flex-1 min-w-0 rounded-2xl bg-white dark:bg-slate-900/50 border border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 px-3 sm:px-4 py-3 border-b border-neutral-200 dark:border-white/10">
            <div className="relative flex-1 min-w-0">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('notificationsPage.searchPlaceholder', 'Search notifications...')}
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800/80 text-sm text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
              />
            </div>
            <button
              type="button"
              onClick={() => setSortBy((s) => (s === 'time' ? 'priority' : 'time'))}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-neutral-200 font-semibold text-xs cursor-pointer shrink-0"
            >
              <ArrowUpDown size={13} />
              {sortBy === 'time'
                ? t('notificationsPage.sortByTime', 'Sort by time')
                : t('notificationsPage.sortByPriority', 'Sort by priority')}
            </button>
          </div>

          {isLoading ? (
            <div className="space-y-3 p-3 sm:p-4">
              {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-2.5 p-3 sm:p-4 max-h-[calc(100vh-360px)] overflow-y-auto scrollbar-thin">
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

              <div className="flex items-center justify-between py-3 mt-1 border-t border-neutral-200 dark:border-white/10">
                <button
                  onClick={() => loadData(currentPage - 1)}
                  disabled={currentPage <= 1 || isLoading}
                  className="px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-600 dark:text-neutral-400 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer border border-neutral-200 dark:border-white/10"
                >
                  <ChevronLeft size={14} /> {t('notificationsPage.previous', 'Previous')}
                </button>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 text-center px-2">
                  {t('notificationsPage.showingPage', 'Showing page {{current}} of {{total}} (Total: {{count}})', { current: currentPage, total: Math.max(totalPages, 1), count: totalItems })}
                </p>
                <button
                  onClick={() => loadData(currentPage + 1)}
                  disabled={currentPage >= totalPages || isLoading}
                  className="px-3 py-1.5 rounded-lg bg-neutral-50 dark:bg-white/5 hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-600 dark:text-neutral-400 disabled:opacity-50 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer border border-neutral-200 dark:border-white/10"
                >
                  {t('notificationsPage.next', 'Next')} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="hidden xl:block w-[22rem] shrink-0">
          <div className="sticky top-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-neutral-200 dark:border-white/10 h-[calc(100vh-280px)] min-h-[420px] overflow-hidden shadow-sm">
            <AnimatePresence mode="wait">
              {selectedNotification ? (
                <DetailPanel
                  key={selectedNotification.id}
                  notification={selectedNotification}
                  onClose={() => setSelectedNotification(null)}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center px-6">
                  <div className="h-14 w-14 rounded-2xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/5 flex items-center justify-center mb-3">
                    <Bell size={22} className="text-neutral-300 dark:text-neutral-600" />
                  </div>
                  <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">{t('notificationsPage.details.selectPrompt', 'Select a notification to view details')}</p>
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
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm xl:hidden"
            onClick={() => setShowMobileDetail(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 h-full w-full max-w-md bg-white dark:bg-slate-950 border-l border-neutral-200 dark:border-white/10 shadow-2xl"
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

      {/* ── Push Subscription Modal ───────────────── */}
      <PushSubscriptionModal
        isOpen={pushModalOpen}
        onClose={() => setPushModalOpen(false)}
        initialTab={pushModalTab}
        onSubscriptionChange={syncPushState}
      />
    </ResponsiveLayout>
  );
};
