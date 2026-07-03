import { useState, useEffect } from 'react';
import { Plus, LayoutGrid, List } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { getApiErrorMessage } from '@/api/api';
import { DataTable, PurchaseCard, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';

export function PharmacyPurchasesPage() {
  const { medicines, purchases, suppliers, createPurchaseOrder, receivePurchaseOrder, error } = usePharmacy();
  const [supplierIndex, setSupplierIndex] = useState(0);
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>('');
  const [quantity, setQuantity] = useState<number | ''>(50);
  const [customPrice, setCustomPrice] = useState<number | ''>('');
  const [orderItems, setOrderItems] = useState<{ medicineId: string; medicineName: string; quantity: number; price: number }[]>([]);
  const quantityWarning = quantity !== '' && Number(quantity) <= 0 ? 'Please add only positive values for Quantity.' : null;

  const selectedSupplier = suppliers[supplierIndex];
  const supplierMeds = selectedSupplier
    ? medicines.filter((m) => m.supplier.toLowerCase() === selectedSupplier.name.toLowerCase())
    : [];
  
  const medicinesToOrder = supplierMeds.length > 0 ? supplierMeds : medicines;
  const selectedMed = medicinesToOrder.find((m) => m.id === selectedMedicineId) || null;

  // Reset medicine selection and custom price when supplier changes
  useEffect(() => {
    setSelectedMedicineId('');
    setOrderItems([]);
  }, [supplierIndex]);

  // Keep custom price blank by default before adding medicine
  useEffect(() => {
    setCustomPrice('');
  }, [selectedMedicineId, supplierIndex]);

  const pending = purchases.filter((order) => order.deliveryStatus === 'Pending').length;
  const completed = purchases.filter((order) => order.deliveryStatus === 'Delivered').length;
  const totalSpend = purchases.reduce((sum, order) => sum + order.totalAmount, 0);

  const [pageError, setPageError] = useState<string | null>(null);
  const [viewType, setViewType] = useState<'list' | 'grid'>('list');

  const handleAddItem = () => {
    if (!selectedMed) {
      setPageError('Please select a medicine first.');
      return;
    }
    if (Number(quantity) <= 0 || !Number.isInteger(Number(quantity))) {
      setPageError('Please add only positive values for Quantity.');
      return;
    }
    if (customPrice === '' || Number(customPrice) <= 0) {
      setPageError('Please enter a valid positive price.');
      return;
    }
    setPageError(null);

    const existingIndex = orderItems.findIndex(item => item.medicineId === selectedMed.id);
    if (existingIndex > -1) {
      setOrderItems(prev => prev.map((item, idx) => idx === existingIndex ? {
        ...item,
        quantity: item.quantity + Number(quantity),
        price: Number(customPrice)
      } : item));
    } else {
      setOrderItems(prev => [...prev, {
        medicineId: selectedMed.id,
        medicineName: selectedMed.name,
        quantity: Number(quantity),
        price: Number(customPrice)
      }]);
    }
    setCustomPrice('');
    setSelectedMedicineId('');
  };

  const handleRemoveItem = (medicineId: string) => {
    setOrderItems(prev => prev.filter(item => item.medicineId !== medicineId));
  };

  const handleCreateOrder = async () => {
    if (!selectedSupplier) return;
    if (orderItems.length === 0) {
      setPageError('Please add at least one medicine to the order.');
      return;
    }
    setPageError(null);
    try {
      await createPurchaseOrder(selectedSupplier.name, orderItems.map(item => ({
        medicineId: item.medicineId,
        quantity: item.quantity,
        price: item.price
      })));
      setOrderItems([]);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Purchase Management" subtitle="Create and monitor medicine purchase orders" />
        <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 self-start md:self-auto">
          {[
            { id: 'list', label: 'List View', icon: List },
            { id: 'grid', label: 'Grid View', icon: LayoutGrid },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewType(tab.id as 'list' | 'grid')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {(error || pageError) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Failed to create/sync purchase orders: {error || pageError}.</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">Create Purchase Order</h3>
          
          {suppliers.length === 0 || medicines.length === 0 ? (
            <p className="text-xs text-slate-400">Please configure medicines and suppliers first.</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <label className="text-[10px] text-slate-400 uppercase font-bold block">
                  Supplier
                  <select
                    value={supplierIndex}
                    disabled={orderItems.length > 0}
                    onChange={(e) => setSupplierIndex(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {suppliers.map((item, idx) => (
                      <option key={item.id} value={idx}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 uppercase font-bold block">
                  Medicine
                  <select
                    value={selectedMedicineId}
                    onChange={(e) => setSelectedMedicineId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="">Select medicine...</option>
                    {medicinesToOrder.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-400 uppercase font-bold block">
                  Medicine Price (Rs.)
                  <input
                    type="number"
                    min={0}
                    value={customPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomPrice(val === '' ? '' : Number(val));
                    }}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  />
                </label>

                <div className="flex flex-col">
                  <label className="text-[10px] text-slate-400 uppercase font-bold block">
                    Quantity
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuantity(val === '' ? '' : Number(val));
                      }}
                      className={`mt-1 w-full rounded-lg border bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none ${
                        quantityWarning ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-indigo-500'
                      }`}
                    />
                  </label>
                  {quantityWarning && (
                    <span className="text-[9px] text-rose-400 font-semibold mt-1">
                      {quantityWarning}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between bg-black/20 p-2.5 rounded-xl border border-white/5 text-xs text-slate-350">
                <span>Standard Med Price: <strong>Rs. {selectedMed?.price ?? 0}</strong></span>
                <span>Current Item Total: <strong className="text-white">Rs. {(Number(customPrice || 0) * Number(quantity || 0)).toLocaleString()}</strong></span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/10"
                >
                  <Plus size={12} />
                  Add Medicine to List
                </button>

                <button
                  type="button"
                  onClick={handleCreateOrder}
                  disabled={orderItems.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Purchase Order ({orderItems.length} items)
                </button>
              </div>

              {orderItems.length > 0 && (
                <div className="mt-4 border border-white/10 rounded-xl bg-black/20 overflow-hidden">
                  <div className="bg-white/5 px-3 py-2 border-b border-white/10 flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-300">Items in Order ({orderItems.length})</span>
                    <button
                      type="button"
                      onClick={() => setOrderItems([])}
                      className="text-[10px] text-rose-400 hover:text-rose-300 font-bold uppercase"
                    >
                      Clear All
                    </button>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 text-[10px] uppercase text-slate-400 font-bold">
                        <th className="p-2.5">Medicine</th>
                        <th className="p-2.5 text-right">Price</th>
                        <th className="p-2.5 text-right">Qty</th>
                        <th className="p-2.5 text-right">Total</th>
                        <th className="p-2.5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderItems.map((item) => (
                        <tr key={item.medicineId} className="border-b border-white/5 text-xs text-slate-350 hover:bg-white/5">
                          <td className="p-2.5 font-semibold text-white">{item.medicineName}</td>
                          <td className="p-2.5 text-right font-mono">Rs. {item.price.toLocaleString()}</td>
                          <td className="p-2.5 text-right font-mono">{item.quantity}</td>
                          <td className="p-2.5 text-right font-mono text-indigo-300">Rs. {(item.price * item.quantity).toLocaleString()}</td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.medicineId)}
                              className="text-rose-400 hover:text-rose-300 px-2 py-0.5 rounded text-[10px] font-bold border border-rose-500/20 bg-rose-500/10"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-white/5 text-xs font-bold text-white border-t border-white/10">
                        <td colSpan={3} className="p-2.5 text-right">Grand Total:</td>
                        <td className="p-2.5 text-right text-emerald-400 font-mono">
                          Rs. {orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toLocaleString()}
                        </td>
                        <td></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
          <p className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">Purchase Analytics</p>
          <div className="mt-3 space-y-2 text-xs">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-300">Pending Orders: {pending}</div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300">Completed Orders: {completed}</div>
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-indigo-300">
              Total Spend: Rs. {totalSpend.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {viewType === 'list' ? (
        <DataTable
          rows={purchases}
          columns={[
            { key: 'id', header: 'Purchase ID', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
            { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-white">{row.supplier}</span> },
            { key: 'medicines', header: 'Ordered Medicines', render: (row) => <span className="text-slate-350 max-w-[280px] truncate block" title={row.medicines}>{row.medicines || `Count: ${row.medicineCount}`}</span> },
            { key: 'amount', header: 'Total Amount', render: (row) => `Rs. ${row.totalAmount}` },
            { key: 'date', header: 'Order Date', render: (row) => row.orderDate },
            { key: 'status', header: 'Delivery Status', render: (row) => <StatusBadge status={row.deliveryStatus} /> },
            {
              key: 'actions',
              header: 'Actions',
              render: (row) => (
                <div className="flex items-center gap-2">
                  {row.deliveryStatus !== 'Delivered' ? (
                    <button
                      type="button"
                      onClick={() => receivePurchaseOrder(row.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] font-bold"
                    >
                      Receive Stock
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-500 font-semibold italic">Stock Received</span>
                  )}
                </div>
              ),
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {purchases.map((order) => (
            <PurchaseCard key={order.id} purchase={order} />
          ))}
        </div>
      )}
    </div>
  );
}
