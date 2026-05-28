import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InvoiceModal, StatusBadge } from '../components';
import { pharmacyInvoices, pharmacyMedicines } from '../data';
import type { Invoice, InvoiceItem } from '../types';

export function PharmacyBillingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(pharmacyInvoices);
  const [patientName, setPatientName] = useState('Walk-in Patient');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'UPI'>('Cash');
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      medicineId: pharmacyMedicines[0].id,
      medicineName: pharmacyMedicines[0].name,
      unitPrice: pharmacyMedicines[0].price,
      quantity: 1,
    },
  ]);
  const [taxPercent, setTaxPercent] = useState(5);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );
  const total = subtotal + (subtotal * taxPercent) / 100 - (subtotal * discountPercent) / 100;

  return (
    <div className="space-y-6">
      <PageHeader title="Billing & Payments" subtitle="Generate medicine invoices with tax and discount calculations" />

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-4">
        <h3 className="text-sm font-bold text-white">Create Invoice</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Patient Name"
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          />
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | 'Card' | 'UPI')}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option>Cash</option>
            <option>Card</option>
            <option>UPI</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                {
                  medicineId: pharmacyMedicines[0].id,
                  medicineName: pharmacyMedicines[0].name,
                  unitPrice: pharmacyMedicines[0].price,
                  quantity: 1,
                },
              ])
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-bold px-3 py-2"
          >
            <Plus size={13} />
            Add Medicine
          </button>
        </div>

        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={`${item.medicineId}-${index}`} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
              <select
                value={item.medicineId}
                onChange={(e) => {
                  const med = pharmacyMedicines.find((m) => m.id === e.target.value);
                  if (!med) return;
                  setItems((prev) =>
                    prev.map((row, rowIndex) =>
                      rowIndex === index
                        ? { ...row, medicineId: med.id, medicineName: med.name, unitPrice: med.price }
                        : row
                    )
                  );
                }}
                className="md:col-span-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                {pharmacyMedicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>
                    {medicine.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((row, rowIndex) =>
                      rowIndex === index ? { ...row, quantity: Number(e.target.value) } : row
                    )
                  )
                }
                className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <span className="text-xs text-slate-300">Rs. {item.unitPrice * item.quantity}</span>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, rowIndex) => rowIndex !== index))}
                className="justify-self-start md:justify-self-end p-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="text-slate-400">
            Tax %
            <input
              type="number"
              value={taxPercent}
              onChange={(e) => setTaxPercent(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-slate-200"
            />
          </label>
          <label className="text-slate-400">
            Discount %
            <input
              type="number"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-slate-200"
            />
          </label>
          <div className="md:col-span-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-300">Final Amount</span>
            <span className="text-white font-bold">Rs. {total.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              const created: Invoice = {
                id: `INV-${Date.now()}`,
                patientName,
                medicines: items.map((item) => item.medicineName).join(', '),
                totalAmount: Number(total.toFixed(2)),
                paymentMethod,
                paymentStatus: 'Paid',
                date: new Date().toISOString().split('T')[0],
              };
              setInvoices((prev) => [created, ...prev]);
              setShowPreview(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs font-bold"
          >
            Generate Invoice
          </button>
        </div>
      </div>

      <DataTable
        rows={invoices}
        columns={[
          { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
          { key: 'medicines', header: 'Medicines', render: (row) => row.medicines },
          { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
          { key: 'method', header: 'Method', render: (row) => row.paymentMethod },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          { key: 'date', header: 'Date', render: (row) => row.date },
        ]}
      />

      <InvoiceModal
        open={showPreview}
        patientName={patientName}
        items={items}
        taxPercent={taxPercent}
        discountPercent={discountPercent}
        onClose={() => setShowPreview(false)}
      />
    </div>
  );
}
