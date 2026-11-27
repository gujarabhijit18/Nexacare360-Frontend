import { useState, useMemo } from 'react';
import { Eye, Download, ClipboardCheck, Calendar, Stethoscope, Search, Clock, Bed, Building2 } from 'lucide-react';
import type { PatientDischargeItem } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  downloadDischargeGatePassAsset,
  extractAssetErrorMessage,
} from '../services/patientPortalApi';
import { PatientPageHeader, EmptyState, SkeletonList, StatusBadge } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const STATUS_OPTIONS = ['All Status', 'Discharged', 'Under Treatment'] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

function formatDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PatientDischargeSummaryPage() {
  const { discharges: summaries, patient, selectedHospital, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All Status');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewItem, setViewItem] = useState<PatientDischargeItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const filterKey = `${search}|${statusFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const handleDownloadSummary = async (item: PatientDischargeItem) => {
    try {
      setDownloadingId(item.id);
      await downloadDischargeGatePassAsset(item);
      showToast('Discharge summary downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Gate pass PDF is not available yet for this record'));
    } finally {
      setDownloadingId(null);
    }
  };

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();
    return summaries.filter((s) => {
      const matchSearch =
        !query ||
        s.id.toLowerCase().includes(query) ||
        s.doctor.toLowerCase().includes(query) ||
        s.diagnosis.toLowerCase().includes(query) ||
        s.department.toLowerCase().includes(query);
      if (!matchSearch) return false;
      if (statusFilter !== 'All Status' && s.status !== statusFilter) return false;
      const d = new Date(s.admissionDate);
      if (Number.isNaN(d.getTime())) return dateFilter === 'All Dates';
      if (dateFilter === 'This Month') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const ago = new Date(now);
        ago.setMonth(now.getMonth() - 3);
        return d >= ago;
      }
      if (dateFilter === 'This Year') {
        return d.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [summaries, search, statusFilter, dateFilter]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'All Status' || dateFilter !== 'All Dates';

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
        title="Discharge Summaries & Gate Passes"
        subtitle={`${patient.fullName} (${patient.uhid}) · ${selectedHospital?.name ?? 'Registered Hospital'} — hospital admission & clearance history`}
        badge="Inpatient Care"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      {/* Summary chips */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Admissions</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{summaries.length}</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Recorded inpatient stays</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shrink-0">
            <ClipboardCheck size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Discharged</p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {summaries.filter((s) => s.status === 'Discharged').length}
            </p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Gate passes cleared</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <Building2 size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Active / Under Treatment</p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {summaries.filter((s) => s.status === 'Under Treatment').length}
            </p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Currently admitted</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <Bed size={20} />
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
              placeholder="Search by summary ID, doctor, or diagnosis..."
              aria-label="Search discharge summaries"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-9 pr-3 text-xs sm:text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])}
              className={patientSelect}
              aria-label="Filter by status"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as (typeof DATE_OPTIONS)[number])}
              className={patientSelect}
              aria-label="Filter by date"
            >
              {DATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => { setSearch(''); setStatusFilter('All Status'); setDateFilter('All Dates'); }}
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
          title="No discharge summaries found"
          message={hasActiveFilters ? 'No summaries match your search or filter.' : 'No discharge summaries on record for this patient.'}
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
                <ClipboardCheck size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Hospital Admission History</p>
                <p className="text-[11px] text-slate-400">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} summar{filtered.length === 1 ? 'y' : 'ies'}
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[1000px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">#</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Summary ID</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Admission Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Discharge Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Attending Physician</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Diagnosis</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Duration</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedData.map((s, index) => (
                  <tr key={s.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">#{s.id}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <Calendar size={12} className="text-slate-400" />
                        {formatDate(s.admissionDate)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 font-medium">{formatDate(s.dischargeDate)}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={13} className="text-teal-600" />
                        {s.doctor}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-4 py-3.5 text-xs font-semibold text-slate-900">
                      <span className="line-clamp-2" title={s.diagnosis}>{s.diagnosis}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-bold text-slate-700">
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md">
                        {s.stayDays} day{s.stayDays === 1 ? '' : 's'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <StatusBadge status={s.status === 'Discharged' ? 'Completed' : 'Pending'} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                          onClick={() => setViewItem(s)}
                        >
                          <Eye size={12} className="mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-teal-800 px-2.5 text-xs rounded-lg font-semibold"
                          disabled={downloadingId === s.id || !s.numericId}
                          onClick={() => void handleDownloadSummary(s)}
                        >
                          <Download size={12} className="mr-1" /> {downloadingId === s.id ? 'Saving...' : 'Gate Pass'}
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
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          />
        </div>
      )}

      {/* Summary View Modal */}
      <Dialog open={!!viewItem} onOpenChange={(open) => !open && setViewItem(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>Discharge Summary #{viewItem?.id}</span>
              {viewItem && <StatusBadge status={viewItem.status === 'Discharged' ? 'Completed' : 'Pending'} />}
            </DialogTitle>
          </DialogHeader>
          {viewItem && (
            <div className="space-y-4 text-xs sm:text-sm mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p><strong>Admission Date:</strong> {formatDate(viewItem.admissionDate)}</p>
                <p><strong>Discharge Date:</strong> {formatDate(viewItem.dischargeDate)}</p>
                <p><strong>Stay Duration:</strong> {viewItem.stayDays} days</p>
                <p><strong>Attending Physician:</strong> {viewItem.doctor}</p>
                <p><strong>Department:</strong> {viewItem.department}</p>
                <p><strong>Final Diagnosis:</strong> {viewItem.diagnosis}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={downloadingId === viewItem.id || !viewItem.numericId}
                  onClick={() => void handleDownloadSummary(viewItem)}
                >
                  <Download size={12} className="mr-1" /> Download Gate Pass PDF
                </Button>
                <Button size="sm" onClick={() => setViewItem(null)} className="rounded-xl">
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
