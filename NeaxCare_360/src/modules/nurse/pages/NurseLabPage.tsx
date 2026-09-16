import { useState } from 'react';
import { FlaskConical, FileText } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { demoLabReports, type TestOrder } from '@/data/labReports';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function NurseLabPage() {
  const { labOrders: orders, toggleLabSample: toggleSample } = useApp();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'requests' | 'reports'>('requests');

  const filteredOrders = orders.filter(o =>
    o.patientName.toLowerCase().includes(search.toLowerCase()) || o.testType.toLowerCase().includes(search.toLowerCase())
  );
  const filteredReports = demoLabReports.filter(r =>
    r.patientName.toLowerCase().includes(search.toLowerCase()) || r.testType.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title="Lab & Reports"
        subtitle="View lab test requests, update sample collection status, and access lab reports"
        action={<RefreshButton />}
      />

      <div className="flex gap-2">
        <Button variant={tab === 'requests' ? 'default' : 'secondary'} size="sm" onClick={() => setTab('requests')}>
          <FlaskConical size={14} className="mr-1" /> Test Requests
        </Button>
        <Button variant={tab === 'reports' ? 'default' : 'secondary'} size="sm" onClick={() => setTab('reports')}>
          <FileText size={14} className="mr-1" /> Lab Reports
        </Button>
      </div>

      <SearchFilterBar searchValue={search} onSearchChange={setSearch} placeholder="Search patient or test..." />

      {tab === 'requests' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <GlassCard className="p-4">
              <p className="text-2xl font-bold text-white">{orders.filter(o => !o.sampleCollected).length}</p>
              <p className="text-xs text-neutral-400">Samples Pending Collection</p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-2xl font-bold text-white">{orders.filter(o => o.sampleCollected).length}</p>
              <p className="text-xs text-neutral-400">Samples Collected</p>
            </GlassCard>
          </div>
          <DataTable
            rows={filteredOrders}
            columns={[
              { key: 'id', header: 'Order ID', render: r => <span className="font-semibold text-indigo-300">{r.id}</span> },
              { key: 'patient', header: 'Patient', render: r => r.patientName },
              { key: 'test', header: 'Test', render: r => r.testType },
              { key: 'priority', header: 'Priority', render: r => <StatusBadge status={r.priority} /> },
              { key: 'sample', header: 'Sample', render: r => <StatusBadge status={r.sampleCollected ? 'Collected' : 'Pending'} /> },
              { key: 'eta', header: 'ETA', render: r => r.eta },
              {
                key: 'actions',
                header: 'Actions',
                render: r => (
                  <Button size="sm" variant={r.sampleCollected ? 'secondary' : 'default'} onClick={() => toggleSample(r.id)}>
                    {r.sampleCollected ? 'Undo' : 'Mark Collected'}
                  </Button>
                ),
              },
            ]}
          />
        </>
      ) : (
        <DataTable
          rows={filteredReports}
          columns={[
            { key: 'id', header: 'Report ID', render: r => <span className="font-semibold text-indigo-300">{r.id}</span> },
            { key: 'patient', header: 'Patient', render: r => r.patientName },
            { key: 'test', header: 'Test', render: r => r.testType },
            { key: 'ordered', header: 'Ordered By', render: r => r.orderedBy },
            { key: 'date', header: 'Date', render: r => r.date },
            { key: 'status', header: 'Status', render: r => <StatusBadge status={r.status} /> },
            { key: 'result', header: 'Result', render: r => r.result || '—' },
          ]}
        />
      )}
    </ResponsiveLayout>
  );
}
