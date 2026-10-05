import { Calendar, FlaskConical, Pill, Receipt, Bell, Info, Trash2, Check } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { NotificationItem } from '../types';
import { Button } from '@/components/ui/button';
import { usePatientPortal } from '../context/PatientPortalContext';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
    <div className={`p-4 rounded-2xl border transition-shadow min-w-0 ${
      notification.read
        ? 'border-neutral-200 bg-white'
        : 'border-indigo-100 bg-indigo-50/60 shadow-sm'
    }`}>
      <div className="flex gap-3">
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
          notification.read ? 'bg-neutral-50 border border-neutral-100' : 'bg-white border border-indigo-100'
        }`}>
          <Icon size={18} className={notification.read ? 'text-neutral-400' : 'text-indigo-600'} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-sm font-bold text-neutral-900 break-words">{notification.title}</p>
              <span className="text-[10px] text-indigo-600 font-medium">{notification.category}</span>
            </div>
            {!notification.read && <span className="h-2 w-2 rounded-full bg-indigo-500 shrink-0 mt-1.5" />}
          </div>
          <p className="text-xs text-neutral-500 mt-1"><ExpandableText text={notification.description} maxLength={50} /></p>
          <p className="text-[10px] text-neutral-400 mt-2">
            {new Date(notification.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            {!notification.read && (
              <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => markNotificationRead(notification.id)}>
                <Check size={12} /> Mark Read
              </Button>
            )}
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => deleteNotification(notification.id)}>
              <Trash2 size={12} /> Delete
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
