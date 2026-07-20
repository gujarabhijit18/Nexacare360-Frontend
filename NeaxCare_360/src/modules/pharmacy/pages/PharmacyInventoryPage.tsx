import { useState, useMemo } from 'react';
import { Plus, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InventoryCard, ReportChart, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { weeklyStockTrend } from '../data';

export function PharmacyInventoryPage() {
  const { medicines, stockMovements, addStockMovement } = usePharmacy();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(medicines[0]?.id ?? '');
  const [movementType, setMovementType] = useState<'Stock In' | 'Stock Out'>('Stock In');
  const [qty, setQty] = useState(10);
  const [refStr, setRefStr] = useState('Manual Correction');

  const inStockCount = medicines.filter((m) => m.status === 'In Stock').length;
  const lowStockCount = medicines.filter((m) => m.status === 'Low Stock').length;
  const outOfStockCount = medicines.filter((m) => m.status === 'Out of Stock').length;
  const expiringSoonCount = medicines.filter((m) => m.status === 'Expiring Soon' || m.status === 'Expired').length;

  // Dynamically calculate inventory status distribution for pie chart
  const dynamicStatusDistribution = [
    { name: 'In Stock', value: inStockCount, color: '#10b981' },
    { name: 'Low Stock', value: lowStockCount, color: '#f59e0b' },
    { name: 'Out of Stock', value: outOfStockCount, color: '#ef4444' },
    { name: 'Expiring Soon', value: expiringSoonCount, color: '#6366f1' },
  ];

  // Dynamically calculate expiry timeline for next 4 months based on current date
  const dynamicExpiryTimeline = useMemo(() => {
    const result: { month: string; count: number }[] = [];
    const now = new Date();

    for (let i = 0; i < 4; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthLabel = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const targetYear = d.getFullYear();
      const targetMonth = d.getMonth();

      const count = medicines.filter((m) => {
        if (!m.expiryDate) return false;
        const expDate = new Date(m.expiryDate);
        return !isNaN(expDate.getTime()) && expDate.getFullYear() === targetYear && expDate.getMonth() === targetMonth;
      }).length;

      result.push({ month: monthLabel, count });
    }
    return result;
  }, [medicines]);

  // Dynamically calculate weekly stock movement from actual stock movements
  const dynamicWeeklyStockMovement = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const movementByDay: Record<string, number> = {
      Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0
    };

    if (stockMovements && stockMovements.length > 0) {
      stockMovements.forEach((mov) => {
        if (!mov.date) return;
        const movDate = new Date(mov.date);
        if (!isNaN(movDate.getTime())) {
          const dayIndex = (movDate.getDay() + 6) % 7; // 0 for Mon, 6 for Sun
          const dayName = days[dayIndex];
          movementByDay[dayName] = (movementByDay[dayName] || 0) + Number(mov.quantity || 0);
        }
      });
    }

    const hasData = Object.values(movementByDay).some((v) => v > 0);
    if (!hasData) {
      return weeklyStockTrend;
    }

    return days.map((day) => ({
      label: day,
      sales: movementByDay[day] || 0,
    }));
  }, [stockMovements]);

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedId) return;
    addStockMovement(selectedMedId, movementType, qty, refStr);
    setModalOpen(false);
    // Reset form
    setQty(10);
    setRefStr('Manual Correction');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Inventory Management" subtitle="Track stock movement, threshold alerts and expiry pipeline" />
        <button
          type="button"
          onClick={() => {
            if (medicines.length > 0 && !selectedMedId) {
              setSelectedMedId(medicines[0].id);
            }
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-bold text-white shadow-sm hover:from-indigo-700 cursor-pointer"
        >
          <Plus size={14} />
          Log Stock Adjustment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <InventoryCard label="In Stock" count={inStockCount} color="emerald" />
        <InventoryCard label="Low Stock" count={lowStockCount} color="amber" />
        <InventoryCard label="Out of Stock" count={outOfStockCount} color="rose" />
        <InventoryCard label="Expiring Soon" count={expiringSoonCount} color="indigo" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportChart title="Weekly Stock Movement" type="line" data={dynamicWeeklyStockMovement} xKey="label" yKey="sales" />
        <ReportChart title="Inventory Status Distribution" type="pie" data={dynamicStatusDistribution} pieNameKey="name" pieValueKey="value" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 mb-1">Expiry Timeline</h3>
        <div className="space-y-3.5">
          {dynamicExpiryTimeline.map((e) => (
            <div key={e.month}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 font-semibold">{e.month}</span>
                <span className="text-slate-500 font-mono text-[11px]">{e.count} items</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden border border-slate-200/50">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500" style={{ width: `${Math.min(e.count * 25, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <DataTable
        rows={stockMovements}
        columns={[
          { key: 'id', header: 'Move ID', render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span> },
          { key: 'medicine', header: 'Medicine', render: (row) => <span className="text-slate-900 font-medium">{row.medicineName}</span> },
          { key: 'type', header: 'Type', render: (row) => <StatusBadge status={row.type === 'Stock In' ? 'In Stock' : 'Low Stock'} /> },
          { key: 'qty', header: 'Qty', render: (row) => <span className="font-mono text-slate-800 font-semibold">{row.quantity}</span> },
          { key: 'date', header: 'Date', render: (row) => <span className="font-mono text-slate-600">{row.date}</span> },
          { key: 'ref', header: 'Reference', render: (row) => <span className="text-slate-600">{row.reference}</span> },
        ]}
      />

      {/* Log Stock Adjustment Modal */}
      {modalOpen && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[500px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">Log Stock Adjustment</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Medicine
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Qty: {m.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Adjustment Type
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as 'Stock In' | 'Stock Out')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  >
                    <option value="Stock In">Stock In (+)</option>
                    <option value="Stock Out">Stock Out (-)</option>
                  </select>
                </label>
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </label>
              </div>

              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Reference / Reason
                <input
                  type="text"
                  required
                  value={refStr}
                  onChange={(e) => setRefStr(e.target.value)}
                  placeholder="e.g. Audit correction, Damaged stock"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 py-3 text-xs font-bold text-white shadow-md cursor-pointer transition-all mt-2"
              >
                Apply Adjustment
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
