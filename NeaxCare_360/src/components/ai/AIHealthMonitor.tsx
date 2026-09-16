import { Activity, Heart, Droplets, Thermometer } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { motion } from 'framer-motion';

interface AIHealthMonitorProps {
  heartRate: number;
  bloodPressure: string;
  oxygenLevel: number;
  temperature: string;
}

export function AIHealthMonitor({ heartRate, bloodPressure, oxygenLevel, temperature }: AIHealthMonitorProps) {
  const vitals = [
    { label: 'Heart Rate', value: `${heartRate} bpm`, icon: Heart, color: 'text-rose-400', pct: Math.min(heartRate / 120 * 100, 100) },
    { label: 'Blood Pressure', value: bloodPressure, icon: Activity, color: 'text-blue-400', pct: 75 },
    { label: 'SpO2', value: `${oxygenLevel}%`, icon: Droplets, color: 'text-cyan-400', pct: oxygenLevel },
    { label: 'Temp', value: temperature, icon: Thermometer, color: 'text-amber-400', pct: 98 },
  ];
  return (
    <GlassCard glow="cyan">
      <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Live Vitals Monitor</h4>
      <div className="grid grid-cols-2 gap-4">
        {vitals.map((v) => (
          <div key={v.label} className="space-y-2">
            <div className="flex items-center gap-2">
              <v.icon size={16} className={v.color} />
              <span className="text-xs text-neutral-400">{v.label}</span>
            </div>
            <p className="text-lg font-bold text-white">{v.value}</p>
            <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
              <motion.div className={`h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500`} initial={{ width: 0 }} animate={{ width: `${v.pct}%` }} transition={{ duration: 0.8 }} />
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
