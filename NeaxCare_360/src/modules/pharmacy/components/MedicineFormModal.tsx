import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Medicine } from '../types';
import { getApiErrorMessage } from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';

interface MedicineFormModalProps {
  open: boolean;
  initialValue?: Medicine | null;
  onClose: () => void;
  onSave: (medicine: Medicine) => void | Promise<void>;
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
  isActive: true,
};

export function MedicineFormModal({ open, initialValue, onClose, onSave, saving = false }: MedicineFormModalProps) {
  const [form, setForm] = useState<Medicine>(emptyMedicine);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initialValue ?? emptyMedicine);
      setLocalError(null);
    }
  }, [open, initialValue]);

  useEffect(() => {
    if (localError) {
      const timer = setTimeout(() => {
        setLocalError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [localError]);

  const todayStr = (() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  })();

  const fields = [
    { key: 'name', label: 'Medicine Name', type: 'text' },
    { key: 'genericName', label: 'Generic Name', type: 'text' },
    { 
      key: 'barcode', 
      label: 'Barcode', 
      type: 'text',
      maxLength: 9,
      minLength: 9,
      title: 'Barcode / Batch Code must be exactly 9 characters (format: MED123456)',
      placeholder: 'e.g. MED123456'
    },
    { key: 'category', label: 'Category', type: 'text' },
    { key: 'unit', label: 'Unit (e.g. Strip)', type: 'text' },
    { 
      key: 'batchNumber', 
      label: 'Batch Number', 
      type: 'text',
      maxLength: 9,
      placeholder: 'e.g. MED123456'
    },
    { 
      key: 'expiryDate', 
      label: 'Expiry Date', 
      type: 'date',
      min: todayStr
    },
    { 
      key: 'price', 
      label: 'Price (unit price)', 
      type: 'number',
      min: '0.01',
      step: 'any',
      placeholder: 'e.g. 45.50'
    },
    { 
      key: 'quantity', 
      label: 'Quantity (stock quantity)', 
      type: 'number',
      min: '1',
      step: '1',
      placeholder: 'e.g. 100'
    },
    { 
      key: 'reorderLevel', 
      label: 'Reorder Level', 
      type: 'number',
      min: '1',
      step: '1',
      placeholder: 'e.g. 20'
    },
    { key: 'supplier', label: 'Supplier / Manufacturer', type: 'text' },
    { key: 'description', label: 'Description', type: 'text' },
    { key: 'isActive', label: 'Medicine Status', type: 'toggle' },
  ];

  const getFieldWarning = (key: string, value: any): string | null => {
    if (key === 'barcode') {
      const str = String(value ?? '').trim();
      if (str && str.length !== 9) {
        return 'Barcode must be exactly 9 characters (format: MED123456).';
      }
    }
    if (key === 'batchNumber') {
      const str = String(value ?? '').trim();
      if (str && str.length !== 9) {
        return 'Batch Number must be 9 characters (format: MED123456).';
      }
    }
    if (key === 'expiryDate') {
      const str = String(value ?? '');
      if (str && str < todayStr) {
        return 'Expiry Date cannot be a back date. Please select a valid future date.';
      }
    }
    if (key === 'price') {
      if (value !== '' && value !== undefined && Number(value) <= 0) {
        return 'Please add only positive values for Price.';
      }
    }
    if (key === 'quantity') {
      if (value !== '' && value !== undefined) {
        const num = Number(value);
        if (num <= 0) {
          return 'Please add only positive values for Quantity.';
        }
        if (!Number.isInteger(num)) {
          return 'Quantity must be a positive integer (whole number).';
        }
      }
    }
    if (key === 'reorderLevel') {
      if (value !== '' && value !== undefined) {
        const num = Number(value);
        if (num <= 0) {
          return 'Please add only positive values for Reorder Level.';
        }
        if (!Number.isInteger(num)) {
          return 'Reorder Level must be a positive integer (whole number).';
        }
      }
    }
    return null;
  };

  return (
    <Sheet open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent className="bg-white border-slate-200">
        <SheetHeader className="border-slate-100 pb-3">
          <SheetTitle className="text-sm font-bold uppercase tracking-wider text-slate-900">
            {initialValue ? 'Edit Medicine' : 'Add Medicine'}
          </SheetTitle>
          <SheetCloseButton className="text-slate-400 hover:bg-slate-100" />
        </SheetHeader>
        <SheetBody>
          <form
          onSubmit={async (e) => {
            e.preventDefault();
            setLocalError(null);

            const barcode = (form.barcode ?? '').trim();
            const batchNumber = (form.batchNumber ?? '').trim();
            const expiryDate = form.expiryDate ?? '';

            // Validation checks
            if (barcode && barcode.length !== 9) {
              setLocalError('Barcode must be exactly 9 characters (format: MED123456).');
              return;
            }
            if (batchNumber && batchNumber.length !== 9) {
              setLocalError('Batch Number must be exactly 9 characters (format: MED123456).');
              return;
            }
            if (expiryDate && expiryDate < todayStr) {
              setLocalError('Expiry Date cannot be a back date. Please select a valid future date.');
              return;
            }
            if (Number(form.price) <= 0) {
              setLocalError('Please add only positive values for Price.');
              return;
            }
            if (Number(form.quantity) <= 0 || !Number.isInteger(Number(form.quantity))) {
              setLocalError('Please add only positive values for Quantity (must be a whole number).');
              return;
            }
            if (Number(form.reorderLevel) <= 0 || !Number.isInteger(Number(form.reorderLevel))) {
              setLocalError('Please add only positive values for Reorder Level (must be a whole number).');
              return;
            }

            try {
              await onSave({
                ...form,
                id: form.id || `MED-${Date.now()}`,
                isActive: form.isActive !== false,
              });
            } catch (err) {
              setLocalError(getApiErrorMessage(err));
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
        >
          {fields.map((field) => {
            const warning = getFieldWarning(field.key, form[field.key as keyof Medicine]);
            return (
              <div key={field.key} className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-slate-500">
                  {field.label}
                  {field.key === 'isActive' ? (
                    <div className="mt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, isActive: true }))}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          form.isActive !== false
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs ring-2 ring-emerald-500/20'
                            : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" />
                        Active
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, isActive: false }))}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          form.isActive === false
                            ? 'bg-rose-50 border-rose-300 text-rose-700 shadow-xs ring-2 ring-rose-500/20'
                            : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full bg-rose-500 inline-block" />
                        Inactive
                      </button>
                    </div>
                  ) : (
                    <input
                      required
                      type={field.type}
                      value={String(form[field.key as keyof Medicine] ?? '')}
                      onChange={(e) => {
                        let val: any = e.target.value;
                        if (field.key === 'barcode' || field.key === 'batchNumber') {
                          val = val.toUpperCase().slice(0, 9);
                        } else if (field.type === 'number') {
                          if (field.key === 'quantity' || field.key === 'reorderLevel') {
                            val = e.target.value === '' ? '' : Number(e.target.value.split('.')[0]);
                          } else {
                            // Keep empty string so user can clear the input, otherwise convert to number
                            val = e.target.value === '' ? '' : Number(e.target.value);
                          }
                        }
                        setForm((prev) => ({
                          ...prev,
                          [field.key]: val,
                        }));
                      }}
                      onKeyDown={(e) => {
                        if (field.type === 'number' && (field.key === 'quantity' || field.key === 'reorderLevel')) {
                          if (e.key === '.' || e.key === 'e' || e.key === 'E' || e.key === '-' || e.key === '+') {
                            e.preventDefault();
                          }
                        }
                      }}
                      className={`mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none transition-all ${
                        warning
                          ? 'border-rose-500 focus:border-rose-600'
                          : 'border-slate-200 focus:border-indigo-500 shadow-xs'
                      }`}
                      {...(field.type === 'number' ? { min: field.min, step: field.step, placeholder: field.placeholder } : {})}
                      {...(field.type === 'date' ? { min: field.min } : {})}
                      {...(field.placeholder ? { placeholder: field.placeholder } : {})}
                      {...(field.maxLength ? { maxLength: field.maxLength, minLength: field.minLength } : {})}
                    />
                  )}
                </label>
                {warning && (
                  <span className="text-[9px] text-rose-600 font-semibold lowercase first-letter:uppercase">
                    {warning}
                  </span>
                )}
              </div>
            );
          })}
          {localError && (
            <div className="sm:col-span-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-center justify-between gap-2">
              <span>{localError}</span>
              <button
                type="button"
                onClick={() => setLocalError(null)}
                className="p-1 hover:bg-rose-100 rounded-lg text-rose-500 shrink-0 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 py-3 text-xs font-bold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer transition-all mt-2"
          >
            {saving ? 'Saving Medicine...' : 'Save Medicine'}
          </button>
        </form>
      </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
