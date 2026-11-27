import { useState, useMemo } from 'react';
import { Eye, Download, FlaskConical, Stethoscope, Calendar, Search, Clock, FileCheck } from 'lucide-react';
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

  const stats = useMemo(() => {
    const total = labReports.length;
    const completed = labReports.filter((r) => r.status === 'Completed').length;
    const pending = total - completed;
    return { total, completed, pending };
  }, [labReports]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  if (isLoading) return <SkeletonList count={3} />;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Diagnostic & Lab Reports"
        subtitle="Pathology test findings, specimen analysis & authenticated lab reports"
        badge="Clinical Diagnostics"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      {/* Summary Chips */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Orders</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.total}</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Diagnostic panels requested</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
            <FlaskConical size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Completed Reports</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.completed}</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Ready for review & download</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <FileCheck size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Processing / Pending</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{stats.pending}</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Sample collected / awaiting verification</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
        </div>
      </div>

      <div className={`${patientCard} p-4 sm:p-5 border-slate-200/80 shadow-xs`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by test, doctor, or report ID..."
              aria-label="Search lab reports"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-9 pr-3 text-xs sm:text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No lab reports found"
          message={
            hasActiveFilters
              ? 'No test results match your current search or filter criteria.'
              : 'You have no diagnostic tests recorded.'
          }
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-100">
                <FlaskConical size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Diagnostic Findings</p>
                <p className="text-[11px] text-slate-400">
                  {filtered.length > 0 ? (
                    <>
                      Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} report
                      {filtered.length === 1 ? '' : 's'}
                    </>
                  ) : (
                    <>Showing 0 of {labReports.length} reports</>
                  )}
                  {' · '}
                  <span className="font-semibold text-slate-600">{statusFilter}</span>
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[1000px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    #
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Report ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Diagnostic Test
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Ordering Physician
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Collection Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Report Released
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Clinical Summary
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {paginatedData.map((report, index) => {
                   const isPending = report.status === 'Pending';
                   return (
                     <tr
                       key={report.id}
                       className="transition-colors hover:bg-slate-50/70"
                     >
                       <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                         {(safePage - 1) * pageSize + index + 1}
                       </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">
                        #{report.id}
                      </td>
                      <td className="max-w-[220px] px-4 py-3.5 text-sm font-bold text-slate-900">
                        <span className="line-clamp-2" title={report.testName}>
                          {report.testName}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-800">
                        <span className="inline-flex items-center gap-1.5">
                          <Stethoscope size={13} className="text-indigo-600" />
                          {report.doctor}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                          <Calendar size={12} className="text-slate-400" />
                          {formatDate(report.collectionDate)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 font-medium">
                        {formatDate(report.reportDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={report.status} />
                      </td>
                      <td className="max-w-[220px] px-4 py-3.5 text-xs text-slate-600">
                        <span className="line-clamp-2 font-medium" title={report.resultSummary}>
                          {report.resultSummary}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                            disabled={isPending}
                            onClick={() => setViewReport(report)}
                          >
                            <Eye size={12} className="mr-1" /> View
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800 px-2.5 text-xs rounded-lg font-semibold"
                            disabled={isPending || downloadingId === report.id}
                            onClick={() => void handleDownloadPdf(report)}
                          >
                            <Download size={12} className="mr-1" /> {downloadingId === report.id ? 'Saving...' : 'PDF'}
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
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>{viewReport?.testName}</span>
              {viewReport && <StatusBadge status={viewReport.status} />}
            </DialogTitle>
          </DialogHeader>
          {viewReport && (
            <div className="space-y-4 text-xs sm:text-sm mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p><strong>Report ID:</strong> #{viewReport.id}</p>
                <p><strong>Ordering Physician:</strong> {viewReport.doctor}</p>
                <p><strong>Sample Collected:</strong> {formatDate(viewReport.collectionDate)}</p>
                <p><strong>Report Generated:</strong> {formatDate(viewReport.reportDate)}</p>
                <p><strong>Result Summary:</strong> {viewReport.resultSummary}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={viewReport.status === 'Pending' || downloadingId === viewReport.id}
                  onClick={() => void handleDownloadPdf(viewReport)}
                >
                  <Download size={12} className="mr-1" /> Download PDF
                </Button>
                <Button size="sm" onClick={() => setViewReport(null)} className="rounded-xl">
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
