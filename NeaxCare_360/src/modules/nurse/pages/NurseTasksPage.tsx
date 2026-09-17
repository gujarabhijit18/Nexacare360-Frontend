import { useState } from 'react';
import { ClipboardList, Clock } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { type NurseTask, type TaskStatus } from '../data';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function NurseTasksPage() {
  const { nurseTasks, updateNurseTaskStatus: updateStatus } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const pending = nurseTasks.filter(t => t.status === 'Pending').length;
  const completed = nurseTasks.filter(t => t.status === 'Completed').length;
  const delayed = nurseTasks.filter(t => t.status === 'Delayed').length;

  const rows = nurseTasks.filter(t => {
    const matchSearch = t.patientName.toLowerCase().includes(search.toLowerCase()) || t.type.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'All' || t.status === filter;
    return matchSearch && matchFilter;
  });

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title="Task Management"
        subtitle="Daily nursing tasks — dressing, injections, lab samples — with status tracking"
        action={<RefreshButton />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <Clock className="text-amber-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{pending}</p>
              <p className="text-xs text-neutral-400">Pending</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <ClipboardList className="text-emerald-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{completed}</p>
              <p className="text-xs text-neutral-400">Completed</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <Clock className="text-rose-400" size={24} />
            <div>
              <p className="text-2xl font-bold text-white">{delayed}</p>
              <p className="text-xs text-neutral-400">Delayed</p>
            </div>
          </div>
        </GlassCard>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search patient or task type..."
        filterLabel="Status"
        filterValue={filter}
        filterOptions={['All', 'Pending', 'Completed', 'Delayed']}
        onFilterChange={setFilter}
      />

      <DataTable
        rows={rows}
        columns={[
          { key: 'patient', header: 'Patient', render: r => <span className="font-semibold text-white">{r.patientName}</span> },
          { key: 'room', header: 'Room', render: r => r.room },
          { key: 'type', header: 'Task', render: r => r.type },
          { key: 'time', header: 'Scheduled', render: r => r.scheduledTime },
          { key: 'status', header: 'Status', render: r => <StatusBadge status={r.status} /> },
          { key: 'notes', header: 'Notes', render: r => r.notes || '—' },
          {
            key: 'actions',
            header: 'Actions',
            render: r => r.status !== 'Completed' ? (
              <div className="flex gap-1">
                <Button size="sm" onClick={() => updateStatus(r.id, 'Completed')}>Complete</Button>
                {r.status === 'Pending' && (
                  <Button size="sm" variant="secondary" onClick={() => updateStatus(r.id, 'Delayed')}>Delay</Button>
                )}
              </div>
            ) : null,
          },
        ]}
      />
    </ResponsiveLayout>
  );
}
