import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InventoryCard, ReportChart, StatusBadge } from '../components';
import { expiryTimeline, inventoryMovements, inventoryStatusDistribution, weeklyStockTrend } from '../data';

export function PharmacyInventoryPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Inventory Management" subtitle="Track stock movement, threshold alerts and expiry pipeline" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <InventoryCard label="In Stock" count={420} color="emerald" />
        <InventoryCard label="Low Stock" count={96} color="amber" />
        <InventoryCard label="Out of Stock" count={21} color="rose" />
        <InventoryCard label="Expiring Soon" count={38} color="indigo" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportChart title="Weekly Stock Movement" type="line" data={weeklyStockTrend} xKey="label" yKey="sales" />
        <ReportChart title="Inventory Status Distribution" type="pie" data={inventoryStatusDistribution} pieNameKey="name" pieValueKey="value" />
      </div>

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
        <h3 className="text-sm font-bold text-white mb-3">Expiry Timeline</h3>
        <div className="space-y-3">
          {expiryTimeline.map((e) => (
            <div key={e.month}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-300">{e.month}</span>
                <span className="text-slate-400">{e.count} items</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(e.count * 10, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <DataTable
        rows={inventoryMovements}
        columns={[
          { key: 'id', header: 'Move ID', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'medicine', header: 'Medicine', render: (row) => <span className="text-white">{row.medicineName}</span> },
          { key: 'type', header: 'Type', render: (row) => <StatusBadge status={row.type === 'Stock In' ? 'In Stock' : 'Low Stock'} /> },
          { key: 'qty', header: 'Qty', render: (row) => row.quantity },
          { key: 'date', header: 'Date', render: (row) => row.date },
          { key: 'ref', header: 'Reference', render: (row) => row.reference },
        ]}
      />
    </div>
  );
}
