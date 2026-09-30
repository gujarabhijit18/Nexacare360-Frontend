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
  const key = String(status || '').toLowerCase();
  const cls =
    key.includes('paid') ||
    key.includes('active') ||
    key.includes('delivered') ||
    key.includes('approved') ||
    key.includes('completed') ||
    key.includes('in stock')
      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
      : key.includes('refund')
        ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
        : key.includes('pending') || key.includes('low') || key.includes('transit') || key.includes('expiring')
          ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
          : 'bg-rose-500/10 border-rose-500/20 text-rose-400';

  const getTranslated = (s: string) => {
    const raw = s.toLowerCase().trim();
    if (raw === 'paid') return t('billingPage.statuses.paid', s);
    if (raw === 'pending') return t('billingPage.statuses.pending', s);
    if (raw === 'partial' || raw === 'partially paid') return t('billingPage.statuses.partiallyPaid', s);
    if (raw === 'overdue') return t('billingPage.statuses.overdue', s);
    if (raw === 'cancelled' || raw === 'canceled') return t('billingPage.statuses.cancelled', s);
    if (raw === 'refunded') return t('billingPage.statuses.refunded', s);
    return s;
  };

  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>
      {label || getTranslated(status) || ''}
    </span>
  );
}
