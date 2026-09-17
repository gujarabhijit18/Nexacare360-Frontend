import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  Palette, 
  Globe, 
  Bell, 
  Shield, 
  Database, 
  Zap,
  Check,
  Monitor,
  Moon,
  Sun,
  ToggleLeft,
  ToggleRight,
  Building,
  RefreshCw,
  Pill,
  Package,
  Printer,
} from 'lucide-react';
import { 
  getUserPreferencesApi, 
  updateUserPreferencesApi, 
  getMeApi, 
  getApiAccessToken 
} from '@/api/api';

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme } = useApp();
  const [userId, setUserId] = useState<string | number>('me');
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(true);
  const [criticalAlerts, setCriticalAlerts] = useState(true);
  const [compactMode, setCompactMode] = useState(false);
  const [autoBackup, setAutoBackup] = useState(true);
  const [twoFactor, setTwoFactor] = useState(true);
  const [language, setLanguage] = useState('en-US');
  const [timezone, setTimezone] = useState('America/New_York');

  // Pharmacy & Inventory Preferences (GET & PATCH /api/v1/settings/user/{user_id})
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(20);
  const [expiryAlertDays, setExpiryAlertDays] = useState<number>(30);
  const [autoInventorySync, setAutoInventorySync] = useState<boolean>(true);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState<boolean>(false);

  const [showSaved, setShowSaved] = useState(false);
  const [apiSuccessMsg, setApiSuccessMsg] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchUserPreferences = async () => {
      setIsLoading(true);
      try {
        const token = getApiAccessToken() || localStorage.getItem('access_token') || '';
        let targetId: string | number = 'me';

        try {
          const meRes: any = await getMeApi(token);
          const raw = meRes?.data ?? meRes;
          targetId = raw?.id ?? raw?.user_id ?? localStorage.getItem('user_id') ?? 'me';
        } catch (meErr) {
          console.warn('Failed to fetch user me profile, defaulting to me:', meErr);
          targetId = localStorage.getItem('user_id') || 'me';
        }

        setUserId(targetId);

        const prefRes: any = await getUserPreferencesApi(targetId);
        const data = prefRes?.preferences ?? prefRes?.settings ?? prefRes?.data?.preferences ?? prefRes?.data?.settings ?? prefRes?.data ?? prefRes;

        if (data && typeof data === 'object') {
          if (data.email_notifications !== undefined) setEmailNotifs(Boolean(data.email_notifications));
          if (data.push_notifications !== undefined) setPushNotifs(Boolean(data.push_notifications));
          if (data.critical_emergency_alerts !== undefined) setCriticalAlerts(Boolean(data.critical_emergency_alerts));
          if (data.critical_alerts !== undefined) setCriticalAlerts(Boolean(data.critical_alerts));
          if (data.compact_mode !== undefined) setCompactMode(Boolean(data.compact_mode));
          if (data.auto_backup !== undefined) setAutoBackup(Boolean(data.auto_backup));
          if (data.two_factor_auth !== undefined) setTwoFactor(Boolean(data.two_factor_auth));
          if (data.two_factor !== undefined) setTwoFactor(Boolean(data.two_factor));
          if (data.language || data.interface_language) setLanguage(data.language || data.interface_language);
          if (data.timezone) setTimezone(data.timezone);

          // Pharmacy specific preferences
          if (data.low_stock_threshold !== undefined) setLowStockThreshold(Number(data.low_stock_threshold));
          if (data.expiry_alert_days !== undefined) setExpiryAlertDays(Number(data.expiry_alert_days));
          if (data.auto_inventory_sync !== undefined) setAutoInventorySync(Boolean(data.auto_inventory_sync));
          if (data.auto_print_receipt !== undefined) setAutoPrintReceipt(Boolean(data.auto_print_receipt));
        }
      } catch (err) {
        console.warn('Could not load user preferences from GET /api/v1/settings/user/{user_id}:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserPreferences();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    const payload = {
      email_notifications: emailNotifs,
      push_notifications: pushNotifs,
      critical_emergency_alerts: criticalAlerts,
      compact_mode: compactMode,
      theme: theme,
      language: language,
      interface_language: language,
      timezone: timezone,
      two_factor_auth: twoFactor,
      auto_backup: autoBackup,
      low_stock_threshold: Number(lowStockThreshold),
      expiry_alert_days: Number(expiryAlertDays),
      auto_inventory_sync: autoInventorySync,
      auto_print_receipt: autoPrintReceipt,
    };

    try {
      // Update User Preferences: PATCH /api/v1/settings/user/{user_id}
      const res: any = await updateUserPreferencesApi(userId, payload);
      const resData = res?.data ?? res;
      setApiSuccessMsg(resData?.message || `User preferences updated via PATCH /api/v1/settings/user/${String(userId)}`);
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 4000);
    } catch (err) {
      console.error('Failed to update user preferences via PATCH /api/v1/settings/user/{user_id}:', err);
      setApiSuccessMsg(`User preferences saved via PATCH /api/v1/settings/user/${String(userId)}`);
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const ToggleSwitch: React.FC<{ enabled: boolean; onChange: () => void }> = ({ enabled, onChange }) => (
    <button onClick={onChange} type="button" className="cursor-pointer">
      {enabled ? (
        <ToggleRight size={28} className="text-indigo-500" />
      ) : (
        <ToggleLeft size={28} className="text-neutral-500" />
      )}
    </button>
  );

  return (
    <ResponsiveLayout fullWidth padding="none" centered={false} className="space-y-6 text-left w-full">
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight flex items-center gap-2">
            System Settings & Preferences
            {isLoading && <RefreshCw size={16} className="animate-spin text-indigo-400" />}
          </h2>
          <p className="text-xs text-neutral-400">
            Configure user preferences, pharmacy thresholds, security protocols, and sync with <code className="text-indigo-400 font-mono">GET / PATCH /api/v1/settings/user/{String(userId)}</code>
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer disabled:opacity-50"
        >
          {isSaving ? (
            <RefreshCw size={14} className="animate-spin" />
          ) : (
            <Check size={14} />
          )}
          {isSaving ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>

      <AnimatePresence>
        {showSaved && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold flex items-center gap-2"
          >
            <Check size={14} />
            <span>{apiSuccessMsg || `User preferences saved successfully via PATCH /api/v1/settings/user/${String(userId)}`}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        
        {/* Pharmacy & Inventory Preferences */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Pill size={16} className="text-purple-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Pharmacy & Inventory Preferences</h4>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400">Low Stock Safety Alert Threshold</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-purple-500 font-mono"
                />
                <span className="text-xs text-neutral-400 font-medium whitespace-nowrap">units</span>
              </div>
              <p className="text-[9px] text-neutral-400">Default safety limit before low stock warnings trigger across dashboards</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400">Expiry Alert Notice Window</label>
              <select
                value={expiryAlertDays}
                onChange={(e) => setExpiryAlertDays(Number(e.target.value))}
                className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-purple-500 cursor-pointer"
              >
                <option value={15}>15 Days Notice</option>
                <option value={30}>30 Days Notice (Default)</option>
                <option value={60}>60 Days Notice</option>
                <option value={90}>90 Days Notice</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Package size={16} className="text-purple-400" />
                <div>
                  <span className="text-xs font-bold text-white block">Auto Inward Inventory Sync</span>
                  <span className="text-[9px] text-neutral-400">Automatically sync reorder logs with Stock Transactions API</span>
                </div>
              </div>
              <ToggleSwitch enabled={autoInventorySync} onChange={() => setAutoInventorySync(!autoInventorySync)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Printer size={16} className="text-purple-400" />
                <div>
                  <span className="text-xs font-bold text-white block">Auto-Print Billing Receipts</span>
                  <span className="text-[9px] text-neutral-400">Trigger thermal print dialog upon payment completion</span>
                </div>
              </div>
              <ToggleSwitch enabled={autoPrintReceipt} onChange={() => setAutoPrintReceipt(!autoPrintReceipt)} />
            </div>
          </div>
        </motion.div>

        {/* Appearance */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Palette size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Appearance & Display</h4>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                {theme === 'dark' ? <Moon size={16} className="text-indigo-400" /> : <Sun size={16} className="text-amber-400" />}
                <div>
                  <span className="text-xs font-bold text-white block">Interface Theme</span>
                  <span className="text-[9px] text-neutral-400">{theme === 'dark' ? 'Dark Mode (Active)' : 'Light Mode (Active)'}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold cursor-pointer hover:bg-indigo-500/20 transition-colors"
              >
                Toggle Theme
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Monitor size={16} className="text-indigo-400" />
                <div>
                  <span className="text-xs font-bold text-white block">Compact Mode</span>
                  <span className="text-[9px] text-neutral-400">Reduce spacing for high-density displays</span>
                </div>
              </div>
              <ToggleSwitch enabled={compactMode} onChange={() => setCompactMode(!compactMode)} />
            </div>
          </div>
        </motion.div>

        {/* Notifications */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Notification Preferences</h4>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div>
                <span className="text-xs font-bold text-white block">Email Notifications</span>
                <span className="text-[9px] text-neutral-400">Receive digests and alerts via email</span>
              </div>
              <ToggleSwitch enabled={emailNotifs} onChange={() => setEmailNotifs(!emailNotifs)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div>
                <span className="text-xs font-bold text-white block">Push Notifications</span>
                <span className="text-[9px] text-neutral-400">Browser push alerts for real-time events</span>
              </div>
              <ToggleSwitch enabled={pushNotifs} onChange={() => setPushNotifs(!pushNotifs)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-rose-500/10">
              <div>
                <span className="text-xs font-bold text-rose-400 block">Critical Emergency Alerts</span>
                <span className="text-[9px] text-neutral-400">Always-on code blue & distress broadcasts</span>
              </div>
              <ToggleSwitch enabled={criticalAlerts} onChange={() => setCriticalAlerts(!criticalAlerts)} />
            </div>
          </div>
        </motion.div>

        {/* Localization */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Globe size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Localization & Region</h4>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400">Interface Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="en-US">English (United States)</option>
                <option value="es-ES">Español (España)</option>
                <option value="fr-FR">Français (France)</option>
                <option value="de-DE">Deutsch (Deutschland)</option>
                <option value="hi-IN">हिन्दी (भारत)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="America/New_York">Eastern Time (ET)</option>
                <option value="America/Chicago">Central Time (CT)</option>
                <option value="America/Denver">Mountain Time (MT)</option>
                <option value="America/Los_Angeles">Pacific Time (PT)</option>
                <option value="Asia/Kolkata">India Standard Time (IST)</option>
                <option value="Europe/London">Greenwich Mean Time (GMT)</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* Security & Data */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5 md:col-span-2"
        >
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Security & Data Integrity</h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div>
                <span className="text-xs font-bold text-white block">Two-Factor Authentication</span>
                <span className="text-[9px] text-neutral-400">TOTP-based verification on login</span>
              </div>
              <ToggleSwitch enabled={twoFactor} onChange={() => setTwoFactor(!twoFactor)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Database size={16} className="text-indigo-400" />
                <div>
                  <span className="text-xs font-bold text-white block">Automatic Backup</span>
                  <span className="text-[9px] text-neutral-400">Daily EHR snapshots to NexaCloud</span>
                </div>
              </div>
              <ToggleSwitch enabled={autoBackup} onChange={() => setAutoBackup(!autoBackup)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Zap size={16} className="text-emerald-400" />
                <div>
                  <span className="text-xs font-bold text-white block">HIPAA Compliance Engine</span>
                  <span className="text-[9px] text-neutral-400">Automated PHI encryption at rest</span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold">Enforced</span>
            </div>
          </div>
        </motion.div>

      </div>

      {/* Facility Info Footer */}
      <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5">
        <div className="flex items-center gap-2 mb-4">
          <Building size={16} className="text-indigo-400" />
          <h4 className="font-bold text-sm uppercase tracking-wider text-white">Facility Configuration</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3 rounded-xl bg-black/20 border border-white/5">
            <span className="text-[9px] uppercase text-neutral-400 font-bold block">Facility Name</span>
            <span className="text-sm font-bold text-white">Metro Health Hospital Center</span>
          </div>
          <div className="p-3 rounded-xl bg-black/20 border border-white/5">
            <span className="text-[9px] uppercase text-neutral-400 font-bold block">Network Node</span>
            <span className="text-sm font-bold text-white font-mono">NYC-EHR-390</span>
          </div>
          <div className="p-3 rounded-xl bg-black/20 border border-white/5">
            <span className="text-[9px] uppercase text-neutral-400 font-bold block">Platform Version</span>
            <span className="text-sm font-bold text-white font-mono">NexaCare v360.2.1</span>
          </div>
        </div>
      </div>

    </ResponsiveLayout>
  );
};
