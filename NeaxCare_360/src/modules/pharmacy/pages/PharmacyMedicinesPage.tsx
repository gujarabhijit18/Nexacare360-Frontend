import { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, RefreshCw, Trash2, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  createPharmacyMedicineApi,
  deletePharmacyMedicineApi,
  getApiErrorMessage,
  hasApiAccessToken,
  listPharmacyMedicinesApi,
  updatePharmacyMedicineApi,
} from '@/api/api';
import type { PharmacyMedicine } from '@/api/api';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
<<<<<<< HEAD
import { pharmacyMedicines } from '../data';
import type { Medicine, MedicineStatus } from '../types';
=======
import { usePharmacy } from '../context/PharmacyContext';
import type { Medicine } from '../types';
>>>>>>> 7d93da11478b086abb810321002256048324dae8

const PAGE_SIZE = 6;
const MEDICINE_STATUSES: MedicineStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired'];

function normalizeStatus(value?: string): MedicineStatus {
  const normalized = value?.replace(/_/g, ' ').toLowerCase().trim();
  return MEDICINE_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'In Stock';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function unwrapMedicineItems(response: Awaited<ReturnType<typeof listPharmacyMedicinesApi>>): PharmacyMedicine[] {
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items as PharmacyMedicine[];
  if (Array.isArray(record.data)) return record.data as PharmacyMedicine[];
  return [];
}

function unwrapMedicine(response: Awaited<ReturnType<typeof createPharmacyMedicineApi>>): PharmacyMedicine | null {
  const data = response?.data ?? response;
  if (data && typeof data === 'object') return data as PharmacyMedicine;
  return null;
}

function mapMedicine(item: PharmacyMedicine): Medicine {
  return {
    id: String(item.id),
    name: item.name ?? item.medicine_name ?? 'Unnamed medicine',
    category: item.category ?? 'General',
    batchNumber: item.batchNumber ?? item.batch_number ?? '-',
    expiryDate: item.expiryDate ?? item.expiry_date ?? '-',
    price: toNumber(item.price ?? item.unit_price),
    quantity: toNumber(item.quantity ?? item.stock_quantity),
    supplier: item.supplier ?? item.supplier_name ?? '-',
    status: normalizeStatus(item.status),
    imageUrl: item.imageUrl ?? item.image_url,
  };
}

function toMedicinePayload(medicine: Medicine): Partial<PharmacyMedicine> {
  return {
    medicine_name: medicine.name,
    name: medicine.name,
    category: medicine.category,
    batch_number: medicine.batchNumber,
    batchNumber: medicine.batchNumber,
    expiry_date: medicine.expiryDate,
    expiryDate: medicine.expiryDate,
    unit_price: medicine.price,
    price: medicine.price,
    stock_quantity: medicine.quantity,
    quantity: medicine.quantity,
    supplier_name: medicine.supplier,
    supplier: medicine.supplier,
    status: medicine.status,
    image_url: medicine.imageUrl,
    imageUrl: medicine.imageUrl,
  };
}

export function PharmacyMedicinesPage() {
<<<<<<< HEAD
  const [medicines, setMedicines] = useState<Medicine[]>(pharmacyMedicines);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
=======
  const { medicines, addMedicine, updateMedicine, deleteMedicine } = usePharmacy();
>>>>>>> 7d93da11478b086abb810321002256048324dae8
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchMedicines = async () => {
    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login shows local data only.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await listPharmacyMedicinesApi({ page: 1, size: 100 });
      const items = unwrapMedicineItems(response).map(mapMedicine);
      setMedicines(items);
      setPage(1);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, []);

  const saveMedicine = async (medicine: Medicine) => {
    const next = { ...medicine, id: medicine.id || `MED-${Date.now()}` };

    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login saved this medicine locally only.');
      setMedicines((prev) =>
        prev.some((m) => m.id === next.id)
          ? prev.map((m) => (m.id === next.id ? next : m))
          : [next, ...prev]
      );
      setModalOpen(false);
      setEditing(null);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = editing
        ? await updatePharmacyMedicineApi(next.id, toMedicinePayload(next))
        : await createPharmacyMedicineApi(toMedicinePayload(next));
      const apiMedicine = unwrapMedicine(response);
      const saved = apiMedicine ? mapMedicine(apiMedicine) : next;

      setMedicines((prev) =>
        prev.some((m) => m.id === saved.id || m.id === next.id)
          ? prev.map((m) => (m.id === saved.id || m.id === next.id ? saved : m))
          : [saved, ...prev]
      );
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteMedicine = async () => {
    if (!deleteTarget) return;

    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login deleted this medicine locally only.');
      setMedicines((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
      return;
    }

    setDeleting(true);
    setError(null);
    try {
      await deletePharmacyMedicineApi(deleteTarget.id);
      setMedicines((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(
    () =>
      medicines.filter((m) => {
        const matchSearch =
          m.name.toLowerCase().includes(search.toLowerCase()) ||
          m.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
          m.supplier.toLowerCase().includes(search.toLowerCase());
        const matchStatus = statusFilter === 'All' || m.status === statusFilter;
        return matchSearch && matchStatus;
      }),
    [medicines, search, statusFilter]
  );

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  return (
    <div className="space-y-6">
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

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not fetch medicines from API: {error}. Showing local data.</span>
          <button
            type="button"
            onClick={fetchMedicines}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg border border-amber-300/20 px-3 py-1.5 font-bold"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search medicine, batch, supplier..."
        filterLabel="Status"
        filterValue={statusFilter}
        filterOptions={['All', 'In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired']}
        onFilterChange={(v) => {
          setStatusFilter(v);
          setPage(1);
        }}
      />

      <DataTable
        rows={paginated}
        emptyText={loading ? 'Loading medicines...' : 'No medicines found.'}
        columns={[
          {
            key: 'medicine',
            header: 'Medicine',
            render: (row) => (
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[10px] text-slate-400">
                  IMG
                </div>
                <div>
                  <p className="font-semibold text-white">{row.name}</p>
                  <p className="text-[10px] text-slate-500">{row.category}</p>
                </div>
              </div>
            ),
          },
          { key: 'batch', header: 'Batch', render: (row) => row.batchNumber },
          { key: 'expiry', header: 'Expiry', render: (row) => row.expiryDate },
          { key: 'price', header: 'Price', render: (row) => `Rs. ${row.price}` },
          { key: 'qty', header: 'Qty', render: (row) => row.quantity },
          { key: 'supplier', header: 'Supplier', render: (row) => row.supplier },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(row);
                    setModalOpen(true);
                  }}
                  className="p-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                >
                  <Pencil size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ),
          },
        ]}
      />

      <div className="flex justify-end items-center gap-2 text-xs">
        {loading && (
          <span className="mr-auto inline-flex items-center gap-2 text-slate-400">
            <Loader2 size={13} className="animate-spin" />
            Fetching medicines
          </span>
        )}
        <button
          type="button"
          disabled={page === 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 disabled:opacity-40"
        >
          Prev
        </button>
        <span className="text-slate-400">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page === totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <MedicineFormModal
        open={modalOpen}
        initialValue={editing}
        onClose={() => setModalOpen(false)}
<<<<<<< HEAD
        onSave={saveMedicine}
        saving={saving}
=======
        onSave={(medicine) => {
          if (medicines.some((m) => m.id === medicine.id)) {
            updateMedicine(medicine);
          } else {
            addMedicine(medicine);
          }
          setModalOpen(false);
        }}
>>>>>>> 7d93da11478b086abb810321002256048324dae8
      />

      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setDeleteTarget(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[400px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <h3 className="text-sm font-bold text-white">Delete Medicine</h3>
            <p className="text-xs text-slate-400 mt-2">
              Are you sure you want to delete <span className="text-white">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
<<<<<<< HEAD
                disabled={deleting}
                onClick={deleteMedicine}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold disabled:cursor-not-allowed disabled:opacity-60"
=======
                onClick={() => {
                  deleteMedicine(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
>>>>>>> 7d93da11478b086abb810321002256048324dae8
              >
                {deleting && <Loader2 size={12} className="animate-spin" />}
                {deleting ? 'Deleting' : 'Delete'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
