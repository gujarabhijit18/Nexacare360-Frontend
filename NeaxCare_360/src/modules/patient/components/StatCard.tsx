import type { LucideIcon } from 'lucide-react';
import { patientCardHover } from '../styles';

interface StatCardProps {
  title: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: string;
}

export function StatCard({ title, value, hint, icon: Icon, accent = 'indigo' }: StatCardProps) {
  const accentMap: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    cyan: 'bg-cyan-50 text-cyan-600 border-cyan-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    violet: 'bg-violet-50 text-violet-600 border-violet-100',
  };

  return (
    <div className={`p-4 sm:p-5 ${patientCardHover}`}>
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">{title}</p>
          <h3 className="mt-2 text-xl sm:text-2xl font-bold text-slate-900">{value}</h3>
          {hint && <p className="text-[11px] mt-1 text-slate-400 break-words">{hint}</p>}
        </div>
        <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${accentMap[accent]}`}>
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}
