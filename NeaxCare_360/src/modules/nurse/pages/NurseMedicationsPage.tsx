import { useState } from 'react';
import { Pill, AlertCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { useApp } from '@/context/AppContext';
import { nurseMedicationSchedule, type MedicationSchedule } from '../data';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';

export function NurseMedicationsPage() {
  const { patients } = useApp();
  const [meds, setMeds] = useState<MedicationSchedule[]>(nurseMedicationSchedule);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const missedCount = meds.filter(m => m.missed).length;
  const dueCount = meds.filter(m => !m.administered && !m.missed).length;

  const rows = meds.filter(m => {
    const matchSearch = m.patientName.toLowerCase().includes(search.toLowerCase()) || m.medicine.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'All' ||
      (filter === 'Due' && !m.administered && !m.missed) ||
      (filter === 'Administered' && m.administered) ||
      (filter === 'Missed' && m.missed);
    return matchSearch && matchFilter;
  });

  const markAdministered = (id: string) => {
    setMeds(prev => prev.map(m => m.id === id ? { ...m, administered: true, missed: false } : m));
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Medication Management" subtitle="View prescribed medicines, schedules, mark doses administered, and track missed doses" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <Pill className="text-cyan-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{dueCount}</p>
              <p className="text-xs text-slate-400">Doses Due</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <Pill className="text-emerald-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{meds.filter(m => m.administered).length}</p>
              <p className="text-xs text-slate-400">Administered Today</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="text-rose-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{missedCount}</p>
              <p className="text-xs text-slate-400">Missed Doses</p>
            </div>
          </div>
        </GlassCard>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search patient or medicine..."
        filterLabel="Status"
        filterValue={filter}
        filterOptions={['All', 'Due', 'Administered', 'Missed']}
        onFilterChange={setFilter}
      />

      <DataTable
        rows={rows}
        columns={[
          { key: 'patient', header: 'Patient', render: r => <span className="font-semibold text-white">{r.patientName}</span> },
          { key: 'room', header: 'Room', render: r => r.room },
          { key: 'medicine', header: 'Medicine', render: r => `${r.medicine} ${r.dosage}` },
          { key: 'time', header: 'Scheduled', render: r => r.scheduledTime },
          {
            key: 'status',
            header: 'Status',
            render: r => {
              if (r.administered) return <StatusBadge status="Administered" />;
              if (r.missed) return <StatusBadge status="Missed" />;
              return <StatusBadge status="Due" />;
            },
          },
          {
            key: 'actions',
            header: 'Actions',
            render: r => !r.administered && !r.missed ? (
              <Button size="sm" onClick={() => markAdministered(r.id)}>Mark Given</Button>
            ) : null,
          },
        ]}
      />

      <GlassCard>
        <h4 className="font-bold text-sm text-white mb-3">Prescribed Medicines (from EHR)</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {patients.filter(p => p.status !== 'Discharged').slice(0, 4).map(p => (
            <div key={p.id} className="p-3 rounded-xl border border-white/5 bg-white/[0.02]">
              <p className="text-sm font-semibold text-white">{p.name}</p>
              <ul className="mt-2 space-y-1">
                {p.medications.map((m, i) => (
                  <li key={i} className="text-xs text-slate-400">{m.name} — {m.dosage}, {m.frequency}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
