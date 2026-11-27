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

const categoryStyles: Record<string, string> = {
  Appointments: 'bg-blue-50 text-blue-700 border-blue-100',
  Reports: 'bg-violet-50 text-violet-700 border-violet-100',
  Medicines: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  Billing: 'bg-amber-50 text-amber-700 border-amber-100',
  General: 'bg-neutral-50 text-neutral-600 border-neutral-200',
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
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Notifications"
        subtitle="Stay updated on your health"
        action={
          <>
            <RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />
            <Button
              variant="outline"
              size="sm"
              className="border-neutral-200 bg-white shrink-0"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
            >
              <Check size={12} /> Mark all as read
              {unreadCount > 0 && (
                <span className="ml-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600">
                  {unreadCount}
                </span>
              )}
            </Button>
          </>
        }
      />

      <div className={`${patientCard} p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, category, or ID..."
              aria-label="Search notifications"
              className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-400 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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

            <div className="w-full sm:w-44">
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
                className="whitespace-nowrap text-xs font-semibold text-indigo-600 hover:text-indigo-700"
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
              : "You're all caught up!"
          }
        />
      ) : (
        <div className={`${patientCard} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <Bell size={16} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">Inbox</p>
                  <p className="text-[11px] text-neutral-500">
                    {filtered.length > 0 ? (
                      <>
                        Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} notification
                        {filtered.length === 1 ? '' : 's'}
                      </>
                    ) : (
                      <>
                        Showing 0 of {notifications.length} notification
                        {notifications.length === 1 ? '' : 's'}
                      </>
                    )}
                    {unreadCount > 0 && (
                      <>
                        {' · '}
                        <span className="font-semibold text-indigo-600">{unreadCount} unread</span>
                      </>
                    )}
                    {' · '}
                    <span className="font-medium text-neutral-600">{categoryFilter}</span>
                    {' · '}
                    <span className="font-medium text-neutral-600">{statusFilter}</span>
                  </p>
                </div>
              </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Sr No
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Notification
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Category
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                 {paginatedData.map((n, index) => {
                   const Icon = iconMap[n.icon] ?? Bell;
                   return (
                     <tr
                       key={n.id}
                       className={`border-b border-neutral-100 last:border-0 transition-colors hover:bg-neutral-50/80 ${
                         !n.read ? 'bg-indigo-50/40' : ''
                       }`}
                     >
                       <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-600">
                         {(safePage - 1) * pageSize + index + 1}
                       </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[11px] font-mono text-neutral-500">
                        {n.id}
                      </td>
                      <td className="max-w-[320px] px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                              n.read
                                ? 'border-neutral-100 bg-neutral-50 text-neutral-400'
                                : 'border-indigo-100 bg-white text-indigo-600'
                            }`}
                          >
                            <Icon size={14} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-neutral-900 line-clamp-1">
                                {n.title}
                              </p>
                              {!n.read && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-neutral-500 line-clamp-1" title={n.description}>
                              {n.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            categoryStyles[n.category] ?? categoryStyles.General
                          }`}
                        >
                          {n.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-900">
                        {formatDate(n.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            n.read
                              ? 'border-neutral-200 bg-neutral-50 text-neutral-600'
                              : 'border-indigo-100 bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {n.read ? 'Read' : 'Unread'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-neutral-200 bg-white px-2 text-xs"
                            onClick={() => {
                              if (!n.read) markNotificationRead(n.id);
                              setViewNotif({ ...n, read: true });
                            }}
                          >
                            <Eye size={12} /> View
                          </Button>
                          {!n.read && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-neutral-200 bg-white px-2 text-xs"
                              onClick={() => markNotificationRead(n.id)}
                            >
                              <Check size={12} /> Read
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-neutral-200 bg-white px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => deleteNotification(n.id)}
                          >
                            <Trash2 size={12} /> Delete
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

      <Dialog open={!!viewNotif} onOpenChange={(open) => !open && setViewNotif(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">{viewNotif?.title}</DialogTitle>
          </DialogHeader>
          {viewNotif && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    categoryStyles[viewNotif.category] ?? categoryStyles.General
                  }`}
                >
                  {viewNotif.category}
                </span>
                <span
                  className={`inline-flex rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    viewNotif.read
                      ? 'border-neutral-200 bg-neutral-50 text-neutral-600'
                      : 'border-indigo-100 bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {viewNotif.read ? 'Read' : 'Unread'}
                </span>
                <span className="text-[11px] font-mono text-neutral-500">{viewNotif.id}</span>
              </div>

              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4">
                <p className="text-sm leading-relaxed text-neutral-700"><ExpandableText text={viewNotif.description} maxLength={100} /></p>
                <p className="mt-3 text-[11px] text-neutral-400">{formatDateTime(viewNotif.date)}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                {!viewNotif.read && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-neutral-200 bg-white"
                    onClick={() => {
                      markNotificationRead(viewNotif.id);
                      setViewNotif({ ...viewNotif, read: true });
                    }}
                  >
                    <Check size={12} /> Mark Read
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => {
                    deleteNotification(viewNotif.id);
                    setViewNotif(null);
                  }}
                >
                  <Trash2 size={12} /> Delete
                </Button>
                <Button size="sm" onClick={() => setViewNotif(null)}>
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
