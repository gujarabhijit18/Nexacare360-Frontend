import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { Medicine } from '../types';
import { getApiErrorMessage, listPharmacySuppliersApi, listVendorsApi, listWarehousesApi } from '@/api/api';
import { usePharmacy } from '../context/PharmacyContext';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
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
  const { t } = useTranslation();
  const [form, setForm] = useState<Medicine>(emptyMedicine);
  const [localError, setLocalError] = useState<string | null>(null);
  const [suppliersList, setSuppliersList] = useState<string[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState<boolean>(false);
  const [isCustomSupplier, setIsCustomSupplier] = useState<boolean>(false);

  const [warehousesList, setWarehousesList] = useState<{ id: number | string; name: string }[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState<boolean>(false);
  const [isCustomWarehouse, setIsCustomWarehouse] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      const initSupplier = initialValue?.supplier || (initialValue as any)?.manufacturer || '';
      const initWarehouse = initialValue?.warehouse || (initialValue as any)?.warehouse_name || (initialValue as any)?.warehouseName || '';
      setForm(initialValue ? { ...initialValue, supplier: initSupplier, warehouse: initWarehouse, warehouse_name: initWarehouse } : emptyMedicine);
      setLocalError(null);
      setIsCustomSupplier(false);
      setIsCustomWarehouse(false);

      let isMounted = true;
      const fetchSuppliers = async () => {
        setLoadingSuppliers(true);
        try {
          const [suppliersRes, vendorsRes] = await Promise.allSettled([
            listPharmacySuppliersApi({ page: 1, size: 200 }),
            listVendorsApi({ page: 1, size: 200 }),
          ]);

          const namesSet = new Set<string>();
          const names: string[] = [];

          const addName = (rawName: any) => {
            const trimmed = String(rawName || '').trim();
            if (trimmed && trimmed !== '-' && trimmed !== 'null' && trimmed !== 'undefined' && !namesSet.has(trimmed.toLowerCase())) {
              namesSet.add(trimmed.toLowerCase());
              names.push(trimmed);
            }
          };

          // 1. Context suppliers
          (contextSuppliers || []).forEach((s) => addName(s.name));

          // 2. listPharmacySuppliersApi
          if (suppliersRes.status === 'fulfilled' && suppliersRes.value) {
            const raw = (suppliersRes.value as any)?.data ?? suppliersRes.value;
            const items = Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));
            items.forEach((it: any) => addName(it.name || it.supplier_name || it.vendor_name));
          }

          // 3. listVendorsApi
          if (vendorsRes.status === 'fulfilled' && vendorsRes.value) {
            const raw = (vendorsRes.value as any)?.data ?? vendorsRes.value;
            const items = Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));
            items.forEach((it: any) => addName(it.name || it.vendor_name || it.supplier_name));
          }

          if (isMounted) {
            setSuppliersList(names);
          }
        } catch (err) {
          console.warn('Failed to load suppliers list:', err);
        } finally {
          if (isMounted) {
            setLoadingSuppliers(false);
          }
        }
      };

      const fetchWarehouses = async () => {
        setLoadingWarehouses(true);
        try {
          const res = await listWarehousesApi({ page: 1, size: 200 });
          const raw = (res as any)?.data ?? res;
          const items = Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.warehouses)
              ? raw.warehouses
              : Array.isArray(raw?.data)
                ? raw.data
                : Array.isArray(raw)
                  ? raw
                  : [];

          const seen = new Set<string>();
          const list: { id: number | string; name: string }[] = [];

          const addWarehouse = (id: any, name: any) => {
            const trimmedName = String(name || '').trim();
            if (trimmedName && trimmedName !== '-' && trimmedName !== 'null' && trimmedName !== 'undefined' && !seen.has(trimmedName.toLowerCase())) {
              seen.add(trimmedName.toLowerCase());
              list.push({ id: id || trimmedName, name: trimmedName });
            }
          };

          items.forEach((wh: any) => {
            addWarehouse(wh.id ?? wh.warehouse_id, wh.name ?? wh.warehouse_name);
          });

          if (list.length === 0) {
            [
              { id: 1, name: 'Medical store warehouse' },
              { id: 3, name: 'Laboratory warehouse' },
              { id: 5, name: 'Inventory Warehouse' },
              { id: 25, name: 'Central Medical Warehouse' },
              { id: 26, name: 'Cold WearHouse West' },
            ].forEach((w) => addWarehouse(w.id, w.name));
          }

          if (isMounted) {
            setWarehousesList(list);
          }
        } catch (err) {
          console.warn('Failed to load warehouses list:', err);
          if (isMounted) {
            setWarehousesList([
              { id: 1, name: 'Medical store warehouse' },
              { id: 3, name: 'Laboratory warehouse' },
              { id: 5, name: 'Inventory Warehouse' },
              { id: 25, name: 'Central Medical Warehouse' },
              { id: 26, name: 'Cold WearHouse West' },
            ]);
          }
        } finally {
          if (isMounted) {
            setLoadingWarehouses(false);
          }
        }
      };

      fetchSuppliers();
      fetchWarehouses();

      return () => {
        isMounted = false;
      };
    }
  }, [open, initialValue, contextSuppliers]);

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
    required?: boolean;
    maxLength?: number;
    minLength?: number;
    placeholder?: string;
    min?: string;
    step?: string;
  }

  const fields: FieldConfig[] = [
    { key: 'name', label: t('pharmacyMedicines.modal.medicineName', 'Medicine Name'), type: 'text', required: true, placeholder: 'e.g. Paracetamol 500mg' },
    { key: 'genericName', label: t('pharmacyMedicines.modal.genericName', 'Generic Name'), type: 'text', required: true, placeholder: 'e.g. Paracetamol' },
    { key: 'name', label: t('pharmacyMedicines.modal.medicineName', 'Medicine Name'), type: 'text', required: true, placeholder: 'e.g. Paracetamol 500mg' },
    { key: 'genericName', label: t('pharmacyMedicines.modal.genericName', 'Generic Name'), type: 'text', required: true, placeholder: 'e.g. Paracetamol' },
    {
      key: 'barcode',
      label: t('pharmacyMedicines.modal.barcode', 'Barcode'),
      label: t('pharmacyMedicines.modal.barcode', 'Barcode'),
      type: 'text',
      required: true,
      minLength: 8,
      maxLength: 13,
      placeholder: 'e.g. 8901234500030 (8-13 digits)'
    },
    {
      key: 'batchNumber',
      label: t('pharmacyMedicines.modal.batch', 'Batch Number'),
      label: t('pharmacyMedicines.modal.batch', 'Batch Number'),
      type: 'text',
      required: true,
      minLength: 8,
      maxLength: 15,
      placeholder: 'e.g. INSGL-2620'
    },
    { key: 'category', label: t('pharmacyMedicines.modal.category', 'Category'), type: 'text', required: true, placeholder: 'e.g. General' },
    { key: 'unit', label: t('pharmacyMedicines.modal.unit', 'Unit (e.g. Strip)'), type: 'text', required: true, placeholder: 'e.g. Box / Strip' },
    { key: 'category', label: t('pharmacyMedicines.modal.category', 'Category'), type: 'text', required: true, placeholder: 'e.g. General' },
    { key: 'unit', label: t('pharmacyMedicines.modal.unit', 'Unit (e.g. Strip)'), type: 'text', required: true, placeholder: 'e.g. Box / Strip' },
    {
      key: 'price',
      label: t('pharmacyMedicines.modal.price', 'Unit Price (Rs.)'),
      label: t('pharmacyMedicines.modal.price', 'Unit Price (Rs.)'),
      type: 'number',
      required: true,
      min: '0',
      step: 'any',
      placeholder: 'e.g. 45.50'
    },
    {
      key: 'quantity',
      label: t('pharmacyMedicines.modal.quantity', 'Stock Quantity'),
      label: t('pharmacyMedicines.modal.quantity', 'Stock Quantity'),
      type: 'number',
      required: true,
      min: '0',
      step: '1',
      placeholder: 'e.g. 100'
    },
    {
      key: 'reorderLevel',
      label: t('pharmacyMedicines.modal.reorderLevel', 'Reorder Level'),
      label: t('pharmacyMedicines.modal.reorderLevel', 'Reorder Level'),
      type: 'number',
      required: true,
      min: '0',
      step: '1',
      placeholder: 'e.g. 20'
    },
    {
      key: 'expiryDate',
      label: t('pharmacyMedicines.modal.expiry', 'Expiry Date'),
      label: t('pharmacyMedicines.modal.expiry', 'Expiry Date'),
      type: 'date',
      required: true,
      min: todayStr
    },
    { key: 'warehouse', label: t('pharmacyMedicines.modal.warehouse', 'Storage Warehouse'), type: 'text', required: false, placeholder: 'e.g. Medical store warehouse' },
    { key: 'supplier', label: t('pharmacyMedicines.modal.supplier', 'Manufacturer'), type: 'text', required: false, placeholder: 'e.g. Cipla (Optional)' },
    { key: 'description', label: t('pharmacyMedicines.modal.description', 'Description'), type: 'text', required: false, placeholder: 'Optional details' },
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
      <SheetContent className="bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-neutral-100" style={{ fontFamily: AppTheme.typography.fontFamily.primary }}>
        <SheetHeader className="border-neutral-100 dark:border-white/10 pb-3">
          <SheetTitle className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
            {initialValue ? t('pharmacyMedicines.modal.editTitle', 'Edit Medicine') : t('pharmacyMedicines.modal.addTitle', 'Add Medicine')}
            {initialValue ? t('pharmacyMedicines.modal.editTitle', 'Edit Medicine') : t('pharmacyMedicines.modal.addTitle', 'Add Medicine')}
          </SheetTitle>
          <SheetCloseButton className="text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 dark:text-neutral-400 dark:hover:text-white" />
        </SheetHeader>
        <SheetBody>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLocalError(null);

              const name = (form.name ?? '').trim();
              const genericName = (form.genericName ?? '').trim();
              const barcode = (form.barcode ?? '').trim();
              const batchNumber = (form.batchNumber ?? '').trim();
              const category = (form.category ?? '').trim();
              const unit = (form.unit ?? '').trim();
              const expiryDate = (form.expiryDate ?? '').trim();
              const priceStr = String(form.price ?? '').trim();
              const qtyStr = String(form.quantity ?? '').trim();
              const reorderStr = String(form.reorderLevel ?? '').trim();

              // Validation checks for mandatory fields
              if (!name) {
                setLocalError('Medicine Name is required.');
                return;
              }
              if (!genericName) {
                setLocalError('Generic Name is required.');
                return;
              }
              if (!barcode) {
                setLocalError('Barcode is required.');
                return;
              }
              if (!/^\d+$/.test(barcode)) {
                setLocalError('Barcode must contain only numbers.');
                return;
              }
              if (barcode.length < 8 || barcode.length > 13) {
                setLocalError('Barcode length must be between 8 and 13 digits.');
                return;
              }
              if (!batchNumber) {
                setLocalError('Batch Number is required.');
                return;
              }
              if (batchNumber.length < 8 || batchNumber.length > 15) {
                setLocalError('Batch Number must be between 8 and 15 characters.');
                return;
              }
              if (!/^[A-Za-z0-9-]+$/.test(batchNumber) || !/[A-Za-z]/.test(batchNumber) || !/\d/.test(batchNumber)) {
                setLocalError('Batch Number must be a combination of characters, numbers, and hyphens (e.g. INSGL-2620).');
                return;
              }
              if (!category) {
                setLocalError('Category is required.');
                return;
              }
              if (!unit) {
                setLocalError('Unit is required.');
                return;
              }
              if (priceStr === '') {
                setLocalError('Unit Price is required.');
                return;
              }
              if (Number(priceStr) < 0 || isNaN(Number(priceStr))) {
                setLocalError('Please add only positive values for Unit Price.');
                return;
              }
              if (qtyStr === '') {
                setLocalError('Stock Quantity is required.');
                return;
              }
              if (Number(qtyStr) < 0 || isNaN(Number(qtyStr)) || !Number.isInteger(Number(qtyStr))) {
                setLocalError('Stock Quantity cannot be negative and must be a whole number.');
                return;
              }
              if (reorderStr === '') {
                setLocalError('Reorder Level is required.');
                return;
              }
              if (Number(reorderStr) < 0 || isNaN(Number(reorderStr)) || !Number.isInteger(Number(reorderStr))) {
                setLocalError('Reorder Level cannot be negative and must be a whole number.');
                return;
              }
              if (!expiryDate) {
                setLocalError('Expiry Date is required.');
                return;
              }
              if (expiryDate < todayStr) {
                setLocalError('Expiry Date cannot be a back date. Please select a valid future date.');
                return;
              }

              const priceVal = Number(priceStr || 0);
              const qtyVal = Number(qtyStr || 0);
              const reorderVal = Number(reorderStr) > 0 ? Number(reorderStr) : 20;

              try {
                await onSave({
                  ...form,
                  name,
                  genericName,
                  barcode,
                  batchNumber,
                  category,
                  unit,
                  expiryDate,
                  price: priceVal,
                  quantity: qtyVal,
                  reorderLevel: reorderVal,
                  warehouse: form.warehouse || form.warehouse_name,
                  warehouse_name: form.warehouse || form.warehouse_name,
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
              if (field.key === 'warehouse') {
                const currentWarehouse = String(form.warehouse || (form as any).warehouse_name || '');
                const isCustom = isCustomWarehouse;

                return (
                  <div key={field.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold uppercase text-neutral-500">
                        {field.label} {field.required ? <span className="text-rose-500">*</span> : <span className="text-neutral-400 font-normal lowercase text-[9px]">(optional)</span>}
                      </label>
                      {isCustom ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomWarehouse(false);
                            setForm((prev) => ({ ...prev, warehouse: '', warehouse_name: '', warehouse_id: undefined }));
                          }}
                          className="text-[10px] text-indigo-600 hover:text-indigo-800 font-medium hover:underline cursor-pointer"
                        >
                          {t('pharmacyMedicines.modal.chooseFromList', 'Select from list')}
                        </button>
                      ) : null}
                    </div>

                    {isCustom ? (
                      <input
                        type="text"
                        value={currentWarehouse}
                        placeholder={t('pharmacyMedicines.modal.warehouseCustomPlaceholder', 'Enter warehouse name')}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((prev) => ({ ...prev, warehouse: val, warehouse_name: val }));
                        }}
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs transition-all"
                      />
                    ) : (
                      <div className="relative">
                        <select
                          value={currentWarehouse}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__custom__') {
                              setIsCustomWarehouse(true);
                              setForm((prev) => ({ ...prev, warehouse: '', warehouse_name: '', warehouse_id: undefined }));
                            } else {
                              const found = warehousesList.find((w) => w.name === val || String(w.id) === val);
                              setForm((prev) => ({
                                ...prev,
                                warehouse: val,
                                warehouse_name: val,
                                ...(found?.id != null ? { warehouse_id: found.id } : {}),
                              }));
                            }
                          }}
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 pr-8 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs transition-all appearance-none cursor-pointer"
                        >
                          <option value="">{t('pharmacyMedicines.modal.selectWarehousePlaceholder', 'Select Warehouse (Optional)')}</option>
                          {loadingWarehouses && (
                            <option value="" disabled>Loading warehouses...</option>
                          )}
                          {currentWarehouse && !warehousesList.some((w) => w.name === currentWarehouse) && (
                            <option value={currentWarehouse}>{currentWarehouse}</option>
                          )}
                          {warehousesList.map((wh) => (
                            <option key={wh.id} value={wh.name}>
                              {wh.name}
                            </option>
                          ))}
                          <option value="__custom__">
                            + {t('pharmacyMedicines.modal.customWarehouseOption', 'Enter Custom Warehouse...')}
                          </option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                      </div>
                    )}
                  </div>
                );
              }

              if (field.key === 'supplier') {
                const currentSupplier = String(form.supplier ?? '');
                const isCustom = isCustomSupplier;

                return (
                  <div key={field.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold uppercase text-neutral-500">
                        {field.label} {field.required ? <span className="text-rose-500">*</span> : <span className="text-neutral-400 font-normal lowercase text-[9px]">(optional)</span>}
                      </label>
                      {isCustom ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomSupplier(false);
                            setForm((prev) => ({ ...prev, supplier: '' }));
                          }}
                          className="text-[10px] text-indigo-600 hover:text-indigo-800 font-medium hover:underline cursor-pointer"
                        >
                          {t('pharmacyMedicines.modal.chooseFromList', 'Select from list')}
                        </button>
                      ) : null}
                    </div>

                    {isCustom ? (
                      <input
                        type="text"
                        value={currentSupplier}
                        placeholder={t('pharmacyMedicines.modal.supplierCustomPlaceholder', 'Enter supplier name')}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, supplier: e.target.value }));
                        }}
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs transition-all"
                      />
                    ) : (
                      <div className="relative">
                        <select
                          value={currentSupplier}
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setIsCustomSupplier(true);
                              setForm((prev) => ({ ...prev, supplier: '' }));
                            } else {
                              setForm((prev) => ({ ...prev, supplier: e.target.value }));
                            }
                          }}
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 pr-8 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs transition-all appearance-none cursor-pointer"
                        >
                          <option value="">{t('pharmacyMedicines.modal.selectSupplierPlaceholder', 'Select Supplier (Optional)')}</option>
                          {loadingSuppliers && (
                            <option value="" disabled>Loading suppliers...</option>
                          )}
                          {currentSupplier && !suppliersList.includes(currentSupplier) && (
                            <option value={currentSupplier}>{currentSupplier}</option>
                          )}
                          {suppliersList.map((sup) => (
                            <option key={sup} value={sup}>
                              {sup}
                            </option>
                          ))}
                          <option value="__custom__">
                            + {t('pharmacyMedicines.modal.customSupplierOption', 'Enter Custom Supplier...')}
                          </option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                      </div>
                    )}
                  </div>
                );
              }

              const warning = getFieldWarning(field.key, form[field.key as keyof Medicine]);
              return (
                <div key={field.key} className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-neutral-500">
                    {field.label} {field.required ? <span className="text-rose-500">*</span> : <span className="text-neutral-400 font-normal lowercase text-[9px]">(optional)</span>}
                  </label>
                  <input
                    required={field.required}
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
                    className={`w-full rounded-xl border bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none transition-all ${warning
                      ? 'border-rose-500 focus:border-rose-600'
                      : 'border-neutral-200 focus:border-indigo-500 shadow-xs'
                      }`}
                    {...(field.type === 'number' ? { min: field.min, step: field.step, placeholder: field.placeholder } : {})}
                    {...(field.type === 'date' ? { min: field.min } : {})}
                    {...(field.placeholder ? { placeholder: field.placeholder } : {})}
                    {...(field.maxLength ? { maxLength: field.maxLength, minLength: field.minLength } : {})}
                  />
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
              {saving ? t('pharmacyMedicines.modal.saving', 'Saving Medicine...') : t('pharmacyMedicines.modal.save', 'Save Medicine')}
              {saving ? t('pharmacyMedicines.modal.saving', 'Saving Medicine...') : t('pharmacyMedicines.modal.save', 'Save Medicine')}
            </button>
          </form>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
