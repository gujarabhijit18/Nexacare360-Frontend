import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Search, 
  Package, 
  AlertTriangle, 
  X, 
  Check, 
  ArrowRight,
  TrendingUp,
  SlidersHorizontal,
  PackageOpen
} from 'lucide-react';
import { InventoryItem } from '../data/inventory';
import { PageHeader } from '@/components/layout/PageHeader';

export const InventoryPage: React.FC = () => {
  const { theme, inventory, addInventoryItem, dispenseMedicine } = useApp();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | 'Pharmaceuticals' | 'Surgical Supplies' | 'Lab Reagents' | 'PPE & Safety' | 'General Equipment'>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  // New Item State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('Pharmaceuticals');
  const [quantity, setQuantity] = useState(500);
  const [minRequired, setMinRequired] = useState(100);
  const [unit, setUnit] = useState('Tablets');
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [pricePerUnit, setPricePerUnit] = useState(0.15);
  const [supplier, setSupplier] = useState('Pfizer Distribution');
  const [showSuccess, setShowSuccess] = useState(false);

  // Dispense Form State inside Page
  const [dispenseId, setDispenseId] = useState(inventory[0]?.id || '');
  const [dispenseQty, setDispenseQty] = useState(20);
  const [dispenseFeedback, setDispenseFeedback] = useState<string | null>(null);

  const handleAddItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || quantity < 0) return;

    addInventoryItem({
      name,
      category,
      quantity,
      minRequired,
      unit,
      expiryDate: expiryDate || undefined,
      pricePerUnit,
      supplier
    });

    setName('');
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      setShowAddModal(false);
    }, 2000);
  };

  const handleDispenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispenseId || dispenseQty <= 0) return;

    const med = inventory.find(i => i.id === dispenseId);
    if (!med) return;

    const success = dispenseMedicine(dispenseId, dispenseQty);
    if (success) {
      setDispenseFeedback(`Dispensed ${dispenseQty} ${med.unit} of ${med.name} successfully!`);
      setDispenseQty(20);
    } else {
      setDispenseFeedback(`Error: Out of stock or insufficient quantities for ${med.name}.`);
    }

    setTimeout(() => setDispenseFeedback(null), 3000);
  };

  const filteredInv = inventory.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
                          item.id.toLowerCase().includes(search.toLowerCase()) ||
                          item.supplier.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = catFilter === 'All' || item.category === catFilter;
    return matchesSearch && matchesFilter;
  });

  const lowStockItems = inventory.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock');
  const expiredItems = inventory.filter(i => i.status === 'Expired');

  return (
    <div className="space-y-6 text-left relative">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader title="Inventory Management" subtitle="AI demand forecasting & stock alerts" />
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <Plus size={14} />
          Register Batch Stock
        </button>
      </div>

      {/* Grid of warnings */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="p-4 rounded-xl border border-white/5 bg-[#0b0f19]/70 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] uppercase text-slate-400 font-bold block">Total Stock SKU Counts</span>
            <span className="text-lg font-extrabold text-white">{inventory.length} Items</span>
          </div>
          <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400">
            <Package size={16} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-amber-500/15 bg-amber-500/5 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] uppercase text-amber-300 font-bold block">Low Stock Shortages</span>
            <span className="text-lg font-extrabold text-amber-400">{lowStockItems.length} Shortages</span>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
            <AlertTriangle size={16} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-rose-500/15 bg-rose-500/5 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] uppercase text-rose-300 font-bold block">Quarantined Expiries</span>
            <span className="text-lg font-extrabold text-rose-400">{expiredItems.length} Vials</span>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
            <AlertTriangle size={16} className="animate-pulse" />
          </div>
        </div>
      </div>

      {/* Triage Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80 group">
          <Search size={14} className="absolute left-3.5 top-3.5 text-slate-500 transition-colors group-focus-within:text-indigo-400" />
          <input 
            type="text"
            placeholder="Search SKU name, supplier, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#0b0f19]/70 border border-white/5 outline-none rounded-xl focus:border-indigo-500 text-xs text-slate-200 placeholder-slate-500"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto w-full sm:w-auto p-1 rounded-xl bg-white/[0.02] border border-white/5">
          {(['All', 'Pharmaceuticals', 'Surgical Supplies', 'Lab Reagents', 'PPE & Safety'] as const).map((tab) => {
            const isActive = catFilter === tab;
            return (
              <button
                key={tab}
                onClick={() => setCatFilter(tab as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer
                  ${isActive 
                    ? 'bg-indigo-600 text-white font-bold' 
                    : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid Layout: Catalog on Left, Dispense terminal on right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Inventory Catalog list */}
        <div className="lg:col-span-2 p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Stock Registry Catalog</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-4">Item SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">In Stock</th>
                  <th className="py-3 px-4">Min Limit</th>
                  <th className="py-3 px-4 font-mono">Price/Unit</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredInv.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.01] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white">
                      <div>
                        {item.name}
                        <span className="text-[9px] text-slate-500 block font-mono">ID: {item.id}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">{item.category}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-indigo-400">{item.quantity} {item.unit}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">{item.minRequired}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">${item.pricePerUnit}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">{item.expiryDate || 'N/A'}</td>
                    <td className="py-3.5 px-4 text-right">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold border
                        ${item.status === 'In Stock' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                          item.status === 'Low Stock' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                          'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Medicine dispense console inside Inventory Page */}
        <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-sm uppercase tracking-wider text-white">Dispensary Output Terminal</h4>
              <PackageOpen size={16} className="text-indigo-400" />
            </div>
            <p className="text-xs text-slate-400 mb-4">Dispense stock directly to outpatient checkouts or clinical charts</p>

            <form onSubmit={handleDispenseSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Medicine SKU</label>
                <select
                  value={dispenseId}
                  onChange={(e) => setDispenseId(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  {inventory.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.quantity} left)</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Quantity to Dispense</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={dispenseQty}
                  onChange={(e) => setDispenseQty(Number(e.target.value))}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 font-bold hover:from-indigo-600 hover:to-purple-700 transition-all text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
              >
                Log Dispatch & Ledger Sale
              </button>
            </form>
          </div>

          <AnimatePresence>
            {dispenseFeedback && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mt-4 p-3.5 rounded-xl border text-[11px] font-semibold flex items-start gap-2
                  ${dispenseFeedback.includes('successfully') 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-400 animate-pulse'}`}
              >
                <Check size={14} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{dispenseFeedback.includes('successfully') ? 'Dispensation Complete' : 'Dispensation Blocked'}</p>
                  <p className="opacity-80 mt-0.5 leading-relaxed">{dispenseFeedback}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>

      {/* Add Item Modal */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[550px] bg-[#0b0f19] border border-white/10 rounded-2xl p-6 z-50 overflow-y-auto text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-white">Register Batch Stock</h3>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded hover:bg-white/5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleAddItemSubmit} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">SKU / Medicine Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lipitor 20mg"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as any)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Pharmaceuticals">Pharmaceuticals</option>
                      <option value="Surgical Supplies">Surgical Supplies</option>
                      <option value="Lab Reagents">Lab Reagents</option>
                      <option value="PPE & Safety">PPE & Safety</option>
                      <option value="General Equipment">General Equipment</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">In Stock Count</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Min Threshold Limit</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={minRequired}
                      onChange={(e) => setMinRequired(Number(e.target.value))}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Measurement Unit</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Tablets, Vials, Kits"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Price Per Unit ($)</label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min={0.01}
                      value={pricePerUnit}
                      onChange={(e) => setPricePerUnit(Number(e.target.value))}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Expiry Date</label>
                    <input
                      type="text"
                      placeholder="YYYY-MM-DD"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Supplier / Vendor Partner</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Novartis Logistics"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer"
                >
                  Save Batch & Sync Logs
                </button>
              </form>

              <AnimatePresence>
                {showSuccess && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold flex items-center gap-2"
                  >
                    <Check size={14} />
                    <span>Batch added. Stock logs synchronized.</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
};
