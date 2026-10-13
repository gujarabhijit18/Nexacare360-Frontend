import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetCloseButton,
  SheetBody,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { CallbackTicket, CallbackTicketStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface CallbackTicketDetailsProps {
  ticket: CallbackTicket | null;
  open: boolean;
  onClose: () => void;
  onStatusChange: (id: string, status: CallbackTicketStatus) => void;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const statusClass: Record<CallbackTicketStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800',
  'In Progress': 'bg-indigo-100 text-indigo-800',
  Completed: 'bg-emerald-100 text-emerald-800',
  Failed: 'bg-rose-100 text-rose-800',
};

export function CallbackTicketDetails({
  ticket,
  open,
  onClose,
  onStatusChange,
}: CallbackTicketDetailsProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800"
      >
        {ticket && (
          <>
            <SheetHeader>
              <div>
                <SheetTitle>Ticket #{ticket.id}</SheetTitle>
                <SheetDescription className="text-neutral-500 dark:text-neutral-400 mt-1">
                  Follow-up required for hospital Voice AI caller.
                </SheetDescription>
              </div>
              <SheetCloseButton />
            </SheetHeader>

            <SheetBody className="space-y-4">
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Patient</p>
                  <p className="font-semibold">{ticket.patientName}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Patient ID</p>
                  <p className="font-semibold">{ticket.patientId}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Phone</p>
                  <p className="font-semibold">{ticket.phone}</p>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Reason</p>
                  <p className="text-sm leading-relaxed mt-1">{ticket.reason}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Language</p>
                  <p className="font-semibold">{ticket.language}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Created</p>
                  <p className="font-semibold">{formatDateTime(ticket.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Assigned To</p>
                  <p className="font-semibold">{ticket.assignedTo}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Status</p>
                  <Badge className={cn(statusClass[ticket.status])}>{ticket.status}</Badge>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={ticket.status === 'In Progress'}
                  onClick={() => onStatusChange(ticket.id, 'In Progress')}
                  className="border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  Mark In Progress
                </Button>
                <Button
                  type="button"
                  disabled={ticket.status === 'Completed'}
                  onClick={() => onStatusChange(ticket.id, 'Completed')}
                >
                  Mark Completed
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={ticket.status === 'Failed'}
                  onClick={() => onStatusChange(ticket.id, 'Failed')}
                >
                  Mark Failed
                </Button>
              </div>
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
