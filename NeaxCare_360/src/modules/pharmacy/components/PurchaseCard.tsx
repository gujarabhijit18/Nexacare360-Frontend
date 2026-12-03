import { Edit2, Trash2 } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import type { PurchaseOrder } from '../types';
import { StatusBadge } from './StatusBadge';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PurchaseCardProps {
  purchase: PurchaseOrder;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function PurchaseCard({ purchase, onView, onEdit, onDelete }: PurchaseCardProps) {
  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 p-4 space-y-2 flex flex-col justify-between shadow-xs">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-neutral-900 dark:text-white break-words">{purchase.id}</h4>
          <StatusBadge status={purchase.deliveryStatus} />
        </div>
        <p className="text-xs text-neutral-700 dark:text-neutral-300 break-words">{purchase.supplier}</p>
        {purchase.medicines && (
          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-normal break-words" title={purchase.medicines}>
            {purchase.medicines}
          </p>
        )}
        <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
          <span>{purchase.medicineCount} medicines</span>
          <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">Rs. {purchase.totalAmount.toLocaleString()}</span>
        </div>
        <p className="text-[10px] text-neutral-500">Ordered: {purchase.orderDate}</p>
      </div>

      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-neutral-100 dark:border-white/5">
        {onView && (
          <ViewActionButton onClick={onView} title="View Details" size={12} />
        )}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="p-1 rounded bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer"
            title="Edit Purchase"
          >
            <Edit2 size={12} />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="p-1 rounded bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/20 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
            title="Delete Purchase"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );
}
