import { useState, useMemo } from 'react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, FilterTabs, LabReportCard, EmptyState, SkeletonList } from '../components';

const FILTERS = ['All', 'Pending', 'Completed', 'This Month'];

export function PatientLabReportsPage() {
  const { labReports, isLoading } = usePatientPortal();
  const [filter, setFilter] = useState('All');

  const filtered = useMemo(() => {
    const thisMonth = new Date().toISOString().slice(0, 7);
    return labReports.filter((r) => {
      if (filter === 'All') return true;
      if (filter === 'Pending') return r.status === 'Pending';
      if (filter === 'Completed') return r.status === 'Completed';
      if (filter === 'This Month') return r.collectionDate.startsWith(thisMonth);
      return true;
    });
  }, [labReports, filter]);

  if (isLoading) return <SkeletonList count={3} />;

  return (
    <div className="space-y-6">
      <PatientPageHeader title="Lab Reports" subtitle="View your test results" />
      <FilterTabs tabs={FILTERS} active={filter} onChange={setFilter} />
      {filtered.length === 0 ? (
        <EmptyState title="No lab reports" message="No reports match your filter." />
      ) : (
        <div className="space-y-4">
          {filtered.map((report) => (
            <LabReportCard key={report.id} report={report} />
          ))}
        </div>
      )}
    </div>
  );
}
