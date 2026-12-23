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
            : key === 'overdue' ||
              key === 'rejected' ||
              key === 'critical' ||
              key === 'abnormal' ||
              key.includes('reject') ||
              key.includes('cancel') ||
              key.includes('critical') ||
              key.includes('abnormal')
              ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-400'
              : 'bg-neutral-500/10 border-neutral-500/20 text-neutral-600 dark:text-neutral-400';

  const getTranslated = (s: string) => {
    const raw = s.toLowerCase().trim();
    if (raw === 'in stock') return t('pharmacyStatus.inStock', 'In Stock');
    if (raw === 'low stock') return t('pharmacyStatus.lowStock', 'Low Stock');
    if (raw === 'expired') return t('pharmacyStatus.expired', 'Expired');
    if (raw === 'expiring soon' || raw === 'expiring') return t('pharmacyStatus.expiringSoon', 'Expiring Soon');
    if (raw === 'out of stock') return t('pharmacyStatus.outOfStock', 'Out of Stock');
    if (raw === 'approved') return t('pharmacyStatus.approved', 'Approved');
    if (raw === 'rejected') return t('pharmacyStatus.rejected', 'Rejected');
    if (raw === 'pending') return t('pharmacyStatus.pending', 'Pending');
    if (raw === 'completed') return t('pharmacyStatus.completed', 'Completed');
    if (raw === 'active') return t('pharmacyStatus.active', 'Active');
    if (raw === 'inactive') return t('pharmacyStatus.inactive', 'Inactive');
    if (raw === 'delivered' || raw === 'received') return t('pharmacyStatus.delivered', 'Delivered');
    if (raw === 'in transit' || raw === 'transit') return t('pharmacyStatus.inTransit', 'In Transit');
    if (raw === 'ordered') return t('pharmacyStatus.ordered', 'Ordered');
    if (raw === 'paid') return t('billingPage.statuses.paid', 'Paid');
    if (raw === 'unpaid' || raw === 'due') return t('billingPage.statuses.unpaid', 'Unpaid');
    if (raw === 'partial' || raw === 'partially paid' || raw === 'partially_paid') return t('billingPage.statuses.partiallyPaid', 'Partial');
    if (raw === 'overdue') return t('billingPage.statuses.overdue', 'Overdue');
    if (raw === 'cancelled' || raw === 'canceled') return t('billingPage.statuses.cancelled', 'Cancelled');
    if (raw === 'refunded' || raw === 'refund') return t('billingPage.statuses.refunded', 'Refunded');
    return s;
  };

  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
      {getTranslated(label || status) || ''}
    </span>
  );
}
