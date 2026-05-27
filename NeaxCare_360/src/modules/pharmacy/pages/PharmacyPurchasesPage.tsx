import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, PurchaseCard, StatusBadge } from '../components';
import { pharmacyPurchases, pharmacySuppliers } from '../data';
import type { PurchaseOrder } from '../types';

export function PharmacyPurchasesPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>(pharmacyPurchases);
  const [supplier, setSupplier] = useState(pharmacySuppliers[0]?.name ?? '');
  const [medicineCount, setMedicineCount] = useState(1);
  const [totalAmount, setTotalAmount] = useState(1000);

  const pending = orders.filter((order) => order.deliveryStatus === 'Pending').length;
  const completed = orders.filter((order) => order.deliveryStatus === 'Delivered').length;

  return (
    <div className="space-y-6">
      <PageHeader title="Purchase Management" subtitle="Create and monitor medicine purchase orders" />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Create Purchase Order</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="md:col-span-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
            >
              {pharmacySuppliers.map((item) => (
                <option key={item.id}>{item.name}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={medicineCount}
              onChange={(e) => setMedicineCount(Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
              placeholder="Medicine Count"
            />
            <input
              type="number"
              min={1}
              value={totalAmount}
              onChange={(e) => setTotalAmount(Number(e.target.value))}
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
              placeholder="Amount"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              setOrders((prev) => [
                {
                  id: `PO-${Date.now()}`,
                  supplier,
                  medicineCount,
                  totalAmount,
                  orderDate: new Date().toISOString().split('T')[0],
                  deliveryStatus: 'Pending',
                },
                ...prev,
              ])
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white"
          >
            <Plus size={14} />
            Create Order
          </button>
        </div>
        <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
          <p className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">Purchase Analytics</p>
          <div className="mt-3 space-y-2 text-xs">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300">Pending Orders: {pending}</div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300">Completed Orders: {completed}</div>
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-indigo-300">
              Total Spend: Rs. {orders.reduce((sum, order) => sum + order.totalAmount, 0).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <DataTable
        rows={orders}
        columns={[
          { key: 'id', header: 'Purchase ID', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-white">{row.supplier}</span> },
          { key: 'count', header: 'Medicine Count', render: (row) => row.medicineCount },
          { key: 'amount', header: 'Total Amount', render: (row) => `Rs. ${row.totalAmount}` },
          { key: 'date', header: 'Order Date', render: (row) => row.orderDate },
          { key: 'status', header: 'Delivery Status', render: (row) => <StatusBadge status={row.deliveryStatus} /> },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {orders.slice(0, 4).map((order) => (
          <PurchaseCard key={order.id} purchase={order} />
        ))}
      </div>
    </div>
  );
}
