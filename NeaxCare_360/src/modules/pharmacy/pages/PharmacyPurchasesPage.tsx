import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { getApiErrorMessage } from '@/api/api';
import { DataTable, PurchaseCard, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';

export function PharmacyPurchasesPage() {
  const { medicines, purchases, suppliers, createPurchaseOrder, receivePurchaseOrder, error } = usePharmacy();
  const [supplierIndex, setSupplierIndex] = useState(0);
  const [medIndex, setMedIndex] = useState(0);
  const [quantity, setQuantity] = useState<number | ''>(50);
  const quantityWarning = quantity !== '' && Number(quantity) <= 0 ? 'Please add only positive values for Quantity.' : null;

  const selectedSupplier = suppliers[supplierIndex];
  const supplierMeds = selectedSupplier
    ? medicines.filter((m) => m.supplier.toLowerCase() === selectedSupplier.name.toLowerCase())
    : [];
  
  const medicinesToOrder = supplierMeds.length > 0 ? supplierMeds : medicines;
  const selectedMed = medicinesToOrder[medIndex] || medicinesToOrder[0];

  // Reset medicine index when supplier changes
  useEffect(() => {
    setMedIndex(0);
  }, [supplierIndex]);

  const pending = purchases.filter((order) => order.deliveryStatus === 'Pending').length;
  const completed = purchases.filter((order) => order.deliveryStatus === 'Delivered').length;
  const totalSpend = purchases.reduce((sum, order) => sum + order.totalAmount, 0);

  const [pageError, setPageError] = useState<string | null>(null);

  const totalAmount = selectedMed ? selectedMed.price * Number(quantity) : 0;

  const handleCreateOrder = async () => {
    if (!selectedSupplier || !selectedMed) return;
    if (Number(quantity) <= 0 || !Number.isInteger(Number(quantity))) {
      setPageError('Please add only positive values for Quantity.');
      return;
    }
    setPageError(null);
    try {
      await createPurchaseOrder(selectedSupplier.name, [
        {
          medicineId: selectedMed.id,
          quantity: Number(quantity),
          price: selectedMed.price,
        },
      ]);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Purchase Management" subtitle="Create and monitor medicine purchase orders" />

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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <label className="text-[10px] text-slate-450 uppercase font-bold block">
                  Supplier
                  <select
                    value={supplierIndex}
                    onChange={(e) => setSupplierIndex(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-205 focus:outline-none"
                  >
                    {suppliers.map((item, idx) => (
                      <option key={item.id} value={idx}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-[10px] text-slate-450 uppercase font-bold block">
                  Medicine
                  <select
                    value={medIndex}
                    onChange={(e) => setMedIndex(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-205 focus:outline-none"
                  >
                    {medicinesToOrder.map((item, idx) => (
                      <option key={item.id} value={idx}>
                        {item.name} (Rs. {item.price})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col">
                  <label className="text-[10px] text-slate-450 uppercase font-bold block">
                    Quantity
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuantity(val === '' ? '' : Number(val));
                      }}
                      className={`mt-1 w-full rounded-lg border bg-black/30 px-3 py-2 text-xs text-slate-205 focus:outline-none ${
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
                <span>Unit Price: <strong>Rs. {selectedMed?.price ?? 0}</strong></span>
                <span>Calculated Total: <strong className="text-white">Rs. {totalAmount.toLocaleString()}</strong></span>
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650"
              >
                <Plus size={14} />
                Create Order
              </button>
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

      <DataTable
        rows={purchases}
        columns={[
          { key: 'id', header: 'Purchase ID', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-white">{row.supplier}</span> },
          { key: 'count', header: 'Medicine Count', render: (row) => row.medicineCount },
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

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {purchases.slice(0, 4).map((order) => (
          <PurchaseCard key={order.id} purchase={order} />
        ))}
      </div>
    </div>
  );
}
