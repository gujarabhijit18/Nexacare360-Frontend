import { useState, useMemo } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Eye, Download, FileText, Stethoscope, Calendar } from 'lucide-react';
import type { MedicalRecord } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadMedicalRecordAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import { PatientPageHeader, SearchFilterBar, EmptyState, SkeletonList } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

function formatVisitDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PatientRecordsPage() {
  const { records, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('All Dates');
  const [viewRecord, setViewRecord] = useState<MedicalRecord | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const filterKey = `${search}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const handleDownloadRecord = async (record: MedicalRecord) => {
    try {
      setDownloadingId(record.id);
      await downloadMedicalRecordAsset(record);
      showToast('Medical record downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download medical record file'));
    } finally {
      setDownloadingId(null);
    }
  };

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  if (isLoading) return <SkeletonList count={4} />;

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Medical Records"
        subtitle="Your complete visit history"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />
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
        <div className={`${patientCard} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <FileText size={16} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">Visit History</p>
                  <p className="text-[11px] text-neutral-500">
                    {filtered.length > 0 ? (
                      <>
                        Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} record
                        {filtered.length === 1 ? '' : 's'}
                      </>
                    ) : (
                      <>Showing 0 records</>
                    )}
                  </p>
                </div>
              </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Sr No
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Record ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Visit Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Doctor
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Diagnosis
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Treatment
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                 {paginatedData.map((record, index) => (
                   <tr
                     key={record.id}
                     className="border-b border-neutral-100 last:border-0 transition-colors hover:bg-neutral-50/80"
                   >
                     <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-600">
                       {(safePage - 1) * pageSize + index + 1}
                     </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] font-mono text-neutral-500">
                      {record.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-700">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Calendar size={12} className="text-neutral-400" />
                        {formatVisitDate(record.visitDate)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-neutral-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={12} className="text-indigo-500" />
                        {record.doctor}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-4 py-3 text-xs font-medium text-neutral-800">
                      <span className="line-clamp-2" title={record.diagnosis}>
                        {record.diagnosis}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-4 py-3 text-xs text-neutral-600">
                      <span className="line-clamp-2" title={record.treatment}>
                        {record.treatment}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-neutral-200 bg-white px-2 text-xs"
                          onClick={() => setViewRecord(record)}
                        >
                          <Eye size={12} /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-neutral-200 bg-white px-2 text-xs"
                          disabled={downloadingId === record.id}
                          onClick={() => void handleDownloadRecord(record)}
                        >
                          <Download size={12} /> {downloadingId === record.id ? 'Saving...' : 'Download'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
             </table>
           </div>
           <Pagination
             page={safePage}
             totalPages={totalPages}
             totalItems={filtered.length}
             pageSize={pageSize}
             onPageChange={setPage}
             onPageSizeChange={(size) => {
               setPageSize(size);
               setPage(1);
             }}
           />
         </div>
       )}

       <Dialog open={!!viewRecord} onOpenChange={(open) => !open && setViewRecord(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">
              {viewRecord?.id} — Medical Record
            </DialogTitle>
          </DialogHeader>
          {viewRecord && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Visit Date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">
                    {formatVisitDate(viewRecord.visitDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Doctor
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{viewRecord.doctor}</p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Diagnosis
                  </p>
                  <p className="mt-1 font-medium text-neutral-900">{viewRecord.diagnosis}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Treatment
                  </p>
                  <p className="mt-1 text-neutral-700">{viewRecord.treatment}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Prescription
                  </p>
                  <p className="mt-1 text-neutral-700">{viewRecord.prescription}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Notes
                  </p>
                  <p className="mt-1 text-neutral-700"><ExpandableText text={viewRecord.notes} maxLength={100} /></p>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  disabled={downloadingId === viewRecord.id}
                  onClick={() => void handleDownloadRecord(viewRecord)}
                >
                  <Download size={12} /> Download
                </Button>
                <Button size="sm" onClick={() => setViewRecord(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
