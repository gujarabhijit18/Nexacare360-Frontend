import { useState, useMemo, useEffect } from 'react';
import { Eye, Download, ClipboardCheck, Calendar, Stethoscope, Search } from 'lucide-react';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, EmptyState, SkeletonList, StatusBadge } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const STATUS_OPTIONS = ['All Status', 'Discharged', 'Under Treatment'] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

interface DischargeSummary {
  id: string;
  admissionDate: string;
  dischargeDate: string | null;
  doctor: string;
  department: string;
  diagnosis: string;
  treatment: string;
  stayDays: number;
  status: 'Discharged' | 'Under Treatment';
  followUp: string;
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PatientDischargeSummaryPage() {
  const { records, patient, selectedHospital, isLoading, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All Status');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewItem, setViewItem] = useState<DischargeSummary | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, dateFilter]);

  const summaries: DischargeSummary[] = useMemo(() => {
    return records.map((r, i) => {
      const admit = new Date(r.visitDate);
      const stay = 1 + (i % 4);
      const discharged = i % 4 !== 3;
      const disDate = discharged ? new Date(admit) : null;
      if (disDate) disDate.setDate(admit.getDate() + stay);
      return {
        id: `DIS-${r.id.replace('REC-', '')}${String(200 + i)}`,
        admissionDate: r.visitDate,
        dischargeDate: disDate ? disDate.toISOString().slice(0, 10) : null,
        doctor: r.doctor,
        department: i % 2 === 0 ? 'General Medicine' : 'Internal Medicine',
        diagnosis: r.diagnosis,
        treatment: r.treatment,
        stayDays: stay,
        status: (discharged ? 'Discharged' : 'Under Treatment') as DischargeSummary['status'],
        followUp: `Review after ${7 + (i % 3) * 7} days with ${r.doctor}. ${r.prescription}`,
      };
    }).sort((a, b) => b.admissionDate.localeCompare(a.admissionDate));
  }, [records]);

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
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Discharge Summary"
        subtitle={`${patient.fullName} (${patient.uhid}) · ${selectedHospital?.name ?? 'Your Hospital'} — admission & discharge history`}
        action={<RefreshButton />}
      />

      <div className={`${patientCard} p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by summary ID, doctor, or diagnosis..."
              aria-label="Search discharge summaries"
              className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-400 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])} className={patientSelect} aria-label="Filter by status">
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as (typeof DATE_OPTIONS)[number])} className={patientSelect} aria-label="Filter by date">
              {DATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button type="button" onClick={() => { setSearch(''); setStatusFilter('All Status'); setDateFilter('All Dates'); }} className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap">
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No discharge summaries"
          message={hasActiveFilters ? 'No summaries match your search or filter.' : 'No discharge summaries for this patient yet.'}
        />
      ) : (
        <div className={`${patientCard} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <ClipboardCheck size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-900">Admission History</p>
                <p className="text-[11px] text-neutral-500">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} summar{filtered.length === 1 ? 'y' : 'ies'}
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[1000px] text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Sr No</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Summary ID</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Admission</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Discharge</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Doctor</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Diagnosis</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Stay</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-neutral-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((s, index) => (
                  <tr key={s.id} className="border-b border-neutral-100 last:border-0 transition-colors hover:bg-neutral-50/80">
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-600">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] font-mono text-neutral-500">{s.id}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-700">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Calendar size={12} className="text-neutral-400" />
                        {formatDate(s.admissionDate)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-600">{formatDate(s.dischargeDate)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-neutral-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={12} className="text-indigo-500" />
                        {s.doctor}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-4 py-3 text-xs font-medium text-neutral-800">
                      <span className="line-clamp-2" title={s.diagnosis}>{s.diagnosis}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-700">{s.stayDays} day{s.stayDays === 1 ? '' : 's'}</td>
                    <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={s.status === 'Discharged' ? 'Completed' : 'Pending'} /></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" className="h-8 border-neutral-200 bg-white px-2 text-xs" onClick={() => setViewItem(s)}>
                          <Eye size={12} /> View
                        </Button>
                        <Button variant="outline" size="sm" className="h-8 border-neutral-200 bg-white px-2 text-xs" onClick={() => showToast('Summary downloaded (demo)')}>
                          <Download size={12} /> Download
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

      <Dialog open={!!viewItem} onOpenChange={(open) => !open && setViewItem(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">{viewItem?.id} — Discharge Summary</DialogTitle>
          </DialogHeader>
          {viewItem && (
            <div className="space-y-4">
              <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-sm">
                <p className="font-semibold text-neutral-900">{patient.fullName} · {patient.uhid}</p>
                <p className="text-xs text-neutral-500">{selectedHospital?.name} · {viewItem.department}</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['Admission Date', formatDate(viewItem.admissionDate)],
                  ['Discharge Date', formatDate(viewItem.dischargeDate)],
                  ['Doctor', viewItem.doctor],
                  ['Length of Stay', `${viewItem.stayDays} day${viewItem.stayDays === 1 ? '' : 's'}`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">{k}</p>
                    <p className="mt-1 text-sm font-semibold text-neutral-900">{v}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Diagnosis</p>
                  <p className="mt-1 font-medium text-neutral-900">{viewItem.diagnosis}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Treatment Given</p>
                  <p className="mt-1 text-neutral-700">{viewItem.treatment}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">Follow-up Plan</p>
                  <p className="mt-1 text-neutral-700">{viewItem.followUp}</p>
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => { showToast('Summary downloaded (demo)'); setViewItem(null); }}>
                  <Download size={12} /> Download
                </Button>
                <Button size="sm" onClick={() => setViewItem(null)}>Close</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
