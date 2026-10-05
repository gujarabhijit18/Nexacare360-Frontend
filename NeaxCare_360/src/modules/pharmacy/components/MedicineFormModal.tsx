import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Medicine } from '../types';
import { getApiErrorMessage } from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
  unit: 'Box',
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

  interface FieldConfig {
    key: string;
    label: string;
    type: string;
    maxLength?: number;
    minLength?: number;
    placeholder?: string;
    min?: string;
    step?: string;
  }

  const fields: FieldConfig[] = [
    { key: 'name', label: 'Medicine Name', type: 'text' },
    { key: 'genericName', label: 'Generic Name', type: 'text' },
    {
      key: 'barcode',
      label: 'Barcode',
      type: 'text',
      minLength: 8,
      maxLength: 13,
      placeholder: 'e.g. 8901234500030 (8-13 digits)'
    },
    {
      key: 'batchNumber',
      label: 'Batch Number',
      type: 'text',
      minLength: 8,
      maxLength: 15,
      placeholder: 'e.g. INSGL-2620'
    },
    { key: 'category', label: 'Category', type: 'text' },
    { key: 'unit', label: 'Unit (e.g. Strip)', type: 'text' },
    {
      key: 'price',
      label: 'Unit Price (Rs.)',
      type: 'number',
      min: '0',
      step: 'any',
      placeholder: 'e.g. 45.50'
    },
    {
      key: 'quantity',
      label: 'Stock Quantity',
      type: 'number',
      min: '0',
      step: '1',
      placeholder: 'e.g. 100'
    },
    {
      key: 'reorderLevel',
      label: 'Reorder Level',
      type: 'number',
      min: '0',
      step: '1',
      placeholder: 'e.g. 20'
    },
    {
      key: 'expiryDate',
      label: 'Expiry Date',
      type: 'date',
      min: todayStr
    },
    { key: 'supplier', label: 'Manufacturer', type: 'text' },
    { key: 'description', label: 'Description', type: 'text' },
  ];

  const getFieldWarning = (key: string, value: any): string | null => {
    if (key === 'barcode') {
      const str = String(value ?? '').trim();
      if (str) {
        if (!/^\d+$/.test(str)) {
          return 'Barcode must contain only numbers.';
        }
        if (str.length < 8 || str.length > 13) {
          return 'Barcode length must be between 8 and 13 digits.';
        }
      }
    }
    if (key === 'batchNumber') {
      const str = String(value ?? '').trim();
      if (str) {
        if (str.length < 8 || str.length > 15) {
          return 'Batch Number must be between 8 and 15 characters.';
        }
        if (!/^[A-Za-z0-9-]+$/.test(str) || !/[A-Za-z]/.test(str) || !/\d/.test(str)) {
          return 'Batch Number must be a combination of characters, numbers, and hyphens (e.g. INSGL-2620).';
        }
      }
    }
    if (key === 'expiryDate') {
      const str = String(value ?? '');
      if (str && str < todayStr) {
        return 'Expiry Date cannot be a back date. Please select a valid future date.';
      }
    }
    if (key === 'price') {
      const str = String(value ?? '').trim();
      if (str === '') {
        return 'Please enter a value.';
      }
      const num = Number(str);
      if (isNaN(num)) {
        return 'Please enter a valid number.';
      }
      if (num < 0) {
        return 'Please add only positive values for price.';
      }
    }
    if (key === 'quantity') {
      const str = String(value ?? '').trim();
      if (str === '') {
        return 'Please enter a value.';
      }
      const num = Number(str);
      if (isNaN(num)) {
        return 'Please enter a valid number.';
      }
      if (num < 0) {
        return 'Please add only positive values for quantity.';
      }
      if (!Number.isInteger(num)) {
        return 'Quantity must be a positive integer (whole number).';
      }
    }
    if (key === 'reorderLevel') {
      const str = String(value ?? '').trim();
      if (str === '') {
        return 'Please enter a value.';
      }
      const num = Number(str);
      if (isNaN(num)) {
        return 'Please enter a valid number.';
      }
      if (num < 0) {
        return 'Please add only positive values for reorder level.';
      }
      if (!Number.isInteger(num)) {
        return 'Reorder Level must be a positive integer (whole number).';
      }
    }
    return null;
  };

  return (
    <Sheet open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent className="bg-white border-neutral-200">
        <SheetHeader className="border-neutral-100 pb-3">
          <SheetTitle className="text-sm font-bold uppercase tracking-wider text-neutral-900">
            {initialValue ? 'Edit Medicine' : 'Add Medicine'}
          </SheetTitle>
          <SheetCloseButton className="text-neutral-400 hover:bg-neutral-100" />
        </SheetHeader>
        <SheetBody>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLocalError(null);

              const barcode = (form.barcode ?? '').trim();
              const batchNumber = (form.batchNumber ?? '').trim();
              const expiryDate = form.expiryDate ?? '';
              const priceStr = String(form.price ?? '').trim();
              const qtyStr = String(form.quantity ?? '').trim();
              const reorderStr = String(form.reorderLevel ?? '').trim();

              // Validation checks
              if (barcode) {
                if (!/^\d+$/.test(barcode)) {
                  setLocalError('Barcode must contain only numbers.');
                  return;
                }
                if (barcode.length < 8 || barcode.length > 13) {
                  setLocalError('Barcode length must be between 8 and 13 digits.');
                  return;
                }
              }
              if (batchNumber) {
                if (batchNumber.length < 8 || batchNumber.length > 15) {
                  setLocalError('Batch Number must be between 8 and 15 characters.');
                  return;
                }
                if (!/^[A-Za-z0-9-]+$/.test(batchNumber) || !/[A-Za-z]/.test(batchNumber) || !/\d/.test(batchNumber)) {
                  setLocalError('Batch Number must be a combination of characters, numbers, and hyphens (e.g. INSGL-2620).');
                  return;
                }
              }
              if (expiryDate && expiryDate < todayStr) {
                setLocalError('Expiry Date cannot be a back date. Please select a valid future date.');
                return;
              }
              if (priceStr === '') {
                setLocalError('Please enter a value for Unit Price.');
                return;
              }
              if (Number(priceStr) < 0) {
                setLocalError('Please add only positive values for price.');
                return;
              }
              if (qtyStr === '') {
                setLocalError('Please enter a value for Stock Quantity.');
                return;
              }
              if (Number(qtyStr) < 0 || !Number.isInteger(Number(qtyStr))) {
                setLocalError('Quantity cannot be negative and must be a whole number.');
                return;
              }
              if (reorderStr !== '' && Number(reorderStr) < 0) {
                setLocalError('Reorder Level cannot be negative.');
                return;
              }

              const priceVal = Number(priceStr || 0);
              const qtyVal = Number(qtyStr || 0);
              const reorderVal = Number(reorderStr) > 0 ? Number(reorderStr) : 20;

              try {
                await onSave({
                  ...form,
                  price: priceVal,
                  quantity: qtyVal,
                  reorderLevel: reorderVal,
                  id: form.id || `MED-${Date.now()}`,
                  isActive: true,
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
                  <label className="text-[10px] font-bold uppercase text-neutral-500">
                    {field.label}
                    <input
                      required={['name', 'price', 'quantity'].includes(field.key)}
                      type={field.type}
                      value={String(form[field.key as keyof Medicine] ?? '')}
                      onChange={(e) => {
                        let val: any = e.target.value;
                        if (field.key === 'barcode') {
                          val = e.target.value.replace(/\D/g, '').slice(0, 13);
                        } else if (field.key === 'batchNumber') {
                          val = e.target.value;
                        } else if (field.type === 'number') {
                          if (e.target.value === '') {
                            val = '';
                          } else {
                            val = e.target.value;
                          }
                        }
                        setForm((prev) => ({
                          ...prev,
                          [field.key]: val,
                        }));
                      }}
                      onKeyDown={(e) => {
                        if (field.type === 'number' && (field.key === 'quantity' || field.key === 'reorderLevel')) {
                          if (e.key === '.' || e.key === 'e' || e.key === 'E') {
                            e.preventDefault();
                          }
                        }
                      }}
                      className={`mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none transition-all ${warning
                          ? 'border-rose-500 focus:border-rose-600'
                          : 'border-neutral-200 focus:border-indigo-500 shadow-xs'
                        }`}
                      {...(field.type === 'number' ? { min: field.min, step: field.step, placeholder: field.placeholder } : {})}
                      {...(field.type === 'date' ? { min: field.min } : {})}
                      {...(field.placeholder ? { placeholder: field.placeholder } : {})}
                      {...(field.maxLength ? { maxLength: field.maxLength, minLength: field.minLength } : {})}
                    />
                  </label>
                  {warning && (
                    <span className="text-[10px] text-rose-600 font-medium mt-0.5">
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
