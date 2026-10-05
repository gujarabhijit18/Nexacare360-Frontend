import type { Supplier } from '../types';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface SupplierCardProps {
  supplier: Supplier;
  onView?: () => void;
  onToggleStatus?: () => void;
  toggling?: boolean;
}

export function SupplierCard({ supplier, onView, onToggleStatus, toggling }: SupplierCardProps) {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-2 flex flex-col justify-between">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-bold text-white">{supplier.name}</h4>
          {onToggleStatus && (
            <button
              type="button"
              disabled={toggling}
              onClick={onToggleStatus}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                supplier.status === 'Active'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30 hover:bg-rose-500/30'
              } cursor-pointer`}
              title={supplier.status === 'Active' ? 'Click to Deactivate' : 'Click to Activate'}
            >
              {toggling ? '...' : supplier.status}
            </button>
          )}
        </div>
        <p className="text-xs text-neutral-400"><ExpandableText text={supplier.address} maxLength={50} /></p>
        <p className="text-xs text-neutral-300">{supplier.contact}</p>
        <p className="text-xs text-indigo-300">{supplier.email}</p>
      </div>
      {onView && (
        <div className="mt-2 flex justify-end">
          <ViewActionButton onClick={onView} title="View Details" />
        </div>
      )}
    </div>
  );
}
