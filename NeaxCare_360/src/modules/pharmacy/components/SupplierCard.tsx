import type { Supplier } from '../types';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Truck } from 'lucide-react';

interface SupplierCardProps {
  supplier: Supplier;
  onView?: () => void;
  onToggleStatus?: () => void;
  toggling?: boolean;
}

export function SupplierCard({ supplier, onView, onToggleStatus, toggling }: SupplierCardProps) {
  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-500/20 shrink-0">
              <Truck size={16} />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-neutral-900 dark:text-white break-words">{supplier.name}</h4>
              <p className="text-[10px] text-neutral-400 font-mono">ID: #{supplier.id}</p>
            </div>
          </div>
          {onToggleStatus && (
            <button
              type="button"
              disabled={toggling}
              onClick={onToggleStatus}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase transition-all shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ${
                supplier.status === 'Active'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200'
              } cursor-pointer`}
              title={supplier.status === 'Active' ? 'Click to Deactivate' : 'Click to Activate'}
            >
              {toggling ? '...' : supplier.status}
            </button>
          )}
        </div>
        {supplier.contactPerson && (
          <p className="text-xs text-neutral-600 dark:text-slate-300">
            <span className="font-semibold text-neutral-500 dark:text-slate-400">Contact:</span> {supplier.contactPerson}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600 dark:text-slate-300">
          <span>{supplier.contact || '—'}</span>
          <span className="text-purple-600 dark:text-purple-400 break-all">{supplier.email || '—'}</span>
        </div>
        {supplier.gstNumber && (
          <p className="text-[11px] text-neutral-500 dark:text-slate-300 font-mono bg-neutral-50 dark:bg-slate-800 px-2 py-1 rounded-lg border border-neutral-100 dark:border-slate-700 break-all">
            GST: {supplier.gstNumber}
          </p>
        )}
        <p className="text-xs text-neutral-400">
          <ExpandableText text={supplier.address || '—'} maxLength={50} />
        </p>
      </div>
      {onView && (
        <div className="mt-2 pt-2 border-t border-neutral-100 flex justify-end">
          <ViewActionButton onClick={onView} title="View Details" />
        </div>
      )}
    </div>
  );
}
