import { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
import { pharmacyMedicines } from '../data';
import type { Medicine } from '../types';

const PAGE_SIZE = 6;

export function PharmacyMedicinesPage() {
  const [medicines, setMedicines] = useState<Medicine[]>(pharmacyMedicines);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);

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
        onSave={(medicine) => {
          setMedicines((prev) =>
            prev.some((m) => m.id === medicine.id)
              ? prev.map((m) => (m.id === medicine.id ? medicine : m))
              : [medicine, ...prev]
          );
          setModalOpen(false);
        }}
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
                onClick={() => {
                  setMedicines((prev) => prev.filter((m) => m.id !== deleteTarget.id));
                  setDeleteTarget(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
