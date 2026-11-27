import { useState, useMemo } from 'react';
import { Eye, Download, FlaskConical, Stethoscope, Calendar, Search } from 'lucide-react';
import type { LabReport } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadLabReportAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import {
  PatientPageHeader,
  EmptyState,
  SkeletonList,
  StatusBadge,
} from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const STATUS_OPTIONS = ['All Status', 'Pending', 'Completed'] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

function formatDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PatientLabReportsPage() {
  const { labReports, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All Status');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewReport, setViewReport] = useState<LabReport | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const filterKey = `${search}|${statusFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const handleDownloadPdf = async (report: LabReport) => {
    try {
      setDownloadingId(report.id);
      await downloadLabReportAsset(report);
      showToast('Lab report opened for download');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download lab report PDF'));
    } finally {
      setDownloadingId(null);
    }
  };

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();

    return labReports.filter((r) => {
      const matchSearch =
        !query ||
        r.testName.toLowerCase().includes(query) ||
        r.doctor.toLowerCase().includes(query) ||
        r.id.toLowerCase().includes(query) ||
        r.resultSummary.toLowerCase().includes(query);
      if (!matchSearch) return false;

      if (statusFilter === 'Pending' && r.status !== 'Pending') return false;
      if (statusFilter === 'Completed' && r.status !== 'Completed') return false;

      const collected = new Date(r.collectionDate);
      if (Number.isNaN(collected.getTime())) return dateFilter === 'All Dates';

      if (dateFilter === 'This Month') {
        return collected.getMonth() === now.getMonth() && collected.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        return collected >= threeMonthsAgo;
      }
      if (dateFilter === 'This Year') {
        return collected.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [labReports, search, statusFilter, dateFilter]);

  const hasActiveFilters =
    search.trim() !== '' || statusFilter !== 'All Status' || dateFilter !== 'All Dates';

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  if (isLoading) return <SkeletonList count={3} />;

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Lab Reports"
        subtitle="View your test results"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      <div className={`${patientCard} p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by test, doctor, or ID..."
              aria-label="Search lab reports"
              className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-400 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full sm:w-44">
              <label htmlFor="lab-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="lab-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])}
                className={patientSelect}
                aria-label="Filter by status"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-44">
              <label htmlFor="lab-date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="lab-date-filter"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as (typeof DATE_OPTIONS)[number])}
                className={patientSelect}
                aria-label="Filter by date"
              >
                {DATE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All Status');
                  setDateFilter('All Dates');
                }}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No lab reports"
          message={
            hasActiveFilters
              ? 'No reports match your search or filter.'
              : 'No reports match your filter.'
          }
        />
      ) : (
        <div className={`${patientCard} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <FlaskConical size={16} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">Test Results</p>
                  <p className="text-[11px] text-neutral-500">
                    {filtered.length > 0 ? (
                      <>
                        Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} report
                        {filtered.length === 1 ? '' : 's'}
                      </>
                    ) : (
                      <>
                        Showing 0 of {labReports.length} report
                        {labReports.length === 1 ? '' : 's'}
                      </>
                    )}
                    {' · '}
                    <span className="font-medium text-neutral-600">{statusFilter}</span>
                    {' · '}
                    <span className="font-medium text-neutral-600">{dateFilter}</span>
                  </p>
                </div>
              </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[1000px] text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Sr No
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Report ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Test Name
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Doctor
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Collected
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Report Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Summary
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                 {paginatedData.map((report, index) => {
                   const isPending = report.status === 'Pending';
                   return (
                     <tr
                       key={report.id}
                       className="border-b border-neutral-100 last:border-0 transition-colors hover:bg-neutral-50/80"
                     >
                       <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-600">
                         {(safePage - 1) * pageSize + index + 1}
                       </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[11px] font-mono text-neutral-500">
                        {report.id}
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-sm font-semibold text-neutral-900">
                        <span className="line-clamp-2" title={report.testName}>
                          {report.testName}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-neutral-800">
                        <span className="inline-flex items-center gap-1.5">
                          <Stethoscope size={12} className="text-indigo-500" />
                          {report.doctor}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-700">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900">
                          <Calendar size={12} className="text-neutral-400" />
                          {formatDate(report.collectionDate)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-600">
                        {formatDate(report.reportDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={report.status} />
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-xs text-neutral-600">
                        <span className="line-clamp-2" title={report.resultSummary}>
                          {report.resultSummary}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-neutral-200 bg-white px-2 text-xs"
                            disabled={isPending}
                            onClick={() => setViewReport(report)}
                          >
                            <Eye size={12} /> View
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-neutral-200 bg-white px-2 text-xs"
                            disabled={isPending || downloadingId === report.id}
                            onClick={() => void handleDownloadPdf(report)}
                          >
                            <Download size={12} /> {downloadingId === report.id ? 'Saving...' : 'PDF'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      <Dialog open={!!viewReport} onOpenChange={(open) => !open && setViewReport(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">{viewReport?.testName}</DialogTitle>
          </DialogHeader>
          {viewReport && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={viewReport.status} />
                <span className="text-[11px] font-mono text-neutral-500">{viewReport.id}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Doctor
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{viewReport.doctor}</p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Collection Date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">
                    {formatDate(viewReport.collectionDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Report Date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">
                    {viewReport.reportDate ? formatDate(viewReport.reportDate) : 'Pending'}
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Status
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{viewReport.status}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                  Result Summary
                </p>
                <p className="mt-1 text-sm text-neutral-700">{viewReport.resultSummary}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  disabled={viewReport.status === 'Pending' || downloadingId === viewReport.id}
                  onClick={() => void handleDownloadPdf(viewReport)}
                >
                  <Download size={12} /> Download PDF
                </Button>
                <Button size="sm" onClick={() => setViewReport(null)}>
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
