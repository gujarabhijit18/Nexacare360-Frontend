import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import {
  Palette, Globe, Bell, Settings as SettingsIcon, RefreshCw,
  Clock, CalendarDays, CreditCard, Building, Check, FileText
} from 'lucide-react';
import {
  getUserSettings, updateUserSettings,
  getAppointmentSettings, updateAppointmentSettings,
  getBillingSettings, updateBillingSettings
} from '@/services/settingsService';
import { UserSettings, UserSettingsUpdate, AppointmentSettings, BillingSettings } from '@/types/settings';
import { toast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { formatApiTimeForInput, formatTimeForApi } from '@/utils/settingsTimeUtils';
import { resolveTenantHospitalId } from '@/utils/tenantHospitalId';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  normalizeAppLanguage,
  type AppLanguage,
  APP_LANG_STORAGE_KEY
} from '@/i18n';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';

const COMPACT_MODE_STORAGE_KEY = 'nexacare_compact_mode';

function applyCompactMode(enabled: boolean) {
  const root = document.documentElement;
  root.classList.toggle('compact-mode', enabled);

  const styleId = 'nexacare-compact-mode-stylesheet';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;

  if (enabled) {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.innerHTML = `
        html.compact-mode table th, 
        html.compact-mode table td {
          padding-top: 0.35rem !important;
          padding-bottom: 0.35rem !important;
          padding-left: 0.65rem !important;
          padding-right: 0.65rem !important;
          font-size: 0.75rem !important;
        }
        html.compact-mode table tr {
          height: auto !important;
        }
        html.compact-mode .py-4 {
          padding-top: 0.5rem !important;
          padding-bottom: 0.5rem !important;
        }
        html.compact-mode .py-3 {
          padding-top: 0.375rem !important;
          padding-bottom: 0.375rem !important;
        }
        html.compact-mode .p-6 {
          padding: 1rem !important;
        }
        html.compact-mode .p-5 {
          padding: 0.75rem !important;
        }
        html.compact-mode .space-y-6 > :not([hidden]) ~ :not([hidden]) {
          margin-top: 0.875rem !important;
        }
        html.compact-mode .space-y-4 > :not([hidden]) ~ :not([hidden]) {
          margin-top: 0.625rem !important;
        }
        html.compact-mode .gap-6 {
          gap: 0.875rem !important;
        }
        html.compact-mode .gap-4 {
          gap: 0.625rem !important;
        }
      `;
      document.head.appendChild(styleEl);
    }
  } else {
    if (styleEl) {
      styleEl.remove();
    }
  }
}

const isUserSettingsDirty = (current: Partial<UserSettings>, orig: Partial<UserSettings>): boolean => {
  if (!orig || Object.keys(orig).length === 0) return false;
  if (current.theme && orig.theme && current.theme !== orig.theme) return true;
  if (current.language && orig.language && normalizeAppLanguage(current.language) !== normalizeAppLanguage(orig.language)) return true;
  if (Boolean(current.compact_mode) !== Boolean(orig.compact_mode)) return true;
  if (Boolean(current.email_notifications) !== Boolean(orig.email_notifications)) return true;
  if (Boolean(current.sms_notifications) !== Boolean(orig.sms_notifications)) return true;
  if (Boolean(current.push_notifications) !== Boolean(orig.push_notifications)) return true;
  if (Boolean(current.critical_emergency_alerts) !== Boolean(orig.critical_emergency_alerts)) return true;
  return false;
};

const isAppointmentSettingsDirty = (current: Partial<AppointmentSettings>, orig: Partial<AppointmentSettings>): boolean => {
  if (!orig || Object.keys(orig).length === 0) return false;
  if (current.operation_mode !== orig.operation_mode) return true;
  if (Number(current.slot_duration_minutes) !== Number(orig.slot_duration_minutes)) return true;
  if (current.working_start_time !== orig.working_start_time) return true;
  if (current.working_end_time !== orig.working_end_time) return true;
  if (Boolean(current.lunch_break_enabled) !== Boolean(orig.lunch_break_enabled)) return true;
  if (current.lunch_start_time !== orig.lunch_start_time) return true;
  if (current.lunch_end_time !== orig.lunch_end_time) return true;
  if (Number(current.max_advance_booking_days) !== Number(orig.max_advance_booking_days)) return true;
  if (Boolean(current.allow_overlapping) !== Boolean(orig.allow_overlapping)) return true;
  if (Number(current.auto_cancel_no_show_minutes) !== Number(orig.auto_cancel_no_show_minutes)) return true;
  if (Boolean(current.weekend_booking_enabled) !== Boolean(orig.weekend_booking_enabled)) return true;
  if (Number(current.buffer_between_slots_minutes) !== Number(orig.buffer_between_slots_minutes)) return true;
  if (Boolean(current.allow_walk_in) !== Boolean(orig.allow_walk_in)) return true;
  return false;
};

const isBillingSettingsDirty = (current: Partial<BillingSettings>, orig: Partial<BillingSettings>): boolean => {
  if (!orig || Object.keys(orig).length === 0) return false;
  if ((current.currency || '') !== (orig.currency || '')) return true;
  if ((current.currency_symbol || '') !== (orig.currency_symbol || '')) return true;
  if (Number(current.gst_percentage || 0) !== Number(orig.gst_percentage || 0)) return true;
  if ((current.invoice_prefix || '') !== (orig.invoice_prefix || '')) return true;
  if ((current.receipt_prefix || '') !== (orig.receipt_prefix || '')) return true;
  if ((current.default_payment_mode || '') !== (orig.default_payment_mode || '')) return true;
  if ((current.round_off_rule || '') !== (orig.round_off_rule || '')) return true;
  return false;
};

const ToggleSwitch: React.FC<{ enabled: boolean; onChange: () => void; disabled?: boolean }> = ({ enabled, onChange, disabled }) => (
  <button
    onClick={onChange}
    disabled={disabled}
    type="button"
    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${enabled ? 'bg-indigo-500' : 'bg-neutral-600'} ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
  >
    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
  </button>
);

const UserPreferences: React.FC<{ userId: string | number }> = ({ userId }) => {
  const { theme: appTheme, toggleTheme } = useApp();
  const { t, i18n } = useTranslation();
  const activeLang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);

  // Refs to avoid re-fetching from server whenever theme/language changes
  const appThemeRef = useRef(appTheme);
  appThemeRef.current = appTheme;
  const activeLangRef = useRef(activeLang);
  activeLangRef.current = activeLang;

  const [settings, setSettings] = useState<Partial<UserSettings>>({});
  const [originalSettings, setOriginalSettings] = useState<Partial<UserSettings>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = useMemo(
    () => isUserSettingsDirty(settings, originalSettings),
    [settings, originalSettings]
  );

  // Initialize compact mode from localStorage on mount
  useEffect(() => {
    const savedCompact = localStorage.getItem(COMPACT_MODE_STORAGE_KEY) === 'true';
    if (savedCompact) {
      applyCompactMode(true);
    }
  }, []);

  // Sync theme with Navbar / AppContext when changed elsewhere
  useEffect(() => {
    setSettings((prev) => {
      if (prev.theme !== appTheme) {
        return { ...prev, theme: appTheme };
      }
      return prev;
    });
  }, [appTheme]);

  // Sync language with Navbar / i18n when changed elsewhere
  useEffect(() => {
    setSettings((prev) => {
      if (prev.language !== activeLang) {
        return { ...prev, language: activeLang };
      }
      return prev;
    });
  }, [activeLang]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      let data: any = {};
      try {
        data = await getUserSettings(userId);
      } catch (err: any) {
        if (err?.status !== 404 && userId !== 'me') {
          try {
            data = await getUserSettings('me');
          } catch {}
        }
      }

      const isCompact = data.compact_mode !== undefined
        ? Boolean(data.compact_mode)
        : localStorage.getItem(COMPACT_MODE_STORAGE_KEY) === 'true';

      applyCompactMode(isCompact);

      const merged: Partial<UserSettings> = {
        theme: data.theme || appThemeRef.current,
        language: normalizeAppLanguage(data.language || activeLangRef.current),
        compact_mode: isCompact,
        email_notifications: Boolean(data.email_notifications),
        sms_notifications: Boolean(data.sms_notifications),
        push_notifications: Boolean(data.push_notifications),
        critical_emergency_alerts: Boolean(data.critical_emergency_alerts),
        ...data,
      };

      setSettings(merged);
      setOriginalSettings(merged);
    } catch (err: any) {
      if (err?.status !== 404) showApiError(err, 'Failed to load user preferences.');
      const isCompact = localStorage.getItem(COMPACT_MODE_STORAGE_KEY) === 'true';
      applyCompactMode(isCompact);
      const fallback: Partial<UserSettings> = {
        theme: appThemeRef.current,
        language: normalizeAppLanguage(activeLangRef.current),
        compact_mode: isCompact,
        email_notifications: false,
        sms_notifications: false,
        push_notifications: false,
        critical_emergency_alerts: false,
      };
      setSettings(fallback);
      setOriginalSettings(fallback);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleChange = (field: keyof UserSettings, value: any) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleThemeChange = (selectedTheme: string) => {
    const targetTheme: 'light' | 'dark' = selectedTheme === 'dark' ? 'dark' : 'light';
    handleChange('theme', targetTheme);

    if (appTheme !== targetTheme) {
      toggleTheme();
    }
    localStorage.setItem('nexacare_theme', targetTheme);
    const root = document.documentElement;
    if (targetTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  };

  const handleLanguageChange = (selectedLang: string) => {
    const code = normalizeAppLanguage(selectedLang);
    handleChange('language', code);
    void i18n.changeLanguage(code);
    localStorage.setItem(APP_LANG_STORAGE_KEY, code);
  };

  const handleCompactModeToggle = (enabled: boolean) => {
    handleChange('compact_mode', enabled);
    applyCompactMode(enabled);
    localStorage.setItem(COMPACT_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
  };

  const handleReset = () => {
    setSettings(originalSettings);

    const origTheme: 'light' | 'dark' = originalSettings.theme === 'dark' ? 'dark' : 'light';
    localStorage.setItem('nexacare_theme', origTheme);
    const root = document.documentElement;
    if (origTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    if (appTheme !== origTheme) {
      toggleTheme();
    }

    const origLang = normalizeAppLanguage(originalSettings.language || 'en');
    localStorage.setItem(APP_LANG_STORAGE_KEY, origLang);
    void i18n.changeLanguage(origLang);

    const origCompact = Boolean(originalSettings.compact_mode);
    applyCompactMode(origCompact);
    localStorage.setItem(COMPACT_MODE_STORAGE_KEY, origCompact ? 'true' : 'false');
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: UserSettingsUpdate = {
        theme: settings.theme || 'light',
        language: normalizeAppLanguage(settings.language || 'en'),
        compact_mode: Boolean(settings.compact_mode),
        email_notifications: Boolean(settings.email_notifications),
        sms_notifications: Boolean(settings.sms_notifications),
        push_notifications: Boolean(settings.push_notifications),
        critical_emergency_alerts: Boolean(settings.critical_emergency_alerts),
      };

      let resData: any = null;
      try {
        const res = await updateUserSettings(userId, payload);
        resData = (res as any)?.data ?? res;
      } catch (err: any) {
        if (userId !== 'me') {
          try {
            const fallbackRes = await updateUserSettings('me', payload);
            resData = (fallbackRes as any)?.data ?? fallbackRes;
          } catch {
            resData = payload;
          }
        } else {
          resData = payload;
        }
      }

      const merged: Partial<UserSettings> = {
        ...settings,
        ...(resData && typeof resData === 'object' ? resData : {}),
        theme: payload.theme,
        language: payload.language,
        compact_mode: payload.compact_mode,
        email_notifications: payload.email_notifications,
        sms_notifications: payload.sms_notifications,
        push_notifications: payload.push_notifications,
        critical_emergency_alerts: payload.critical_emergency_alerts,
      };

      setSettings(merged);
      setOriginalSettings(merged);

      const targetTheme: 'light' | 'dark' = merged.theme === 'dark' ? 'dark' : 'light';
      localStorage.setItem('nexacare_theme', targetTheme);
      const root = document.documentElement;
      if (targetTheme === 'dark') root.classList.add('dark');
      else root.classList.remove('dark');
      if (appTheme !== targetTheme) {
        toggleTheme();
      }

      const langCode = normalizeAppLanguage(merged.language || 'en');
      localStorage.setItem(APP_LANG_STORAGE_KEY, langCode);
      void i18n.changeLanguage(langCode);

      const isCompact = Boolean(merged.compact_mode);
      applyCompactMode(isCompact);
      localStorage.setItem(COMPACT_MODE_STORAGE_KEY, isCompact ? 'true' : 'false');

      toast.success(t('settingsPage.updatedSuccess', 'User preferences updated successfully.'));
    } catch (err) {
      showApiError(err, t('settingsPage.updateFailed', 'Failed to update user preferences.'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center text-neutral-400 flex items-center justify-center gap-2"><RefreshCw className="animate-spin" size={16} /> {t('settingsPage.loadingPreferences', 'Loading preferences...')}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('settingsPage.userPreferences', 'User Preferences')}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('settingsPage.userPreferencesSubtitle', 'Customize your personal NexaCare experience and notification preferences.')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <Palette size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">{t('settingsPage.appearance', 'Appearance')}</h4>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">{t('settingsPage.theme', 'Theme')}</label>
              <select
                value={settings.theme || appTheme}
                onChange={(e) => handleThemeChange(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="light">{t('settingsPage.light', 'Light')}</option>
                <option value="dark">{t('settingsPage.dark', 'Dark')}</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">{t('settingsPage.language', 'Language')}</label>
              <select
                value={settings.language || activeLang}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="en">English</option>
                <option value="mr">Marathi</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">{t('settingsPage.compactMode', 'Compact Mode')}</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">{t('settingsPage.compactModeSubtitle', 'Reduce spacing in tables and lists')}</span>
              </div>
              <ToggleSwitch enabled={Boolean(settings.compact_mode)} onChange={() => handleCompactModeToggle(!settings.compact_mode)} />
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">{t('settingsPage.notifications', 'Notifications')}</h4>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">{t('settingsPage.emailNotifications', 'Email Notifications')}</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">{t('settingsPage.emailNotificationsSubtitle', 'Receive appointment and system updates through email.')}</span>
              </div>
              <ToggleSwitch enabled={Boolean(settings.email_notifications)} onChange={() => handleChange('email_notifications', !settings.email_notifications)} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">{t('settingsPage.smsNotifications', 'SMS Notifications')}</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">{t('settingsPage.smsNotificationsSubtitle', 'Receive alerts via SMS messages.')}</span>
              </div>
              <ToggleSwitch enabled={Boolean(settings.sms_notifications)} onChange={() => handleChange('sms_notifications', !settings.sms_notifications)} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">{t('settingsPage.pushNotifications', 'Push Notifications')}</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">{t('settingsPage.pushNotificationsSubtitle', 'Browser push notifications for real-time events.')}</span>
              </div>
              <ToggleSwitch enabled={Boolean(settings.push_notifications)} onChange={() => handleChange('push_notifications', !settings.push_notifications)} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20">
              <div>
                <span className="text-sm font-bold text-red-600 dark:text-red-400 block">{t('settingsPage.criticalEmergencyAlerts', 'Critical Emergency Alerts')}</span>
                <span className="text-xs text-red-500/80 dark:text-red-400/80">{t('settingsPage.criticalEmergencyAlertsSubtitle', 'Always-on override for critical hospital emergencies.')}</span>
              </div>
              <ToggleSwitch enabled={Boolean(settings.critical_emergency_alerts)} onChange={() => handleChange('critical_emergency_alerts', !settings.critical_emergency_alerts)} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10">
        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={handleReset}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {t('settingsPage.reset', 'Reset')}
        </button>
        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
          {isSaving ? t('settingsPage.saving', 'Saving...') : t('settingsPage.saveChanges', 'Save Changes')}
        </button>
      </div>
    </div>
  );
};

const AppointmentConfig: React.FC<{ hospitalId: string | number | null, readOnly: boolean }> = ({ hospitalId, readOnly }) => {
  const [settings, setSettings] = useState<Partial<AppointmentSettings>>({
    operation_mode: 'fixed_hours',
    slot_duration_minutes: 30,
    working_start_time: '09:00',
    working_end_time: '17:00',
    lunch_break_enabled: true,
    lunch_start_time: '13:00',
    lunch_end_time: '14:00',
    max_advance_booking_days: 30,
    allow_overlapping: false,
    auto_cancel_no_show_minutes: 60,
    weekend_booking_enabled: false,
    buffer_between_slots_minutes: 5,
    allow_walk_in: true,
  });
  const [originalSettings, setOriginalSettings] = useState<Partial<AppointmentSettings>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = useMemo(
    () => isAppointmentSettingsDirty(settings, originalSettings),
    [settings, originalSettings]
  );

  const fetchData = useCallback(async () => {
    if (!hospitalId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await getAppointmentSettings(hospitalId);
      const formattedData = {
        ...data,
        working_start_time: formatApiTimeForInput(data.working_start_time),
        working_end_time: formatApiTimeForInput(data.working_end_time),
        lunch_start_time: formatApiTimeForInput(data.lunch_start_time),
        lunch_end_time: formatApiTimeForInput(data.lunch_end_time),
      };
      setSettings(formattedData);
      setOriginalSettings(formattedData);
    } catch (err: any) {
      if (err?.status !== 404) showApiError(err, 'Failed to load appointment settings.');
    } finally {
      setIsLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleChange = (field: keyof AppointmentSettings, value: any) => {
    if (readOnly) return;
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    setSettings(originalSettings);
  };

  const validate = () => {
    if ((settings.slot_duration_minutes || 0) <= 0) { toast.error("Slot duration must be greater than 0"); return false; }
    if ((settings.max_advance_booking_days || 0) < 0) { toast.error("Max advance booking days cannot be negative"); return false; }
    if ((settings.auto_cancel_no_show_minutes || 0) < 0) { toast.error("Auto cancel minutes cannot be negative"); return false; }
    if ((settings.buffer_between_slots_minutes || 0) < 0) { toast.error("Buffer minutes cannot be negative"); return false; }
    if (settings.working_start_time && settings.working_end_time && settings.working_start_time >= settings.working_end_time) {
      toast.error("Working start time must be before end time"); return false;
    }
    if (settings.lunch_break_enabled) {
      if (settings.lunch_start_time && settings.lunch_end_time && settings.lunch_start_time >= settings.lunch_end_time) {
        toast.error("Lunch start time must be before end time"); return false;
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (!hospitalId) {
      toast.error('Hospital tenant is not available. Please sign in again.');
      return;
    }
    if (!validate()) return;
    setIsSaving(true);
    try {
      const payload: any = {
        operation_mode: settings.operation_mode,
        slot_duration_minutes: Number(settings.slot_duration_minutes),
        working_start_time: formatTimeForApi(settings.working_start_time || '00:00'),
        working_end_time: formatTimeForApi(settings.working_end_time || '00:00'),
        lunch_break_enabled: Boolean(settings.lunch_break_enabled),
        lunch_start_time: formatTimeForApi(settings.lunch_start_time || '00:00'),
        lunch_end_time: formatTimeForApi(settings.lunch_end_time || '00:00'),
        max_advance_booking_days: Number(settings.max_advance_booking_days),
        allow_overlapping: Boolean(settings.allow_overlapping),
        auto_cancel_no_show_minutes: Number(settings.auto_cancel_no_show_minutes),
        weekend_booking_enabled: Boolean(settings.weekend_booking_enabled),
        buffer_between_slots_minutes: Number(settings.buffer_between_slots_minutes),
        allow_walk_in: Boolean(settings.allow_walk_in),
      };
      const res = await updateAppointmentSettings(hospitalId, payload);
      const resData = (res as any)?.data ?? res ?? {};
      const formattedData = {
        ...settings,
        ...resData,
        slot_duration_minutes: Number(resData.slot_duration_minutes ?? settings.slot_duration_minutes),
        max_advance_booking_days: Number(resData.max_advance_booking_days ?? settings.max_advance_booking_days),
        auto_cancel_no_show_minutes: Number(resData.auto_cancel_no_show_minutes ?? settings.auto_cancel_no_show_minutes),
        buffer_between_slots_minutes: Number(resData.buffer_between_slots_minutes ?? settings.buffer_between_slots_minutes),
        working_start_time: formatApiTimeForInput(resData.working_start_time) || settings.working_start_time,
        working_end_time: formatApiTimeForInput(resData.working_end_time) || settings.working_end_time,
        lunch_start_time: formatApiTimeForInput(resData.lunch_start_time) || settings.lunch_start_time,
        lunch_end_time: formatApiTimeForInput(resData.lunch_end_time) || settings.lunch_end_time,
      };
      setSettings(formattedData);
      setOriginalSettings(formattedData);
      toast.success('Appointment settings updated successfully.');
    } catch (err) {
      showApiError(err, 'Failed to update appointment settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center text-neutral-400 flex items-center justify-center gap-2"><RefreshCw className="animate-spin" size={16} /> Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">Appointment Settings</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">Configure appointment scheduling rules for this hospital.</p>
        {readOnly && <p className="text-xs text-amber-500 mt-1">You have view-only access to these settings.</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">Scheduling & Timing</h4>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Operation Mode</label>
              <select
                disabled={readOnly}
                value={settings.operation_mode}
                onChange={(e) => handleChange('operation_mode', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="fixed_hours">Fixed Hours</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Slot Duration (min)</label>
                <input
                  type="number" min="1" disabled={readOnly}
                  value={settings.slot_duration_minutes}
                  onChange={(e) => handleChange('slot_duration_minutes', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Buffer Time (min)</label>
                <input
                  type="number" min="0" disabled={readOnly}
                  value={settings.buffer_between_slots_minutes}
                  onChange={(e) => handleChange('buffer_between_slots_minutes', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Working Start</label>
                <input
                  type="time" disabled={readOnly}
                  value={settings.working_start_time}
                  onChange={(e) => handleChange('working_start_time', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Working End</label>
                <input
                  type="time" disabled={readOnly}
                  value={settings.working_end_time}
                  onChange={(e) => handleChange('working_end_time', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5 mt-4">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">Enable Lunch Break</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">Pause scheduling during lunch hour</span>
              </div>
              <ToggleSwitch disabled={readOnly} enabled={Boolean(settings.lunch_break_enabled)} onChange={() => handleChange('lunch_break_enabled', !settings.lunch_break_enabled)} />
            </div>

            {settings.lunch_break_enabled && (
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Lunch Start</label>
                  <input
                    type="time" disabled={readOnly}
                    value={settings.lunch_start_time}
                    onChange={(e) => handleChange('lunch_start_time', e.target.value)}
                    className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Lunch End</label>
                  <input
                    type="time" disabled={readOnly}
                    value={settings.lunch_end_time}
                    onChange={(e) => handleChange('lunch_end_time', e.target.value)}
                    className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">Booking Rules</h4>
          </div>
          <div className="space-y-4">

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Max Advance Booking (days)</label>
              <input
                type="number" min="0" disabled={readOnly}
                value={settings.max_advance_booking_days}
                onChange={(e) => handleChange('max_advance_booking_days', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Auto Cancel No-Show (min)</label>
              <input
                type="number" min="0" disabled={readOnly}
                value={settings.auto_cancel_no_show_minutes}
                onChange={(e) => handleChange('auto_cancel_no_show_minutes', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">Allow Overlapping</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">Allow multiple bookings at the same time</span>
              </div>
              <ToggleSwitch disabled={readOnly} enabled={Boolean(settings.allow_overlapping)} onChange={() => handleChange('allow_overlapping', !settings.allow_overlapping)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">Weekend Booking</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">Allow appointments on weekends</span>
              </div>
              <ToggleSwitch disabled={readOnly} enabled={Boolean(settings.weekend_booking_enabled)} onChange={() => handleChange('weekend_booking_enabled', !settings.weekend_booking_enabled)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">Allow Walk-Ins</span>
                <span className="text-xs text-gray-500 dark:text-neutral-400">Accept patients without prior booking</span>
              </div>
              <ToggleSwitch disabled={readOnly} enabled={Boolean(settings.allow_walk_in)} onChange={() => handleChange('allow_walk_in', !settings.allow_walk_in)} />
            </div>

          </div>
        </div>
      </div>

      {!readOnly && (
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10">
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={handleReset}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </div>
  );
};

const BillingConfig: React.FC<{ hospitalId: string | number | null, readOnly: boolean }> = ({ hospitalId, readOnly }) => {
  const [settings, setSettings] = useState<Partial<BillingSettings>>({
    currency: 'USD',
    currency_symbol: '$',
    gst_percentage: 0,
    invoice_prefix: 'INV-',
    receipt_prefix: 'REC-',
    default_payment_mode: 'card',
    round_off_rule: 'nearest',
  });
  const [originalSettings, setOriginalSettings] = useState<Partial<BillingSettings>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = useMemo(
    () => isBillingSettingsDirty(settings, originalSettings),
    [settings, originalSettings]
  );

  const fetchData = useCallback(async () => {
    if (!hospitalId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await getBillingSettings(hospitalId);
      setSettings(data);
      setOriginalSettings(data);
    } catch (err: any) {
      if (err?.status !== 404) showApiError(err, 'Failed to load billing settings.');
    } finally {
      setIsLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleChange = (field: keyof BillingSettings, value: any) => {
    if (readOnly) return;
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleReset = () => {
    setSettings(originalSettings);
  };

  const validate = () => {
    if ((settings.gst_percentage || 0) < 0 || (settings.gst_percentage || 0) > 100) {
      toast.error("GST percentage must be between 0 and 100");
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!hospitalId) {
      toast.error('Hospital tenant is not available. Please sign in again.');
      return;
    }
    if (!validate()) return;
    setIsSaving(true);
    try {
      const payload = {
        currency: settings.currency,
        currency_symbol: settings.currency_symbol,
        gst_percentage: Number(settings.gst_percentage),
        invoice_prefix: settings.invoice_prefix,
        receipt_prefix: settings.receipt_prefix,
        default_payment_mode: settings.default_payment_mode,
        round_off_rule: settings.round_off_rule,
      };
      const res = await updateBillingSettings(hospitalId, payload);
      const resData = (res as any)?.data ?? res ?? {};
      const updated = {
        ...settings,
        ...resData,
        gst_percentage: Number(resData.gst_percentage ?? settings.gst_percentage),
      };
      setSettings(updated);
      setOriginalSettings(updated);
      toast.success('Billing settings updated successfully.');
    } catch (err) {
      showApiError(err, 'Failed to update billing settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="p-8 text-center text-neutral-400 flex items-center justify-center gap-2"><RefreshCw className="animate-spin" size={16} /> Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">Billing Settings</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">Configure billing, invoice and payment preferences for this hospital.</p>
        {readOnly && <p className="text-xs text-amber-500 mt-1">You have view-only access to these settings.</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <CreditCard size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">Currency & Taxes</h4>
          </div>
          <div className="space-y-4">

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Currency</label>
                <input
                  type="text" disabled={readOnly} placeholder="USD"
                  value={settings.currency || ''}
                  onChange={(e) => handleChange('currency', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Symbol</label>
                <input
                  type="text" disabled={readOnly} placeholder="$"
                  value={settings.currency_symbol || ''}
                  onChange={(e) => handleChange('currency_symbol', e.target.value)}
                  className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">GST Percentage (%)</label>
              <input
                type="number" min="0" max="100" disabled={readOnly}
                value={settings.gst_percentage}
                onChange={(e) => handleChange('gst_percentage', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Round Off Rule</label>
              <select
                disabled={readOnly}
                value={settings.round_off_rule || 'nearest'}
                onChange={(e) => handleChange('round_off_rule', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="nearest">Nearest Integer</option>
                <option value="up">Always Round Up</option>
                <option value="down">Always Round Down</option>
                <option value="none">No Rounding</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl border bg-white dark:bg-[#0b0f19]/70 border-gray-200 dark:border-white/5 space-y-5">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-indigo-500 dark:text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-gray-900 dark:text-white">Invoicing</h4>
          </div>
          <div className="space-y-4">

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Invoice Prefix</label>
              <input
                type="text" disabled={readOnly} placeholder="INV-"
                value={settings.invoice_prefix || ''}
                onChange={(e) => handleChange('invoice_prefix', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Receipt Prefix</label>
              <input
                type="text" disabled={readOnly} placeholder="REC-"
                value={settings.receipt_prefix || ''}
                onChange={(e) => handleChange('receipt_prefix', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase font-bold text-gray-500 dark:text-neutral-400">Default Payment Mode</label>
              <select
                disabled={readOnly}
                value={settings.default_payment_mode || 'cash'}
                onChange={(e) => handleChange('default_payment_mode', e.target.value)}
                className="w-full bg-gray-50 dark:bg-[#030712] border border-gray-200 dark:border-white/5 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="cash">Cash</option>
                <option value="card">Credit / Debit Card</option>
                <option value="upi">UPI / Online Transfer</option>
                <option value="insurance">Insurance</option>
              </select>
            </div>

          </div>
        </div>
      </div>

      {!readOnly && (
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10">
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={handleReset}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { currentUser, activeRole } = useApp();
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');

  // Permissions
  const userRole = (currentUser?.role || (currentUser as any)?.role_name || activeRole || '').toLowerCase();
  const isAdmin = ['admin', 'superadmin', 'hospitaladmin'].includes(userRole);
  const canEditHospital = isAdmin;

  const [activeTab, setActiveTab] = useState<'user' | 'appointment' | 'billing'>('user');

  useEffect(() => {
    if (!isAdmin && activeTab !== 'user') {
      setActiveTab('user');
    }
  }, [isAdmin, activeTab]);

  // Must match the JWT tenant — hardcoded / stale hospital_id=1 causes Cross-tenant access denied
  const hospitalId = resolveTenantHospitalId();

  const userId = currentUser?.dbId || currentUser?.id || 'me';

  const navItems = isAdmin
    ? ([
      { id: 'user', label: t('settingsPage.userPreferences', 'User Preferences'), icon: SettingsIcon },
      { id: 'appointment', label: t('settingsPage.appointmentSettings', 'Appointment Settings'), icon: CalendarDays },
      { id: 'billing', label: t('settingsPage.billingSettings', 'Billing Settings'), icon: CreditCard },
    ] as const)
    : ([
      { id: 'user', label: t('settingsPage.userPreferences', 'User Preferences'), icon: SettingsIcon },
    ] as const);

  return (
    <ResponsiveLayout fullWidth padding="none" centered={false} className="w-full h-full flex flex-col bg-gray-50/50 dark:bg-transparent">

      <div className="flex flex-col md:flex-row h-full">
        {/* Sidebar Navigation */}
        <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-gray-200 dark:border-white/10 bg-white dark:bg-[#060913] p-4 flex-shrink-0">
          <div className="mb-6 px-2 hidden md:block">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t('settingsPage.title', 'Settings')}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{t('settingsPage.subtitle', 'Manage system configurations')}</p>
          </div>

          <div className="flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${activeTab === item.id
                    ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white'
                  }`}
              >
                <item.icon size={18} className={activeTab === item.id ? "text-indigo-600 dark:text-indigo-400" : "text-gray-400 dark:text-gray-500"} />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-4 md:p-8 overflow-y-auto bg-gray-50 dark:bg-transparent">
          <div className="max-w-4xl mx-auto">
            {activeTab === 'user' && <UserPreferences userId={userId} />}
            {activeTab === 'appointment' && isAdmin && <AppointmentConfig hospitalId={hospitalId} readOnly={!canEditHospital} />}
            {activeTab === 'billing' && isAdmin && <BillingConfig hospitalId={hospitalId} readOnly={!canEditHospital} />}
          </div>
        </div>
      </div>

    </ResponsiveLayout>
  );
};
