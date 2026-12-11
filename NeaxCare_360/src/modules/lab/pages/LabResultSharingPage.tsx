import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Share2, Mail, MessageSquare, Globe, Send, CheckCircle2, X, ShieldCheck } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { hasApiAccessToken, listLabReportsApi, listLabOrdersApi } from '@/api/api';
import {
  resolveLivePatientName,
  resolveLiveTestName,
  resolveLiveOrderNumber,
  findLiveOrder,
} from '../services/labLiveMappers';
import { 
  TableLoadingSkeleton, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function LabResultSharingPage() {
  const { t } = useTranslation();
  const { reports, resultShares, shareReport, refreshOrders, loading, error } = useLab();
  const { toast } = useToast();
  const [liveReports, setLiveReports] = useState<any[]>([]);
  const [liveOrders, setLiveOrders] = useState<any[]>([]);
  const [liveLoaded, setLiveLoaded] = useState(false);

  const fetchLiveSharingData = async () => {
    if (!hasApiAccessToken()) {
      setLiveReports([]);
      setLiveOrders([]);
      setLiveLoaded(true);
      return;
    }
    try {
      const [reportsRes, ordersRes] = await Promise.all([
        listLabReportsApi({ page: 1, size: 500 }),
        listLabOrdersApi({ page: 1, size: 500 }).catch(() => null),
      ]);
      const reportItems = (reportsRes as any)?.data?.items ?? (reportsRes as any)?.data ?? [];
      const orderItems = (ordersRes as any)?.data?.items ?? (ordersRes as any)?.data ?? [];
      setLiveReports(Array.isArray(reportItems) ? reportItems : []);
      setLiveOrders(Array.isArray(orderItems) ? orderItems : []);
    } catch {
      setLiveReports([]);
      setLiveOrders([]);
    } finally {
      setLiveLoaded(true);
    }
  };

  useEffect(() => {
    void fetchLiveSharingData();
  }, []);

  // State
  const [searchParams] = useSearchParams();
  const resolveSharingTab = (raw: string | null): 'approved' | 'logs' => {
    return String(raw || '').trim().toLowerCase() === 'logs' ? 'logs' : 'approved';
  };
  const [activeTab, setActiveTab] = useState<'approved' | 'logs'>(() =>
    resolveSharingTab(searchParams.get('tab'))
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab !== null) {
      setActiveTab(resolveSharingTab(paramTab));
    }
  }, [searchParams]);

  // Modals
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  // Form Fields
  const [shareMethod, setShareMethod] = useState<'Email' | 'SMS' | 'Patient Portal'>('Email');
  const [recipientName, setRecipientName] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');

  const handleOpenShare = (report: any) => {
    setSelectedReport(report);
    setRecipientName(report.patientName || '');
    setEmailAddress(report.patientEmail || '');
    setEmailSubject('');
    setEmailMessage('');
    setMobileNumber(report.patientContact || '');
    setShowShareModal(true);
  };

  const handleShareSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;

    try {
      shareReport({
        reportId: selectedReport.id,
        recipientName,
        email: shareMethod === 'Email' ? emailAddress : undefined,
        subject: shareMethod === 'Email' ? emailSubject.trim() : undefined,
        message: shareMethod === 'Email' ? emailMessage.trim() : undefined,
        mobileNumber: shareMethod === 'SMS' ? mobileNumber : undefined,
        method: shareMethod,
      });

      toast.success(
        t('labResultSharingPage.toasts.shareSuccess', 'Results shared successfully via {{method}}!', {
          method: t(`labResultSharingPage.methods.${shareMethod}`, shareMethod),
        })
      );
      setShowShareModal(false);
      setSelectedReport(null);
      void fetchLiveSharingData();
    } catch (err) {
      showApiError(err, t('labResultSharingPage.toasts.shareFailed', 'Failed to share results.'));
    }
  };

  const approvedReports = useMemo(() => {
    const source = liveLoaded
      ? liveReports.map((item) => {
          const matchedOrder = findLiveOrder(liveOrders, item.test_order_id);
          return {
            id: item.report_number || `REP-${item.id}`,
            dbId: item.id,
            patientName: resolveLivePatientName(item) || resolveLivePatientName(matchedOrder),
            testName: resolveLiveTestName(item) || resolveLiveTestName(matchedOrder),
            orderId: resolveLiveOrderNumber(matchedOrder, item.test_order_id),
            approvalDate: item.approved_at ? String(item.approved_at).split('T')[0] : '',
            approvedBy: item.approved_by_name || '',
            patientContact: item.patient_phone || item.patient_contact || matchedOrder?.patient_phone || '',
            patientEmail: item.patient_email || matchedOrder?.patient_email || '',
            status: item.status,
          };
        })
      : reports.map((item) => ({
          ...item,
          patientEmail: '',
        }));

    return source.filter((r) => {
      const matchStatus = String(r.status || '').toLowerCase().includes('approved');
      const q = searchQuery.toLowerCase();
      const matchSearch =
        String(r.id || '').toLowerCase().includes(q) ||
        String(r.patientName || '').toLowerCase().includes(q) ||
        String(r.testName || '').toLowerCase().includes(q) ||
        String(r.orderId || '').toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [liveLoaded, liveReports, liveOrders, reports, searchQuery]);

  const filteredLogs = useMemo(() => {
    return resultShares.filter(log => {
      return (
        log.reportId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.recipientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.method.toLowerCase().includes(searchQuery.toLowerCase()) ||
        log.deliveryStatus.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [resultShares, searchQuery]);

  const approvedReportsWithSr = useMemo(() => {
    return approvedReports.map((item, idx) => ({
      ...item,
      srNo: idx + 1,
    }));
  }, [approvedReports]);

  const filteredLogsWithSr = useMemo(() => {
    return filteredLogs.map((item, idx) => ({
      ...item,
      srNo: idx + 1,
    }));
  }, [filteredLogs]);

  const getMethodIcon = (method: string) => {
    switch (method) {
      case 'Email': return <Mail size={12} className="text-blue-400" />;
      case 'SMS': return <MessageSquare size={12} className="text-cyan-400" />;
      default: return <Globe size={12} className="text-purple-400" />;
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-100" fullWidth padding="none" noOverflow>
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title={t('labResultSharingPage.title', 'Result Sharing')}
          subtitle={t('labResultSharingPage.subtitle', 'Securely transmit approved clinical reports to patient accounts, email boxes, or mobile numbers.')}
        />
        <RefreshButton onRefresh={async () => { await refreshOrders(); await fetchLiveSharingData(); }} />
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Navigation Tabs and Search */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="flex gap-2 bg-white/5 border border-white/10 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('approved')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'approved'
                  ? 'bg-cyan-500 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {t('labResultSharingPage.tabs.approvedReports', 'Approved Reports ({{count}})', { count: approvedReports.length })}
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'logs'
                  ? 'bg-cyan-500 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {t('labResultSharingPage.tabs.sharingLogs', 'Sharing Logs ({{count}})', { count: filteredLogs.length })}
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-neutral-400"
              placeholder={
                activeTab === 'approved'
                  ? t('labResultSharingPage.search.approvedPlaceholder', 'Search approved reports...')
                  : t('labResultSharingPage.search.logsPlaceholder', 'Search sharing logs...')
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-hidden">
          {error ? (
            <QueryErrorState
              error={error}
              message={t('labResultSharingPage.states.loadError', 'Failed to load lab reports')}
              onRetry={() => { void Promise.all([refreshOrders(), fetchLiveSharingData()]); }}
            />
          ) : (loading || !liveLoaded) && approvedReportsWithSr.length === 0 ? (
            <TableLoadingSkeleton rows={5} columns={6} />
          ) : activeTab === 'approved' && approvedReportsWithSr.length === 0 ? (
            <EmptyDataState
              title={t('labResultSharingPage.states.noApprovedTitle', 'No approved reports')}
              description={
                searchQuery
                  ? t('labResultSharingPage.states.noApprovedSearch', 'No approved reports match your search.')
                  : t('labResultSharingPage.states.noApprovedEmpty', 'Approved reports from the lab API will appear here.')
              }
            />
          ) : activeTab === 'logs' && filteredLogsWithSr.length === 0 ? (
            <EmptyDataState
              title={t('labResultSharingPage.states.noLogsTitle', 'No sharing logs')}
              description={
                searchQuery
                  ? t('labResultSharingPage.states.noLogsSearch', 'No sharing logs match your search.')
                  : t('labResultSharingPage.states.noLogsEmpty', 'Sharing logs for this session will appear here after you transmit a report.')
              }
            />
          ) : activeTab === 'approved' ? (
            <AISmartTable
              title=""
              columns={[
                { key: 'srNo', label: t('labResultSharingPage.table.srNo', 'Sr. No') },
                { key: 'id', label: t('labResultSharingPage.table.reportId', 'Report ID') },
                { key: 'patientName', label: t('labResultSharingPage.table.patientName', 'Patient Name') },
                { key: 'testName', label: t('labResultSharingPage.table.diagnosticTest', 'Diagnostic Test') },
                { key: 'approvalDate', label: t('labResultSharingPage.table.approvedDate', 'Approved Date') },
                { key: 'approvedBy', label: t('labResultSharingPage.table.approvedBy', 'Approved By') },
                {
                  key: 'actions',
                  label: t('labResultSharingPage.table.actions', 'Actions'),
                  render: (row) => (
                    <Button
                      size="sm"
                      onClick={() => handleOpenShare(row)}
                      className="bg-cyan-500 hover:bg-cyan-600 text-white text-[9px] h-6 px-2.5 font-bold"
                    >
                      <Share2 size={10} className="mr-1.5" />
                      {t('labResultSharingPage.table.transmitResults', 'Transmit Results')}
                    </Button>
                  )
                }
              ]}
              data={approvedReportsWithSr}
            />
          ) : (
            <AISmartTable
              title=""
              columns={[
                { key: 'srNo', label: t('labResultSharingPage.table.srNo', 'Sr. No') },
                { key: 'id', label: t('labResultSharingPage.table.shareId', 'Share ID') },
                { key: 'reportId', label: t('labResultSharingPage.table.reportId', 'Report ID') },
                { key: 'recipientName', label: t('labResultSharingPage.table.recipient', 'Recipient') },
                {
                  key: 'method',
                  label: t('labResultSharingPage.table.method', 'Method'),
                  render: (row) => (
                    <span className="flex items-center gap-1 text-[10px] text-neutral-300">
                      {getMethodIcon(row.method)}
                      {t(`labResultSharingPage.methods.${row.method}`, row.method)}
                    </span>
                  )
                },
                { key: 'sharedDate', label: t('labResultSharingPage.table.sharedDate', 'Shared Date') },
                { key: 'sharedBy', label: t('labResultSharingPage.table.sharedBy', 'Shared By') },
                {
                  key: 'deliveryStatus',
                  label: t('labResultSharingPage.table.logisticsStatus', 'Logistics Status'),
                  render: (row) => (
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit ${
                      row.deliveryStatus === 'Delivered' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      row.deliveryStatus === 'Sent' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                      row.deliveryStatus === 'Failed' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                      'bg-amber-500/10 text-amber-400'
                    }`}>
                      {row.deliveryStatus === 'Delivered' && <CheckCircle2 size={10} />}
                      {row.deliveryStatus === 'Sent' && <Send size={10} />}
                      {row.deliveryStatus === 'Failed' && <X size={10} />}
                      {t(`labResultSharingPage.deliveryStatuses.${row.deliveryStatus}`, row.deliveryStatus)}
                    </span>
                  )
                }
              ]}
              data={filteredLogsWithSr}
            />
          )}
        </div>
      </GlassCard>

      {/* Share Modals Dialog */}
      <Sheet open={showShareModal && !!selectedReport} onOpenChange={(val) => { if (!val) setShowShareModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <Share2 className="text-cyan-400" size={16} />
              {t('labResultSharingPage.modal.title', 'Transmit Diagnostic Results')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleShareSubmit} className="space-y-4 text-xs">
                {/* Method selector tabs */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Email', icon: Mail, label: t('labResultSharingPage.methods.Email', 'Email') },
                    { id: 'SMS', icon: MessageSquare, label: t('labResultSharingPage.methods.SMS', 'SMS') },
                    { id: 'Patient Portal', icon: Globe, label: t('labResultSharingPage.methods.Patient Portal', 'Portal') },
                  ].map(m => {
                    const IconComp = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setShareMethod(m.id as any)}
                        className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                          shareMethod === m.id
                            ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400 font-bold'
                            : 'bg-white/5 border-white/5 text-neutral-400 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <IconComp size={14} />
                        <span className="text-[9px]">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">
                    {t('labResultSharingPage.modal.recipientName', 'Recipient Name')}
                  </label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    required
                  />
                </div>

                {shareMethod === 'Email' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">
                        {t('labResultSharingPage.modal.emailAddress', 'Email Address *')}
                      </label>
                      <Input
                        className="h-8 text-xs bg-white/5 border-white/10 text-white"
                        placeholder={t('labResultSharingPage.modal.emailPlaceholder', 'Enter patient email')}
                        type="email"
                        value={emailAddress}
                        onChange={(e) => setEmailAddress(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">
                        {t('labResultSharingPage.modal.subject', 'Subject *')}
                      </label>
                      <Input
                        className="h-8 text-xs bg-white/5 border-white/10 text-white"
                        placeholder={t('labResultSharingPage.modal.subjectPlaceholder', 'Enter email subject')}
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-400">
                        {t('labResultSharingPage.modal.message', 'Message *')}
                      </label>
                      <textarea
                        rows={3}
                        className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 resize-none"
                        placeholder={t('labResultSharingPage.modal.messagePlaceholder', 'Enter message')}
                        value={emailMessage}
                        onChange={(e) => setEmailMessage(e.target.value)}
                        required
                      />
                    </div>
                  </>
                )}

                {shareMethod === 'SMS' && (
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">
                      {t('labResultSharingPage.modal.mobileNumber', 'Mobile Phone Number *')}
                    </label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white"
                      placeholder={t('labResultSharingPage.modal.mobilePlaceholder', 'Enter mobile number')}
                      type="tel"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      required
                    />
                  </div>
                )}

                {shareMethod === 'Patient Portal' && (
                  <div className="p-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 text-[10px] text-cyan-200 leading-normal flex gap-2">
                    <ShieldCheck size={14} className="shrink-0 text-cyan-400 mt-0.5" />
                    <span>{t('labResultSharingPage.modal.portalNotice', "This will publish the diagnostic report directly to the patient's secure portal dashboard. The patient will be notified automatically.")}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-4 text-xs">
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowShareModal(false)} className="text-neutral-700 border-neutral-200 hover:bg-white">
                    {t('labResultSharingPage.modal.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" type="submit" className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    <Send size={12} className="mr-1.5" />
                    {t('labResultSharingPage.modal.submit', 'Send / Publish')}
                  </Button>
                </div>
              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>
    </ResponsiveLayout>
  );
}
