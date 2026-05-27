import type { Supplier } from '../types';
import { StatusBadge } from './StatusBadge';

interface SupplierCardProps {
  supplier: Supplier;
}

export function SupplierCard({ supplier }: SupplierCardProps) {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-bold text-white">{supplier.name}</h4>
        <StatusBadge status={supplier.status} />
      </div>
      <p className="text-xs text-slate-400">{supplier.address}</p>
      <p className="text-xs text-slate-300">{supplier.contact}</p>
      <p className="text-xs text-indigo-300">{supplier.email}</p>
      <p className="text-[11px] font-semibold text-slate-400">Total Orders: {supplier.totalOrders}</p>
    </div>
  );
}
