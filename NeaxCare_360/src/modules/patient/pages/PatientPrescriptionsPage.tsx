import { useState, useMemo } from 'react';
import {
  Eye,
  Download,
  Printer,
  Pill,
  Stethoscope,
  Calendar,
  Search,
  Building2,
} from 'lucide-react';
import type { Prescription } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadPrescriptionAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import { PatientPageHeader, EmptyState, SkeletonList } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function DoseMark({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold ${
        active
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
          : 'bg-neutral-50 text-neutral-300 border border-neutral-100'
      }`}
    >
      {active ? '✓' : '—'}
    </span>
  );
}

export function PatientPrescriptionsPage() {
  const { prescriptions, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewRx, setViewRx] = useState<Prescription | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const filterKey = `${search}|${departmentFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const handleDownloadPdf = async (rx: Prescription) => {
    try {
      setDownloadingId(rx.id);
      await downloadPrescriptionAsset(rx);
      showToast('Prescription PDF downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download prescription PDF'));
    } finally {
      setDownloadingId(null);
    }
  };

  const departments = useMemo(() => {
    const unique = Array.from(new Set(prescriptions.map((p) => p.department))).sort();
    return ['All Departments', ...unique];
  }, [prescriptions]);

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();

    return prescriptions.filter((rx) => {
      const medicineMatch = rx.medicines.some(
        (m) =>
          m.medicine.toLowerCase().includes(query) ||
          m.dosage.toLowerCase().includes(query)
      );
      const matchSearch =
        !query ||
        rx.id.toLowerCase().includes(query) ||
        rx.doctor.toLowerCase().includes(query) ||
        rx.department.toLowerCase().includes(query) ||
        medicineMatch;
      if (!matchSearch) return false;

      if (departmentFilter !== 'All Departments' && rx.department !== departmentFilter) {
        return false;
      }

      const rxDate = new Date(rx.date);
      if (Number.isNaN(rxDate.getTime())) return dateFilter === 'All Dates';

      if (dateFilter === 'This Month') {
        return rxDate.getMonth() === now.getMonth() && rxDate.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        return rxDate >= threeMonthsAgo;
      }
      if (dateFilter === 'This Year') {
        return rxDate.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [prescriptions, search, departmentFilter, dateFilter]);

  const hasActiveFilters =
    search.trim() !== '' ||
    departmentFilter !== 'All Departments' ||
    dateFilter !== 'All Dates';

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const handlePrint = () => {
    window.print();
    showToast('Print dialog opened');
  };

  if (isLoading) return <SkeletonList count={3} />;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Prescriptions & Medications"
        subtitle="Active regimens, dosage instructions & downloadable clinical prescriptions"
        badge="Medication Management"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      <div className={`${patientCard} p-4 sm:p-5 border-slate-200/80 shadow-xs`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor, medicine, or Rx ID..."
              aria-label="Search prescriptions"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-9 pr-3 text-xs sm:text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full sm:w-48">
              <label htmlFor="rx-department-filter" className="sr-only">
                Filter by department
              </label>
              <select
                id="rx-department-filter"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className={patientSelect}
                aria-label="Filter by department"
              >
                {departments.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-44">
              <label htmlFor="rx-date-filter" className="sr-only">
                Filter by date
              </label>
              <select
                id="rx-date-filter"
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
                  setDepartmentFilter('All Departments');
                  setDateFilter('All Dates');
                }}
                className="whitespace-nowrap text-xs font-bold text-indigo-600 hover:text-indigo-700"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No prescriptions found"
          message={
            hasActiveFilters
              ? 'No prescriptions match your current search or filter criteria.'
              : 'You have no prescriptions on record.'
          }
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
                <Pill size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Medication History</p>
                <p className="text-[11px] text-slate-400">
                  {filtered.length > 0 ? (
                    <>
                      Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} prescription
                      {filtered.length === 1 ? '' : 's'}
                    </>
                  ) : (
                    <>
                      Showing 0 of {prescriptions.length} prescription
                      {prescriptions.length === 1 ? '' : 's'}
                    </>
                  )}
                  {' · '}
                  <span className="font-semibold text-slate-600">{departmentFilter}</span>
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    #
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Rx ID
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Doctor
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Department
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Medicines Prescribed
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                 {paginatedData.map((rx, index) => (
                   <tr
                     key={rx.id}
                     className="transition-colors hover:bg-slate-50/70"
                   >
                     <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                       {(safePage - 1) * pageSize + index + 1}
                     </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono text-slate-500 font-bold">
                      #{rx.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <Calendar size={12} className="text-slate-400" />
                        {formatDate(rx.date)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={13} className="text-indigo-600" />
                        {rx.doctor}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-indigo-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 size={12} className="text-slate-400" />
                        {rx.department}
                      </span>
                    </td>
                    <td className="max-w-[280px] px-4 py-3.5 text-xs text-slate-600">
                      <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md inline-block mb-1">
                        {rx.medicines.length} medicine{rx.medicines.length === 1 ? '' : 's'}
                      </span>
                      <span className="block line-clamp-1 text-slate-500 font-medium" title={rx.medicines.map((m) => m.medicine).join(', ')}>
                        {rx.medicines.map((m) => m.medicine).join(', ')}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                          onClick={() => setViewRx(rx)}
                        >
                          <Eye size={12} className="mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 px-2.5 text-xs rounded-lg font-semibold"
                          disabled={downloadingId === rx.id || !rx.numericId}
                          onClick={() => void handleDownloadPdf(rx)}
                        >
                          <Download size={12} className="mr-1" /> {downloadingId === rx.id ? 'Saving...' : 'PDF'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700 hidden sm:inline-flex"
                          onClick={handlePrint}
                        >
                          <Printer size={12} className="mr-1" /> Print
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

       <Dialog open={!!viewRx} onOpenChange={(open) => !open && setViewRx(null)}>
        <DialogContent className={`${patientDialogContent} max-w-2xl border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">
              {viewRx?.id} — Prescription
            </DialogTitle>
          </DialogHeader>
          {viewRx && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Doctor
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{viewRx.doctor}</p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Department
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">{viewRx.department}</p>
                </div>
                <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-neutral-900">
                    {formatDate(viewRx.date)}
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-neutral-200">
                <div className={patientTableWrap}>
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-neutral-50">
                        <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          Medicine
                        </th>
                        <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          Dosage
                        </th>
                        <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          M
                        </th>
                        <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          A
                        </th>
                        <th className="px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          N
                        </th>
                        <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                          Duration
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewRx.medicines.map((med, i) => (
                        <tr key={`${med.medicine}-${i}`} className="border-b border-neutral-100 last:border-0">
                          <td className="px-3 py-2.5 font-semibold text-neutral-900">{med.medicine}</td>
                          <td className="px-3 py-2.5 text-neutral-600">{med.dosage}</td>
                          <td className="px-3 py-2.5 text-center">
                            <DoseMark active={med.morning} />
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <DoseMark active={med.afternoon} />
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <DoseMark active={med.night} />
                          </td>
                          <td className="px-3 py-2.5 text-neutral-600">{med.duration}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  disabled={downloadingId === viewRx.id || !viewRx.numericId}
                  onClick={() => void handleDownloadPdf(viewRx)}
                >
                  <Download size={12} /> PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  onClick={handlePrint}
                >
                  <Printer size={12} /> Print
                </Button>
                <Button size="sm" onClick={() => setViewRx(null)}>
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
