import React, { useState } from 'react';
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
  Building
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme } = useApp();
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(true);
  const [criticalAlerts, setCriticalAlerts] = useState(true);
  const [autoBackup, setAutoBackup] = useState(true);
  const [twoFactor, setTwoFactor] = useState(true);
  const [language, setLanguage] = useState('en-US');
  const [timezone, setTimezone] = useState('America/New_York');
  const [showSaved, setShowSaved] = useState(false);

  const handleSave = () => {
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 3000);
  };

  const ToggleSwitch: React.FC<{ enabled: boolean; onChange: () => void }> = ({ enabled, onChange }) => (
    <button onClick={onChange} className="cursor-pointer">
      {enabled ? (
        <ToggleRight size={28} className="text-indigo-500" />
      ) : (
        <ToggleLeft size={28} className="text-slate-500" />
      )}
    </button>
  );

  return (
    <ResponsiveLayout maxWidth="4xl" padding="none" centered={false} className="space-y-8 text-left">
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">System Settings</h2>
          <p className="text-xs text-slate-400">Configure network preferences, security protocols, and notification routing</p>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <Check size={14} />
          Save All Changes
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
            <span>Configuration snapshot saved. All connected nodes will synchronize within 30 seconds.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Appearance */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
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
                  <span className="text-[9px] text-slate-400">{theme === 'dark' ? 'Dark Mode (Active)' : 'Light Mode (Active)'}</span>
                </div>
              </div>
              <button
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
                  <span className="text-[9px] text-slate-400">Reduce spacing for high-density displays</span>
                </div>
              </div>
              <ToggleSwitch enabled={false} onChange={() => {}} />
            </div>
          </div>
        </motion.div>

        {/* Notifications */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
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
                <span className="text-[9px] text-slate-400">Receive digests and alerts via email</span>
              </div>
              <ToggleSwitch enabled={emailNotifs} onChange={() => setEmailNotifs(!emailNotifs)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div>
                <span className="text-xs font-bold text-white block">Push Notifications</span>
                <span className="text-[9px] text-slate-400">Browser push alerts for real-time events</span>
              </div>
              <ToggleSwitch enabled={pushNotifs} onChange={() => setPushNotifs(!pushNotifs)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-rose-500/10">
              <div>
                <span className="text-xs font-bold text-rose-400 block">Critical Emergency Alerts</span>
                <span className="text-[9px] text-slate-400">Always-on code blue & distress broadcasts</span>
              </div>
              <ToggleSwitch enabled={criticalAlerts} onChange={() => setCriticalAlerts(!criticalAlerts)} />
            </div>
          </div>
        </motion.div>

        {/* Localization */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Globe size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Localization & Region</h4>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400">Interface Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="en-US">English (United States)</option>
                <option value="es-ES">Español (España)</option>
                <option value="fr-FR">Français (France)</option>
                <option value="de-DE">Deutsch (Deutschland)</option>
                <option value="hi-IN">हिन्दी (भारत)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
          transition={{ delay: 0.3 }}
          className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-indigo-400" />
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Security & Data Integrity</h4>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div>
                <span className="text-xs font-bold text-white block">Two-Factor Authentication</span>
                <span className="text-[9px] text-slate-400">TOTP-based verification on login</span>
              </div>
              <ToggleSwitch enabled={twoFactor} onChange={() => setTwoFactor(!twoFactor)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Database size={16} className="text-indigo-400" />
                <div>
                  <span className="text-xs font-bold text-white block">Automatic Backup</span>
                  <span className="text-[9px] text-slate-400">Daily EHR snapshots to NexaCloud</span>
                </div>
              </div>
              <ToggleSwitch enabled={autoBackup} onChange={() => setAutoBackup(!autoBackup)} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
              <div className="flex items-center gap-3">
                <Zap size={16} className="text-emerald-400" />
                <div>
                  <span className="text-xs font-bold text-white block">HIPAA Compliance Engine</span>
                  <span className="text-[9px] text-slate-400">Automated PHI encryption at rest</span>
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
            <span className="text-[9px] uppercase text-slate-400 font-bold block">Facility Name</span>
            <span className="text-sm font-bold text-white">Metro Health Hospital Center</span>
          </div>
          <div className="p-3 rounded-xl bg-black/20 border border-white/5">
            <span className="text-[9px] uppercase text-slate-400 font-bold block">Network Node</span>
            <span className="text-sm font-bold text-white font-mono">NYC-EHR-390</span>
          </div>
          <div className="p-3 rounded-xl bg-black/20 border border-white/5">
            <span className="text-[9px] uppercase text-slate-400 font-bold block">Platform Version</span>
            <span className="text-sm font-bold text-white font-mono">NexaCare v360.2.1</span>
          </div>
        </div>
      </div>

    </ResponsiveLayout>
  );
};
