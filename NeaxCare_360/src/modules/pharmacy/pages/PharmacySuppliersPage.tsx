import { useEffect, useState } from 'react';
import { Loader2, Plus, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  createPharmacySupplierApi,
  deletePharmacySupplierApi,
  getApiErrorMessage,
  hasApiAccessToken,
  listPharmacySuppliersApi,
  updatePharmacySupplierApi,
} from '@/api/api';
import type { PharmacySupplier } from '@/api/api';
import { DataTable, SearchFilterBar, SupplierCard, StatusBadge } from '../components';
<<<<<<< HEAD
import { pharmacySuppliers } from '../data';
import type { Supplier, SupplierStatus } from '../types';
=======
import { usePharmacy } from '../context/PharmacyContext';
import type { Supplier } from '../types';
>>>>>>> 7d93da11478b086abb810321002256048324dae8

const emptySupplier: Supplier = {
  id: '',
  name: '',
  contact: '',
  email: '',
  address: '',
  totalOrders: 0,
  status: 'Active',
};

function normalizeSupplierStatus(value?: string): SupplierStatus {
  return value?.toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function unwrapSupplierItems(response: Awaited<ReturnType<typeof listPharmacySuppliersApi>>): PharmacySupplier[] {
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items as PharmacySupplier[];
  if (Array.isArray(record.data)) return record.data as PharmacySupplier[];
  return [];
}

function unwrapSupplier(response: Awaited<ReturnType<typeof createPharmacySupplierApi>>): PharmacySupplier | null {
  const data = response?.data ?? response;
  if (data && typeof data === 'object') return data as PharmacySupplier;
  return null;
}

function mapSupplier(item: PharmacySupplier): Supplier {
  return {
    id: String(item.id),
    name: item.name ?? item.supplier_name ?? 'Unnamed supplier',
    contact: item.contact ?? item.phone ?? '-',
    email: item.email ?? '-',
    address: item.address ?? '-',
    totalOrders: toNumber(item.totalOrders ?? item.total_orders),
    status: normalizeSupplierStatus(item.status),
  };
}

function toSupplierPayload(supplier: Supplier): Partial<PharmacySupplier> {
  return {
    supplier_name: supplier.name,
    name: supplier.name,
    phone: supplier.contact,
    contact: supplier.contact,
    email: supplier.email,
    address: supplier.address,
    total_orders: supplier.totalOrders,
    status: supplier.status,
  };
}

export function PharmacySuppliersPage() {
<<<<<<< HEAD
  const [suppliers, setSuppliers] = useState<Supplier[]>(pharmacySuppliers);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
=======
  const { suppliers, addSupplier, updateSupplier, deleteSupplier } = usePharmacy();
>>>>>>> 7d93da11478b086abb810321002256048324dae8
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<Supplier>(emptySupplier);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchSuppliers = async () => {
    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login shows local data only.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await listPharmacySuppliersApi({ page: 1, size: 100 });
      setSuppliers(unwrapSupplierItems(response).map(mapSupplier));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const saveSupplier = async () => {
    const next = { ...form, id: form.id || `SUP-${Date.now()}` };

    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login saved this supplier locally only.');
      setSuppliers((prev) =>
        prev.some((supplier) => supplier.id === next.id)
          ? prev.map((supplier) => (supplier.id === next.id ? next : supplier))
          : [next, ...prev]
      );
      setOpen(false);
      setEditing(null);
      setForm(emptySupplier);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = editing
        ? await updatePharmacySupplierApi(next.id, toSupplierPayload(next))
        : await createPharmacySupplierApi(toSupplierPayload(next));
      const apiSupplier = unwrapSupplier(response);
      const saved = apiSupplier ? mapSupplier(apiSupplier) : next;

      setSuppliers((prev) =>
        prev.some((supplier) => supplier.id === saved.id || supplier.id === next.id)
          ? prev.map((supplier) => (supplier.id === saved.id || supplier.id === next.id ? saved : supplier))
          : [saved, ...prev]
      );
      setOpen(false);
      setEditing(null);
      setForm(emptySupplier);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteSupplier = async (supplier: Supplier) => {
    if (!hasApiAccessToken()) {
      setError('API login required for live pharmacy integration. Demo login deleted this supplier locally only.');
      setSuppliers((prev) => prev.filter((item) => item.id !== supplier.id));
      return;
    }

    setDeletingId(supplier.id);
    setError(null);
    try {
      await deletePharmacySupplierApi(supplier.id);
      setSuppliers((prev) => prev.filter((item) => item.id !== supplier.id));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = suppliers.filter(
    (supplier) =>
      supplier.name.toLowerCase().includes(search.toLowerCase()) ||
      supplier.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Supplier Management" subtitle="Track supplier partners and purchase history overview" />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchSuppliers}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-xs font-bold text-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Sync API
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm(emptySupplier);
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white"
          >
            <Plus size={14} />
            Add Supplier
          </button>
        </div>
      </div>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not fetch suppliers from API: {error}. Showing local data.</span>
          <button
            type="button"
            onClick={fetchSuppliers}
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
        placeholder="Search supplier by name or email..."
      />

      {loading && (
        <div className="inline-flex items-center gap-2 text-xs text-slate-400">
          <Loader2 size={13} className="animate-spin" />
          Fetching suppliers
        </div>
      )}

      <DataTable
        rows={filtered}
        emptyText={loading ? 'Loading suppliers...' : 'No suppliers found.'}
        columns={[
          { key: 'name', header: 'Supplier', render: (row) => <span className="font-semibold text-white">{row.name}</span> },
          { key: 'contact', header: 'Contact', render: (row) => row.contact },
          { key: 'email', header: 'Email', render: (row) => row.email },
          { key: 'address', header: 'Address', render: (row) => row.address },
          { key: 'orders', header: 'Total Orders', render: (row) => row.totalOrders },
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
                    setForm(row);
                    setOpen(true);
                  }}
                  className="p-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                >
                  <Pencil size={12} />
                </button>
                <button
                  type="button"
<<<<<<< HEAD
                  disabled={deletingId === row.id}
                  onClick={() => deleteSupplier(row)}
                  className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
=======
                  onClick={() => deleteSupplier(row.id)}
                  className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20"
>>>>>>> 7d93da11478b086abb810321002256048324dae8
                >
                  {deletingId === row.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                </button>
              </div>
            ),
          },
        ]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {filtered.map((supplier) => (
          <SupplierCard key={supplier.id} supplier={supplier} />
        ))}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[500px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <h3 className="text-sm font-bold text-white mb-3">{editing ? 'Edit Supplier' : 'Add Supplier'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ['name', 'Supplier Name'],
                ['contact', 'Contact'],
                ['email', 'Email'],
                ['address', 'Address'],
              ].map(([key, label]) => (
                <label key={key} className="text-[10px] text-slate-400 font-bold uppercase">
                  {label}
                  <input
                    value={String(form[key as keyof Supplier] ?? '')}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
                  />
                </label>
              ))}
              <label className="text-[10px] text-slate-400 font-bold uppercase">
                Status
                <select
                  value={form.status}
                  onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as Supplier['status'] }))}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
                >
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>
              <label className="text-[10px] text-slate-400 font-bold uppercase">
                Total Orders
                <input
                  type="number"
                  value={form.totalOrders}
                  onChange={(e) => setForm((prev) => ({ ...prev, totalOrders: Number(e.target.value) }))}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300">
                Cancel
              </button>
              <button
                type="button"
<<<<<<< HEAD
                disabled={saving}
                onClick={saveSupplier}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white font-bold disabled:cursor-not-allowed disabled:opacity-60"
=======
                onClick={() => {
                  const next = { ...form, id: form.id || `SUP-${Date.now()}` };
                  if (suppliers.some((s) => s.id === next.id)) {
                    updateSupplier(next);
                  } else {
                    addSupplier(next);
                  }
                  setOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white font-bold"
>>>>>>> 7d93da11478b086abb810321002256048324dae8
              >
                {saving && <Loader2 size={12} className="animate-spin" />}
                {saving ? 'Saving' : 'Save'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
