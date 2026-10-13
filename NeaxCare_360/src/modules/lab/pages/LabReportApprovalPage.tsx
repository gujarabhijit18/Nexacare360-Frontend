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
import { Modal } from '@/components/ui/modal';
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
  if (!status) return 'bg-slate-100 text-slate-500 border border-slate-200';
  const s = status.toLowerCase();
  if (s.includes('approved') || s.includes('completed')) return 'bg-emerald-50 text-emerald-500 border border-emerald-200';
  if (s.includes('rejected')) return 'bg-rose-50 text-rose-500 border border-rose-200';
  if (s.includes('pending') || s.includes('verify')) return 'bg-amber-50 text-amber-500 border border-amber-200';
  if (s.includes('draft')) return 'bg-slate-50 text-slate-500 border border-slate-200';
  return 'bg-slate-100 text-slate-500 border border-slate-200';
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
    <ResponsiveLayout className="space-y-6 text-slate-800 bg-[#f4f7fa] min-h-screen" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title="Lab Reports"
          subtitle="Manage, verify and approve laboratory reports."
        />
        <div className="flex gap-2">
          <Button onClick={handleRefresh} disabled={isFetching} variant="outline" className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm">
            <RefreshCcw size={16} className={`mr-2 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button className="bg-[#0096B4] hover:bg-[#00829c] text-white shadow-sm font-bold" onClick={() => toast.info('Create Report workflow not fully configured yet.')}>
            <FilePlus size={16} className="mr-2" /> Create Report
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px]">
          <p className="text-sm font-medium text-slate-500">Pending Review</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-slate-900">{dashboardData?.reports_pending_approval || 0}</h3>
            <ShieldCheck size={20} className="text-amber-500 mb-1" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px]">
          <p className="text-sm font-medium text-slate-500">Approved</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-slate-900">{dashboardData?.approved_reports || 0}</h3>
            <FileSignature size={20} className="text-emerald-500 mb-1" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px]">
          <p className="text-sm font-medium text-slate-500">Rejected</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-slate-900">{dashboardData?.rejected_reports || 0}</h3>
            <XCircle size={20} className="text-rose-400 mb-1" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm relative overflow-hidden flex flex-col justify-between h-[100px]">
          <p className="text-sm font-medium text-slate-500">Total Reports</p>
          <div className="flex items-end justify-between">
            <h3 className="text-2xl font-bold text-slate-900">{dashboardData?.total_reports || 0}</h3>
            <FileText size={20} className="text-[#0096B4] mb-1" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        {/* Controls */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 p-4">
          <div className="flex bg-slate-500 p-1 rounded-lg">
            <button
              onClick={() => handleTabChange('pending')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${
                activeTab === 'pending' ? 'bg-[#0096B4] text-white shadow-sm' : 'text-white hover:bg-slate-400'
              }`}
            >
              Pending Approval
            </button>
            <button
              onClick={() => handleTabChange('decided')}
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${
                activeTab === 'decided' ? 'bg-[#0096B4] text-white shadow-sm' : 'text-white hover:bg-slate-400'
              }`}
            >
              Decided
            </button>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              className="pl-9 bg-white border-slate-200 text-slate-800 text-xs placeholder:text-slate-400 rounded-md shadow-sm h-9"
              placeholder="Search reports in page..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Content */}
        <div className="min-h-[400px]">
          {isLoading ? (
            <div className="p-5"><TableLoadingSkeleton rows={5} columns={6} /></div>
          ) : filteredReports.length === 0 ? (
            <EmptyDataState
              icon={<FileSignature className="h-8 w-8 text-slate-400" />}
              title="No Reports Found"
              description={searchQuery ? "Try adjusting your search terms." : "There are currently no reports in this category."}
            />
          ) : (
            <div className="overflow-x-auto min-w-0 table-scroll-safe">
              <table className="w-full min-w-[720px] table-auto text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[10px] font-bold uppercase tracking-wider text-slate-700 bg-white">
                    <th className="px-6 py-4">Sr. No</th>
                    <th className="px-6 py-4">Report #</th>
                    <th className="px-6 py-4">Patient Name</th>
                    <th className="px-6 py-4">Test Name</th>
                    <th className="px-6 py-4">Generated At</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map((row: LabReport, i: number) => (
                    <tr key={row.id || i} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors bg-white">
                      <td className="px-6 py-4 text-slate-600 font-medium">{(page - 1) * limit + i + 1}</td>
                      <td className="px-6 py-4 text-slate-600 font-medium">{row.report_number || row.id}</td>
                      <td className="px-6 py-4 text-slate-600 font-bold">{row.patient_name || 'Not available'}</td>
                      <td className="px-6 py-4 text-slate-600">{row.test_name || 'Not available'}</td>
                      <td className="px-6 py-4 text-slate-500">{formatDateTime(row.generated_at)}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getStatusBadgeClass(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 text-slate-400">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => loadReportDetails(row)}
                            className="bg-[#0096B4] hover:bg-[#00829c] border-none text-white text-[10px] h-7 px-3 font-bold rounded-md shadow-sm"
                          >
                            <ShieldCheck size={12} className="mr-1.5" /> View
                          </Button>
                          <button onClick={() => handlePrint(row)} className="hover:text-[#0096B4] transition-colors" title="Print">
                            <Printer size={15} />
                          </button>
                          <button onClick={() => handleDownload(row)} className="hover:text-emerald-500 transition-colors" title="Download">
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
        <SheetContent className="w-full sm:max-w-[500px] border-l border-slate-200 bg-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="px-6 py-4 border-b border-slate-100 bg-slate-50">
            <SheetTitle className="flex items-center gap-2 text-slate-800">
              <FileSignature size={18} className="text-[#0096B4]" />
              Report Details
            </SheetTitle>
            <SheetCloseButton className="text-slate-400 hover:text-slate-700" />
          </SheetHeader>
          <SheetBody className="p-6 flex-1 overflow-y-auto bg-white">
            {detailLoading ? (
              <div className="flex flex-col items-center justify-center h-40 gap-3 text-[#0096B4]">
                <Loader2 size={24} className="animate-spin" />
                <span className="text-xs font-medium text-slate-500">Loading report details...</span>
              </div>
            ) : selectedReport && (
              <div className="space-y-6 printable-area text-slate-700">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedReport.patient_name || 'Not available'}</h2>
                    <p className="text-xs text-slate-500 mt-1">{selectedReport.test_name || 'Not available'}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-1 rounded-md font-bold uppercase ${getStatusBadgeClass(selectedReport.status)}`}>
                    {selectedReport.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500 font-medium">Report Number</p>
                    <p className="text-slate-800 font-bold mt-0.5">{selectedReport.report_number || selectedReport.id}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-medium">Test Order ID</p>
                    <p className="text-slate-800 font-bold mt-0.5">{selectedReport.test_order_id || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-medium">Generated At</p>
                    <p className="text-slate-800 font-bold mt-0.5">{formatDateTime(selectedReport.generated_at)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-medium">Created At</p>
                    <p className="text-slate-800 font-bold mt-0.5">{formatDateTime(selectedReport.created_at)}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Diagnostic Summary</p>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {selectedReport.summary || 'No diagnostic summary available.'}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Remarks</p>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {selectedReport.remarks || 'No remarks provided.'}
                  </div>
                </div>

                {/* Workflow Timeline */}
                <div className="space-y-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Workflow Timeline</p>
                  
                  <div className="relative border-l-2 border-slate-200 ml-3 space-y-6">
                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white ${selectedReport.generated_at ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                      <p className="text-xs font-bold text-slate-800">Report Generated</p>
                      <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(selectedReport.generated_at) || 'Pending'}</p>
                    </div>
                    
                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white ${selectedReport.technician_verified_at ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                      <p className="text-xs font-bold text-slate-800">Technician Verified</p>
                      {selectedReport.technician_verified_at ? (
                        <>
                          <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(selectedReport.technician_verified_at)}</p>
                          {selectedReport.technician_remarks && <p className="text-xs italic text-slate-500 mt-1">"{selectedReport.technician_remarks}"</p>}
                        </>
                      ) : <p className="text-xs text-slate-500 mt-0.5">Pending</p>}
                    </div>

                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white ${selectedReport.doctor_verified_at ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                      <p className="text-xs font-bold text-slate-800">Doctor Verified</p>
                      {selectedReport.doctor_verified_at ? (
                        <>
                          <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(selectedReport.doctor_verified_at)}</p>
                          {selectedReport.doctor_remarks && <p className="text-xs italic text-slate-500 mt-1">"{selectedReport.doctor_remarks}"</p>}
                        </>
                      ) : <p className="text-xs text-slate-500 mt-0.5">Pending</p>}
                    </div>

                    <div className="relative pl-6">
                      <div className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white ${selectedReport.approved_at ? 'bg-emerald-500' : (selectedReport.status === 'Rejected' ? 'bg-rose-500' : 'bg-slate-300')}`}></div>
                      <p className="text-xs font-bold text-slate-800">{selectedReport.status === 'Rejected' ? 'Rejected' : 'Approved'}</p>
                      {selectedReport.approved_at || selectedReport.status === 'Rejected' ? (
                        <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(selectedReport.approved_at) || 'Completed'}</p>
                      ) : <p className="text-xs text-slate-500 mt-0.5">Pending</p>}
                    </div>
                  </div>
                </div>

              </div>
            )}
          </SheetBody>

          {selectedReport && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 shrink-0 bg-slate-50 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setShowReviewModal(false)} className="text-slate-500 border-slate-300 hover:bg-slate-200">
                Close
              </Button>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openActionModal(setShowDeleteModal)} className="text-rose-500 border-rose-200 hover:bg-rose-50">
                  <Trash2 size={13} className="mr-1" /> Delete
                </Button>

                {!selectedReport.technician_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => openActionModal(setShowVerifyTechModal)} className="text-[#0096B4] border-[#0096B4]/20 hover:bg-[#0096B4]/10 font-bold">
                    Verify Tech
                  </Button>
                )}
                
                {selectedReport.technician_verified_at && !selectedReport.doctor_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => openActionModal(setShowVerifyDoctorModal)} className="text-[#0096B4] border-[#0096B4]/20 hover:bg-[#0096B4]/10 font-bold">
                    Verify Doctor
                  </Button>
                )}

                {(!selectedReport.approved_at && selectedReport.status !== 'Rejected') && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => openActionModal(setShowRejectModal)} className="text-rose-600 border-rose-200 hover:bg-rose-50 font-bold">
                      Reject
                    </Button>
                    <Button size="sm" onClick={() => openActionModal(setShowApproveModal)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                      Approve
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Action Modals */}
      
      {/* Verify Technician */}
      <Modal isOpen={showVerifyTechModal} onClose={() => setShowVerifyTechModal(false)} title="Verify Technician">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Please provide remarks to verify as technician.</p>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#0096B4]"
            placeholder="Technician remarks (required)..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowVerifyTechModal(false)}>Cancel</Button>
            <Button onClick={handleVerifyTech} disabled={actionLoading || !remarks.trim()} className="bg-[#0096B4] hover:bg-[#00829c] text-white">
              {actionLoading ? <Loader2 className="animate-spin" /> : 'Verify'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Verify Doctor */}
      <Modal isOpen={showVerifyDoctorModal} onClose={() => setShowVerifyDoctorModal(false)} title="Verify Doctor">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Please provide remarks to verify as doctor.</p>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#0096B4]"
            placeholder="Doctor remarks (required)..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowVerifyDoctorModal(false)}>Cancel</Button>
            <Button onClick={handleVerifyDoctor} disabled={actionLoading || !remarks.trim()} className="bg-[#0096B4] hover:bg-[#00829c] text-white">
              {actionLoading ? <Loader2 className="animate-spin" /> : 'Verify'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Approve Modal */}
      <Modal isOpen={showApproveModal} onClose={() => setShowApproveModal(false)} title="Approve Report">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Are you sure you want to approve report <strong>{selectedReport?.report_number}</strong>?</p>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
            placeholder="Approval remarks (optional)..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowApproveModal(false)}>Cancel</Button>
            <Button onClick={handleApprove} disabled={actionLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {actionLoading ? <Loader2 className="animate-spin" /> : 'Approve Report'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={showRejectModal} onClose={() => setShowRejectModal(false)} title="Reject Report">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Please provide a reason for rejecting report <strong>{selectedReport?.report_number}</strong>.</p>
          <textarea
            className="w-full min-h-[80px] rounded-md border border-slate-300 p-3 text-sm focus:outline-none focus:ring-1 focus:ring-rose-500"
            placeholder="Rejection reason (required)..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowRejectModal(false)}>Cancel</Button>
            <Button onClick={handleReject} disabled={actionLoading || !remarks.trim()} className="bg-rose-600 hover:bg-rose-700 text-white">
              {actionLoading ? <Loader2 className="animate-spin" /> : 'Reject Report'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Lab Report">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Are you sure you want to delete report <strong>{selectedReport?.report_number}</strong>? This action cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>Cancel</Button>
            <Button onClick={handleDelete} disabled={actionLoading} className="bg-rose-600 hover:bg-rose-700 text-white">
              {actionLoading ? <Loader2 className="animate-spin" /> : 'Delete'}
            </Button>
          </div>
        </div>
      </Modal>
      
    </ResponsiveLayout>
  );
}
