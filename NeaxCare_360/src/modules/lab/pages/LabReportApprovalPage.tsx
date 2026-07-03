import { useState, useMemo } from 'react';
import { Search, ShieldCheck, XCircle, Printer, Download, Eye, FileText, Check, X, ShieldAlert, FileSignature, Edit } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { useApp } from '@/context/AppContext';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { motion, AnimatePresence } from 'framer-motion';

export function LabReportApprovalPage() {
  const { reports, approveReport, rejectReport, downloadReport, updateReportSummary } = useLab();
  const { currentUser } = useApp();

  // State
  const [activeTab, setActiveTab] = useState<'pending' | 'decided'>('pending');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  // Form State
  const [reviewerName, setReviewerName] = useState(() => {
    if (currentUser) {
      const userKey = `profile_override_${currentUser.email}`;
      try {
        const saved = localStorage.getItem(userKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.displayName) return parsed.displayName;
        }
      } catch {}
      return currentUser.name || 'Dr. Alexander Ross';
    }
    return 'Dr. Alexander Ross';
  });
  const [rejectionRemarks, setRejectionRemarks] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editingReport, setEditingReport] = useState<any>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    try {
      updateReportSummary(editingReport.id, editSummary);
      showToast('Report summary updated successfully.', 'success');
      setShowEditModal(false);
      setEditingReport(null);
      if (selectedReport && selectedReport.id === editingReport.id) {
        setSelectedReport((prev: any) => ({ ...prev, resultSummary: editSummary }));
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to update report summary.', 'error');
    }
  };

  const handleApprove = async () => {
    if (!selectedReport) return;
    try {
      await approveReport(selectedReport.id, reviewerName);
      showToast(`Report ${selectedReport.id} successfully approved by ${reviewerName}.`, 'success');
      setShowReviewModal(false);
      setSelectedReport(null);
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Failed to approve report.';
      showToast(msg, 'error');
    }
  };

  const handleReject = async () => {
    if (!selectedReport || !rejectionRemarks) {
      showToast('Rejection remarks are required.', 'error');
      return;
    }
    try {
      await rejectReport(selectedReport.id, reviewerName, rejectionRemarks);
      showToast(`Report ${selectedReport.id} rejected.`, 'success');
      setShowRejectModal(false);
      setShowReviewModal(false);
      setSelectedReport(null);
      setRejectionRemarks('');
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Failed to reject report.';
      showToast(msg, 'error');
    }
  };

  const handlePrint = (report: any) => {
    setSelectedReport(report);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handleDownload = async (report: any) => {
    try {
      showToast(`Downloading report ${report.id}...`, 'success');
      await downloadReport(report.id);
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || 'Failed to download report.';
      showToast(msg, 'error');
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const matchSearch =
        r.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.testName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.doctorName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        activeTab === 'pending'
          ? r.status === 'Pending Approval'
          : r.status === 'Approved' || r.status === 'Rejected' || r.status === 'Draft';

      return matchSearch && matchStatus;
    });
  }, [reports, searchQuery, activeTab]);

  return (
    <div className="space-y-6 text-slate-100">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Report Generation & Approval</h1>
        <p className="text-slate-400 text-sm mt-0.5">Review diagnostic results, execute clinician verification flows, and generate printable PDF reports.</p>
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Navigation Tabs and Search */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="flex gap-2 bg-white/5 border border-white/10 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'pending'
                  ? 'bg-cyan-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Awaiting Approval ({reports.filter(r => r.status === 'Pending Approval').length})
            </button>
            <button
              onClick={() => setActiveTab('decided')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'decided'
                  ? 'bg-cyan-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Approved / History ({reports.filter(r => r.status !== 'Pending Approval').length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-slate-400"
              placeholder="Search by report ID, patient, test..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Reports Table */}
        <div className="overflow-hidden">
          <AISmartTable
            title=""
            columns={[
              { key: 'id', label: 'Report ID' },
              { key: 'patientName', label: 'Patient Name' },
              { key: 'testName', label: 'Test Name' },
              { key: 'generatedDate', label: 'Generated Date' },
              { key: 'doctorName', label: 'Referred Doctor' },
              {
                key: 'status',
                label: 'Status',
                render: (row) => (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-semibold ${
                    row.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
                    row.status === 'Rejected' ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' :
                    'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                  }`}>
                    {row.status}
                  </span>
                )
              },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <div className="flex gap-2">
                    {row.status === 'Pending Approval' ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedReport(row);
                            setReviewerName(row.doctorName || 'Dr. Alexander Ross');
                            setShowReviewModal(true);
                          }}
                          className="bg-cyan-500 hover:bg-cyan-600 text-white text-[9px] h-6 px-2.5 font-bold"
                        >
                          <FileSignature size={10} className="mr-1" />
                          Verify
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setEditingReport(row);
                            setEditSummary(row.resultSummary);
                            setShowEditModal(true);
                          }}
                          className="bg-amber-500 hover:bg-amber-600 text-white text-[9px] h-6 px-2.5 font-bold"
                        >
                          <Edit size={10} className="mr-1" />
                          Edit
                        </Button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setSelectedReport(row);
                            setShowReviewModal(true);
                          }}
                          className="p-1 hover:bg-white/10 rounded-lg text-slate-300"
                          title="View Details"
                        >
                          <Eye size={12} />
                        </button>
                        <button
                          onClick={() => handlePrint(row)}
                          className="p-1 hover:bg-white/10 rounded-lg text-cyan-400"
                          title="Print Report"
                        >
                          <Printer size={12} />
                        </button>
                        <button
                          onClick={() => handleDownload(row)}
                          className="p-1 hover:bg-white/10 rounded-lg text-emerald-400"
                          title="Download File"
                        >
                          <Download size={12} />
                        </button>
                      </>
                    )}
                  </div>
                )
              }
            ]}
            data={filteredReports}
          />
        </div>
      </GlassCard>

      {/* Review & Approve Modal */}
      <AnimatePresence>
        {showReviewModal && selectedReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-[#0b0f19] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/5 flex justify-between items-center">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <FileText className="text-cyan-400" size={16} />
                  Clinical Report Review
                </span>
                <button onClick={() => setShowReviewModal(false)} className="text-slate-400 hover:text-white">
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
                {/* Clinical Header */}
                <div className="p-3 bg-white/5 border border-white/5 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] text-cyan-400 font-extrabold uppercase">REPORT ID: {selectedReport.id}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                      selectedReport.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-500' :
                      selectedReport.status === 'Rejected' ? 'bg-rose-500/10 text-rose-500' :
                      'bg-amber-500/10 text-amber-500'
                    }`}>
                      {selectedReport.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300">
                    <div><span className="font-bold text-slate-400">Patient:</span> {selectedReport.patientName} ({selectedReport.patientAge} Y / {selectedReport.patientGender})</div>
                    <div><span className="font-bold text-slate-400">Contact:</span> {selectedReport.patientContact || '—'}</div>
                    <div><span className="font-bold text-slate-400">Referred Doctor:</span> {selectedReport.doctorName}</div>
                    <div><span className="font-bold text-slate-400">Diagnostic:</span> {selectedReport.testName}</div>
                  </div>
                </div>

                {/* Test Results Detail */}
                <div className="space-y-1">
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Diagnostic Result Summary</label>
                  <div className="p-3 bg-white/5 border border-white/10 rounded-xl font-mono text-[11px] text-white whitespace-pre-wrap leading-relaxed">
                    {selectedReport.resultSummary}
                  </div>
                </div>

                {/* Signee/Reviewer selection has been removed per requirements */}

                {/* History timeline */}
                {selectedReport.approvalHistory && (
                  <div className="space-y-2 pt-2">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Verification History / Audit Log</p>
                    <div className="space-y-2">
                      {selectedReport.approvalHistory.map((h: any, idx: number) => (
                        <div key={idx} className="flex gap-2.5 items-start pl-2 border-l-2 border-slate-700">
                          <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 mt-1 shrink-0" />
                          <div>
                            <p className="text-slate-300 font-semibold">{h.status} by {h.actionBy}</p>
                            <p className="text-[9px] text-slate-500">{h.actionDate}</p>
                            {h.remarks && <p className="text-[9px] text-amber-300 italic mt-0.5">Remarks: {h.remarks}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 border-t border-white/5 bg-white/5 flex justify-between gap-2 text-xs">
                <div>
                  <Button variant="outline" size="sm" onClick={() => setShowReviewModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                    Close
                  </Button>
                </div>
                
                <div className="flex gap-2">
                  {selectedReport.status === 'Pending Approval' ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingReport(selectedReport);
                          setEditSummary(selectedReport.resultSummary);
                          setShowEditModal(true);
                        }}
                        className="text-amber-400 border-amber-500/20 hover:bg-amber-500/5 font-bold"
                      >
                        <Edit size={14} className="mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowRejectModal(true)}
                        className="text-rose-400 border-rose-500/20 hover:bg-rose-500/5 font-bold"
                      >
                        <XCircle size={14} className="mr-1" />
                        Reject Report
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleApprove}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <ShieldCheck size={14} className="mr-1" />
                        Approve
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handlePrint(selectedReport)}
                        className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold"
                      >
                        <Printer size={14} className="mr-1" />
                        Print Report
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleDownload(selectedReport)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        <Download size={14} className="mr-1" />
                        Download File
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reject Report Remarks Modal */}
      <AnimatePresence>
        {showRejectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm bg-[#0b0f19] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex gap-2.5 items-start text-xs">
                <div className="p-2 bg-rose-500/10 text-rose-500 rounded-lg shrink-0">
                  <ShieldAlert size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white">Reject Report {selectedReport.id}?</h4>
                  <p className="text-slate-400 mt-1">Please specify the reasons for rejecting this diagnostic output (e.g. invalid values, artifacts, mismatch).</p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-semibold text-slate-400">Reason for Rejection *</label>
                <textarea
                  className="w-full min-h-[70px] rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  placeholder="Enter rejection comments..."
                  value={rejectionRemarks}
                  onChange={(e) => setRejectionRemarks(e.target.value)}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 text-xs">
                <Button variant="outline" size="sm" onClick={() => setShowRejectModal(false)} className="text-slate-300 border-white/10 hover:bg-white/5">
                  Cancel
                </Button>
                <Button size="sm" onClick={handleReject} className="bg-rose-600 hover:bg-rose-700 text-white font-bold">
                  Reject
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Report Summary Modal */}
      <AnimatePresence>
        {showEditModal && editingReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-[#0b0f19] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex gap-2.5 items-start text-xs">
                <div className="p-2 bg-amber-500/10 text-amber-500 rounded-lg shrink-0">
                  <Edit size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-white">Edit Diagnostic Summary</h4>
                  <p className="text-slate-400 mt-1">Modify the results for Report {editingReport.id}.</p>
                </div>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="space-y-1 text-xs">
                  <label className="text-[9px] font-semibold text-slate-400">Result Summary *</label>
                  <textarea
                    className="w-full min-h-[120px] rounded-lg bg-white/5 border border-white/10 p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="Enter diagnostic summary..."
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 text-xs">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingReport(null);
                    }}
                    className="text-slate-300 border-white/10 hover:bg-white/5"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                    Save Changes
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
