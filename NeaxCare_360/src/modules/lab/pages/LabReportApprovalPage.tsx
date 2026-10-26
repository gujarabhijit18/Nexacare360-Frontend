import React, { useState, useMemo } from 'react';
import { 
  Search, ShieldCheck, XCircle, Printer, Download, FileText, 
  FileSignature, Loader2, RefreshCcw, Trash2, FilePlus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { 
  hasApiAccessToken, listLabReportsApi, getLabReportByIdApi, 
  approveLabReportApi, rejectLabReportApi, verifyLabReportTechnicianApi, 
  verifyLabReportDoctorApi, deleteLabReportApi, downloadLabReportFileApi, 
  LabReport, getLabDashboardApi, LabDashboardData
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { useApiQuery, TableLoadingSkeleton, EmptyDataState, QueryErrorState } from '@/shared/performance';
import { Pagination } from '@/components/ui/Pagination';

type TabFilter = 'pending' | 'decided';

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'N/A';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getStatusBadgeClass(status?: string): string {
  if (!status) return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
  const s = status.toLowerCase();
  if (s.includes('approved') || s.includes('completed')) {
    return 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20';
  }
  if (s.includes('rejected')) {
    return 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20';
  }
  if (s.includes('pending') || s.includes('verify')) {
    return 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20';
  }
  if (s.includes('draft')) {
    return 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
}

export function LabReportApprovalPage() {
  const { toast } = useToast();
  // const { user } = useApp(); // user removed if not needed
  
  const [activeTab, setActiveTab] = useState<TabFilter>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Pagination
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  
  // Modals state
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showVerifyTechModal, setShowVerifyTechModal] = useState(false);
  const [showVerifyDoctorModal, setShowVerifyDoctorModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);

  const [selectedReport, setSelectedReport] = useState<LabReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [remarks, setRemarks] = useState('');

  // Fetch Reports
  const { data: reportsResponse, isLoading, isError, refetch, isFetching } = useApiQuery({
    queryKey: ['lab-reports-approval', page, limit, activeTab],
    queryFn: () => listLabReportsApi({ 
      page, 
      size: limit, 
      status: activeTab === 'pending' ? 'Pending Approval' : 'Decided' 
    }),
    cachePolicy: 'dynamic',
    enabled: hasApiAccessToken()
  });

  const { data: dashboardResponse, refetch: refetchDashboard } = useApiQuery({
    queryKey: ['lab-dashboard-approval'],
    queryFn: () => getLabDashboardApi(),
    enabled: hasApiAccessToken()
  });
  
  const dashboardData = (dashboardResponse?.data || dashboardResponse || {}) as Partial<LabDashboardData> & Record<string, any>;

  // Handle Tab Change
  const handleTabChange = (tab: TabFilter) => {
    setActiveTab(tab);
    setPage(1);
  };

  const { reports, totalItems, totalPages } = useMemo(() => {
    const rawReports = (reportsResponse as { data?: { items?: LabReport[], total?: number, pages?: number } })?.data ?? reportsResponse;
    const items = Array.isArray(rawReports) ? rawReports : (rawReports?.items || []);
    const total = rawReports?.total || items.length;
    const pages = rawReports?.pages || Math.ceil(total / limit) || 1;
    return { reports: items as LabReport[], totalItems: total, totalPages: pages };
  }, [reportsResponse, limit]);

  const filteredReports = useMemo(() => {
    if (!searchQuery) return reports;
    const q = searchQuery.toLowerCase();
    return reports.filter(r => 
      r.patient_name?.toLowerCase().includes(q) ||
      r.test_name?.toLowerCase().includes(q) ||
      r.report_number?.toLowerCase().includes(q) ||
      r.id?.toString().includes(q)
    );
  }, [reports, searchQuery]);

  const handleRefresh = async () => {
    await Promise.all([refetch(), refetchDashboard()]);
  };

  const loadReportDetails = async (report: LabReport) => {
    setSelectedReport(report);
    setShowReviewModal(true);
    setDetailLoading(true);
    try {
      const res = await getLabReportByIdApi(report.id);
      setSelectedReport((res as { data?: LabReport })?.data || report);
    } catch {
      toast.error('Failed to load full report details.');
    } finally {
      setDetailLoading(false);
    }
  };

  // Action Handlers
  const handleApprove = async () => {
    if (!selectedReport) return;
    setActionLoading(true);
    try {
      await approveLabReportApi(selectedReport.id, { approved: true, summary: selectedReport.summary, remarks });
      toast.success(`Report ${selectedReport.report_number || selectedReport.id} approved successfully.`);
      setShowApproveModal(false);
      setShowReviewModal(false);
      handleRefresh();
    } catch (err: unknown) {
      showApiError(err, 'Failed to approve report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReport || !remarks.trim()) return;
    setActionLoading(true);
    try {
      await rejectLabReportApi(selectedReport.id, { remarks });
      toast.success(`Report ${selectedReport.report_number || selectedReport.id} rejected.`);
      setShowRejectModal(false);
      setShowReviewModal(false);
      handleRefresh();
    } catch (err: unknown) {
      showApiError(err, 'Failed to reject report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyTech = async () => {
    if (!selectedReport || !remarks.trim()) return;
    setActionLoading(true);
    try {
      await verifyLabReportTechnicianApi(selectedReport.id, { technician_remarks: remarks });
      toast.success('Technician verification completed.');
      setShowVerifyTechModal(false);
      loadReportDetails(selectedReport);
      handleRefresh();
    } catch (err) {
      showApiError(err, 'Failed to verify technician.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyDoctor = async () => {
    if (!selectedReport || !remarks.trim()) return;
    setActionLoading(true);
    try {
      await verifyLabReportDoctorApi(selectedReport.id, { doctor_remarks: remarks });
      toast.success('Doctor verification completed.');
      setShowVerifyDoctorModal(false);
      loadReportDetails(selectedReport);
      handleRefresh();
    } catch (err) {
      showApiError(err, 'Failed to verify doctor.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedReport) return;
    setActionLoading(true);
    try {
      await deleteLabReportApi(selectedReport.id);
      toast.success('Report deleted successfully.');
      setShowDeleteModal(false);
      setShowReviewModal(false);
      handleRefresh();
    } catch (err) {
      showApiError(err, 'Failed to delete report.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrint = (report: LabReport) => {
    setSelectedReport(report);
    setTimeout(() => window.print(), 500);
  };

  const handleDownload = async (report: LabReport) => {
    try {
      toast.success(`Downloading ${report.report_number || report.id}...`);
      const { blob, filename } = await downloadLabReportFileApi(report.id) as { blob: Blob; filename: string };
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || `LabReport_${report.report_number || report.id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: unknown) {
      showApiError(err, 'Failed to download report.');
    }
  };

  const openActionModal = (modalSetter: (val: boolean) => void, report?: LabReport) => {
    if (report && report.id !== selectedReport?.id) {
      setSelectedReport(report);
    }
    setRemarks('');
    modalSetter(true);
  };

  if (isError) return <QueryErrorState error={new Error('Failed to load lab reports')} onRetry={handleRefresh} />;

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-900 dark:text-white" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title="Lab Reports"
          subtitle="Manage, verify and approve laboratory reports."
        />
        <div className="flex gap-2">
          <Button 
            onClick={handleRefresh} 
            disabled={isFetching} 
            variant="outline" 
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 shadow-sm cursor-pointer"
          >
            <RefreshCcw size={16} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button 
            className="bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm font-bold cursor-pointer" 
            onClick={() => toast.info('Create Report workflow not fully configured yet.')}
          >
            <FilePlus size={16} className="mr-2" /> Create Report
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px] transition-colors">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Pending Review</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboardData?.reports_pending_approval || 0}</h3>
            <ShieldCheck size={20} className="text-amber-500 dark:text-amber-400 mb-1" />
          </div>
        </div>
        <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px] transition-colors">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Approved</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboardData?.approved_reports || 0}</h3>
            <FileSignature size={20} className="text-emerald-500 dark:text-emerald-400 mb-1" />
          </div>
        </div>
        <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px] transition-colors">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Rejected</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboardData?.rejected_reports || 0}</h3>
            <XCircle size={20} className="text-rose-500 dark:text-rose-400 mb-1" />
          </div>
        </div>
        <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px] transition-colors">
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">Total Reports</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{dashboardData?.total_reports || 0}</h3>
            <FileText size={20} className="text-cyan-600 dark:text-cyan-400 mb-1" />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0b0f19] rounded-xl border border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col transition-colors">
        {/* Controls */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 border-b border-neutral-200 dark:border-white/10 p-4 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg shadow-sm h-9 focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
              placeholder="Search reports in page..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex bg-neutral-100 dark:bg-slate-800/80 p-1 rounded-lg border border-neutral-200 dark:border-white/10 self-start md:self-auto">
            <button
              onClick={() => handleTabChange('pending')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                activeTab === 'pending'
                  ? 'bg-cyan-600 dark:bg-cyan-500 text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              Pending Approval
            </button>
            <button
              onClick={() => handleTabChange('decided')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
                activeTab === 'decided'
                  ? 'bg-cyan-600 dark:bg-cyan-500 text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
              }`}
            >
              Decided
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="min-h-[400px]">
          {isLoading ? (
            <div className="p-5"><TableLoadingSkeleton rows={5} columns={6} /></div>
          ) : filteredReports.length === 0 ? (
            <EmptyDataState
              icon={<FileSignature className="h-8 w-8 text-neutral-400 dark:text-neutral-500" />}
              title="No Reports Found"
              description={searchQuery ? "Try adjusting your search terms." : "There are currently no reports in this category."}
            />
          ) : (
            <div className="overflow-x-auto min-w-0 table-scroll-safe">
              <table className="w-full min-w-[720px] table-auto text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-white/10 text-left text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-slate-900/80">
                    <th className="px-6 py-4">Sr. No</th>
                    <th className="px-6 py-4">Report #</th>
                    <th className="px-6 py-4">Patient Name</th>
                    <th className="px-6 py-4">Test Name</th>
                    <th className="px-6 py-4">Generated At</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-white/5">
                  {filteredReports.map((row: LabReport, i: number) => (
                    <tr key={row.id || i} className="hover:bg-neutral-50/70 dark:hover:bg-slate-800/40 transition-colors bg-white dark:bg-[#0b0f19]">
                      <td className="px-6 py-4 text-neutral-500 dark:text-neutral-400 font-medium">{(page - 1) * limit + i + 1}</td>
                      <td className="px-6 py-4 text-cyan-600 dark:text-cyan-400 font-mono font-medium">{row.report_number || row.id}</td>
                      <td className="px-6 py-4 text-neutral-900 dark:text-white font-bold">{row.patient_name || 'Not available'}</td>
                      <td className="px-6 py-4 text-neutral-700 dark:text-neutral-300 font-medium">{row.test_name || 'Not available'}</td>
                      <td className="px-6 py-4 text-neutral-500 dark:text-neutral-400">{formatDateTime(row.generated_at)}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getStatusBadgeClass(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 text-neutral-400 dark:text-neutral-500">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => loadReportDetails(row)}
                            className="bg-cyan-600 hover:bg-cyan-700 border-none text-white text-[10px] h-7 px-3 font-bold rounded-md shadow-sm cursor-pointer"
                          >
                            <ShieldCheck size={12} className="mr-1.5" /> View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openActionModal(setShowDeleteModal, row)}
                            className="border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[10px] h-7 px-2.5 font-bold rounded-md shadow-sm cursor-pointer"
                            aria-label="Delete"
                          >
                            <Trash2 size={12} className="mr-1" /> Delete
                          </Button>
                          <button onClick={() => handlePrint(row)} className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer" title="Print">
                            <Printer size={15} />
                          </button>
                          <button onClick={() => handleDownload(row)} className="hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors cursor-pointer" title="Download">
                            <Download size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        
        {/* Pagination Footer */}
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={limit}
          onPageChange={setPage}
        />
      </div>

      {/* Review Drawer */}
      <Sheet open={showReviewModal} onOpenChange={(val) => { if (!val) setShowReviewModal(false); }}>
        <SheetContent className="w-full sm:max-w-[500px] border-l border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="px-6 py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/60">
            <SheetTitle className="flex items-center gap-2 text-neutral-900 dark:text-white font-bold text-sm">
              <FileSignature size={18} className="text-cyan-600 dark:text-cyan-400" />
              Report Details
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-6 flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white">
            {detailLoading ? (
              <div className="flex flex-col items-center justify-center h-40 gap-3 text-cyan-600 dark:text-cyan-400">
                <Loader2 size={24} className="animate-spin" />
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Loading report details...</span>
              </div>
            ) : selectedReport && (
              <div className="space-y-6 printable-area text-neutral-700 dark:text-neutral-300">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-bold text-neutral-900 dark:text-white">{selectedReport.patient_name || 'Not available'}</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{selectedReport.test_name || 'Not available'}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-1 rounded-md font-bold uppercase ${getStatusBadgeClass(selectedReport.status)}`}>
                    {selectedReport.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-xs">
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
                    <p className="text-neutral-900 dark:text-white font-bold mt-0.5">{selectedReport.report_number || selectedReport.id}</p>
                  </div>
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 font-medium">Test Order ID</p>
                    <p className="text-neutral-900 dark:text-white font-bold mt-0.5">{selectedReport.test_order_id || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 font-medium">Generated At</p>
                    <p className="text-neutral-900 dark:text-white font-bold mt-0.5">{formatDateTime(selectedReport.generated_at)}</p>
                  </div>
                  <div>
                    <p className="text-neutral-500 dark:text-neutral-400 font-medium">Created At</p>
                    <p className="text-neutral-900 dark:text-white font-bold mt-0.5">{formatDateTime(selectedReport.created_at)}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Diagnostic Summary</p>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed">
                    {selectedReport.summary || 'No diagnostic summary available.'}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Remarks</p>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed">
                    {selectedReport.remarks || 'No remarks provided.'}
                  </div>
                </div>

                {/* Workflow Timeline */}
                <div className="space-y-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Workflow Timeline</p>
                  
                  <div className="relative border-l-2 border-neutral-200 dark:border-slate-800 ml-3 space-y-6">
                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white dark:border-[#0b0f19] ${selectedReport.generated_at ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-slate-700'}`}></div>
                      <p className="text-xs font-bold text-neutral-900 dark:text-white">Report Generated</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{formatDateTime(selectedReport.generated_at) || 'Pending'}</p>
                    </div>
                    
                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white dark:border-[#0b0f19] ${selectedReport.technician_verified_at ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-slate-700'}`}></div>
                      <p className="text-xs font-bold text-neutral-900 dark:text-white">Technician Verified</p>
                      {selectedReport.technician_verified_at ? (
                        <>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{formatDateTime(selectedReport.technician_verified_at)}</p>
                          {selectedReport.technician_remarks && <p className="text-xs italic text-neutral-500 dark:text-neutral-400 mt-1">"{selectedReport.technician_remarks}"</p>}
                        </>
                      ) : <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Pending</p>}
                    </div>

                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white dark:border-[#0b0f19] ${selectedReport.doctor_verified_at ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-slate-700'}`}></div>
                      <p className="text-xs font-bold text-neutral-900 dark:text-white">Doctor Verified</p>
                      {selectedReport.doctor_verified_at ? (
                        <>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{formatDateTime(selectedReport.doctor_verified_at)}</p>
                          {selectedReport.doctor_remarks && <p className="text-xs italic text-neutral-500 dark:text-neutral-400 mt-1">"{selectedReport.doctor_remarks}"</p>}
                        </>
                      ) : <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Pending</p>}
                    </div>

                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white dark:border-[#0b0f19] ${selectedReport.approved_at ? 'bg-emerald-500' : (selectedReport.status === 'Rejected' ? 'bg-rose-500' : 'bg-neutral-300 dark:bg-slate-700')}`}></div>
                      <p className="text-xs font-bold text-neutral-900 dark:text-white">{selectedReport.status === 'Rejected' ? 'Rejected' : 'Approved'}</p>
                      {selectedReport.approved_at || selectedReport.status === 'Rejected' ? (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{formatDateTime(selectedReport.approved_at) || 'Completed'}</p>
                      ) : <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Pending</p>}
                    </div>
                  </div>
                </div>

              </div>
            )}
          </SheetBody>

          {selectedReport && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 shrink-0 bg-neutral-50 dark:bg-slate-900/80 border-t border-neutral-200 dark:border-white/10">
              <Button variant="outline" size="sm" onClick={() => setShowReviewModal(false)} className="text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer">
                Close
              </Button>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openActionModal(setShowDeleteModal)} className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer">
                  <Trash2 size={13} className="mr-1" /> Delete
                </Button>

                {!selectedReport.technician_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => openActionModal(setShowVerifyTechModal)} className="text-cyan-600 dark:text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/10 font-bold cursor-pointer">
                    Verify Tech
                  </Button>
                )}
                
                {selectedReport.technician_verified_at && !selectedReport.doctor_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => openActionModal(setShowVerifyDoctorModal)} className="text-cyan-600 dark:text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/10 font-bold cursor-pointer">
                    Verify Doctor
                  </Button>
                )}

                {(!selectedReport.approved_at && selectedReport.status !== 'Rejected') && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => openActionModal(setShowRejectModal)} className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-bold cursor-pointer">
                      Reject
                    </Button>
                    <Button size="sm" onClick={() => openActionModal(setShowApproveModal)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer">
                      Approve
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Action Sheets (Open from the right side) */}
      
      {/* Verify Technician */}
      <Sheet open={showVerifyTechModal} onOpenChange={setShowVerifyTechModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <FileSignature size={16} />
              </span>
              <span>Verify Technician</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Please provide remarks to verify as technician.</p>
            <div>
              <label htmlFor="tech-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Technician Remarks <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="tech-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder="Technician remarks (required)..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
              {!remarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Remarks are required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowVerifyTechModal(false)} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleVerifyTech} disabled={actionLoading || !remarks.trim()} className="bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 className="animate-spin mr-1.5" size={14} /> : null}
              {actionLoading ? 'Verifying…' : 'Verify Technician'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Verify Doctor */}
      <Sheet open={showVerifyDoctorModal} onOpenChange={setShowVerifyDoctorModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <FileSignature size={16} />
              </span>
              <span>Verify Doctor</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Please provide remarks to verify as doctor.</p>
            <div>
              <label htmlFor="doctor-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Doctor Remarks <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="doctor-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder="Doctor remarks (required)..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
              {!remarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Remarks are required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowVerifyDoctorModal(false)} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleVerifyDoctor} disabled={actionLoading || !remarks.trim()} className="bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 className="animate-spin mr-1.5" size={14} /> : null}
              {actionLoading ? 'Verifying…' : 'Verify Doctor'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Approve Modal */}
      <Sheet open={showApproveModal} onOpenChange={setShowApproveModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <FileSignature size={16} />
              </span>
              <span>Approve Report</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-500/20">
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">{selectedReport?.report_number || `Report #${selectedReport?.id}`}</p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-300 mt-0.5">Status: <span className="font-bold">{selectedReport?.status || 'Unknown'}</span></p>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Are you sure you want to approve this report?</p>
            <div>
              <label htmlFor="approve-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Approval Remarks <span className="text-neutral-400 dark:text-neutral-500 font-normal">(optional)</span>
              </label>
              <textarea
                id="approve-remarks"
                className="w-full min-h-[100px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder="Approval remarks (optional)..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowApproveModal(false)} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleApprove} disabled={actionLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 className="animate-spin mr-1.5" size={14} /> : null}
              {actionLoading ? 'Approving…' : 'Approve Report'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Reject Modal */}
      <Sheet open={showRejectModal} onOpenChange={setShowRejectModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <XCircle size={16} />
              </span>
              <span>Reject Report</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Please provide a reason for rejecting this report. This action cannot be undone.</p>
            <div>
              <label htmlFor="reject-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="reject-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder="Rejection reason (required)..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
              {!remarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Rejection reason is required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowRejectModal(false)} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleReject} disabled={actionLoading || !remarks.trim()} className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 className="animate-spin mr-1.5" size={14} /> : null}
              {actionLoading ? 'Rejecting…' : 'Reject Report'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Modal */}
      <Sheet open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <span className="p-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Trash2 size={16} />
              </span>
              <span>Delete Lab Report</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Are you sure you want to delete report <strong className="text-neutral-900 dark:text-white font-bold">{selectedReport?.report_number || selectedReport?.id}</strong>? This action cannot be undone.</p>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowDeleteModal(false)} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">
              Cancel
            </Button>
            <Button onClick={handleDelete} disabled={actionLoading} className="bg-rose-600 hover:bg-rose-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 className="animate-spin mr-1.5" size={14} /> : null}
              {actionLoading ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      
    </ResponsiveLayout>
  );
}
