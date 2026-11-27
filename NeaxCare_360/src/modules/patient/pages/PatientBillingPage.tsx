import { useState, useMemo } from 'react';
import { Eye, Download, Receipt, Calendar, Stethoscope, Search, IndianRupee, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import type { PatientPortalBill } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, EmptyState, SkeletonList, StatusBadge } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const STATUS_OPTIONS = ['All Status', 'Paid', 'Pending', 'Partially Paid'] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatINR(n: number): string {
  return `₹${n.toLocaleString('en-IN')}`;
}

export function PatientBillingPage() {
  const { bills, patient, selectedHospital, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All Status');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewBill, setViewBill] = useState<PatientPortalBill | null>(null);
  const filterKey = `${search}|${statusFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();
    return bills.filter((b) => {
      const matchSearch =
        !query ||
        b.id.toLowerCase().includes(query) ||
        b.doctor.toLowerCase().includes(query) ||
        b.department.toLowerCase().includes(query) ||
        b.description.toLowerCase().includes(query);
      if (!matchSearch) return false;
      if (statusFilter !== 'All Status' && b.status !== statusFilter) return false;
      const d = new Date(b.date);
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
  }, [bills, search, statusFilter, dateFilter]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'All Status' || dateFilter !== 'All Dates';

  const totals = useMemo(() => {
    const billed = bills.reduce((s, b) => s + b.amount, 0);
    const paid = bills.reduce((s, b) => s + b.paid, 0);
    return { billed, paid, due: billed - paid };
  }, [bills]);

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
        title="Billing & Invoices"
        subtitle={`${patient.fullName} (${patient.uhid}) · ${selectedHospital?.name ?? 'Registered Hospital'} — receipts & payment statuses`}
        badge="Finance & Invoices"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: 'Total Invoiced',
            value: formatINR(totals.billed),
            hint: `${bills.length} total invoices`,
            cls: 'bg-indigo-50 text-indigo-600 border-indigo-100',
            icon: Receipt,
          },
          {
            label: 'Total Paid',
            value: formatINR(totals.paid),
            hint: 'Settled payments',
            cls: 'bg-emerald-50 text-emerald-600 border-emerald-100',
            icon: CheckCircle2,
          },
          {
            label: 'Outstanding Due',
            value: formatINR(totals.due),
            hint: totals.due > 0 ? 'Pending payment' : 'Zero balance',
            cls: totals.due > 0 ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-slate-50 text-slate-600 border-slate-100',
            icon: AlertCircle,
          },
        ].map((s) => (
          <div key={s.label} className={`${patientCard} p-5 flex items-center justify-between`}>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className="mt-1 text-2xl font-black text-slate-900 tracking-tight">{s.value}</p>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">{s.hint}</p>
            </div>
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl border shrink-0 shadow-xs ${s.cls}`}>
              <s.icon size={20} />
            </div>
          </div>
        ))}
      </div>

      <div className={`${patientCard} p-4 sm:p-5 border-slate-200/80 shadow-xs`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by bill ID, doctor, or department..."
              aria-label="Search bills"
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
          title="No bills found"
          message={hasActiveFilters ? 'No invoices match your current search or filter.' : 'No billing records found for this patient.'}
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100">
                <Receipt size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Patient Invoices</p>
                <p className="text-[11px] text-slate-400">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} invoice{filtered.length === 1 ? '' : 's'}
                  {' · '}<span className="font-semibold text-slate-600">{statusFilter}</span>
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">#</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill ID</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Attending Doctor</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Description</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Billed</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedData.map((bill, index) => (
                  <tr key={bill.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">#{bill.id}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <Calendar size={12} className="text-slate-400" />
                        {formatDate(bill.date)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Stethoscope size={13} className="text-indigo-600" />
                        {bill.doctor}
                      </span>
                    </td>
                    <td className="max-w-[240px] px-4 py-3.5 text-xs text-slate-600 font-medium">
                      <span className="line-clamp-2" title={bill.description}>{bill.description}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm font-black text-slate-900">{formatINR(bill.amount)}</td>
                    <td className="whitespace-nowrap px-4 py-3.5"><StatusBadge status={bill.status} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                          onClick={() => setViewBill(bill)}
                        >
                          <Eye size={12} className="mr-1" /> View Details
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

      {/* Bill View Modal */}
      <Dialog open={!!viewBill} onOpenChange={(open) => !open && setViewBill(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>Invoice #{viewBill?.id}</span>
              {viewBill && <StatusBadge status={viewBill.status} />}
            </DialogTitle>
          </DialogHeader>
          {viewBill && (
            <div className="space-y-4 text-xs sm:text-sm mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-medium">Date</span>
                  <span className="font-bold text-slate-900">{formatDate(viewBill.date)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-medium">Attending Doctor</span>
                  <span className="font-bold text-slate-900">{viewBill.doctor}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-medium">Department</span>
                  <span className="font-semibold text-indigo-600">{viewBill.department}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-medium">Description</span>
                  <span className="font-medium text-slate-800">{viewBill.description}</span>
                </div>
                <div className="my-1 border-t border-slate-200" />
                <div className="flex justify-between items-center text-sm font-bold">
                  <span className="text-slate-600">Total Billed</span>
                  <span className="font-black text-slate-900">{formatINR(viewBill.amount)}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-bold text-emerald-600">
                  <span>Amount Paid</span>
                  <span>{formatINR(viewBill.paid)}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-bold text-rose-600">
                  <span>Outstanding Balance</span>
                  <span>{formatINR(viewBill.amount - viewBill.paid)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <Button size="sm" onClick={() => setViewBill(null)} className="rounded-xl">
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
