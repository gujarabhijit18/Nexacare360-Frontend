import { useState } from 'react';
import { Eye, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, StatusBadge } from '../components';
import { pharmacyPrescriptions } from '../data';
import type { Prescription } from '../types';

export function PharmacyPrescriptionsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [selected, setSelected] = useState<Prescription | null>(null);

  const rows = pharmacyPrescriptions.filter((item) => {
    const matchesSearch =
      item.id.toLowerCase().includes(search.toLowerCase()) ||
      item.patientName.toLowerCase().includes(search.toLowerCase()) ||
      item.doctorName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = status === 'All' || item.status === status;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Prescription Management" subtitle="Validate and complete prescriptions with medicine mapping" />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search prescription, patient, doctor..."
        filterLabel="Status"
        filterValue={status}
        filterOptions={['All', 'Approved', 'Pending', 'Completed']}
        onFilterChange={setStatus}
      />

      <DataTable
        rows={rows}
        columns={[
          { key: 'id', header: 'Prescription', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
          { key: 'doctor', header: 'Doctor', render: (row) => row.doctorName },
          { key: 'date', header: 'Date', render: (row) => row.date },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <button
                type="button"
                onClick={() => setSelected(row)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-bold"
              >
                <Eye size={12} />
                Details
              </button>
            ),
          },
        ]}
      />

      {selected && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setSelected(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[520px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white">Prescription Details</h3>
              <button type="button" onClick={() => setSelected(null)} className="p-1 rounded hover:bg-white/5 text-slate-300">
                <X size={15} />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <p className="text-slate-400">
                ID: <span className="text-white font-semibold">{selected.id}</span>
              </p>
              <p className="text-slate-400">
                Patient: <span className="text-white">{selected.patientName}</span>
              </p>
              <p className="text-slate-400">
                Doctor: <span className="text-white">{selected.doctorName}</span>
              </p>
              <p className="text-slate-400">
                Date: <span className="text-white">{selected.date}</span>
              </p>
              <div>
                <p className="text-slate-400 mb-1">Medicines</p>
                <div className="flex flex-wrap gap-2">
                  {selected.medicines.map((medicine) => (
                    <span key={medicine} className="text-[10px] px-2 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300">
                      {medicine}
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-slate-400">
                Notes: <span className="text-white">{selected.notes}</span>
              </p>
              <div className="pt-2">
                <StatusBadge status={selected.status} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
