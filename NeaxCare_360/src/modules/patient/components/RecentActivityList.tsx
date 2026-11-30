import { Calendar, FlaskConical, Pill, FileText, Bell, Clock } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { ActivityItem } from '../types';
import { patientCard } from '../styles';

const iconConfig = {
  appointment: { icon: Calendar, bg: 'bg-blue-50 text-blue-600 border-blue-100' },
  lab: { icon: FlaskConical, bg: 'bg-amber-50 text-amber-600 border-amber-100' },
  prescription: { icon: Pill, bg: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
  record: { icon: FileText, bg: 'bg-violet-50 text-violet-600 border-violet-100' },
  reminder: { icon: Bell, bg: 'bg-indigo-50 text-indigo-600 border-indigo-100' },
};

export function RecentActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <div className={`${patientCard} p-5 sm:p-6`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Clock size={16} className="text-indigo-600" />
          Recent Activity & Updates
        </h3>
        <span className="text-[11px] font-semibold text-slate-500">
          {items.length} {items.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center font-medium">No recent activity recorded yet.</p>
      ) : (
        <ul className="relative pl-3 space-y-4 before:absolute before:left-6 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
          {items.map((item) => {
            const config = iconConfig[item.type] || iconConfig.reminder;
            const Icon = config.icon;
            return (
              <li key={item.id} className="relative flex gap-3.5 items-start">
                <div
                  className={`relative z-10 h-8 w-8 rounded-xl flex items-center justify-center border shrink-0 shadow-xs ${config.bg}`}
                >
                  <Icon size={14} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-bold text-slate-900">{item.title}</p>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {new Date(item.timestamp).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 font-normal">
                    <ExpandableText text={item.description} maxLength={55} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
