import { useState, useMemo } from 'react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, SearchFilterBar, RecordCard, EmptyState, SkeletonList } from '../components';

export function PatientRecordsPage() {
  const { records, isLoading } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('All Dates');

  const filtered = useMemo(() => {
    const now = new Date();
    return records.filter((r) => {
      const matchSearch =
        !search ||
        r.diagnosis.toLowerCase().includes(search.toLowerCase()) ||
        r.doctor.toLowerCase().includes(search.toLowerCase()) ||
        r.id.toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;
      const visitDate = new Date(r.visitDate);
      if (dateFilter === 'This Month') {
        return visitDate.getMonth() === now.getMonth() && visitDate.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        return visitDate >= threeMonthsAgo;
      }
      if (dateFilter === 'This Year') {
        return visitDate.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [records, search, dateFilter]);

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <div className="space-y-6">
      <PatientPageHeader title="Medical Records" subtitle="Your complete visit history" />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search by diagnosis, doctor, or ID..."
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
      />
      {filtered.length === 0 ? (
        <EmptyState title="No records found" message="Try adjusting your search or filter." />
      ) : (
        <div className="space-y-4">
          {filtered.map((record) => (
            <RecordCard key={record.id} record={record} />
          ))}
        </div>
      )}
    </div>
  );
}
