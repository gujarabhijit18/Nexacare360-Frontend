import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, ShieldCheck, XCircle, Printer, Download, FileText,
  ShieldAlert, FileSignature, Edit, Clock, User, FlaskConical, Loader2,
  CheckCircle2, Inbox, Hash,
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { KpiCard } from '@/components/cards/KpiCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { useApp } from '@/context/AppContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { hasApiAccessToken } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import type { Report } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


// ── Local types ──────────────────────────────────────────────────────────────
type TabFilter = 'pending' | 'decided';

// ── Helpers ──────────────────────────────────────────────────────────────────
function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function statusBadge(status: Report['status']): string {
  switch (status) {
    case 'Approved':        return 'bg-emerald-500/10 text-emerald-600 border-emerald-400/40';
    case 'Rejected':        return 'bg-rose-500/10 text-rose-600 border-rose-400/40';
    case 'Pending Approval': return 'bg-amber-500/10 text-amber-600 border-amber-400/40';
    default:                return 'bg-neutral-500/10 text-neutral-500 border-neutral-400/30';
  }
}

// ── ReportCard sub-component ──────────────────────────────────────────────────
interface ReportCardProps {
  report: Report;
  onReview: (report: Report) => void;
  onPrint: (report: Report) => void;
  onDownload: (report: Report) => void;
}

function ReportCard({ report, onReview, onPrint, onDownload }: ReportCardProps) {
  const isPending = report.status === 'Pending Approval' || report.status === 'Draft';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="flex items-center justify-between gap-3 p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0">
          <FileSignature size={18} className="text-cyan-400" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold text-white truncate">{report.patientName}</p>
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase border ${statusBadge(report.status)}`}>
              {report.status}
            </span>
          </div>
          <p className="text-xs text-neutral-400 truncate mt-0.5">{report.testName} · {report.doctorName}</p>
          <div className="flex items-center gap-3 mt-1 text-[10px] text-neutral-500">
            <span className="flex items-center gap-1"><Hash size={10} />{report.reportNumber || report.id}</span>
            <span className="flex items-center gap-1"><Clock size={10} />{report.generatedDate}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isPending ? (
          <button
            onClick={() => onReview(report)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-bold transition-colors cursor-pointer"
          >
            <ShieldCheck size={12} /> Review
          </button>
        ) : (
          <>
            <button
              onClick={() => onReview(report)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-neutral-400 hover:text-white transition-colors cursor-pointer"
              title="View details"
            >
              <User size={14} />
            </button>
            <button
              onClick={() => onPrint(report)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-cyan-400 transition-colors cursor-pointer"
              title="Print"
            >
              <Printer size={14} />
            </button>
            <button
              onClick={() => onDownload(report)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-400 transition-colors cursor-pointer"
              title="Download"
            >
              <Download size={14} />
            </button>
          </>
        )}
      </div>
    </motion.div>
  );
}

export function LabReportApprovalPage() {
  const { reports, approveReport, rejectReport, downloadReport, updateReportSummary, getLabReport, refreshOrders } = useLab();
  const { currentUser } = useApp();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<TabFilter>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [reviewerName, setReviewerName] = useState(() => {
    if (currentUser) {
      const userKey = `profile_override_${currentUser.email}`;
      try {
        const saved = localStorage.getItem(userKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.displayName) return parsed.displayName;
        }
      } catch { /* ignore */ }
      return currentUser.name || 'Lab Reviewer';
    }
    return 'Lab Reviewer';
  });
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [rejectionRemarks, setRejectionRemarks] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editingReport, setEditingReport] = useState<Report | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!hasApiAccessToken()) return;
    setRefreshing(true);
    try {
      await refreshOrders();
    } catch (err) {
      console.error('Failed to refresh lab reports:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const stats = useMemo(() => ({
    pending: reports.filter(r => r.status === 'Pending Approval' || r.status === 'Draft').length,
    approved: reports.filter(r => r.status === 'Approved').length,
    rejected: reports.filter(r => r.status === 'Rejected').length,
    total: reports.length,
  }), [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        r.id.toLowerCase().includes(q) ||
        (r.reportNumber || '').toLowerCase().includes(q) ||
        r.patientName.toLowerCase().includes(q) ||
        r.testName.toLowerCase().includes(q) ||
        r.doctorName.toLowerCase().includes(q);

      const matchStatus =
        activeTab === 'pending'
          ? r.status === 'Pending Approval' || r.status === 'Draft'
          : r.status === 'Approved' || r.status === 'Rejected';

      return matchSearch && matchStatus;
    });
  }, [reports, searchQuery, activeTab]);

  const handleOpenReview = async (report: Report) => {
    setSelectedReport(report);
    setApprovalRemarks('');
    setShowReviewModal(true);

    if (hasApiAccessToken() && report.dbId) {
      setDetailLoading(true);
      try {
        const details = await getLabReport(report.id);
        if (details) setSelectedReport(details);
      } catch (err) {
        console.error('Failed to fetch report details:', err);
      } finally {
        setDetailLoading(false);
      }
    }
  };

  const handleApprove = async () => {
    if (!selectedReport) return;
    setActionLoading(true);
    try {
      const summary = approvalRemarks
        ? `${selectedReport.resultSummary}\n\nReviewer Notes: ${approvalRemarks}`
        : selectedReport.resultSummary;

      const updated = await approveReport(selectedReport.id, reviewerName, summary);
      toast.success(`Report ${selectedReport.reportNumber || selectedReport.id} approved successfully.`);
      setShowReviewModal(false);
      setSelectedReport(updated);
      await handleRefresh();
    } catch (err: unknown) {
      showApiError(err, 'Failed to approve report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReport || !rejectionRemarks.trim()) {
      toast.error('Rejection remarks are required.');
      return;
    }
    setActionLoading(true);
    try {
      await rejectReport(selectedReport.id, reviewerName, rejectionRemarks);
      toast.success(`Report ${selectedReport.reportNumber || selectedReport.id} rejected.`);
      setShowRejectModal(false);
      setShowReviewModal(false);
      setSelectedReport(null);
      setRejectionRemarks('');
      await handleRefresh();
    } catch (err: unknown) {
      showApiError(err, 'Failed to reject report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    try {
      updateReportSummary(editingReport.id, editSummary);
      toast.success('Report summary updated.');
      setShowEditModal(false);
      setEditingReport(null);
      if (selectedReport?.id === editingReport.id) {
        setSelectedReport(prev => prev ? { ...prev, resultSummary: editSummary } : null);
      }
    } catch (err: unknown) {
      showApiError(err, 'Failed to update report summary.');
    }
  };

  const handlePrint = (report: Report) => {
    setSelectedReport(report);
    setTimeout(() => window.print(), 500);
  };

  const handleDownload = async (report: Report) => {
    try {
      toast.success(`Downloading ${report.reportNumber || report.id}...`);
      await downloadReport(report.id);
    } catch (err: unknown) {
      showApiError(err, 'Failed to download report.');
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-100" fullWidth padding="none" noOverflow>
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Report Generation & Approval</h1>
          <p className="text-neutral-400 text-sm mt-0.5">Review diagnostic results, execute clinician verification flows, and generate printable PDF reports.</p>
        </div>
        <RefreshButton onRefresh={handleRefresh} loading={refreshing} className="!border-white/10 !bg-white/[0.03] hover:!bg-white/[0.06] !text-neutral-300" />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Pending Approval" value={stats.pending} icon={Clock} color="amber" change="Awaiting review" />
        <KpiCard title="Approved" value={stats.approved} icon={CheckCircle2} color="emerald" change="Validated reports" />
        <KpiCard title="Rejected" value={stats.rejected} icon={XCircle} color="rose" change="Sent back for revision" />
        <KpiCard title="Total Reports" value={stats.total} icon={FileText} color="blue" change="All reports" />
      </div>

      {/* Main content */}
      <GlassCard className="border border-white/10 p-5 space-y-4" hover={false}>
        {/* Tabs + Search */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-3 border-b border-white/5">
          <div className="flex gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/5">
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${activeTab === 'pending' ? 'bg-amber-600 text-white' : 'text-neutral-400 hover:text-white'
                }`}
            >
              Pending ({stats.pending})
            </button>
            <button
              onClick={() => setActiveTab('decided')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${activeTab === 'decided' ? 'bg-cyan-600 text-white' : 'text-neutral-400 hover:text-white'
                }`}
            >
              History ({stats.approved + stats.rejected})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
            <Input
              className="pl-9 bg-white/[0.03] border-white/10 text-white text-xs placeholder:text-neutral-500"
              placeholder="Search report, patient, test..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Report list */}
        {refreshing ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={28} className="text-neutral-600 animate-spin" />
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-3">
              <Inbox size={28} className="text-neutral-600" />
            </div>
            <p className="text-sm text-neutral-400">
              {activeTab === 'pending' ? 'No reports awaiting approval' : 'No approved or rejected reports yet'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[calc(100vh-420px)] overflow-y-auto pr-1">
            <AnimatePresence mode="popLayout">
              {filteredReports.map((report) => (
                <ReportCard
                  key={report.dbId ?? report.id}
                  report={report}
                  onReview={handleOpenReview}
                  onPrint={handlePrint}
                  onDownload={handleDownload}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </GlassCard>

      {/* Review Sheet */}
      <Sheet open={showReviewModal && !!selectedReport} onOpenChange={(val) => { if (!val) setShowReviewModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm">
              <FileText className="text-cyan-400" size={16} />
              Report Review
              {selectedReport && (
                <span className={`ml-2 text-[10px] px-2 py-0.5 rounded-full font-bold border ${statusBadge(selectedReport.status)}`}>
                  {selectedReport.status}
                </span>
              )}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            {detailLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={24} className="text-neutral-500 animate-spin" />
              </div>
            ) : selectedReport && (
              <div className="space-y-5">
                {/* Report meta */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Report Number', value: selectedReport.reportNumber || selectedReport.id },
                    { label: 'Order ID', value: selectedReport.orderId },
                    { label: 'Test Order', value: selectedReport.testOrderId ? `#${selectedReport.testOrderId}` : '—' },
                    { label: 'Generated', value: formatDateTime(selectedReport.createdAt || selectedReport.generatedDate) },
                  ].map((field) => (
                    <div key={field.label} className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">{field.label}</p>
                      <p className="text-xs font-semibold text-neutral-900 mt-1">{field.value}</p>
                    </div>
                  ))}
                </div>

                {/* Patient */}
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
                    <User size={11} /> Patient Information
                  </p>
                  <p className="text-sm font-bold text-neutral-900">{selectedReport.patientName}</p>
                  <p className="text-xs text-neutral-600">
                    {selectedReport.patientAge} Y / {selectedReport.patientGender}
                    {selectedReport.patientContact && ` · ${selectedReport.patientContact}`}
                  </p>
                  <p className="text-xs text-neutral-600 flex items-center gap-1">
                    <FlaskConical size={11} /> {selectedReport.testName}
                  </p>
                  <p className="text-xs text-neutral-500">Referred by: {selectedReport.doctorName}</p>
                </div>

                {/* Summary */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Diagnostic Summary</p>
                  <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-mono text-[11px] text-neutral-800 whitespace-pre-wrap leading-relaxed min-h-[80px]">
                    {selectedReport.resultSummary || 'No summary provided.'}
                  </div>
                </div>

                {/* Existing remarks from API */}
                {selectedReport.remarks && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Remarks</p>
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      {selectedReport.remarks}
                    </div>
                  </div>
                )}

                {/* Approval info (if already decided) */}
                {selectedReport.status === 'Approved' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-emerald-800">Approved</p>
                      <p className="text-[10px] text-emerald-700">
                        By {selectedReport.approvedBy || 'Reviewer'} · {formatDateTime(selectedReport.approvedAt || selectedReport.approvalDate)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Approval remarks input (pending only) */}
                {selectedReport.status === 'Pending Approval' && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      Reviewer Notes (optional)
                    </label>
                    <textarea
                      className="w-full min-h-[60px] rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      placeholder="Add approval notes..."
                      value={approvalRemarks}
                      onChange={(e) => setApprovalRemarks(e.target.value)}
                    />
                  </div>
                )}

                {/* Audit history */}
                {selectedReport.approvalHistory && selectedReport.approvalHistory.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Audit Trail</p>
                    <div className="space-y-2">
                      {selectedReport.approvalHistory.map((h, idx) => (
                        <div key={idx} className="flex gap-2.5 items-start pl-2 border-l-2 border-neutral-200">
                          <div className="h-1.5 w-1.5 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-neutral-800">{h.status} — {h.actionBy}</p>
                            <p className="text-[10px] text-neutral-500">{h.actionDate}</p>
                            {h.remarks && <p className="text-[10px] text-amber-700 italic mt-0.5">{h.remarks}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </SheetBody>

          {selectedReport && (
            <div className="flex justify-between gap-2 px-6 py-4 shrink-0 bg-neutral-50 border-t border-neutral-200">
              <Button variant="outline" size="sm" onClick={() => setShowReviewModal(false)} className="text-neutral-700">
                Close
              </Button>

              <div className="flex gap-2">
                {selectedReport.status === 'Pending Approval' ? (
                  <>
                    <Button
                      variant="outline" size="sm"
                      onClick={() => { setEditingReport(selectedReport); setEditSummary(selectedReport.resultSummary); setShowEditModal(true); }}
                      className="text-amber-600 border-amber-200 hover:bg-amber-50 font-bold"
                    >
                      <Edit size={13} className="mr-1" /> Edit
                    </Button>
                    <Button
                      variant="outline" size="sm"
                      onClick={() => setShowRejectModal(true)}
                      disabled={actionLoading}
                      className="text-rose-600 border-rose-200 hover:bg-rose-50 font-bold"
                    >
                      <XCircle size={13} className="mr-1" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleApprove}
                      disabled={actionLoading}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold min-w-[100px]"
                    >
                      {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <><ShieldCheck size={13} className="mr-1" /> Approve</>}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" onClick={() => handlePrint(selectedReport)} className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold">
                      <Printer size={13} className="mr-1" /> Print
                    </Button>
                    <Button size="sm" onClick={() => handleDownload(selectedReport)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                      <Download size={13} className="mr-1" /> Download
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Reject Sheet */}
      <Sheet open={showRejectModal} onOpenChange={(val) => { if (!val) setShowRejectModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-sm text-rose-600">
              <ShieldAlert size={16} /> Reject Report
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedReport && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <p className="text-sm font-bold text-rose-900">
                    Reject {selectedReport.reportNumber || selectedReport.id}?
                  </p>
                  <p className="text-xs text-rose-700 mt-1">
                    Patient: {selectedReport.patientName} · {selectedReport.testName}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Reason for Rejection *
                  </label>
                  <textarea
                    className="w-full min-h-[90px] rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    placeholder="Specify why this report is being rejected..."
                    value={rejectionRemarks}
                    onChange={(e) => setRejectionRemarks(e.target.value)}
                    required
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowRejectModal(false)} disabled={actionLoading}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleReject} disabled={actionLoading || !rejectionRemarks.trim()} className="bg-rose-600 hover:bg-rose-700 text-white font-bold min-w-[90px]">
                    {actionLoading ? <Loader2 size={14} className="animate-spin" /> : 'Reject'}
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Edit Summary Sheet */}
      <Sheet open={showEditModal && !!editingReport} onOpenChange={(val) => { if (!val) { setShowEditModal(false); setEditingReport(null); } }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="text-sm">Edit Diagnostic Summary</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {editingReport && (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <textarea
                  className="w-full min-h-[140px] rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs text-neutral-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  required
                />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => { setShowEditModal(false); setEditingReport(null); }}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                    Save Changes
                  </Button>
                </div>
              </form>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}