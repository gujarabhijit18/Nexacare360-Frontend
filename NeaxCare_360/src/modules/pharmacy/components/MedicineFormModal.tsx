import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Medicine } from '../types';

interface MedicineFormModalProps {
  open: boolean;
  initialValue?: Medicine | null;
  onClose: () => void;
  onSave: (medicine: Medicine) => void;
  saving?: boolean;
}

const emptyMedicine: Medicine = {
  id: '',
  name: '',
  genericName: '',
  barcode: '',
  category: 'General',
  unit: 'Strip',
  batchNumber: '',
  expiryDate: '',
  price: 0,
  quantity: 0,
  reorderLevel: 20,
  supplier: '',
  status: 'In Stock',
  description: '',
};

export function MedicineFormModal({ open, initialValue, onClose, onSave, saving = false }: MedicineFormModalProps) {
  const [form, setForm] = useState<Medicine>(emptyMedicine);

  useEffect(() => {
    if (open) setForm(initialValue ?? emptyMedicine);
  }, [open, initialValue]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose} />
      <div className="fixed inset-0 m-auto w-[92%] sm:w-[540px] h-fit max-h-[90vh] overflow-y-auto z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-white">
            {initialValue ? 'Edit Medicine' : 'Add Medicine'}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/5 text-slate-300">
            <X size={16} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({
              ...form,
              id: form.id || `MED-${Date.now()}`,
            });
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {[
            { key: 'name', label: 'Medicine Name', type: 'text' },
            { key: 'genericName', label: 'Generic Name', type: 'text' },
            { key: 'barcode', label: 'Barcode', type: 'text' },
            { key: 'category', label: 'Category', type: 'text' },
            { key: 'unit', label: 'Unit (e.g. Strip)', type: 'text' },
            { key: 'batchNumber', label: 'Batch Number', type: 'text' },
            { key: 'expiryDate', label: 'Expiry Date', type: 'date' },
            { key: 'price', label: 'Price (unit price)', type: 'number' },
            { key: 'quantity', label: 'Quantity (stock quantity)', type: 'number' },
            { key: 'reorderLevel', label: 'Reorder Level', type: 'number' },
            { key: 'supplier', label: 'Supplier / Manufacturer', type: 'text' },
            { key: 'description', label: 'Description', type: 'text' },
          ].map((field) => (
            <label key={field.key} className="text-[10px] font-bold uppercase text-slate-400">
              {field.label}
              <input
                required
                type={field.type}
                value={String(form[field.key as keyof Medicine] ?? '')}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    [field.key]:
                      field.type === 'number'
                        ? Number(e.target.value)
                        : e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </label>
          ))}
          <label className="text-[10px] font-bold uppercase text-slate-400 sm:col-span-2">
            Status
            <select
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as Medicine['status'] }))}
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option>In Stock</option>
              <option>Low Stock</option>
              <option>Out of Stock</option>
              <option>Expiring Soon</option>
              <option>Expired</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving Medicine' : 'Save Medicine'}
          </button>
        </form>
      </div>
    </>
  );
}
