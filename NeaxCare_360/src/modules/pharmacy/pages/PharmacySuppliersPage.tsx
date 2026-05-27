import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, SupplierCard, StatusBadge } from '../components';
import { pharmacySuppliers } from '../data';
import type { Supplier } from '../types';

const emptySupplier: Supplier = {
  id: '',
  name: '',
  contact: '',
  email: '',
  address: '',
  totalOrders: 0,
  status: 'Active',
};

export function PharmacySuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>(pharmacySuppliers);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<Supplier>(emptySupplier);
  const [open, setOpen] = useState(false);

  const filtered = suppliers.filter(
    (supplier) =>
      supplier.name.toLowerCase().includes(search.toLowerCase()) ||
      supplier.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Supplier Management" subtitle="Track supplier partners and purchase history overview" />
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

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search supplier by name or email..."
      />

      <DataTable
        rows={filtered}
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
                  onClick={() => setSuppliers((prev) => prev.filter((item) => item.id !== row.id))}
                  className="p-1 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20"
                >
                  <Trash2 size={12} />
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
                onClick={() => {
                  const next = { ...form, id: form.id || `SUP-${Date.now()}` };
                  setSuppliers((prev) =>
                    prev.some((supplier) => supplier.id === next.id)
                      ? prev.map((supplier) => (supplier.id === next.id ? next : supplier))
                      : [next, ...prev]
                  );
                  setOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white font-bold"
              >
                Save
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
