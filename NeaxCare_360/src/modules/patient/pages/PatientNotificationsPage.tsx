import { useState, useMemo } from 'react';
import type { NotificationCategory } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, NotificationCard, EmptyState, SkeletonList } from '../components';
import { Button } from '@/components/ui/button';

const CATEGORIES: (NotificationCategory | 'All')[] = ['All', 'Appointments', 'Reports', 'Medicines', 'Billing', 'General'];

export function PatientNotificationsPage() {
  const { notifications, markAllNotificationsRead, isLoading } = usePatientPortal();
  const [category, setCategory] = useState<NotificationCategory | 'All'>('All');

  const filtered = useMemo(() => {
    if (category === 'All') return notifications;
    return notifications.filter((n) => n.category === category);
  }, [notifications, category]);

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PatientPageHeader title="Notifications" subtitle="Stay updated on your health" />
        <Button variant="outline" size="sm" className="border-slate-200 bg-white" onClick={markAllNotificationsRead}>
          Mark all as read
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              category === cat
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50/50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No notifications" message="You're all caught up!" />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <NotificationCard key={n.id} notification={n} />
          ))}
        </div>
      )}
    </div>
  );
}
