import { Calendar, FlaskConical, Pill, Receipt, Bell, Info, Trash2, Check, Clock } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { NotificationItem } from '../types';
import { Button } from '@/components/ui/button';
import { usePatientPortal } from '../context/PatientPortalContext';

const iconMap: Record<string, typeof Bell> = {
  calendar: Calendar,
  flask: FlaskConical,
  pill: Pill,
  receipt: Receipt,
  bell: Bell,
  info: Info,
};

export function NotificationCard({ notification }: { notification: NotificationItem }) {
  const { markNotificationRead, deleteNotification } = usePatientPortal();
  const Icon = iconMap[notification.icon] ?? Bell;

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 min-w-0 ${
        notification.read
          ? 'border-slate-200/80 bg-white hover:border-slate-300'
          : 'border-indigo-200/80 bg-gradient-to-r from-indigo-50/50 via-white to-white shadow-sm'
      }`}
    >
      <div className="flex gap-3.5">
        <div
          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
            notification.read
              ? 'bg-slate-50 border border-slate-100 text-slate-400'
              : 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
          }`}
        >
          <Icon size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-slate-900 break-words">{notification.title}</p>
                {!notification.read && (
                  <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
                )}
              </div>
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                {notification.category}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
              <Clock size={11} />
              {new Date(notification.date).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>

          <div className="text-xs text-slate-600 mt-1.5 font-normal">
            <ExpandableText text={notification.description} maxLength={60} />
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-slate-100">
            {!notification.read && (
              <Button
                variant="outline"
                size="sm"
                className="border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl h-8 px-3"
                onClick={() => markNotificationRead(notification.id)}
              >
                <Check size={12} className="mr-1" /> Mark Read
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="hover:bg-rose-50 text-slate-400 hover:text-rose-600 text-xs rounded-xl h-8 px-2.5 transition-colors"
              onClick={() => deleteNotification(notification.id)}
            >
              <Trash2 size={12} className="mr-1" /> Delete
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
