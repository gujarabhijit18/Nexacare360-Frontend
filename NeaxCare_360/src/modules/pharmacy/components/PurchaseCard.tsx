import type { PurchaseOrder } from '../types';
import { StatusBadge } from './StatusBadge';

interface PurchaseCardProps {
  purchase: PurchaseOrder;
}

export function PurchaseCard({ purchase }: PurchaseCardProps) {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-white">{purchase.id}</h4>
        <StatusBadge status={purchase.deliveryStatus} />
      </div>
      <p className="text-xs text-slate-300">{purchase.supplier}</p>
      {purchase.medicines && (
        <p className="text-[10px] text-slate-400 leading-normal line-clamp-2" title={purchase.medicines}>
          {purchase.medicines}
        </p>
      )}
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>{purchase.medicineCount} medicines</span>
        <span>Rs. {purchase.totalAmount.toLocaleString()}</span>
      </div>
      <p className="text-[10px] text-slate-500">Ordered: {purchase.orderDate}</p>
    </div>
  );
}
