import { useState, useMemo } from 'react';
import { Eye, Download, FolderOpen, Calendar, Search, FileText, FileCheck, Shield, HardDrive } from 'lucide-react';
import type { PatientPortalDocument } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  downloadPatientDocumentAsset,
  extractAssetErrorMessage,
  viewPatientDocumentAsset,
} from '../services/patientPortalApi';
import { PatientPageHeader, EmptyState, SkeletonList } from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { patientCard, patientSelect, patientTableWrap, patientDialogContent } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const CATEGORY_OPTIONS = [
  'All Categories',
  'ID Proof',
  'Insurance',
  'Prescription',
  'Lab Report',
  'Consent',
  'Medical Document',
  'Other',
] as const;
const DATE_OPTIONS = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'] as const;

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PatientDocumentsPage() {
  const { patient, documents, isLoading, isRefreshing, refreshPortalData, showToast } = usePatientPortal();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<(typeof CATEGORY_OPTIONS)[number]>('All Categories');
  const [dateFilter, setDateFilter] = useState<(typeof DATE_OPTIONS)[number]>('All Dates');
  const [viewDoc, setViewDoc] = useState<PatientPortalDocument | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const filterKey = `${search}|${categoryFilter}|${dateFilter}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [pageSize, setPageSize] = useState(10);

  const handleDownload = async (doc: PatientPortalDocument) => {
    try {
      setBusyDocId(doc.id);
      await downloadPatientDocumentAsset(patient.numericId, doc);
      showToast('Document downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download document'));
    } finally {
      setBusyDocId(null);
    }
  };

  const handlePreviewFile = async (doc: PatientPortalDocument) => {
    try {
      setBusyDocId(doc.id);
      await viewPatientDocumentAsset(patient.numericId, doc);
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to open document preview'));
    } finally {
      setBusyDocId(null);
    }
  };

  const filtered = useMemo(() => {
    const now = new Date();
    const query = search.trim().toLowerCase();
    return documents.filter((d) => {
      const matchSearch =
        !query ||
        d.name.toLowerCase().includes(query) ||
        d.id.toLowerCase().includes(query) ||
        d.uploadedBy.toLowerCase().includes(query);
      if (!matchSearch) return false;
      if (categoryFilter !== 'All Categories' && d.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      const dt = new Date(d.date);
      if (Number.isNaN(dt.getTime())) return dateFilter === 'All Dates';
      if (dateFilter === 'This Month') {
        return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
      }
      if (dateFilter === 'Last 3 Months') {
        const ago = new Date(now);
        ago.setMonth(now.getMonth() - 3);
        return dt >= ago;
      }
      if (dateFilter === 'This Year') {
        return dt.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [documents, search, categoryFilter, dateFilter]);

  const hasActiveFilters = search.trim() !== '' || categoryFilter !== 'All Categories' || dateFilter !== 'All Dates';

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
        title="Patient Documents & Records"
        subtitle={`${patient.fullName} (${patient.uhid}) — verified clinical files, insurance cards & identity documents`}
        badge="Document Repository"
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      {/* Summary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Documents</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{documents.length}</p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Files in your health vault</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
            <FolderOpen size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Clinical Files</p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {documents.filter((d) => d.category !== 'ID Proof' && d.category !== 'Insurance').length}
            </p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Prescriptions, labs & summaries</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <FileCheck size={20} />
          </div>
        </div>

        <div className={`${patientCard} p-4 sm:p-5 flex items-center justify-between`}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Identity & Coverage</p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {documents.filter((d) => d.category === 'ID Proof' || d.category === 'Insurance').length}
            </p>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Insurance & ID documentation</p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-violet-50 text-violet-600 border border-violet-100 flex items-center justify-center shrink-0">
            <Shield size={20} />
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
              placeholder="Search by document name, ID, or uploader..."
              aria-label="Search documents"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-9 pr-3 text-xs sm:text-sm text-slate-900 shadow-none placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as (typeof CATEGORY_OPTIONS)[number])}
              className={patientSelect}
              aria-label="Filter by category"
            >
              {CATEGORY_OPTIONS.map((opt) => (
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
                onClick={() => { setSearch(''); setCategoryFilter('All Categories'); setDateFilter('All Dates'); }}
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
          title="No documents found"
          message={hasActiveFilters ? 'No documents match your search or filter.' : 'No documents uploaded for this patient yet.'}
        />
      ) : (
        <div className={`${patientCard} overflow-hidden border-slate-200/80 shadow-xs`}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100">
                <FolderOpen size={16} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Uploaded Documents</p>
                <p className="text-[11px] text-slate-400">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} document{filtered.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">#</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">ID</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Document Name</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Upload Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">File Size</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedData.map((doc, index) => (
                  <tr key={doc.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-400">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[11px] font-mono font-bold text-slate-500">#{doc.id}</td>
                    <td className="max-w-[280px] px-4 py-3.5 text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <FileText size={14} className="text-indigo-600 shrink-0" />
                        <span className="line-clamp-2" title={doc.name}>{doc.name}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {doc.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <Calendar size={12} className="text-slate-400" />
                        {formatDate(doc.date)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 font-medium">{doc.size}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs rounded-lg text-slate-700"
                          onClick={() => setViewDoc(doc)}
                        >
                          <Eye size={12} className="mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 px-2.5 text-xs rounded-lg font-semibold"
                          disabled={busyDocId === doc.id}
                          onClick={() => void handleDownload(doc)}
                        >
                          <Download size={12} className="mr-1" /> {busyDocId === doc.id ? 'Saving...' : 'Download'}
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

      {/* Document View Modal */}
      <Dialog open={!!viewDoc} onOpenChange={(open) => !open && setViewDoc(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-slate-200 bg-white text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="text-indigo-600" size={18} />
              {viewDoc?.name}
            </DialogTitle>
          </DialogHeader>
          {viewDoc && (
            <div className="space-y-4 text-xs sm:text-sm mt-2">
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                <p><strong>Document ID:</strong> #{viewDoc.id}</p>
                <p><strong>Category:</strong> {viewDoc.category}</p>
                <p><strong>Upload Date:</strong> {formatDate(viewDoc.date)}</p>
                <p><strong>File Size:</strong> {viewDoc.size}</p>
                <p><strong>Uploaded By:</strong> {viewDoc.uploadedBy}</p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  disabled={busyDocId === viewDoc.id}
                  onClick={() => void handlePreviewFile(viewDoc)}
                >
                  <Eye size={12} className="mr-1" /> Preview
                </Button>
                <Button
                  size="sm"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
                  disabled={busyDocId === viewDoc.id}
                  onClick={() => void handleDownload(viewDoc)}
                >
                  <Download size={12} className="mr-1" /> Download File
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
