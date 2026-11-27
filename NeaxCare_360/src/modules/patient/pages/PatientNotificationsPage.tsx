import { useState, useMemo } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Bell,
  Search,
  Check,
  Trash2,
  Eye,
  Calendar,
  FlaskConical,
  Pill,
  Receipt,
  Info,
  Clock,
  CheckCheck,
} from 'lucide-react';
import type { NotificationCategory, NotificationItem } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, EmptyState, SkeletonList } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const CATEGORY_OPTIONS: (NotificationCategory | 'All Categories')[] = [
  'All Categories',
  'Appointments',
  'Reports',
  'Medicines',
  'Billing',
  'General',
];

const STATUS_OPTIONS = ['All Status', 'Unread', 'Read'] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

const iconMap: Record<string, typeof Bell> = {
  calendar: Calendar,
  flask: FlaskConical,
  pill: Pill,
  receipt: Receipt,
  bell: Bell,
  info: Info,
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PatientNotificationsPage() {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    isLoading,
    isRefreshing,
    refreshPortalData,
  } = usePatientPortal();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<(typeof CATEGORY_OPTIONS)[number]>('All Categories');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All Status');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewNotif, setViewNotif] = useState<NotificationItem | null>(null);
  const filterKey = `${search}|${categoryFilter}|${statusFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();

    return notifications.filter((n) => {
      const matchSearch =
        !query ||
        n.title.toLowerCase().includes(query) ||
        n.description.toLowerCase().includes(query) ||
        n.id.toLowerCase().includes(query) ||
        n.category.toLowerCase().includes(query);
      if (!matchSearch) return false;

      if (categoryFilter !== 'All Categories' && n.category !== categoryFilter) return false;
      if (statusFilter === 'Unread' && n.read) return false;
      if (statusFilter === 'Read' && !n.read) return false;

      const notifDate = new Date(n.date);
      if (Number.isNaN(notifDate.getTime())) return dateFilter === 'All Dates';

      if (dateFilter === 'This Month') {
        return notifDate.getMonth() === now.getMonth() && notifDate.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        return notifDate >= threeMonthsAgo;
      }
      if (dateFilter === 'This Year') {
        return notifDate.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [notifications, search, categoryFilter, statusFilter, dateFilter]);

  const hasActiveFilters =
    search.trim() !== '' ||
    categoryFilter !== 'All Categories' ||
    statusFilter !== 'All Status' ||
    dateFilter !== 'All Dates';

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Notifications & Alerts"
        subtitle="Real-time clinical updates, appointment schedules & report notifications"
        badge="Notification Center"
        action={
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shrink-0 rounded-xl text-xs font-semibold h-9 px-3"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={14} className="mr-1.5" /> Mark all read
              {unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-rose-500 text-white px-2 py-0.2 text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </Button>
          </div>
        }
      />

      <div className={`${patientCard} p-4 sm:p-5 border-slate-200/80 shadow-xs`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notifications by title or category..."
              aria-label="Search notifications"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-9 pr-3 text-xs sm:text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
            <div className="w-full sm:w-44">
              <label htmlFor="notif-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="notif-category-filter"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as (typeof CATEGORY_OPTIONS)[number])
                }
                className={patientSelect}
                aria-label="Filter by category"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-36">
              <label htmlFor="notif-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="notif-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])}
                className={patientSelect}
                aria-label="Filter by status"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-40">
              <label htmlFor="notif-date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="notif-date-filter"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as (typeof DATE_OPTIONS)[number])}
                className={patientSelect}
                aria-label="Filter by date"
              >
                {DATE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('All Categories');
                  setStatusFilter('All Status');
                  setDateFilter('All Dates');
                }}
                className="whitespace-nowrap text-xs font-bold text-indigo-600 hover:text-indigo-700"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications"
          message={
            hasActiveFilters
              ? 'No notifications match your search or filter.'
              : "You're all caught up with your clinical alerts!"
          }
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Bell size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Notification Inbox</p>
                <p className="text-[11px] text-slate-400">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} notification
                  {filtered.length === 1 ? '' : 's'}
                  {unreadCount > 0 && (
                    <span className="font-bold text-rose-600 ml-1.5">({unreadCount} unread)</span>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    #
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Alert & Details
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Category
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Timestamp
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {paginatedData.map((n, index) => {
                   const Icon = iconMap[n.icon] ?? Bell;
                   return (
                     <tr
                       key={n.id}
                       className={`transition-colors hover:bg-slate-50/70 ${
                         !n.read ? 'bg-indigo-50/30' : ''
                       }`}
                     >
                       <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                         {(safePage - 1) * pageSize + index + 1}
                       </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">
                        #{n.id}
                      </td>
                      <td className="max-w-[340px] px-4 py-3.5">
                        <div className="flex items-start gap-3">
                          <div
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                              n.read
                                ? 'border-slate-100 bg-slate-50 text-slate-400'
                                : 'border-indigo-200 bg-white text-indigo-600 shadow-2xs'
                            }`}
                          >
                            <Icon size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-slate-900 line-clamp-1">
                                {n.title}
                              </p>
                              {!n.read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600 animate-pulse" />
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 line-clamp-1 font-medium" title={n.description}>
                              {n.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                          {n.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 font-medium">
                        {formatDateTime(n.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            n.read
                              ? 'bg-slate-100 text-slate-600 border border-slate-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${n.read ? 'bg-slate-400' : 'bg-indigo-600'}`} />
                          {n.read ? 'Read' : 'Unread'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {!n.read && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2 text-xs rounded-lg font-semibold"
                              onClick={() => markNotificationRead(n.id)}
                            >
                              <Check size={12} className="mr-1" /> Read
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2 text-xs rounded-lg text-slate-700"
                            onClick={() => setViewNotif(n)}
                          >
                            <Eye size={12} className="mr-1" /> View
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            onClick={() => deleteNotification(n.id)}
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
             </table>
          </div>
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Notification Details Modal */}
      <Dialog open={!!viewNotif} onOpenChange={(open) => !open && setViewNotif(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>{viewNotif?.title}</span>
              {viewNotif && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
                  {viewNotif.category}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          {viewNotif && (
            <div className="space-y-4 text-xs sm:text-sm mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p><strong>Notification ID:</strong> #{viewNotif.id}</p>
                <p><strong>Received:</strong> {formatDateTime(viewNotif.date)}</p>
                <p><strong>Details:</strong> {viewNotif.description}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                {!viewNotif.read && (
                  <Button
                    size="sm"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
                    onClick={() => {
                      markNotificationRead(viewNotif.id);
                      setViewNotif(null);
                    }}
                  >
                    <Check size={12} className="mr-1" /> Mark as Read
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setViewNotif(null)} className="rounded-xl">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
