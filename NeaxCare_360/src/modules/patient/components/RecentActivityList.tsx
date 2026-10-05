import { Calendar, FlaskConical, Pill, FileText, Bell } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { ActivityItem } from '../types';
import { patientCard } from '../styles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const iconMap = {
  appointment: Calendar,
  lab: FlaskConical,
  prescription: Pill,
  record: FileText,
  reminder: Bell,
};

export function RecentActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <div className={`${patientCard} p-5`}>
      <h3 className="text-sm font-bold text-neutral-900 mb-4">Recent Activity</h3>
      <ul className="space-y-4">
        {items.map((item) => {
          const Icon = iconMap[item.type];
          return (
            <li key={item.id} className="flex gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                <Icon size={16} className="text-indigo-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-neutral-900">{item.title}</p>
                <p className="text-xs text-neutral-500 mt-0.5"><ExpandableText text={item.description} maxLength={50} /></p>
                <p className="text-[10px] text-neutral-400 mt-1">
                  {new Date(item.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
