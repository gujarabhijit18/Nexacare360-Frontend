import type { TokenStatus } from '../types';

const STATUS_CLASSES: Record<TokenStatus, string> = {
  Waiting: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
  Called: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
  'In Consultation': 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Completed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  Cancelled: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
};

interface TokenStatusBadgeProps {
  status: TokenStatus;
}

export function TokenStatusBadge({ status }: TokenStatusBadgeProps) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_CLASSES[status]}`}>
      {status}
    </span>
  );
}
