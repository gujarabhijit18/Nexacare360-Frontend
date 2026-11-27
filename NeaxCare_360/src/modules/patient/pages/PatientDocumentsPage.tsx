import { useState, useMemo } from 'react';
import { Eye, Download, FolderOpen, Calendar, Search, FileText } from 'lucide-react';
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
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="Documents"
        subtitle={`${patient.fullName} (${patient.uhid}) — uploaded clinical & identity files`}
        action={<RefreshButton onRefresh={refreshPortalData} isRefreshing={isRefreshing} />}
      />

      <div className={`${patientCard} p-4`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by document name, ID, or uploader..."
              aria-label="Search documents"
              className="w-full rounded-xl border border-neutral-200 bg-white py-2.5 pl-9 pr-3 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-400 focus:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as (typeof CATEGORY_OPTIONS)[number])} className={patientSelect} aria-label="Filter by category">
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as (typeof DATE_OPTIONS)[number])} className={patientSelect} aria-label="Filter by date">
              {DATE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button type="button" onClick={() => { setSearch(''); setCategoryFilter('All Categories'); setDateFilter('All Dates'); }} className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 whitespace-nowrap">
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
        <div className={`${patientCard} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FolderOpen size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-900">My Files</p>
                <p className="text-[11px] text-neutral-500">
                  Showing {Math.min((safePage - 1) * pageSize + 1, filtered.length)}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} document{filtered.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          </div>

          <div className={patientTableWrap}>
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50">
                  <th className="w-14 px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Sr No</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Document ID</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Name</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Category</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Date</th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-neutral-500">Size</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wide text-neutral-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((doc, index) => (
                  <tr key={doc.id} className="border-b border-neutral-100 last:border-0 transition-colors hover:bg-neutral-50/80">
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-neutral-600">
                      {(safePage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] font-mono text-neutral-500">{doc.id}</td>
                    <td className="max-w-[260px] px-4 py-3 text-sm font-semibold text-neutral-900">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText size={12} className="text-indigo-500 shrink-0" />
                        <span className="line-clamp-2" title={doc.name}>{doc.name}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wide bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {doc.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-700">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900">
                        <Calendar size={12} className="text-neutral-400" />
                        {formatDate(doc.date)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-600">{doc.size}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" className="h-8 border-neutral-200 bg-white px-2 text-xs" onClick={() => setViewDoc(doc)}>
                          <Eye size={12} /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 border-neutral-200 bg-white px-2 text-xs"
                          disabled={busyDocId === doc.id}
                          onClick={() => void handleDownload(doc)}
                        >
                          <Download size={12} /> {busyDocId === doc.id ? 'Saving...' : 'Download'}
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

      <Dialog open={!!viewDoc} onOpenChange={(open) => !open && setViewDoc(null)}>
        <DialogContent className={`${patientDialogContent} max-w-lg border-neutral-200 bg-white text-neutral-900`}>
          <DialogHeader>
            <DialogTitle className="text-neutral-900">{viewDoc?.name}</DialogTitle>
          </DialogHeader>
          {viewDoc && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['Document ID', viewDoc.id],
                  ['Category', viewDoc.category],
                  ['Date', formatDate(viewDoc.date)],
                  ['Size', viewDoc.size],
                  ['Uploaded By', viewDoc.uploadedBy],
                  ['Patient', `${patient.fullName} (${patient.uhid})`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">{k}</p>
                    <p className="mt-1 text-sm font-semibold text-neutral-900">{v}</p>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  disabled={busyDocId === viewDoc.id}
                  onClick={() => void handlePreviewFile(viewDoc)}
                >
                  <Eye size={12} /> Preview File
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-neutral-200 bg-white"
                  disabled={busyDocId === viewDoc.id}
                  onClick={() => void handleDownload(viewDoc)}
                >
                  <Download size={12} /> Download
                </Button>
                <Button size="sm" onClick={() => setViewDoc(null)}>Close</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
