import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Bell, 
  Check, 
  ShieldAlert, 
  Trash2, 
  CheckCheck,
  AlertTriangle,
  Info,
  Server,
  Zap
} from 'lucide-react';

export const NotificationsPage: React.FC = () => {
  const { 
    theme, 
    notifications, 
    markNotificationRead, 
    markAllNotificationsRead,
    triggerEmergencyAlert 
  } = useApp();

  const [activeCategory, setActiveCategory] = useState<'All' | 'clinical' | 'system' | 'billing' | 'inventory'>('All');
  const [customMsg, setCustomMsg] = useState('Code Blue - ICU Wing 3 (Cardiology Assistance Required)');

  const handleTriggerSimulatedAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMsg) return;
    triggerEmergencyAlert(customMsg);
    setCustomMsg('');
  };

  const filteredNotifications = notifications.filter(n => {
    return activeCategory === 'All' || n.category === activeCategory;
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-6 text-left relative">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">Security & Clinical Alert Center</h2>
          <p className="text-xs text-slate-400">Review EHR logs, clinical distress alarms, and supply chain warnings</p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllNotificationsRead}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 font-bold text-xs cursor-pointer transition-colors shadow-inner"
          >
            <CheckCheck size={14} />
            Mark All Read
          </button>
        )}
      </div>

      {/* Category filters */}
      <div className="flex gap-1.5 overflow-x-auto p-1 rounded-xl bg-white/[0.02] border border-white/5 w-max">
        {(['All', 'clinical', 'system', 'billing', 'inventory'] as const).map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap uppercase tracking-wider transition-colors cursor-pointer
                ${isActive 
                  ? 'bg-indigo-600 text-white font-bold' 
                  : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Main Grid: list on left, simulator terminal on right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Alerts List */}
        <div className="lg:col-span-2 space-y-3.5 max-h-[580px] overflow-y-auto pr-2">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-white/5 bg-[#0b0f19]/70 text-slate-500 text-xs font-medium">
              No alarms logged in this category.
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredNotifications.map((ntf) => {
                const isEmergency = ntf.type === 'emergency';
                const isWarning = ntf.type === 'warning';
                
                return (
                  <motion.div
                    layout
                    key={ntf.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    onClick={() => markNotificationRead(ntf.id)}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all hover:translate-x-1 flex justify-between items-start gap-4
                      ${ntf.read 
                        ? 'bg-white/[0.01] border-white/5 opacity-60 hover:opacity-100'
                        : (isEmergency 
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-200' 
                            : isWarning 
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' 
                              : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-200')
                      }`}
                  >
                    <div className="flex gap-3">
                      <div className="mt-0.5 shrink-0">
                        {isEmergency ? (
                          <div className="h-7 w-7 rounded-lg bg-rose-500/20 flex items-center justify-center text-rose-400 border border-rose-500/30 animate-pulse">
                            <ShieldAlert size={14} />
                          </div>
                        ) : isWarning ? (
                          <div className="h-7 w-7 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400 border border-amber-500/30">
                            <AlertTriangle size={14} />
                          </div>
                        ) : (
                          <div className="h-7 w-7 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-400 border border-indigo-500/30">
                            <Info size={14} />
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-xs text-white">{ntf.title}</h4>
                          <span className="text-[8px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded bg-black/40 border border-white/5 font-semibold">{ntf.category}</span>
                        </div>
                        <p className="text-[11px] opacity-80 leading-relaxed font-sans max-w-[380px]">{ntf.message}</p>
                      </div>
                    </div>

                    <div className="text-right space-y-2 shrink-0">
                      <span className="text-[9px] font-mono opacity-50 block font-semibold">{ntf.time}</span>
                      {!ntf.read && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            markNotificationRead(ntf.id);
                          }}
                          className="px-2 py-0.5 rounded border border-indigo-500/30 hover:border-indigo-500 text-[9px] font-bold text-indigo-400 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Alarm Simulator Console - Right panel */}
        <div className="p-6 rounded-2xl border bg-rose-950/20 border-rose-500/20 text-left flex flex-col justify-between h-fit space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-rose-400">
              <Zap size={18} className="animate-bounce" />
              <h4 className="font-bold text-sm uppercase tracking-wider">Triage T-Shell Alarm Simulator</h4>
            </div>
            <p className="text-xs text-rose-200/70 leading-relaxed font-sans">
              Test distributed alerts routing. Transmit a code medical alarm instantly to verify that clinical personnel dashboards receive immediate push overlays.
            </p>

            <form onSubmit={handleTriggerSimulatedAlert} className="space-y-3.5 pt-2">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-rose-300">Diagnostic Distress Alarm Payload</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Code Red - Fire telemetry reported in Pharmacy Refrigerator Suite B..."
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  className="w-full bg-black/60 border border-rose-500/30 rounded-xl p-3 text-xs text-rose-100 placeholder-rose-950 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20 font-sans"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-700 hover:to-red-800 text-white font-bold text-xs uppercase tracking-widest transition-all shadow-xl shadow-rose-900/40 border border-rose-500/40 flex items-center justify-center gap-2 cursor-pointer"
              >
                Launch Alarm Payload
              </button>
            </form>
          </div>

          <div className="pt-3 border-t border-rose-500/20 flex gap-2 items-center text-[10px] text-rose-300 font-bold uppercase tracking-wider font-mono">
            <Server size={12} className="shrink-0" />
            <span>ALARM EDGE SERVER IS LIVE</span>
          </div>
        </div>

      </div>

    </div>
  );
};
