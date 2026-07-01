import { useState } from 'react';
import { Loader2, Plus, Pencil, RefreshCw, Trash2, LayoutGrid, List } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { getApiErrorMessage } from '@/api/api';
import { DataTable, SearchFilterBar, SupplierCard } from '../components';
import { pharmacySuppliers } from '../data';
import type { Supplier, SupplierStatus } from '../types';
import { usePharmacy } from '../context/PharmacyContext';

const emptySupplier: Supplier = {
  id: '',
  name: '',
  contact: '',
  contactPerson: '',
  email: '',
  address: '',
  gstNumber: '',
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

function mapSupplier(item: any): Supplier {
  return {
    id: String(item.id),
    name: item.name ?? item.supplier_name ?? 'Unnamed supplier',
    contact: item.phone ?? item.contact ?? '-',
    contactPerson: item.contact_person ?? item.contactPerson ?? '-',
    email: item.email ?? '-',
    address: item.address ?? '-',
    gstNumber: item.gst_number ?? item.gstNumber ?? '-',
    totalOrders: toNumber(item.totalOrders ?? item.total_orders),
    status: item.is_active === false ? 'Inactive' : 'Active',
  };
}

function toSupplierPayload(supplier: Supplier): Partial<any> {
  return {
    name: supplier.name,
    contact_person: supplier.contactPerson || 'Rohan Patil',
    phone: supplier.contact || '9876543210',
    email: supplier.email || 'medipharma@gmail.com',
    address: supplier.address || 'Pune',
    gst_number: supplier.gstNumber || '27ABCDE1234F1Z5',
  };
}

export function PharmacySuppliersPage() {
  const { suppliers, loading, error, addSupplier, updateSupplier, deleteSupplier, loadAllData } = usePharmacy();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<Supplier>(emptySupplier);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [viewType, setViewType] = useState<'list' | 'grid'>('list');

  const saveSupplier = async () => {
    setValidationError(null);

    const contactPerson = form.contactPerson || '';
    const gstNumber = form.gstNumber || '';

    // 1. Check for blank fields
    if (
      !form.name.trim() ||
      !contactPerson.trim() ||
      !form.contact.trim() ||
      !form.email.trim() ||
      !form.address.trim() ||
      !gstNumber.trim()
    ) {
      setValidationError('All fields (Supplier Name, Contact Person, Contact Phone, Email, Address, GST Number) are required.');
      return;
    }

    // 2. Validate Contact Person (only alphabets and spaces)
    if (!/^[a-zA-Z\s]+$/.test(contactPerson)) {
      setValidationError('Contact Person must contain only alphabets.');
      return;
    }

    // 3. Validate Contact Phone (only digits, exactly 10 digits)
    if (form.contact.length !== 10) {
      setValidationError('Contact Phone must be a valid 10-digit number.');
      return;
    }

    // 4. Validate Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    // 5. Validate GST Number
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (!gstRegex.test(gstNumber.toUpperCase())) {
      setValidationError('Please enter a valid 15-character GST Number (e.g., 27ABCDE1234F1Z5).');
      return;
    }

    const next = { ...form, id: form.id || `SUP-${Date.now()}` };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateSupplier(next);
      } else {
        await addSupplier(next);
      }
      setOpen(false);
      setEditing(null);
      setForm(emptySupplier);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSupplier = async (supplier: Supplier) => {
    setDeletingId(supplier.id);
    setPageError(null);
    try {
      await deleteSupplier(supplier.id);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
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
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 mr-2">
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
          <button
            type="button"
            onClick={loadAllData}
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
              setValidationError(null);
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white"
          >
            <Plus size={14} />
            Add Supplier
          </button>
        </div>
      </div>

      {(error || pageError) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not sync suppliers with API: {error || pageError}. Showing local/cached data.</span>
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

      {viewType === 'list' ? (
        <DataTable
          rows={filtered}
          emptyText={loading ? 'Loading suppliers...' : 'No suppliers found.'}
          columns={[
            { key: 'name', header: 'Supplier', render: (row) => <span className="font-semibold text-white">{row.name}</span> },
            { key: 'contact', header: 'Contact', render: (row) => row.contact },
            { key: 'email', header: 'Email', render: (row) => row.email },
            { key: 'address', header: 'Address', render: (row) => row.address },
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
                      setValidationError(null);
                      setOpen(true);
                    }}
                    className="p-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === row.id}
                    onClick={() => handleDeleteSupplier(row)}
                    className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingId === row.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                  </button>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filtered.map((supplier) => (
            <SupplierCard key={supplier.id} supplier={supplier} />
          ))}
        </div>
      )}

      {open && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[500px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <h3 className="text-sm font-bold text-white mb-3">{editing ? 'Edit Supplier' : 'Add Supplier'}</h3>
            {validationError && (
              <div className="mb-3 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {validationError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ['name', 'Supplier Name'],
                ['contactPerson', 'Contact Person'],
                ['contact', 'Contact Phone'],
                ['email', 'Email'],
                ['address', 'Address'],
                ['gstNumber', 'GST Number'],
              ].map(([key, label]) => (
                <label key={key} className="text-[10px] text-slate-400 font-bold uppercase">
                  {label}
                  <input
                    value={String(form[key as keyof Supplier] ?? '')}
                    onChange={(e) => {
                      let val = e.target.value;
                      if (key === 'contactPerson') {
                        val = val.replace(/[^a-zA-Z\s]/g, '');
                      } else if (key === 'contact') {
                        val = val.replace(/\D/g, '');
                      } else if (key === 'gstNumber') {
                        val = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
                      }
                      setForm((prev) => ({ ...prev, [key]: val }));
                    }}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveSupplier}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white font-bold disabled:cursor-not-allowed disabled:opacity-60"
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
