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
    <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-2 flex flex-col justify-between">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-white">{purchase.id}</h4>
          <StatusBadge status={purchase.deliveryStatus} />
        </div>
        <p className="text-xs text-neutral-300">{purchase.supplier}</p>
        {purchase.medicines && (
          <p className="text-[10px] text-neutral-400 leading-normal line-clamp-2" title={purchase.medicines}>
            {purchase.medicines}
          </p>
        )}
        <div className="flex items-center justify-between text-[11px] text-neutral-400">
          <span>{purchase.medicineCount} medicines</span>
          <span>Rs. {purchase.totalAmount.toLocaleString()}</span>
        </div>
        <p className="text-[10px] text-neutral-500">Ordered: {purchase.orderDate}</p>
      </div>

      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/5">
        {onView && (
          <ViewActionButton onClick={onView} title="View Details" size={12} />
        )}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="p-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 hover:bg-amber-500/20"
            title="Edit Purchase"
          >
            <Edit2 size={12} />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 hover:bg-rose-500/20"
            title="Delete Purchase"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );
}
