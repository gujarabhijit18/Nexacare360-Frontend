import { useTranslation } from 'react-i18next';
import type { TokenStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

const STATUS_CLASSES: Record<string, string> = {
  Pending: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Waiting: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Scheduled: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Called: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
  'Checked In': 'bg-blue-500/10 border-blue-500/20 text-blue-400',
  'In Consultation': 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Confirmed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  'Checked Out': 'bg-teal-500/10 border-teal-500/20 text-teal-400',
  Completed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  Cancelled: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
  'No Show': 'bg-purple-500/10 border-purple-500/20 text-purple-400',
  Generated: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Active: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  Serving: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
  Skipped: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
};

const getBadgeClass = (status: string) => {
  const s = String(status || '').trim();
  if (STATUS_CLASSES[s]) return STATUS_CLASSES[s];
  const lower = s.toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ');
  for (const [k, v] of Object.entries(STATUS_CLASSES)) {
    if (k.toLowerCase() === lower) return v;
  }
  return 'bg-neutral-500/10 border-neutral-500/20 text-neutral-400';
};

interface TokenStatusBadgeProps {
  status: TokenStatus | string;
}

export function TokenStatusBadge({ status }: TokenStatusBadgeProps) {
  const { t } = useTranslation();
  const badgeClass = getBadgeClass(status);

  const getTranslated = (s: string | TokenStatus) => {
    const raw = String(s || '').toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ').trim();
    switch (raw) {
      case 'all': return t('tokenQueuePage.statuses.all', t('common.all', 'All'));
      case 'pending': return t('tokenQueuePage.statuses.pending', 'Pending');
      case 'waiting': return t('tokenQueuePage.statuses.waiting', 'Waiting');
      case 'scheduled': return t('tokenQueuePage.statuses.scheduled', 'Scheduled');
      case 'called': return t('tokenQueuePage.statuses.called', 'Called');
      case 'checked in': return t('tokenQueuePage.statuses.checkedIn', 'Checked In');
      case 'in consultation': return t('tokenQueuePage.statuses.inConsultation', 'In Consultation');
      case 'confirmed': return t('tokenQueuePage.statuses.confirmed', 'Confirmed');
      case 'checked out': return t('tokenQueuePage.statuses.checkedOut', 'Checked Out');
      case 'completed': return t('tokenQueuePage.statuses.completed', 'Completed');
      case 'cancelled':
      case 'canceled': return t('tokenQueuePage.statuses.cancelled', 'Cancelled');
      case 'no show': return t('tokenQueuePage.statuses.noShow', 'No Show');
      case 'generated': return t('tokenQueuePage.statuses.generated', 'Generated');
      case 'active': return t('tokenQueuePage.statuses.active', 'Active');
      case 'serving': return t('tokenQueuePage.statuses.serving', 'Serving');
      case 'skipped': return t('tokenQueuePage.statuses.skipped', 'Skipped');
      default: return String(s || '');
    }
  };

  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
      {getTranslated(status)}
    </span>
  );
}
