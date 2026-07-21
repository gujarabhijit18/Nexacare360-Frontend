import { useMemo, useState, useEffect } from 'react';
import { Loader2, Plus, RefreshCw, Trash2, Pencil, Eye, X, Power } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { getApiErrorMessage } from '@/api/api';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { pharmacyMedicines } from '../data';
import type { Medicine, MedicineStatus } from '../types';

const MEDICINE_STATUSES: MedicineStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired'];

function normalizeStatus(value?: string): MedicineStatus {
  const normalized = value?.replace(/_/g, ' ').toLowerCase().trim();
  return MEDICINE_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'In Stock';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function mapMedicine(item: any): Medicine {
  return {
    id: String(item.id),
    name: item.name ?? item.medicine_name ?? 'Unnamed medicine',
    genericName: item.generic_name ?? item.genericName ?? '',
    barcode: item.barcode ?? item.sku ?? '',
    category: item.category ?? 'General',
    unit: item.unit ?? 'Strip',
    batchNumber: item.batchNumber ?? item.batch_number ?? '-',
    expiryDate: item.expiryDate ?? item.expiry_date ?? '-',
    price: toNumber(item.price ?? item.unit_price),
    quantity: toNumber(item.quantity ?? item.stock_quantity),
    reorderLevel: toNumber(item.reorder_level ?? item.reorderLevel ?? 20),
    supplier: item.manufacturer ?? item.supplier ?? item.supplier_name ?? '-',
    status: normalizeStatus(item.status),
    description: item.description ?? '',
    imageUrl: item.imageUrl ?? item.image_url,
  };
}

function toMedicinePayload(medicine: Medicine): Partial<any> {
  return {
    name: medicine.name,
    generic_name: medicine.genericName || medicine.name,
    barcode: medicine.barcode || `MED-${Date.now()}`,
    category: medicine.category,
    unit: medicine.unit || 'Strip',
    unit_price: Number(medicine.price),
    stock_quantity: Number(medicine.quantity),
    reorder_level: Number(medicine.reorderLevel || 20),
    expiry_date: medicine.expiryDate,
    batch_number: medicine.batchNumber,
    batchNumber: medicine.batchNumber,
    manufacturer: medicine.supplier || 'Cipla',
    description: medicine.description || 'Used for fever and pain relief',
  };
}

interface PharmacyMedicinesPageProps {
  hideHeader?: boolean;
}

export function PharmacyMedicinesPage({ hideHeader }: PharmacyMedicinesPageProps = {}) {
  const { medicines, loading, error, addMedicine, updateMedicine, deleteMedicine, loadAllData } = usePharmacy();
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [viewing, setViewing] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (pageError) {
      const timer = setTimeout(() => {
        setPageError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [pageError]);

  const saveMedicine = async (medicine: Medicine) => {
    const next = { ...medicine, id: medicine.id || `MED-${Date.now()}` };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateMedicine(next);
      } else {
        await addMedicine(next);
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setPageError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMedicine = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      await deleteMedicine(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleMedicineActive = async (medicine: Medicine) => {
    const nextActive = medicine.isActive === false ? true : false;
    setTogglingId(medicine.id);
    setPageError(null);
    try {
      await updateMedicine({
        ...medicine,
        isActive: nextActive,
      });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const filtered = useMemo(
    () =>
      medicines.filter((m) => {
        return (
          m.name.toLowerCase().includes(search.toLowerCase()) ||
          m.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
          m.supplier.toLowerCase().includes(search.toLowerCase())
        );
      }),
    [medicines, search]
  );

  return (
    <div className="space-y-6">
      {!hideHeader ? (
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <PageHeader title="Medicine Management" subtitle="Manage medicine catalog, stock and expiry status" />
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white"
          >
            <Plus size={14} />
            Add Medicine
          </button>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650"
          >
            <Plus size={14} />
            Add Medicine
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not sync medicines with API: {error}. Showing local/cached data.</span>
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg border border-amber-300/20 px-3 py-1.5 font-bold"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {pageError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="p-1 hover:bg-white/5 rounded text-rose-300 shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search medicine, batch, supplier..."
      />

      <DataTable
        rows={filtered}
        pageSize={20}
        emptyText={loading ? 'Loading medicines...' : 'No medicines found.'}
        columns={[
          {
            key: 'medicine',
            header: 'Medicine',
            render: (row) => (
              <div>
                <p className="font-semibold text-slate-900">{row.name}</p>
                <p className="text-[10px] text-slate-500 font-medium">{row.category}</p>
              </div>
            ),
          },
          { key: 'batch', header: 'Batch', render: (row) => <span className="font-mono text-slate-700">{row.batchNumber}</span> },
          { key: 'expiry', header: 'Expiry', render: (row) => <span className="font-mono text-slate-700">{row.expiryDate}</span> },
          { key: 'price', header: 'Price', render: (row) => <span className="font-mono font-bold text-emerald-600">Rs. {row.price}</span> },
          { key: 'qty', header: 'Qty', render: (row) => <span className="font-mono font-semibold text-slate-800">{row.quantity}</span> },
          { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-slate-700">{row.supplier}</span> },

          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewing(row)}
                  className="p-1.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 transition-all cursor-pointer"
                  title="View Details"
                >
                  <Eye size={13} />
                </button>
                <button
                  type="button"
                  disabled={togglingId === row.id}
                  onClick={() => handleToggleMedicineActive(row)}
                  className={`p-1.5 rounded-lg border cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 transition-all ${
                    row.isActive !== false
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                  title={row.isActive !== false ? 'Deactivate Medicine' : 'Activate Medicine'}
                >
                  {togglingId === row.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Power size={13} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(row);
                    setModalOpen(true);
                  }}
                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all cursor-pointer"
                  title="Edit Medicine"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer"
                  title="Delete Medicine"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />

      <MedicineFormModal
        open={modalOpen}
        initialValue={editing}
        onClose={() => setModalOpen(false)}
        onSave={saveMedicine}
        saving={saving}
      />

      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setDeleteTarget(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[400px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <h3 className="text-sm font-bold text-slate-900">Delete Medicine</h3>
            <p className="text-xs text-slate-600 mt-2">
              Are you sure you want to delete <span className="font-bold text-slate-900">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteMedicine}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </>
      )}

      {viewing && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setViewing(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[85vh] overflow-y-auto w-[92%] sm:w-[500px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                Medicine Details
              </h3>
              <button type="button" onClick={() => setViewing(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={16} />
              </button>
            </div>
            
            <div className="space-y-4 text-xs">
              {/* Medicine Basic Info Card */}
              <div className="flex gap-4 items-start bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <div className="space-y-1 min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 truncate">{viewing.name}</h4>
                  <p className="text-slate-500 truncate">Generic: <span className="text-slate-800 font-semibold">{viewing.genericName || '—'}</span></p>
                  <p className="text-slate-500 truncate">Category: <span className="text-slate-800 font-semibold">{viewing.category}</span></p>
                </div>
              </div>

              {/* Grid properties */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Barcode/SKU</span>
                  <span className="text-slate-900 font-semibold font-mono">{viewing.barcode || '—'}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Quantity</span>
                  <span className="text-slate-900 font-semibold">{viewing.quantity} {viewing.unit || 'Unit'}s</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Unit Price</span>
                  <span className="text-emerald-600 font-bold font-mono">Rs. {viewing.price}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Batch Number</span>
                  <span className="text-slate-900 font-semibold font-mono">{viewing.batchNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Expiry Date</span>
                  <span className="text-slate-900 font-semibold font-mono">{viewing.expiryDate}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Reorder Level</span>
                  <span className="text-slate-900 font-semibold">{viewing.reorderLevel} {viewing.unit || 'Unit'}s</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Manufacturer/Supplier</span>
                  <span className="text-slate-900 font-semibold truncate block">{viewing.supplier}</span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Description</span>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  {viewing.description || 'No description provided.'}
                </p>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
