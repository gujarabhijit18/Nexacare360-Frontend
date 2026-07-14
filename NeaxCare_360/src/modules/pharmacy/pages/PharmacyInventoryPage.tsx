import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InventoryCard, ReportChart, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { weeklyStockTrend } from '../data';
import { PharmacyMedicinesPage } from './PharmacyMedicinesPage';
import { PharmacyPurchasesPage } from './PharmacyPurchasesPage';

export function PharmacyInventoryPage() {
  const { medicines, stockMovements, addStockMovement } = usePharmacy();
  const [activeTab, setActiveTab] = useState<'overview' | 'medicines' | 'purchases'>('overview');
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

  // Dynamically calculate expiry timeline for next 4 months
  const getExpiryTimeline = () => {
    const months = ['June 2026', 'July 2026', 'August 2026', 'September 2026'];
    const counts = [0, 0, 0, 0];

    medicines.forEach((m) => {
      const expDate = new Date(m.expiryDate);
      if (expDate.getFullYear() === 2026) {
        const mth = expDate.getMonth(); // 0-11
        if (mth >= 5 && mth <= 8) {
          counts[mth - 5]++;
        }
      }
    });

    return months.map((mthName, idx) => ({
      month: mthName,
      count: counts[idx],
    }));
  };
  const dynamicExpiryTimeline = getExpiryTimeline();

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
        
        {activeTab === 'overview' && (
          <button
            type="button"
            onClick={() => {
              if (medicines.length > 0 && !selectedMedId) {
                setSelectedMedId(medicines[0].id);
              }
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650"
          >
            <Plus size={14} />
            Log Stock Adjustment
          </button>
        )}
      </div>

      <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 self-start">
        {[
          { id: 'overview', label: 'Inventory Overview' },
          { id: 'medicines', label: 'Medicines List' },
          { id: 'purchases', label: 'Purchase Orders' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <InventoryCard label="In Stock" count={inStockCount} color="emerald" />
            <InventoryCard label="Low Stock" count={lowStockCount} color="amber" />
            <InventoryCard label="Out of Stock" count={outOfStockCount} color="rose" />
            <InventoryCard label="Expiring Soon" count={expiringSoonCount} color="indigo" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ReportChart title="Weekly Stock Movement" type="line" data={weeklyStockTrend} xKey="label" yKey="sales" />
            <ReportChart title="Inventory Status Distribution" type="pie" data={dynamicStatusDistribution} pieNameKey="name" pieValueKey="value" />
          </div>

          <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
            <h3 className="text-sm font-bold text-white mb-3">Expiry Timeline</h3>
            <div className="space-y-3">
              {dynamicExpiryTimeline.map((e) => (
                <div key={e.month}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">{e.month}</span>
                    <span className="text-slate-400">{e.count} items</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(e.count * 20, 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DataTable
            rows={stockMovements}
            columns={[
              { key: 'id', header: 'Move ID', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
              { key: 'medicine', header: 'Medicine', render: (row) => <span className="text-white">{row.medicineName}</span> },
              { key: 'type', header: 'Type', render: (row) => <StatusBadge status={row.type === 'Stock In' ? 'In Stock' : 'Low Stock'} /> },
              { key: 'qty', header: 'Qty', render: (row) => row.quantity },
              { key: 'date', header: 'Date', render: (row) => row.date },
              { key: 'ref', header: 'Reference', render: (row) => row.reference },
            ]}
          />
        </>
      )}

      {activeTab === 'medicines' && (
        <PharmacyMedicinesPage hideHeader />
      )}

      {activeTab === 'purchases' && (
        <PharmacyPurchasesPage hideHeader />
      )}

      {/* Log Stock Adjustment Modal */}
      {modalOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[500px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">Log Stock Adjustment</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 rounded hover:bg-white/5 text-slate-300">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <label className="text-[10px] font-bold uppercase text-slate-400 block">
                Medicine
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Qty: {m.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-slate-400 block">
                  Adjustment Type
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as 'Stock In' | 'Stock Out')}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="Stock In">Stock In (+)</option>
                    <option value="Stock Out">Stock Out (-)</option>
                  </select>
                </label>
                <label className="text-[10px] font-bold uppercase text-slate-400 block">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  />
                </label>
              </div>

              <label className="text-[10px] font-bold uppercase text-slate-400 block">
                Reference / Reason
                <input
                  type="text"
                  required
                  value={refStr}
                  onChange={(e) => setRefStr(e.target.value)}
                  placeholder="e.g. Audit correction, Damaged stock"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-650 hover:to-purple-750 py-2.5 text-xs font-bold text-white shadow-md"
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
