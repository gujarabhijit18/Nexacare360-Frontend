import { useTranslation } from 'react-i18next';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const { t } = useTranslation();
  const key = String(status || '').toLowerCase().trim();
  const cls =
    key === 'paid' ||
    key === 'completed' ||
    key === 'active' ||
    key === 'delivered' ||
    key === 'approved' ||
    key.includes('in stock')
      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500 dark:text-emerald-400'
      : key === 'refunded' || key.includes('refund')
        ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
        : key === 'partial' || key.includes('partially')
          ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
          : key === 'pending' || key.includes('low') || key.includes('transit') || key.includes('expiring') || key === 'unpaid' || key === 'due'
            ? 'bg-amber-500/10 border-amber-500/20 text-amber-500 dark:text-amber-400'
            : key === 'overdue' || key === 'rejected' || key.includes('reject') || key.includes('cancel')
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-500 dark:text-rose-400'
              : 'bg-neutral-500/10 border-neutral-500/20 text-neutral-600 dark:text-neutral-400';

  const getTranslated = (s: string) => {
    const raw = s.toLowerCase().trim();
    if (raw === 'approved') return 'Approved';
    if (raw === 'rejected') return 'Rejected';
    if (raw === 'paid') return t('billingPage.statuses.paid', 'Paid');
    if (raw === 'pending') return t('billingPage.statuses.pending', 'Pending');
    if (raw === 'partial' || raw === 'partially paid' || raw === 'partially_paid') return t('billingPage.statuses.partiallyPaid', 'Partial');
    if (raw === 'overdue') return t('billingPage.statuses.overdue', 'Overdue');
    if (raw === 'cancelled' || raw === 'canceled') return t('billingPage.statuses.cancelled', 'Cancelled');
    if (raw === 'refunded' || raw === 'refund') return t('billingPage.statuses.refunded', 'Refunded');
    return s;
  };

  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
      {label || getTranslated(status) || ''}
    </span>
  );
}
