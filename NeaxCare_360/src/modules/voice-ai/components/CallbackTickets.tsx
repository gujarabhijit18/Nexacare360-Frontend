import { useMemo, useState } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { CallbackTicket, CallbackTicketStatus } from '../types';
import { CallbackTicketDetails } from './CallbackTicketDetails';
import { TicketSkeleton } from './VoiceAISkeletons';
import { lightInputClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface CallbackTicketsProps {
  tickets: CallbackTicket[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onStatusChange: (id: string, status: CallbackTicketStatus) => void;
}

const STATUS_FILTERS: Array<'All' | CallbackTicketStatus> = [
  'All',
  'Pending',
  'In Progress',
  'Completed',
  'Failed',
];

const statusClass: Record<CallbackTicketStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  'In Progress': 'bg-indigo-100 text-indigo-800',
  Completed: 'bg-emerald-100 text-emerald-800',
  Failed: 'bg-rose-100 text-rose-800',
};

function formatDateTime(value: string) {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
}

export function CallbackTickets({ tickets, loading, error, onRetry, onStatusChange }: CallbackTicketsProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'All' | CallbackTicketStatus>('All');
  const [selected, setSelected] = useState<CallbackTicket | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const matchesStatus = status === 'All' || ticket.status === status;
      const matchesSearch =
        !q ||
        ticket.id.toLowerCase().includes(q) ||
        ticket.patientId.toLowerCase().includes(q) ||
        ticket.patientName.toLowerCase().includes(q) ||
        ticket.phone.toLowerCase().includes(q) ||
        ticket.reason.toLowerCase().includes(q) ||
        ticket.assignedTo.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [tickets, search, status]);

  if (loading) return <TicketSkeleton />;

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Callback Tickets</h3>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Calls that need staff follow-up after Voice AI handling.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span className="flex-1">{error}</span>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="border-red-200 text-red-700 hover:bg-red-100 shrink-0"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tickets, patients, phone, reason"
            className={`pl-9 pr-9 bg-neutral-50 dark:bg-neutral-800 ${lightInputClassName}`}
            aria-label="Search callback tickets"
          />
          {search && (
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500"
              aria-label="Clear search"
              onClick={() => setSearch('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ticket status filters">
          {STATUS_FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(item)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors',
                status === item
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
              )}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center">
          <h4 className="font-semibold text-neutral-900 dark:text-neutral-100">No callback tickets found</h4>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            No tickets match your search or status filter.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-neutral-50 dark:bg-neutral-800 text-left text-xs uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ticket ID</th>
                  <th className="px-4 py-3 font-semibold">Patient ID</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Reason</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Language</th>
                  <th className="px-4 py-3 font-semibold">Created At</th>
                  <th className="px-4 py-3 font-semibold">Assigned To</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="border-t border-neutral-100 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  >
                    <td className="px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400">{ticket.id}</td>
                    <td className="px-4 py-3">{ticket.patientId}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{ticket.phone}</td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <span className="line-clamp-2">{ticket.reason}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={cn(statusClass[ticket.status])}>{ticket.status}</Badge>
                    </td>
                    <td className="px-4 py-3">{ticket.language}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(ticket.createdAt)}</td>
                    <td className="px-4 py-3">{ticket.assignedTo}</td>
                    <td className="px-4 py-3">
                      <Button type="button" size="sm" variant="outline" onClick={() => setSelected(ticket)} className="border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800">
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CallbackTicketDetails
        ticket={selected ? tickets.find((t) => t.id === selected.id) || selected : null}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onStatusChange={(id, nextStatus) => {
          onStatusChange(id, nextStatus);
        }}
      />
    </section>
  );
}
