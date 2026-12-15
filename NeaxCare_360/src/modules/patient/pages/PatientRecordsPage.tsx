import { useState, useMemo } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Eye, Download, FileText, Stethoscope, Calendar, Clock, Activity, FileCheck } from 'lucide-react';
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
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Medical Visit Records"
        subtitle="Complete clinical history, outpatient consultations & doctor notes"
        badge="Electronic Health Records"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search by diagnosis, attending doctor, or record ID..."
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No medical records found"
          message="No visit records match your current search or date filter."
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-700 border border-violet-100">
                <FileText size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Clinical Visit History</p>
                <p className="text-[11px] text-slate-400">
                  {filtered.length > 0 ? (
                    <>
                      Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} record
                      {filtered.length === 1 ? '' : 's'}
                    </>
                  ) : (
                    <>Showing 0 records</>
                  )}
                  {' · '}
                  <span className="font-semibold text-slate-600">{dateFilter}</span>
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    #
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Record ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Visit Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Doctor
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Primary Diagnosis
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Clinical Treatment
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {paginatedData.map((record, index) => (
                   <tr
                     key={record.id}
                     className="transition-colors hover:bg-slate-50/70"
                   >
                     <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                       {(safePage - 1) * pageSize + index + 1}
                     </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">
                      #{record.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <Calendar size={12} className="text-slate-400" />
                        {formatVisitDate(record.visitDate)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={13} className="text-violet-600" />
                        {record.doctor}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-4 py-3.5 text-xs font-semibold text-slate-900">
                      <span className="line-clamp-2" title={record.diagnosis}>
                        {record.diagnosis}
                      </span>
                    </td>
                    <td className="max-w-[240px] px-4 py-3.5 text-xs text-slate-600 font-medium">
                      <span className="line-clamp-2" title={record.treatment}>
                        {record.treatment}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                          onClick={() => setViewRecord(record)}
                        >
                          <Eye size={12} className="mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-violet-200 bg-violet-50/70 hover:bg-violet-100 text-violet-700 px-2.5 text-xs rounded-lg font-semibold"
                          disabled={downloadingId === record.id}
                          onClick={() => void handleDownloadRecord(record)}
                        >
                          <Download size={12} className="mr-1" />
                          {downloadingId === record.id ? 'Saving...' : 'PDF'}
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
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="text-violet-600" size={18} />
              Medical Record — #{viewRecord?.id}
            </DialogTitle>
          </DialogHeader>
          {viewRecord && (
            <div className="space-y-3.5 text-xs sm:text-sm text-slate-700 mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p><strong>Visit Date:</strong> {formatVisitDate(viewRecord.visitDate)}</p>
                <p><strong>Attending Doctor:</strong> Dr. {viewRecord.doctor}</p>
                <p><strong>Diagnosis:</strong> {viewRecord.diagnosis}</p>
                <p><strong>Treatment:</strong> {viewRecord.treatment}</p>
                <p><strong>Prescription:</strong> {viewRecord.prescription}</p>
              </div>

              {viewRecord.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Doctor Notes</p>
                  <ExpandableText text={viewRecord.notes} maxLength={60} />
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={downloadingId === viewRecord.id}
                  onClick={() => void handleDownloadRecord(viewRecord)}
                >
                  <Download size={12} className="mr-1" /> Download
                </Button>
                <Button size="sm" onClick={() => setViewRecord(null)} className="rounded-xl">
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
