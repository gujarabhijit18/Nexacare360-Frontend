import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Share2, Mail, MessageSquare, Globe, Send, CheckCircle2, X, ShieldCheck, History, Loader2, Eye, Clock } from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { DetailViewGrid, DetailViewField } from '@/components/ui/detail-view';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import {
  hasApiAccessToken,
  listLabReportsApi,
  listLabOrdersApi,
  listPatientsApi,
  getPatientByIdApi,
  extractPatientRecord,
  getLabReportShareHistoryApi,
  type LabReportShareHistoryItem,
} from '@/api/api';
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

interface NormalizedShareLog {
  id: string;
  reportId: string;
  reportDbId?: number;
  patientCode?: string;
  recipientName: string;
  recipientDetails?: string;
  email?: string;
  mobileNumber?: string;
  subject?: string;
  message?: string;
  sharedDate: string;
  sharedBy: string;
  sharedByEmail?: string;
  method: 'Email' | 'SMS' | 'Patient Portal';
  deliveryStatus: 'Pending' | 'Sent' | 'Delivered' | 'Failed' | 'Unsent';
  isBackend?: boolean;
  isUnsentPlaceholder?: boolean;
}

function normalizeShareMethod(raw?: string): 'Email' | 'SMS' | 'Patient Portal' {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'sms') return 'SMS';
  if (s.includes('portal')) return 'Patient Portal';
  return 'Email';
}

function normalizeDeliveryStatus(raw?: string): 'Pending' | 'Sent' | 'Delivered' | 'Failed' | 'Unsent' {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'unsent' || s === 'unsend' || s === 'not_sent' || s === 'not sent') return 'Unsent';
  if (s === 'delivered' || s === 'success') return 'Delivered';
  if (s === 'failed' || s === 'error' || s === 'bounced') return 'Failed';
  if (s === 'pending' || s === 'queued') return 'Pending';
  return 'Sent';
}

async function fetchAllPaginatedItems(
  fetcher: (params: { page: number; size: number }) => Promise<unknown>,
  maxPages = 25
): Promise<any[]> {
  const firstRes = (await fetcher({ page: 1, size: 20 })) as any;
  const firstPayload = firstRes?.data ?? firstRes;
  const firstItems: any[] = Array.isArray(firstPayload)
    ? firstPayload
    : Array.isArray(firstPayload?.items)
      ? firstPayload.items
      : [];
  const totalPages = Number(firstPayload?.pages || (firstPayload?.total ? Math.ceil(Number(firstPayload.total) / 20) : 1)) || 1;
  if (totalPages <= 1) return firstItems;

  const limitPages = Math.min(totalPages, maxPages);
  const pageNumbers = Array.from({ length: limitPages - 1 }, (_, i) => i + 2);
  const restResults = await Promise.allSettled(
    pageNumbers.map((pageNum) => fetcher({ page: pageNum, size: 20 }))
  );
  const restItems = restResults.flatMap((res) => {
    if (res.status !== 'fulfilled') return [];
    const payload = (res.value as any)?.data ?? res.value;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  });
  return [...firstItems, ...restItems];
}

function formatShareDate(raw?: string): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw);
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function extractShareHistoryArray(res: unknown): LabReportShareHistoryItem[] {
  if (!res) return [];
  if (Array.isArray(res)) return res as LabReportShareHistoryItem[];
  const obj = res as Record<string, unknown>;
  const data = obj.data;
  if (Array.isArray(data)) return data as LabReportShareHistoryItem[];
  if (data && typeof data === 'object') {
    const inner = data as Record<string, unknown>;
    if (Array.isArray(inner.items)) return inner.items as LabReportShareHistoryItem[];
    if (Array.isArray(inner.history)) return inner.history as LabReportShareHistoryItem[];
    if (Array.isArray(inner.share_history)) return inner.share_history as LabReportShareHistoryItem[];
  }
  if (Array.isArray(obj.items)) return obj.items as LabReportShareHistoryItem[];
  if (Array.isArray(obj.history)) return obj.history as LabReportShareHistoryItem[];
  if (Array.isArray(obj.share_history)) return obj.share_history as LabReportShareHistoryItem[];
  return [];
}

function normalizeShareHistoryItems(
  items: LabReportShareHistoryItem[],
  reportDbId: number,
  fallbackReport?: { id?: string; patientName?: string }
): NormalizedShareLog[] {
  return items.map((item, idx) => {
    const rawId = item.share_id ?? item.id;
    const shareId = rawId != null && String(rawId).trim()
      ? (/^\d+$/.test(String(rawId).trim()) ? `SH-${rawId}` : String(rawId))
      : `SH-${reportDbId}-${idx + 1}`;
    const recipientDetails = String(item.recipient_details || '').trim();
    const email = item.email || item.recipient_email || item.to_email || (recipientDetails.includes('@') ? recipientDetails : '');
    const mobile = item.mobile_number || item.phone || (recipientDetails && !recipientDetails.includes('@') ? recipientDetails : '');
    const recipient = item.recipient_name || item.patient_name || item.recipient || fallbackReport?.patientName || recipientDetails || email || mobile || '—';
    const reportNumber = item.report_number || fallbackReport?.id || (item.report_id ? `RPT-${item.report_id}` : `RPT-${reportDbId}`);
    const sharedByRaw = item.shared_by_name || item.sent_by_name || item.sent_by || item.shared_by;
    const sharedBy = sharedByRaw != null && String(sharedByRaw).trim() && !/^\d+$/.test(String(sharedByRaw).trim())
      ? String(sharedByRaw)
      : 'Lab Technician';
    const rawDate = item.shared_at || item.sent_at || item.created_at || item.shared_date;

    return {
      id: shareId,
      reportId: reportNumber,
      reportDbId: Number(item.report_id || reportDbId) || reportDbId,
      patientCode: item.patient_code || undefined,
      recipientName: recipient,
      recipientDetails: recipientDetails || undefined,
      email: email || undefined,
      mobileNumber: mobile || undefined,
      subject: item.subject || undefined,
      message: item.message || item.body || undefined,
      sharedDate: formatShareDate(rawDate),
      sharedBy,
      sharedByEmail: item.shared_by_email || undefined,
      method: normalizeShareMethod(item.sharing_method || item.method || item.share_method || item.channel),
      deliveryStatus: normalizeDeliveryStatus(item.delivery_status || item.status),
      isBackend: true,
    };
  });
}


export function LabResultSharingPage() {
  const { t } = useTranslation();
  const { reports, resultShares, shareReport, refreshOrders, loading, error } = useLab();
  const { toast } = useToast();
  const [liveReports, setLiveReports] = useState<any[]>([]);
  const [liveOrders, setLiveOrders] = useState<any[]>([]);
  const [livePatients, setLivePatients] = useState<any[]>([]);
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [backendShareLogs, setBackendShareLogs] = useState<NormalizedShareLog[]>([]);
  const [selectedHistoryReportId, setSelectedHistoryReportId] = useState<number | null>(null);
  const [selectedReportHistory, setSelectedReportHistory] = useState<NormalizedShareLog[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sendingShare, setSendingShare] = useState(false);
  const [selectedShareLog, setSelectedShareLog] = useState<NormalizedShareLog | null>(null);
  const [logDetailLoading, setLogDetailLoading] = useState(false);

  const fetchShareHistoryForReport = useCallback(
    async (reportDbId: number, fallbackReport?: { id?: string; patientName?: string }) => {
      if (!hasApiAccessToken() || !Number.isFinite(reportDbId) || reportDbId <= 0) {
        setSelectedReportHistory([]);
        return [] as NormalizedShareLog[];
      }
      setHistoryLoading(true);
      try {
        const res = await getLabReportShareHistoryApi(reportDbId);
        const items = extractShareHistoryArray(res);
        const normalized = normalizeShareHistoryItems(items, reportDbId, fallbackReport);
        setSelectedReportHistory(normalized);
        setBackendShareLogs((prev) => {
          const withoutCurrent = prev.filter((item) => item.reportDbId !== reportDbId);
          return [...normalized, ...withoutCurrent];
        });
        return normalized;
      } catch {
        setSelectedReportHistory([]);
        return [] as NormalizedShareLog[];
      } finally {
        setHistoryLoading(false);
      }
    },
    []
  );

  const fetchLiveSharingData = useCallback(async () => {
    if (!hasApiAccessToken()) {
      setLiveReports([]);
      setLiveOrders([]);
      setLivePatients([]);
      setBackendShareLogs([]);
      setLiveLoaded(true);
      return;
    }
    try {
      const [safeReports, safeOrders, safePatients] = await Promise.all([
        fetchAllPaginatedItems((p) => listLabReportsApi(p)),
        fetchAllPaginatedItems((p) => listLabOrdersApi(p)).catch(() => [] as any[]),
        fetchAllPaginatedItems((p) => listPatientsApi(p)).catch(() => [] as any[]),
      ]);
      setLiveReports(safeReports);
      setLiveOrders(safeOrders);
      setLivePatients(safePatients);

      const reportsWithId = safeReports.filter((item: any) => Number(item?.id) > 0);
      if (reportsWithId.length > 0) {
        const allLogs: NormalizedShareLog[] = [];
        const batchSize = 10;
        for (let i = 0; i < reportsWithId.length; i += batchSize) {
          const batch = reportsWithId.slice(i, i + batchSize);
          const historyResults = await Promise.allSettled(
            batch.map(async (item: any) => {
              const matchedOrder = findLiveOrder(safeOrders, item.test_order_id);
              const fallback = {
                id: item.report_number || `REP-${item.id}`,
                patientName: resolveLivePatientName(item) || resolveLivePatientName(matchedOrder),
              };
              const res = await getLabReportShareHistoryApi(item.id);
              return normalizeShareHistoryItems(extractShareHistoryArray(res), Number(item.id), fallback);
            })
          );
          for (const r of historyResults) {
            if (r.status === 'fulfilled') {
              allLogs.push(...r.value);
            }
          }
        }
        setBackendShareLogs(allLogs);
      } else {
        setBackendShareLogs([]);
      }
    } catch {
      setLiveReports([]);
      setLiveOrders([]);
      setLivePatients([]);
      setBackendShareLogs([]);
    } finally {
      setLiveLoaded(true);
    }
  }, []);

  useEffect(() => {
    void fetchLiveSharingData();
  }, [fetchLiveSharingData]);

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

    if ((!report.patientContact || !report.patientEmail) && hasApiAccessToken() && report.patientId) {
      void getPatientByIdApi(report.patientId)
        .then((res) => {
          const patient = extractPatientRecord(res) as any;
          if (!patient) return;
          const phone = String(
            patient.phone || patient.mobile || patient.mobile_number || patient.phone_number || patient.contact || ''
          ).trim();
          const email = String(patient.email || '').trim();
          if (phone) setMobileNumber((prev) => prev || phone);
          if (email) setEmailAddress((prev) => prev || email);
        })
        .catch(() => {
          // Keep existing form values if patient detail lookup fails
        });
    }

    const reportDbId = Number(report.dbId ?? report.id);
    if (hasApiAccessToken() && Number.isFinite(reportDbId) && reportDbId > 0) {
      void fetchShareHistoryForReport(reportDbId, report);
    } else {
      setSelectedReportHistory([]);
    }
  };

  const handleViewReportHistory = (report: any) => {
    const reportDbId = Number(report.dbId ?? report.id);
    setActiveTab('logs');
    if (Number.isFinite(reportDbId) && reportDbId > 0) {
      setSelectedHistoryReportId(reportDbId);
      void fetchShareHistoryForReport(reportDbId, report);
    } else {
      setSelectedHistoryReportId(null);
    }
  };

  const handleOpenLogDetail = async (log: NormalizedShareLog) => {
    setSelectedShareLog(log);
    if (hasApiAccessToken() && log.reportDbId && log.reportDbId > 0) {
      setLogDetailLoading(true);
      try {
        const res = await getLabReportShareHistoryApi(log.reportDbId);
        const items = extractShareHistoryArray(res);
        const normalized = normalizeShareHistoryItems(items, log.reportDbId, {
          id: log.reportId,
          patientName: log.recipientName,
        });
        const matched = normalized.find((item) => item.id === log.id) || normalized[0];
        if (matched) {
          setSelectedShareLog(matched);
        }
      } catch {
        // Keep existing log snapshot if refresh fails
      } finally {
        setLogDetailLoading(false);
      }
    }
  };

  const handleShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport || sendingShare) return;

    setSendingShare(true);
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
    } finally {
      setSendingShare(false);
    }
  };

  const allApprovedReports = useMemo(() => {
    const source = liveLoaded
      ? liveReports.map((item) => {
          const matchedOrder = findLiveOrder(liveOrders, item.test_order_id);
          const resolvedName = resolveLivePatientName(item) || resolveLivePatientName(matchedOrder);
          const rawPatientId = item.patient_id ?? item.patient?.id ?? matchedOrder?.patient_id ?? matchedOrder?.patient?.id;
          const rawPatientCode = item.patient_code ?? item.patient?.patient_code ?? matchedOrder?.patient_code;
          const matchedPatient = livePatients.find((p) => {
            if (!p) return false;
            if (rawPatientId != null && Number(p.id) === Number(rawPatientId)) return true;
            if (rawPatientCode && p.patient_code && String(p.patient_code) === String(rawPatientCode)) return true;
            if (resolvedName) {
              const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim().toLowerCase();
              const altName = String(p.name || p.full_name || '').trim().toLowerCase();
              const target = resolvedName.trim().toLowerCase();
              if (fullName === target || altName === target) return true;
            }
            return false;
          });
          const resolvedPhone = String(
            item.patient_phone ||
              item.patient_contact ||
              item.phone ||
              item.mobile_number ||
              item.patient?.phone ||
              matchedOrder?.patient_phone ||
              matchedOrder?.patient_contact ||
              matchedOrder?.patient?.phone ||
              matchedPatient?.phone ||
              matchedPatient?.mobile ||
              matchedPatient?.mobile_number ||
              matchedPatient?.phone_number ||
              matchedPatient?.contact ||
              ''
          ).trim();
          const resolvedEmail = String(
            item.patient_email ||
              item.patient?.email ||
              matchedOrder?.patient_email ||
              matchedOrder?.patient?.email ||
              matchedPatient?.email ||
              ''
          ).trim();

          return {
            id: item.report_number || `REP-${item.id}`,
            dbId: item.id,
            patientId: rawPatientId ?? matchedPatient?.id,
            patientName: resolvedName,
            testName: resolveLiveTestName(item) || resolveLiveTestName(matchedOrder),
            orderId: resolveLiveOrderNumber(matchedOrder, item.test_order_id),
            approvalDate: item.approved_at ? String(item.approved_at).split('T')[0] : '',
            approvedBy: item.approved_by_name || '',
            patientContact: resolvedPhone,
            patientEmail: resolvedEmail,
            status: item.status,
          };
        })
      : reports.map((item) => ({
          ...item,
          patientEmail: '',
        }));

    return source.filter((r) => String(r.status || '').toLowerCase().includes('approved'));
  }, [liveLoaded, liveReports, liveOrders, livePatients, reports]);

  const approvedReports = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return allApprovedReports;
    return allApprovedReports.filter((r) =>
      String(r.id || '').toLowerCase().includes(q) ||
      String(r.patientName || '').toLowerCase().includes(q) ||
      String(r.testName || '').toLowerCase().includes(q) ||
      String(r.orderId || '').toLowerCase().includes(q)
    );
  }, [allApprovedReports, searchQuery]);

  const combinedLogs = useMemo<NormalizedShareLog[]>(() => {
    const localLogs: NormalizedShareLog[] = resultShares.map((log) => ({
      id: log.id,
      reportId: log.reportId,
      recipientName: log.recipientName,
      email: log.email,
      mobileNumber: log.mobileNumber,
      subject: log.subject,
      message: log.message,
      sharedDate: log.sharedDate,
      sharedBy: log.sharedBy,
      method: log.method,
      deliveryStatus: log.deliveryStatus,
      isBackend: false,
    }));

    if (selectedHistoryReportId !== null) {
      const selectedReportObj = allApprovedReports.find((r) => Number(r.dbId) === selectedHistoryReportId);
      const matchingLocal = selectedReportObj
        ? localLogs.filter((l) => l.reportId === selectedReportObj.id)
        : [];
      const existing = [...selectedReportHistory, ...matchingLocal];
      if (existing.length > 0) return existing;
      if (selectedReportObj) {
        return [{
          id: '—',
          reportId: selectedReportObj.id,
          reportDbId: Number(selectedReportObj.dbId) || undefined,
          recipientName: selectedReportObj.patientName || '—',
          email: selectedReportObj.patientEmail || undefined,
          mobileNumber: selectedReportObj.patientContact || undefined,
          sharedDate: '—',
          sharedBy: '—',
          method: 'Email',
          deliveryStatus: 'Unsent',
          isUnsentPlaceholder: true,
        }];
      }
      return [];
    }

    const baseLogs = [...backendShareLogs, ...localLogs];
    const sharedReportIds = new Set(baseLogs.map((l) => l.reportId));
    const sharedDbIds = new Set(
      baseLogs.map((l) => Number(l.reportDbId)).filter((id) => Number.isFinite(id) && id > 0)
    );

    const unsentLogs: NormalizedShareLog[] = allApprovedReports
      .filter((r) => {
        const dbId = Number(r.dbId);
        return !sharedReportIds.has(r.id) && !(Number.isFinite(dbId) && sharedDbIds.has(dbId));
      })
      .map((r) => ({
        id: '—',
        reportId: r.id,
        reportDbId: Number(r.dbId) || undefined,
        recipientName: r.patientName || '—',
        email: r.patientEmail || undefined,
        mobileNumber: r.patientContact || undefined,
        sharedDate: '—',
        sharedBy: '—',
        method: 'Email',
        deliveryStatus: 'Unsent',
        isUnsentPlaceholder: true,
      }));

    return [...baseLogs, ...unsentLogs];
  }, [selectedHistoryReportId, selectedReportHistory, backendShareLogs, resultShares, allApprovedReports]);

  const shareCountByReport = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of [...backendShareLogs, ...resultShares]) {
      if (log.deliveryStatus !== 'Unsent') {
        map.set(log.reportId, (map.get(log.reportId) || 0) + 1);
      }
    }
    return map;
  }, [backendShareLogs, resultShares]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return combinedLogs;
    return combinedLogs.filter((log) => {
      return (
        String(log.id || '').toLowerCase().includes(q) ||
        String(log.reportId || '').toLowerCase().includes(q) ||
        String(log.recipientName || '').toLowerCase().includes(q) ||
        String(log.email || '').toLowerCase().includes(q) ||
        String(log.subject || '').toLowerCase().includes(q) ||
        String(log.message || '').toLowerCase().includes(q) ||
        String(log.method || '').toLowerCase().includes(q) ||
        String(log.deliveryStatus || '').toLowerCase().includes(q)
      );
    });
  }, [combinedLogs, searchQuery]);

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
        <RefreshButton
          onRefresh={async () => {
            await refreshOrders();
            await fetchLiveSharingData();
            if (selectedHistoryReportId !== null) {
              const selectedObj = allApprovedReports.find((r) => Number(r.dbId) === selectedHistoryReportId);
              await fetchShareHistoryForReport(selectedHistoryReportId, selectedObj);
            }
          }}
        />
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Navigation Tabs and Search */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="flex gap-2 bg-white/5 border border-white/10 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('approved')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'approved'
                  ? 'bg-cyan-500 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {t('labResultSharingPage.tabs.approvedReports', 'Approved Reports ({{count}})', { count: approvedReports.length })}
            </button>
            <button
              onClick={() => {
                setSelectedHistoryReportId(null);
                setSelectedReportHistory([]);
                setActiveTab('logs');
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
                  ? t('labResultSharingPage.search.approvedPlaceholder', 'Name or Report ID')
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
          ) : (loading || !liveLoaded || (activeTab === 'logs' && historyLoading)) && (activeTab === 'approved' ? approvedReportsWithSr.length === 0 : true) ? (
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
                  key: 'shareStatus',
                  label: t('labResultSharingPage.table.shareStatus', 'Share Status'),
                  render: (row) => {
                    const count = shareCountByReport.get(row.id) || 0;
                    return count > 0 ? (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        <Send size={10} />
                        {t('labResultSharingPage.shareStatuses.sentCount', 'Sent ({{count}})', { count })}
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-amber-500/10 text-amber-500 border border-amber-500/20">
                        <Clock size={10} />
                        {t('labResultSharingPage.deliveryStatuses.Unsent', 'Unsent')}
                      </span>
                    );
                  }
                },
                {
                  key: 'actions',
                  label: t('labResultSharingPage.table.actions', 'Actions'),
                  render: (row) => (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => handleOpenShare(row)}
                        className="bg-cyan-500 hover:bg-cyan-600 text-white text-[9px] h-6 px-2.5 font-bold"
                      >
                        <Share2 size={10} className="mr-1.5" />
                        {t('labResultSharingPage.table.transmitResults', 'Transmit Results')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleViewReportHistory(row)}
                        className="text-[9px] h-6 px-2 font-semibold border-neutral-200 dark:border-white/15 text-neutral-700 dark:text-neutral-200"
                      >
                        <History size={10} className="mr-1" />
                        {t('labResultSharingPage.table.history', 'History')}
                      </Button>
                    </div>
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
                {
                  key: 'recipientName',
                  label: t('labResultSharingPage.table.recipient', 'Recipient'),
                  render: (row) => (
                    <div className="flex flex-col">
                      <span className="font-medium">{row.recipientName}</span>
                      {(row.email || row.mobileNumber) && (
                        <span className="text-[10px] text-neutral-400">{row.email || row.mobileNumber}</span>
                      )}
                    </div>
                  )
                },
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
                      'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                    }`}>
                      {row.deliveryStatus === 'Delivered' && <CheckCircle2 size={10} />}
                      {row.deliveryStatus === 'Sent' && <Send size={10} />}
                      {row.deliveryStatus === 'Failed' && <X size={10} />}
                      {(row.deliveryStatus === 'Unsent' || row.deliveryStatus === 'Pending') && <Clock size={10} />}
                      {t(`labResultSharingPage.deliveryStatuses.${row.deliveryStatus}`, row.deliveryStatus)}
                    </span>
                  )
                },
                {
                  key: 'actions',
                  label: t('labResultSharingPage.table.actions', 'Actions'),
                  render: (row) => (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => { void handleOpenLogDetail(row); }}
                        className="bg-[#0096B4] hover:bg-[#00829c] text-white text-[9px] h-6 px-2.5 font-bold cursor-pointer"
                      >
                        <Eye size={10} className="mr-1.5" />
                        {t('labResultSharingPage.table.view', 'View')}
                      </Button>
                    </div>
                  )
                }
              ]}
              data={filteredLogsWithSr}
              onRowClick={(row) => { void handleOpenLogDetail(row); }}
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
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowShareModal(false)} disabled={sendingShare} className="text-neutral-700 border-neutral-200 hover:bg-white">
                    {t('labResultSharingPage.modal.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" type="submit" disabled={sendingShare} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    {sendingShare ? <Loader2 size={12} className="mr-1.5 animate-spin" /> : <Send size={12} className="mr-1.5" />}
                    {sendingShare ? t('labResultSharingPage.modal.sending', 'Sending...') : t('labResultSharingPage.modal.submit', 'Send / Publish')}
                  </Button>
                </div>

                {/* Selected Report Share History */}
                <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                      <History size={12} className="text-cyan-400" />
                      {t('labResultSharingPage.modal.shareHistoryTitle', 'Share History')}
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      {selectedReportHistory.length}
                    </span>
                  </div>

                  {historyLoading ? (
                    <div className="flex items-center gap-2 py-3 text-xs text-neutral-400">
                      <Loader2 size={14} className="animate-spin text-cyan-400" />
                      <span>{t('labResultSharingPage.modal.loadingHistory', 'Loading share history...')}</span>
                    </div>
                  ) : selectedReportHistory.length === 0 ? (
                    <p className="text-[11px] text-neutral-400 py-2">
                      {t('labResultSharingPage.modal.noHistory', 'No previous sharing records found for this report.')}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {selectedReportHistory.map((item) => (
                        <div key={item.id} className="p-2.5 rounded-lg border border-white/10 bg-white/5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                              {getMethodIcon(item.method)}
                              <span>{item.email || item.mobileNumber || item.recipientName}</span>
                            </span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                              {t(`labResultSharingPage.deliveryStatuses.${item.deliveryStatus}`, item.deliveryStatus)}
                            </span>
                          </div>
                          {item.subject && (
                            <p className="text-[11px] font-medium truncate">{item.subject}</p>
                          )}
                          {item.message && (
                            <p className="text-[10px] text-neutral-400 line-clamp-2">{item.message}</p>
                          )}
                          <div className="flex items-center justify-between text-[10px] text-neutral-400 pt-0.5">
                            <span>{item.sharedBy}</span>
                            <span>{item.sharedDate}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>

      {/* Sharing Response Detail Drawer */}
      <Sheet open={!!selectedShareLog} onOpenChange={(val) => { if (!val) setSelectedShareLog(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <Eye className="text-cyan-400" size={16} />
              {t('labResultSharingPage.responseModal.title', 'Sharing Response Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedShareLog && (
              <div className="space-y-4 text-xs">
                {logDetailLoading && (
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <Loader2 size={14} className="animate-spin text-cyan-400" />
                    <span>{t('labResultSharingPage.responseModal.refreshing', 'Refreshing response details...')}</span>
                  </div>
                )}

                <DetailViewGrid>
                  <DetailViewField
                    label={t('labResultSharingPage.table.shareId', 'Share ID')}
                    value={selectedShareLog.id}
                    variant="mono"
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.reportId', 'Report ID')}
                    value={selectedShareLog.reportId}
                    variant="highlight"
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.recipient', 'Recipient')}
                    value={selectedShareLog.recipientName}
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.responseModal.contact', 'Email / Contact')}
                    value={selectedShareLog.email || selectedShareLog.mobileNumber || selectedShareLog.recipientDetails}
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.method', 'Method')}
                    value={t(`labResultSharingPage.methods.${selectedShareLog.method}`, selectedShareLog.method)}
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.logisticsStatus', 'Logistics Status')}
                    value={t(`labResultSharingPage.deliveryStatuses.${selectedShareLog.deliveryStatus}`, selectedShareLog.deliveryStatus)}
                    variant="badge"
                    badgeActive={selectedShareLog.deliveryStatus !== 'Failed'}
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.sharedBy', 'Shared By')}
                    value={selectedShareLog.sharedByEmail ? `${selectedShareLog.sharedBy} (${selectedShareLog.sharedByEmail})` : selectedShareLog.sharedBy}
                  />
                  <DetailViewField
                    label={t('labResultSharingPage.table.sharedDate', 'Shared Date')}
                    value={selectedShareLog.sharedDate}
                  />
                </DetailViewGrid>

                {(selectedShareLog.subject || selectedShareLog.message) && (
                  <div className="bg-neutral-50 dark:bg-[#0b0f19]/50 p-4 rounded-xl border border-neutral-150 dark:border-white/10 space-y-3">
                    <DetailViewField
                      label={t('labResultSharingPage.responseModal.subject', 'Subject')}
                      value={selectedShareLog.subject}
                    />
                    <DetailViewField
                      label={t('labResultSharingPage.responseModal.message', 'Message')}
                      value={selectedShareLog.message}
                    />
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() => setSelectedShareLog(null)}
                    className="text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/15"
                  >
                    {t('labResultSharingPage.responseModal.close', 'Close')}
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}
