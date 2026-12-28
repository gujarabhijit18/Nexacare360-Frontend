import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, Beaker, ShieldCheck, X, FileUp, Loader2, Eye, Pencil, Plus, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { Pagination } from '@/components/ui/Pagination';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import {
  hasApiAccessToken,
  listLabOrdersApi,
  listLabTestsApi,
  listLabResultsApi,
  listLabSamplesApi,
  getLabResultByIdApi,
  enterLabResultApi,
  updateLabResultApi,
  updateLabOrderApi
} from '@/api/api';
import {
  resolveLivePatientName,
  resolveLiveTestName,
  resolveLiveOrderNumber,
} from '../services/labLiveMappers';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import {
  TableLoadingSkeleton,
  EmptyDataState,
  QueryErrorState
} from '@/shared/performance';

function toPositiveIntId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const parsed = parseInt(value.trim(), 10);
    return parsed > 0 ? parsed : null;
  }
  return null;
}

function getNumericResultId(result: any): number | null {
  if (!result || result.isStatusOnly) return null;
  return toPositiveIntId(result.dbId) ?? toPositiveIntId(result.id) ?? toPositiveIntId(result.result_id);
}

function extractApiList(res: any): any[] {
  const items = res?.data?.items ?? res?.data ?? res?.items ?? [];
  return Array.isArray(items) ? items.filter(Boolean) : [];
}

function mapApiPriority(raw?: string): 'Normal' | 'Urgent' | 'Critical' {
  const p = String(raw || '').toLowerCase();
  if (p === 'critical' || p === 'stat') return 'Critical';
  if (p === 'urgent' || p === 'high') return 'Urgent';
  return 'Normal';
}

function mapApiOrderStatus(raw?: string): string {
  const s = String(raw || '').toLowerCase().replace(/\s+/g, '_');
  if (s.includes('pending_approval')) return 'Pending Approval';
  if (s.includes('approved')) return 'Approved';
  if (s.includes('completed')) return 'Completed';
  if (s.includes('processing')) return 'Processing';
  if (s.includes('rejected')) return 'Rejected';
  if (s.includes('failed')) return 'Failed';
  if (s.includes('progress') || s.includes('collected') || s.includes('sent_to_lab')) {
    return 'In Progress';
  }
  return 'Pending';
}

function toBackendStatus(displayStatus?: string): string {
  const s = String(displayStatus || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (s === 'pending_approval') return 'pending_approval';
  if (s === 'in_progress') return 'in_progress';
  if (s === 'processing') return 'processing';
  if (s === 'completed') return 'completed';
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  if (s === 'pending') return 'pending';
  return s || 'in_progress';
}

function normalizeResultStatus(raw?: string): string {
  const s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (s === 'pending_approval') return 'Pending Approval';
  if (s === 'in_progress') return 'In Progress';
  if (s === 'processing') return 'Processing';
  if (s === 'completed') return 'Completed';
  if (s === 'approved') return 'Approved';
  if (s === 'rejected') return 'Rejected';
  if (s === 'pending') return 'Pending';
  return raw ? String(raw) : 'In Progress';
}

function resolveApiPatientName(item: any): string {
  return resolveLivePatientName(item);
}

function resolveApiTestName(item: any, tests: any[]): string {
  return resolveLiveTestName(item, tests);
}

export function LabTestProcessingPage() {
  const { t } = useTranslation();
  const { samples, testResults, submitForApproval, refreshOrders, loading, error } = useLab();
  const { toast } = useToast();

  const getPriorityLabel = (priority: string) => {
    const key = String(priority || '').toLowerCase();
    if (key === 'critical' || key === 'stat') return t('labTestProcessingPage.priority.critical');
    if (key === 'urgent' || key === 'high') return t('labTestProcessingPage.priority.urgent');
    if (key === 'normal') return t('labTestProcessingPage.priority.normal');
    return priority || t('labTestProcessingPage.priority.normal');
  };

  const getStatusLabel = (status: string) => {
    const s = String(status || '').toLowerCase().replace(/\s+/g, '_');
    if (s.includes('pending_collection')) return t('labTestProcessingPage.status.pendingCollection');
    if (s.includes('pending_approval')) return t('labTestProcessingPage.status.pendingApproval');
    if (s.includes('sent_to_lab')) return t('labTestProcessingPage.status.sentToLab');
    if (s.includes('in_progress') || s === 'in progress') return t('labTestProcessingPage.status.inProgress');
    if (s.includes('processing')) return t('labTestProcessingPage.status.processing');
    if (s.includes('collected')) return t('labTestProcessingPage.status.collected');
    if (s.includes('completed')) return t('labTestProcessingPage.status.completed');
    if (s.includes('approved')) return t('labTestProcessingPage.status.approved');
    if (s.includes('rejected')) return t('labTestProcessingPage.status.rejected');
    if (s.includes('failed')) return t('labTestProcessingPage.status.failed');
    if (s.includes('draft')) return t('labTestProcessingPage.status.draft');
    if (s.includes('pending')) return t('labTestProcessingPage.status.pending');
    return status || t('labTestProcessingPage.status.pending');
  };

  const getFlagLabel = (flag: string) => {
    const f = String(flag || '').toLowerCase();
    if (f.startsWith('critical')) return t('labTestProcessingPage.flags.critical');
    if (f.startsWith('abnormal')) return t('labTestProcessingPage.flags.abnormal');
    return t('labTestProcessingPage.flags.normal');
  };

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [testTypeFilter, setTestTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [liveOrders, setLiveOrders] = useState<any[]>([]);
  const [liveTests, setLiveTests] = useState<any[]>([]);
  const [liveSamples, setLiveSamples] = useState<any[]>([]);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [liveOrdersLoaded, setLiveOrdersLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, testTypeFilter, statusFilter]);

  // Modals & Action Modes: 'enter' (POST) | 'view' (GET) | 'update' (PUT)
  const [showResultForm, setShowResultForm] = useState(false);
  const [formMode, setFormMode] = useState<'enter' | 'view' | 'update'>('enter');
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isStandaloneEnter, setIsStandaloneEnter] = useState(false);
  const [selectedResultId, setSelectedResultId] = useState<number | null>(null);
  const [sampleDbId, setSampleDbId] = useState<number | null>(null);
  const [sampleId, setSampleId] = useState<string | number>('');
  const [sampleCodeDisplay, setSampleCodeDisplay] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);



  // Form Fields
  const [parameterName, setParameterName] = useState('');
  const [resultValue, setResultValue] = useState('');
  const [unit, setUnit] = useState('');
  const [normalRange, setNormalRange] = useState('');
  const [abnormalFlag, setAbnormalFlag] = useState<'Normal' | 'Abnormal' | 'Critical'>('Normal');
  const [remarks, setRemarks] = useState('');
  const [resultStatus, setResultStatus] = useState('Pending');
  const [enteredAt, setEnteredAt] = useState('');
  const [formErrors, setFormErrors] = useState<{ unit?: string; normalRange?: string }>({});

  useEffect(() => {
    if (!showResultForm) {
      setFormErrors({});
    }
  }, [showResultForm]);

  // Attachment state & file upload
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>>([]);
  const [documentFile, setDocumentFile] = useState<File | null>(null);

  const fetchLiveOrders = async () => {
    if (!hasApiAccessToken()) {
      setLiveOrders([]);
      setLiveOrdersLoaded(true);
      return;
    }
    try {
      const res = await listLabOrdersApi({ page: 1, size: 500 });
      setLiveOrders(extractApiList(res));
    } catch (err) {
      console.warn('Failed to load live lab orders:', err);
      setLiveOrders([]);
    } finally {
      setLiveOrdersLoaded(true);
    }
  };

  const fetchLiveTests = async () => {
    if (!hasApiAccessToken()) {
      setLiveTests([]);
      return;
    }
    try {
      const res = await listLabTestsApi({ page: 1, size: 500 });
      setLiveTests(extractApiList(res));
    } catch (err) {
      console.warn('Failed to load live lab tests:', err);
      setLiveTests([]);
    }
  };

  const fetchLiveSamples = async () => {
    if (hasApiAccessToken()) {
      try {
        const res = await listLabSamplesApi({ page: 1, size: 500 });
        setLiveSamples(extractApiList(res));
      } catch (err) {
        console.warn('Failed to load live lab samples:', err);
      }
    }
  };

  const fetchLiveResults = async () => {
    if (hasApiAccessToken()) {
      try {
        const res = await listLabResultsApi({ page: 1, size: 500 });
        setLiveResults(extractApiList(res));
      } catch (err) {
        console.warn('Failed to load live lab results:', err);
      }
    }
  };

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        try {
          await Promise.all([
            refreshOrders(),
            fetchLiveOrders(),
            fetchLiveTests(),
            fetchLiveSamples(),
            fetchLiveResults()
          ]);
        } catch (err) {
          console.error('Failed to load initial lab results and samples:', err);
        }
      } else {
        setLiveOrdersLoaded(true);
      }
    };
    initLoad();
  }, []);

  const findSampleForOrder = (order: any) => {
    if (!order) return null;
    const orderDbId = typeof order?.dbId === 'number' && !isNaN(order.dbId)
      ? order.dbId
      : (typeof order?.id === 'number' && !isNaN(order.id)
        ? order.id
        : (/^\d+$/.test(String(order?.id || '')) ? Number(order.id) : undefined));

    const orderSampleCode = order.sampleCode || order.sample_code || (typeof order.sampleId === 'string' ? order.sampleId : '');

    // 1. Check live API samples by test_order_id, sample_code, or ID
    if (liveSamples.length > 0) {
      const match = liveSamples.find(s =>
        s && (
          (orderDbId !== undefined && Number(s.test_order_id) === Number(orderDbId)) ||
          (order.id && (String(s.test_order_id) === String(order.id) || s.order_number === order.id)) ||
          (order.sampleId && typeof order.sampleId === 'number' && Number(s.id) === Number(order.sampleId)) ||
          (orderSampleCode && (s.sample_code === orderSampleCode || String(s.id) === orderSampleCode)) ||
          (s.sample_code && (s.sample_code === order.sampleId || s.sample_code === order.sampleCode))
        )
      );
      if (match) {
        const rawDbId = typeof match.id === 'number' ? match.id : Number(match.id);
        const code = match.sample_code || '';
        return {
          ...match,
          id: rawDbId,
          dbId: rawDbId,
          sample_code: code,
          sample_type: match.sample_type,
          test_order_id: match.test_order_id || orderDbId,
        };
      }
    }

    // 2. Check context samples by testOrderId or orderId or sampleCode
    if (samples && samples.length > 0) {
      const ctxMatch = samples.find(s =>
        s && (
          (orderDbId !== undefined && s.testOrderId && Number(s.testOrderId) === Number(orderDbId)) ||
          (order.id && s.orderId === order.id) ||
          (orderSampleCode && (s.id === orderSampleCode || (s as any).sampleCode === orderSampleCode)) ||
          (order.sampleId && typeof order.sampleId === 'number' && s.dbId && Number(s.dbId) === Number(order.sampleId)) ||
          (order.sampleId && (s.id === String(order.sampleId) || (s as any).sampleCode === String(order.sampleId)))
        )
      );
      if (ctxMatch) {
        const rawDbId = typeof ctxMatch.dbId === 'number' && !isNaN(ctxMatch.dbId)
          ? ctxMatch.dbId
          : (typeof ctxMatch.id === 'number' && !isNaN(ctxMatch.id)
            ? ctxMatch.id
            : (/^\d+$/.test(String(ctxMatch.dbId || '')) ? Number(ctxMatch.dbId) : undefined));
        const code = (ctxMatch as any).sample_code || (ctxMatch as any).sampleCode || (typeof ctxMatch.id === 'string' && !/^\d+$/.test(ctxMatch.id) ? ctxMatch.id : '');
        return {
          ...ctxMatch,
          id: rawDbId || code,
          dbId: rawDbId,
          sample_code: code,
          sample_type: ctxMatch.sampleType,
          test_order_id: ctxMatch.testOrderId || orderDbId,
        };
      }
    }

    // 3. Fallback to sample id attached directly on order
    if (order.sample_id || order.sampleId || order.sampleCode || order.sample_code) {
      const sId = order.sample_id || order.sampleId;
      const numericId = typeof sId === 'number' && !isNaN(sId)
        ? sId
        : (/^\d+$/.test(String(sId || '')) ? Number(sId) : undefined);
      const sCode = order.sampleCode || order.sample_code || (typeof sId === 'string' && !/^\d+$/.test(sId) ? sId : '');
      return {
        id: numericId || sCode,
        dbId: numericId,
        sample_code: sCode,
        sample_type: order.sample_type || order.sampleType || '',
      };
    }

    return null;
  };

  const findSampleForOrderAsync = async (order: any) => {
    const existing = findSampleForOrder(order);
    if (existing && typeof existing.dbId === 'number') return existing;

    if (hasApiAccessToken() && order) {
      const orderDbId = typeof order?.dbId === 'number' && !isNaN(order.dbId)
        ? order.dbId
        : (typeof order?.id === 'number' && !isNaN(order.id)
          ? order.id
          : (/^\d+$/.test(String(order?.id || '')) ? Number(order.id) : undefined));
      const orderSampleCode = order.sampleCode || order.sample_code || (typeof order.sampleId === 'string' ? order.sampleId : '');
      try {
        const res = orderDbId
          ? await listLabSamplesApi({ test_order_id: orderDbId })
          : await listLabSamplesApi({ q: orderSampleCode || order.id, page: 1, size: 50 });
        const items = (res as any)?.data?.items || (res as any)?.data || [];
        if (Array.isArray(items) && items.length > 0) {
          const matched = (orderSampleCode ? items.find((s: any) => s.sample_code === orderSampleCode || String(s.id) === orderSampleCode) : null)
            || (orderDbId ? items.find((s: any) => Number(s.test_order_id) === Number(orderDbId)) : null)
            || items.find((s: any) => s.order_number === order.id || String(s.test_order_id) === String(order.id));
          if (matched) {
            const rawDbId = toPositiveIntId(matched.id);
            if (!rawDbId) return existing || null;
            setLiveSamples(prev => {
              const ids = new Set(prev.map(p => p.id));
              const newOnes = items.filter((it: any) => !ids.has(it.id));
              return [...prev, ...newOnes];
            });
            return {
              ...matched,
              id: rawDbId,
              dbId: rawDbId,
              sample_code: matched.sample_code || '',
              sample_type: matched.sample_type,
              test_order_id: matched.test_order_id || orderDbId,
            };
          }
        }
      } catch (err) {
        console.warn('Could not query sample by test_order_id:', err);
      }
    }
    return existing || null;
  };

  const resolveSampleData = (order: any, specificSample?: any) => {
    const sample = specificSample || findSampleForOrder(order);
    const dbId = typeof sample?.dbId === 'number' && !isNaN(sample.dbId)
      ? sample.dbId
      : (typeof sample?.id === 'number' && !isNaN(sample.id)
        ? sample.id
        : (/^\d+$/.test(String(sample?.dbId || '')) ? Number(sample.dbId) : undefined));
    const code = sample?.sample_code || sample?.code || (typeof sample?.id === 'string' && !/^\d+$/.test(sample.id) ? sample.id : '');
    return {
      dbId,
      code: code || '',
      type: sample?.sample_type || sample?.sampleType || '',
    };
  };

  const getOrderResult = (order: any) => {
    if (!order) return null;
    const orderDbId = typeof order?.dbId === 'number' && !isNaN(order.dbId)
      ? order.dbId
      : (typeof order?.id === 'number' && !isNaN(order.id)
        ? order.id
        : (/^\d+$/.test(String(order?.id || '')) ? Number(order.id) : undefined));

    const sData = resolveSampleData(order);
    const sampleDbId = sData?.dbId;

    // 1. Direct result properties attached to order
    if (order.result || order.testResult || order.resultValue || order.result_value || order.resultId) {
      return order.result || order.testResult || order;
    }

    // 2. Check live API results
    if (liveResults && liveResults.length > 0) {
      const match = liveResults.find(r =>
        (orderDbId !== undefined && (Number(r.test_order_id) === Number(orderDbId) || Number(r.order_id) === Number(orderDbId))) ||
        (order.id && (String(r.test_order_id) === String(order.id) || String(r.order_number) === String(order.id))) ||
        (sampleDbId && Number(r.sample_id) === Number(sampleDbId)) ||
        (order.sampleId && Number(r.sample_id) === Number(order.sampleId))
      );
      if (match) return match;
    }

    // 3. Check context testResults
    if (testResults && testResults.length > 0) {
      const ctxMatch = testResults.find(r =>
        r.orderId === order.id ||
        (orderDbId !== undefined && (r.orderId === String(orderDbId) || r.orderId === `ORD-${orderDbId}`)) ||
        (order.resultId && (r.id === String(order.resultId) || r.dbId === Number(order.resultId)))
      );
      if (ctxMatch) return ctxMatch;
    }

    // 4. Completed / Approved status indicates result is already entered
    if (order.status === 'Completed' || order.status === 'Approved') {
      return { status: order.status, isStatusOnly: true };
    }

    return null;
  };

  const hasEnteredResult = (order: any) => {
    return Boolean(getOrderResult(order));
  };

  const fetchResultForOrder = async (order: any) => {
    if (!order) return null;

    const memoryResult = getOrderResult(order);
    if (memoryResult && !memoryResult.isStatusOnly && (memoryResult.result_value || memoryResult.resultValue)) {
      return memoryResult;
    }

    if (!hasApiAccessToken()) {
      return memoryResult && !memoryResult.isStatusOnly ? memoryResult : null;
    }

    const orderDbId = typeof order?.dbId === 'number' && !isNaN(order.dbId)
      ? order.dbId
      : (typeof order?.id === 'number' && !isNaN(order.id)
        ? order.id
        : (/^\d+$/.test(String(order?.id || '')) ? Number(order.id) : undefined));

    const sData = resolveSampleData(order);
    const sampleDbId = sData?.dbId;

    try {
      if (orderDbId) {
        const res = await listLabResultsApi({ test_order_id: Number(orderDbId) });
        const items = (res as any)?.data?.items ?? (res as any)?.data ?? (res as any)?.items;
        if (Array.isArray(items) && items.length > 0) {
          const resId = items[0].id;
          try {
            // GET /api/v1/lab/results/{result_id}
            const detailRes = await getLabResultByIdApi(resId);
            return (detailRes as any)?.data || items[0];
          } catch {
            return items[0];
          }
        }
      }
    } catch (err) {
      console.warn('Could not query results by test_order_id:', err);
    }

    try {
      const allRes = await listLabResultsApi({ page: 1, size: 500 });
      const allItems = (allRes as any)?.data?.items ?? (allRes as any)?.data ?? (allRes as any)?.items;
      if (Array.isArray(allItems)) {
        const found = allItems.find((r: any) =>
          (orderDbId && (Number(r.test_order_id) === Number(orderDbId) || Number(r.order_id) === Number(orderDbId))) ||
          (order.id && (String(r.test_order_id) === String(order.id) || String(r.order_number) === String(order.id))) ||
          (sampleDbId && Number(r.sample_id) === Number(sampleDbId)) ||
          (order.sampleId && Number(r.sample_id) === Number(order.sampleId))
        );
        if (found) {
          try {
            // GET /api/v1/lab/results/{result_id}
            const detailRes = await getLabResultByIdApi(found.id);
            return (detailRes as any)?.data || found;
          } catch {
            return found;
          }
        }
      }
    } catch (err) {
      console.warn('Could not list all results:', err);
    }

    return memoryResult && !memoryResult.isStatusOnly ? memoryResult : null;
  };

  // Standalone Enter Result (from top header button -> POST /api/v1/lab/results)
  const handleOpenStandaloneEnter = () => {
    setIsStandaloneEnter(true);
    setSelectedOrder(null);
    setFormMode('enter');
    setSelectedResultId(null);
    setDocumentFile(null);
    setUploadedFiles([]);
    setIsLoadingDetails(false);
    setSampleDbId(null);
    setSampleId('');
    setSampleCodeDisplay('');
    setParameterName('');
    setResultValue('');
    setUnit('');
    setNormalRange('');
    setAbnormalFlag('Normal');
    setRemarks('');
    setResultStatus('Pending');
    setEnteredAt('');
    setShowResultForm(true);
  };

  // Button 1: Enter Result (POST /api/v1/lab/results)
  const handleOpenEnter = async (order: any) => {
    setIsStandaloneEnter(false);
    setSelectedOrder(order);
    setFormMode('enter');
    setSelectedResultId(null);
    setDocumentFile(null);
    setUploadedFiles([]);
    setIsLoadingDetails(false);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || '';
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    setParameterName(order.testType || '');
    setResultValue('');
    setUnit('');
    setNormalRange('');
    setAbnormalFlag('Normal');
    setRemarks('');
    setResultStatus('Pending');
    setEnteredAt('');
    setShowResultForm(true);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || '';
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }
  };

  // Button 2: View Result (GET /api/v1/lab/results/{result_id})
  const handleOpenView = async (order: any) => {
    setIsStandaloneEnter(false);
    setSelectedOrder(order);
    setFormMode('view');
    setShowResultForm(true);
    setIsLoadingDetails(true);
    setDocumentFile(null);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || '';
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || '';
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }

    const existingResult = await fetchResultForOrder(order);

    if (existingResult) {
      setSelectedResultId(getNumericResultId(existingResult));
      if (existingResult.sample_id) {
        setSampleDbId(Number(existingResult.sample_id));
        const resCode = existingResult.sample_code || sampleCode;
        setSampleId(resCode || String(existingResult.sample_id));
        if (!sampleCode && resCode) {
          setSampleCodeDisplay(resCode);
        }
      }
      setParameterName(existingResult.parameter_name || order.testType || '');
      setResultValue(existingResult.result_value || '');
      setUnit(existingResult.unit || '');
      setNormalRange(existingResult.normal_range || '');
      setAbnormalFlag(existingResult.is_critical ? 'Critical' : 'Normal');
      setRemarks(existingResult.remark || existingResult.remarks || '');
      setResultStatus(existingResult.status || order.status || 'Pending');
      setEnteredAt(existingResult.entered_at || existingResult.created_at || '');

      if (existingResult.document_url) {
        setUploadedFiles([{ name: t('labTestProcessingPage.documentName'), type: 'pdf', url: existingResult.document_url }]);
      } else {
        setUploadedFiles([]);
      }
    } else {
      setSelectedResultId(null);
      setParameterName(order.testType || '');
      setResultValue('');
      setUnit('');
      setNormalRange('');
      setAbnormalFlag('Normal');
      setRemarks('');
      setResultStatus(order.status || 'Pending');
      setEnteredAt('');
      setUploadedFiles([]);
    }

    setIsLoadingDetails(false);
  };

  // Button 3: Update Result (PUT /api/v1/lab/results/{result_id})
  const handleOpenUpdate = async (order: any) => {
    setIsStandaloneEnter(false);
    setSelectedOrder(order);
    setFormMode('update');
    setShowResultForm(true);
    setIsLoadingDetails(true);
    setDocumentFile(null);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || '';
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || '';
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }

    const existingResult = await fetchResultForOrder(order);

    if (existingResult && !existingResult.isStatusOnly) {
      setSelectedResultId(getNumericResultId(existingResult));
      if (existingResult.sample_id || existingResult.sampleId) {
        const sId = Number(existingResult.sample_id || existingResult.sampleId);
        setSampleDbId(sId);
        const resCode = existingResult.sample_code || existingResult.sampleCode || sampleCode;
        setSampleId(resCode || String(sId));
        if (!sampleCode && resCode) {
          setSampleCodeDisplay(resCode);
        }
      }
      setParameterName(existingResult.parameter_name || existingResult.parameterName || existingResult.testName || order.testType || '');
      setResultValue(existingResult.result_value || existingResult.resultValue || '');
      setUnit(existingResult.unit || '');
      setNormalRange(existingResult.normal_range || existingResult.normalRange || '');
      const isCrit = existingResult.is_critical !== undefined ? Boolean(existingResult.is_critical) : existingResult.abnormalFlag === 'Critical';
      const isAbn = existingResult.abnormalFlag === 'Abnormal';
      setAbnormalFlag(isCrit ? 'Critical' : isAbn ? 'Abnormal' : 'Normal');
      setRemarks(existingResult.remark || existingResult.remarks || '');
      setResultStatus(normalizeResultStatus(existingResult.status || order.status || 'In Progress'));
      setEnteredAt(existingResult.entered_at || existingResult.created_at || existingResult.processedDate || '');

      if (existingResult.document_url || (existingResult.attachments && existingResult.attachments.length > 0)) {
        if (existingResult.document_url) {
          setUploadedFiles([{ name: t('labTestProcessingPage.documentName'), type: 'pdf', url: existingResult.document_url }]);
        } else {
          setUploadedFiles(existingResult.attachments);
        }
      } else {
        setUploadedFiles([]);
      }
    } else {
      // Keep in update mode, populate with existing order notes/template values
      setSelectedResultId(null);
      setParameterName(order.testType || '');
      setResultValue(order.resultValue || '');
      setUnit('');
      setNormalRange('');
      setRemarks('');
      setResultStatus(normalizeResultStatus(order.status || 'In Progress'));
      setEnteredAt('');
      setUploadedFiles([]);
    }

    setIsLoadingDetails(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setDocumentFile(file);
      const type = file.name.endsWith('.pdf') ? 'pdf' : file.name.match(/\.(jpeg|jpg|png|gif)$/i) ? 'image' : 'scan';

      const newFile = {
        name: file.name,
        type: type as any,
        url: '#',
      };

      setUploadedFiles(prev => [...prev, newFile]);
      toast.success(t('labTestProcessingPage.toasts.attachmentUploaded', { name: file.name }));
    }
  };

  const handleSaveResult = async () => {
    if (!selectedOrder && !isStandaloneEnter) return;
    if (!parameterName.trim()) {
      toast.error(t('labTestProcessingPage.parameterName'));
      return;
    }
    if (!resultValue.trim()) {
      toast.error(t('labTestProcessingPage.toasts.resultRequired'));
      return;
    }
    const nextErrors: { unit?: string; normalRange?: string } = {};
    if (!unit.trim()) {
      nextErrors.unit = t('labTestProcessingPage.validation.unitRequired', 'Unit of Measurement is required.');
    }
    if (!normalRange.trim()) {
      nextErrors.normalRange = t('labTestProcessingPage.validation.rangeRequired', 'Reference / Normal Range is required.');
    }
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      toast.error(
        nextErrors.unit && nextErrors.normalRange
          ? t('labTestProcessingPage.validation.unitAndRangeRequired', 'Unit of Measurement and Reference / Normal Range are required.')
          : nextErrors.unit || nextErrors.normalRange!
      );
      return;
    }
    setFormErrors({});
    if (!remarks.trim()) {
      toast.error(t('labTestProcessingPage.toasts.remarkRequired'));
      return;
    }

    setIsSubmitting(true);
    try {
      let cleanSampleId: number | null = toPositiveIntId(sampleDbId);
      if (!cleanSampleId && selectedOrder) {
        const sData = resolveSampleData(selectedOrder);
        cleanSampleId = toPositiveIntId(sData.dbId) ?? toPositiveIntId(selectedOrder.sampleId);
      }

      if (!cleanSampleId && selectedOrder) {
        const liveSample = await findSampleForOrderAsync(selectedOrder);
        const liveSampleId = toPositiveIntId(liveSample?.dbId) ?? toPositiveIntId(liveSample?.id);
        if (liveSampleId) {
          cleanSampleId = liveSampleId;
          setSampleDbId(cleanSampleId);
        }
      }

      const updateResultId = selectedResultId || (selectedOrder ? getNumericResultId(getOrderResult(selectedOrder)) : null);
      const orderDbId = selectedOrder ? (toPositiveIntId(selectedOrder.dbId) ?? toPositiveIntId(selectedOrder.id)) : null;
      const nextDisplayStatus = resultStatus || selectedOrder?.status || 'In Progress';
      const nextBackendStatus = toBackendStatus(nextDisplayStatus);

      if (updateResultId) {
        // PUT /api/v1/lab/results/{result_id}
        const updatePayload: any = {
          remark: remarks.trim() || 'Result updated',
          parameter_name: parameterName.trim() || null,
          result_value: resultValue.trim() || null,
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
          status: nextBackendStatus,
        };
        if (documentFile) {
          updatePayload.document = documentFile;
        }

        const updateRes = await updateLabResultApi(updateResultId, updatePayload);
        const updatedResultData = (updateRes as any)?.data;
        if (updatedResultData) {
          setLiveResults((prev) => {
            const exists = prev.some((r) => Number(r?.id) === Number(updateResultId));
            if (exists) {
              return prev.map((r) => (Number(r?.id) === Number(updateResultId) ? { ...r, ...updatedResultData } : r));
            }
            return [updatedResultData, ...prev];
          });
        }

        if (orderDbId) {
          try {
            await updateLabOrderApi(orderDbId, { status: nextBackendStatus });
          } catch (orderErr) {
            console.warn('Failed to update lab order status:', orderErr);
          }
          setLiveOrders((prev) =>
            prev.map((o) =>
              Number(o?.id) === Number(orderDbId)
                ? { ...o, status: nextBackendStatus }
                : o
            )
          );
        }

        toast.success(t('labTestProcessingPage.toasts.updated'));
      } else {
        if (!cleanSampleId) {
          toast.error(t('labTestProcessingPage.toasts.noSample'));
          return;
        }
        // POST /api/v1/lab/results
        const enterPayload: any = {
          sample_id: cleanSampleId,
          parameter_name: parameterName.trim() || selectedOrder?.testType || 'Diagnostic Test',
          result_value: resultValue.trim(),
          remark: remarks.trim() || 'Result recorded',
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
        };
        if (documentFile) {
          enterPayload.document = documentFile;
        }

        const res = await enterLabResultApi(enterPayload);
        const createdResultData = (res as any)?.data;
        const createdResultId = toPositiveIntId(createdResultData?.id);
        if (createdResultId) {
          setSelectedResultId(createdResultId);
        }
        if (createdResultData) {
          setLiveResults((prev) => [createdResultData, ...prev]);
        }
        toast.success(t('labTestProcessingPage.toasts.entered'));
      }

      await Promise.all([refreshOrders(), fetchLiveOrders(), fetchLiveResults()]);
      setShowResultForm(false);
    } catch (err) {
      showApiError(err, formMode === 'update' ? t('labTestProcessingPage.toasts.updateFailed') : t('labTestProcessingPage.toasts.enterFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitApproval = async () => {
    if (!selectedOrder) return;
    if (!resultValue.trim()) {
      toast.error(t('labTestProcessingPage.toasts.resultBeforeApproval'));
      return;
    }
    if (!remarks.trim()) {
      toast.error(t('labTestProcessingPage.toasts.remarkBeforeApproval'));
      return;
    }

    setIsSubmitting(true);
    try {
      let cleanSampleId: number | null = toPositiveIntId(sampleDbId);
      if (!cleanSampleId) {
        const sData = resolveSampleData(selectedOrder);
        cleanSampleId = toPositiveIntId(sData.dbId) ?? toPositiveIntId(selectedOrder.sampleId);
      }

      if (!cleanSampleId) {
        const liveSample = await findSampleForOrderAsync(selectedOrder);
        const liveSampleId = toPositiveIntId(liveSample?.dbId) ?? toPositiveIntId(liveSample?.id);
        if (liveSampleId) {
          cleanSampleId = liveSampleId;
          setSampleDbId(cleanSampleId);
        }
      }

      const updateResultId = selectedResultId || getNumericResultId(getOrderResult(selectedOrder));
      let resultDbId = updateResultId;

      if (updateResultId) {
        // PUT /api/v1/lab/results/{result_id}
        const updatePayload: any = {
          remark: remarks.trim() || 'Result submitted for approval',
          parameter_name: parameterName.trim() || null,
          result_value: resultValue.trim() || null,
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
          status: 'In Progress',
        };
        if (documentFile) {
          updatePayload.document = documentFile;
        }
        await updateLabResultApi(updateResultId, updatePayload);
      } else {
        if (!cleanSampleId) {
          toast.error(t('labTestProcessingPage.toasts.noSample'));
          return;
        }
        // POST /api/v1/lab/results
        const enterPayload: any = {
          sample_id: cleanSampleId,
          parameter_name: parameterName.trim() || selectedOrder.testType || 'Diagnostic Test',
          result_value: resultValue.trim(),
          remark: remarks.trim() || 'Result recorded for approval',
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
        };
        if (documentFile) {
          enterPayload.document = documentFile;
        }
        const res = await enterLabResultApi(enterPayload);
        resultDbId = toPositiveIntId((res as any)?.data?.id);
      }

      const numericResultId = toPositiveIntId(resultDbId);
      if (!numericResultId) {
        toast.error(t('labTestProcessingPage.toasts.resultIdRequired'));
        return;
      }

      await submitForApproval(selectedOrder.id, numericResultId);
      toast.success(t('labTestProcessingPage.toasts.submitted'));
      await Promise.all([refreshOrders(), fetchLiveOrders(), fetchLiveResults()]);
      setShowResultForm(false);
      setSelectedOrder(null);
    } catch (err: any) {
      console.error(err);
      showApiError(err, t('labTestProcessingPage.toasts.submitFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const testTypeOptions = useMemo(() => {
    const uniqueTypes = new Set<string>();
    liveTests.filter(Boolean).forEach((test) => {
      const name = String(test.test_name || test.name || test.testName || test.title || '').trim();
      if (name && name !== '—') {
        uniqueTypes.add(name);
      }
    });
    if (liveOrdersLoaded) {
      liveOrders.filter(Boolean).forEach((item) => {
        const testName = resolveApiTestName(item, liveTests);
        if (testName && testName !== '—') {
          uniqueTypes.add(testName);
        }
      });
    }
    return Array.from(uniqueTypes).sort((a, b) => a.localeCompare(b));
  }, [liveTests, liveOrders, liveOrdersLoaded]);

  const allOrders = useMemo(() => {
    if (!liveOrdersLoaded) return [];

    const orderRows = liveOrders.filter(Boolean).map((item) => {
      const dbId = toPositiveIntId(item.id ?? item.test_order_id ?? item.order_id);
      const matchedResult = liveResults.find(
        (r) =>
          r &&
          ((dbId != null && (Number(r.test_order_id) === Number(dbId) || Number(r.order_id) === Number(dbId))) ||
            (item.order_number && String(r.order_number) === String(item.order_number)))
      );
      const orderStatusMapped = mapApiOrderStatus(item.status);
      const effectiveStatus =
        orderStatusMapped === 'Approved'
          ? 'Approved'
          : matchedResult?.status
            ? mapApiOrderStatus(matchedResult.status)
            : orderStatusMapped;

      return {
        ...item,
        id: resolveLiveOrderNumber(item, dbId) || item.order_number || matchedResult?.order_number || (dbId ? `ORD-${dbId}` : ''),
        dbId: dbId ?? undefined,
        testOrderId: dbId ?? toPositiveIntId(matchedResult?.test_order_id ?? matchedResult?.order_id) ?? undefined,
        patientId: item.patient_id != null ? String(item.patient_id) : (matchedResult?.patient_id != null ? String(matchedResult.patient_id) : ''),
        patientName: resolveApiPatientName(item) || resolveApiPatientName(matchedResult),
        testType: resolveApiTestName(item, liveTests) || resolveApiTestName(matchedResult, liveTests),
        priority: mapApiPriority(item.priority || matchedResult?.priority),
        status: effectiveStatus,
        notes: item.notes || matchedResult?.remark || matchedResult?.remarks || '',
        sample_id: item.sample_id ?? matchedResult?.sample_id,
        sample_code: item.sample_code || matchedResult?.sample_code,
        sample_type: item.sample_type || matchedResult?.sample_type,
        resultId: matchedResult?.id ?? null,
        parameterName: matchedResult?.parameter_name || '',
      };
    });

    // Include any /lab/results records whose order is not already in liveOrders
    const coveredOrderIds = new Set(orderRows.map((o) => o.dbId).filter((id): id is number => id != null));
    const coveredOrderNums = new Set(orderRows.map((o) => String(o.id || '').toUpperCase()).filter(Boolean));
    liveResults.filter(Boolean).forEach((r) => {
      const rOrderId = toPositiveIntId(r.test_order_id ?? r.order_id);
      const rOrderNum = resolveLiveOrderNumber(r, rOrderId) || r.order_number || (rOrderId ? `ORD-${rOrderId}` : '');
      if ((rOrderId != null && coveredOrderIds.has(rOrderId)) || (rOrderNum && coveredOrderNums.has(rOrderNum.toUpperCase()))) {
        return;
      }
      orderRows.push({
        ...r,
        id: rOrderNum || (r.id != null ? `RES-${r.id}` : ''),
        dbId: rOrderId ?? undefined,
        testOrderId: rOrderId ?? undefined,
        patientId: r.patient_id != null ? String(r.patient_id) : '',
        patientName: resolveApiPatientName(r),
        testType: resolveApiTestName(r, liveTests) || r.parameter_name || '',
        priority: mapApiPriority(r.priority || (r.is_critical ? 'critical' : 'normal')),
        status: mapApiOrderStatus(r.status || 'completed'),
        notes: r.remark || r.remarks || '',
        sample_id: r.sample_id,
        sample_code: r.sample_code,
        sample_type: r.sample_type,
        resultId: r.id ?? null,
        parameterName: r.parameter_name || '',
      });
    });

    return orderRows.filter((o) => {
      const sData = resolveSampleData(o);
      const sampleCodeStr = (sData.code || '').toLowerCase();
      const q = searchQuery.toLowerCase().trim();
      const cleanNum = q.replace(/^[#\s]+/, '').replace(/^(smp|sam|ord|lab|res)-?/i, '');

      const matchesSearch =
        !q ||
        (o.id ? String(o.id).toLowerCase() : '').includes(q) ||
        (o.dbId != null && String(o.dbId).toLowerCase().includes(q)) ||
        (cleanNum && o.dbId != null && String(o.dbId) === cleanNum) ||
        (o.testOrderId != null && String(o.testOrderId).toLowerCase().includes(q)) ||
        (cleanNum && o.testOrderId != null && String(o.testOrderId) === cleanNum) ||
        (o.patientName ? String(o.patientName).toLowerCase() : '').includes(q) ||
        (o.patientId ? String(o.patientId).toLowerCase().includes(q) : false) ||
        (o.testType ? String(o.testType).toLowerCase() : '').includes(q) ||
        (o.parameterName ? String(o.parameterName).toLowerCase() : '').includes(q) ||
        sampleCodeStr.includes(q);

      const matchesTestType =
        testTypeFilter === 'All' ||
        String(o.testType || '').toLowerCase() === testTypeFilter.toLowerCase();

      const normalizedStatus = String(o.status || 'Pending')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_');

      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Pending'
          ? normalizedStatus === 'pending' ||
            normalizedStatus === '' ||
            normalizedStatus.includes('pending_collection') ||
            normalizedStatus === 'ordered'
          : statusFilter === 'In Progress'
            ? normalizedStatus === 'in_progress' || normalizedStatus === 'processing'
            : normalizedStatus === statusFilter.toLowerCase().replace(/\s+/g, '_'));

      return matchesSearch && matchesTestType && matchesStatus;
    });
  }, [liveOrders, liveOrdersLoaded, liveTests, liveResults, searchQuery, testTypeFilter, statusFilter, liveSamples, samples]);

  const allOrdersWithSr = useMemo(() => {
    return allOrders.filter(Boolean).map((order, idx) => {
      const liveMatch = liveSamples.find((s) =>
        s &&
        ((order.dbId != null && Number(s.test_order_id) === Number(order.dbId)) ||
          (order.sample_id != null && Number(s.id) === Number(order.sample_id)) ||
          (order.id && s.order_number && String(s.order_number) === String(order.id)))
      );
      const sampleCode = liveMatch?.sample_code || order.sample_code || '';
      return {
        ...order,
        srNo: idx + 1,
        sampleId: toPositiveIntId(liveMatch?.id) ?? toPositiveIntId(order.sample_id),
        sampleCode: sampleCode || '—',
        sampleType: liveMatch?.sample_type || order.sample_type || '',
      };
    });
  }, [allOrders, liveSamples]);

  const totalPages = Math.max(1, Math.ceil(allOrdersWithSr.length / pageSize));
  const paginatedOrders = useMemo(() => {
    const start = (page - 1) * pageSize;
    return allOrdersWithSr.slice(start, start + pageSize);
  }, [allOrdersWithSr, page, pageSize]);

  const sampleOptions = useMemo(() => {
    const seen = new Set<number>();
    const options: Array<{ id: number; sampleCode: string; label: string; order: any }> = [];

    liveSamples.filter(Boolean).forEach((s) => {
      const id = toPositiveIntId(s.id);
      if (!id || seen.has(id)) return;
      seen.add(id);
      const matchedOrder = allOrders.find(
        (o) =>
          (s.test_order_id != null && o.dbId != null && Number(o.dbId) === Number(s.test_order_id)) ||
          (s.order_number && o.id === s.order_number)
      );
      const code = s.sample_code || `SMP-${id}`;
      const patientLabel = matchedOrder?.patientName || resolveApiPatientName(s) || '';
      const testLabel = matchedOrder?.testType || '';
      const suffix = [patientLabel, testLabel].filter(Boolean).join(' — ');
      options.push({
        id,
        sampleCode: code,
        label: suffix ? `${code} — ${suffix}` : `${code} (#${id})`,
        order: matchedOrder || null,
      });
    });

    allOrdersWithSr.forEach((o) => {
      const id = toPositiveIntId(o.sampleId);
      if (!id || seen.has(id)) return;
      seen.add(id);
      const code = o.sampleCode && o.sampleCode !== '—' ? o.sampleCode : `SMP-${id}`;
      options.push({
        id,
        sampleCode: code,
        label: `${code} — ${o.patientName} — ${o.testType}`,
        order: o,
      });
    });

    return options;
  }, [liveSamples, allOrders, allOrdersWithSr]);

  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'Critical': return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20';
      case 'Urgent': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
      default: return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'Pending':
      case 'Pending Collection':
      case 'Draft':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
      case 'Processing':
      case 'In Progress':
      case 'Sent to Lab':
      case 'Collected':
      case 'Pending Approval':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20';
      case 'Completed':
      case 'Approved':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
      case 'Rejected':
      case 'Failed':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20';
      default:
        return 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-white/10';
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-900 dark:text-white" fullWidth padding="none" noOverflow>
      <div className="flex justify-between items-start gap-3">
        <PageTitleBlock
          title={t('labTestProcessingPage.title')}
          subtitle={t('labTestProcessingPage.subtitle')}
        />
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={handleOpenStandaloneEnter}
            className="bg-cyan-500 hover:bg-cyan-600 text-white font-semibold h-9 px-3.5 rounded-lg shadow-sm cursor-pointer flex items-center gap-1.5 text-xs"
          >
            <Plus size={15} />
            {t('labTestProcessingPage.enterResult')}
          </Button>
          <RefreshButton onRefresh={async () => { await Promise.all([refreshOrders(), fetchLiveOrders(), fetchLiveTests(), fetchLiveSamples(), fetchLiveResults()]); }} />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0b0f19] rounded-xl border border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col transition-colors">
        {/* Search & Filter */}
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-3 p-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
              <Input
                className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg shadow-sm h-9 focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
                placeholder={t('labTestProcessingPage.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t('labTestProcessingPage.filters.testTypeLabel', 'Test Type')}
                value={testTypeFilter}
                onChange={(e) => setTestTypeFilter(e.target.value)}
                className="h-9 min-w-[160px] max-w-[220px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-3 text-xs text-neutral-700 dark:text-neutral-200 shadow-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
              >
                <option value="All" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                  {t('labTestProcessingPage.filters.allTestTypes', 'All Test Types')}
                </option>
                {testTypeOptions.map((typeName) => (
                  <option key={typeName} value={typeName} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                    {typeName}
                  </option>
                ))}
              </select>

              <select
                aria-label={t('labTestProcessingPage.filters.statusLabel', 'Status')}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 min-w-[140px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-3 text-xs text-neutral-700 dark:text-neutral-200 shadow-sm focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
              >
                <option value="All" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                  {t('labTestProcessingPage.filters.allStatuses', 'All Statuses')}
                </option>
                <option value="Completed" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                  {t('labTestProcessingPage.status.completed', 'Completed')}
                </option>
                <option value="Pending" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                  {t('labTestProcessingPage.status.pending', 'Pending')}
                </option>
                <option value="In Progress" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                  {t('labTestProcessingPage.status.inProgress', 'In Progress')}
                </option>
              </select>
            </div>
          </div>

          <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium whitespace-nowrap">
            {allOrdersWithSr.length === 1
              ? t('labTestProcessingPage.totalTest', { count: allOrdersWithSr.length })
              : t('labTestProcessingPage.totalTests', { count: allOrdersWithSr.length })}
          </div>
        </div>

        {/* Table Content */}
        <div className="min-h-[360px]">
          {error && liveOrdersLoaded && allOrders.length === 0 ? (
            <QueryErrorState
              error={error}
              message={t('labTestProcessingPage.loadFailed')}
              onRetry={() => { void Promise.all([refreshOrders(), fetchLiveOrders(), fetchLiveTests(), fetchLiveSamples(), fetchLiveResults()]); }}
            />
          ) : (loading || !liveOrdersLoaded) && allOrders.length === 0 ? (
            <div className="p-5"><TableLoadingSkeleton rows={5} columns={8} /></div>
          ) : allOrders.length === 0 ? (
            <EmptyDataState
              icon={<Beaker className="h-8 w-8 text-neutral-400 dark:text-neutral-500" />}
              title={t('labTestProcessingPage.noTestsTitle')}
              description={
                searchQuery || testTypeFilter !== 'All' || statusFilter !== 'All'
                  ? t('labTestProcessingPage.noTestsSearch')
                  : t('labTestProcessingPage.noTestsEmpty')
              }
            />
          ) : (
            <div className="overflow-x-auto min-w-0 bg-white dark:bg-[#0b0f19]">
              <table className="w-full min-w-[760px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <th className="px-4 py-3 text-center w-16">{t('labTestProcessingPage.table.srNo')}</th>
                    <th className="px-4 py-3">{t('labTestProcessingPage.table.sampleId')}</th>
                    <th className="px-4 py-3">{t('labTestProcessingPage.table.orderId')}</th>
                    <th className="px-4 py-3">{t('labTestProcessingPage.table.patientName')}</th>
                    <th className="px-4 py-3">{t('labTestProcessingPage.table.testType')}</th>
                    <th className="px-4 py-3 text-center">{t('labTestProcessingPage.table.priority')}</th>
                    <th className="px-4 py-3 text-center">{t('labTestProcessingPage.table.status')}</th>
                    <th className="px-4 py-3 text-right">{t('labTestProcessingPage.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-white/5 text-xs text-neutral-700 dark:text-neutral-300">
                  {paginatedOrders.map((row, index) => (
                    <tr
                      key={row.dbId ?? row.id ?? row.srNo}
                      className="hover:bg-neutral-50/60 dark:hover:bg-slate-800/40 transition-colors bg-white dark:bg-[#0b0f19]"
                    >
                      <td className="px-4 py-3 text-center font-medium text-neutral-500 dark:text-neutral-400">
                        {(page - 1) * pageSize + index + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono text-cyan-700 dark:text-cyan-300 font-bold text-[11px] px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 inline-block">
                          {row.sampleCode && row.sampleCode !== '—' ? (
                            row.sampleCode
                          ) : (
                            <span className="text-neutral-400 dark:text-neutral-500 font-normal">{t('labTestProcessingPage.pending')}</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-neutral-600 dark:text-neutral-400 whitespace-nowrap font-medium">
                        {row.id || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                        {row.patientName || '—'}
                      </td>
                      <td className="px-4 py-3 text-neutral-700 dark:text-neutral-300">
                        {row.testType || '—'}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${getPriorityBadgeClass(row.priority)}`}>
                          {getPriorityLabel(row.priority)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${getStatusBadgeClass(row.status)}`}>
                          {getStatusLabel(row.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Button 1: View Result */}
                          <ViewActionButton
                            onClick={() => handleOpenView(row)}
                            title={t('labTestProcessingPage.viewResult')}
                            size={13}
                          />

                          {/* Button 3: Update Result (PUT /api/v1/lab/results/{result_id}) */}
                          <button
                            type="button"
                            onClick={() => handleOpenUpdate(row)}
                            className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/10 text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-all cursor-pointer"
                            title={t('labTestProcessingPage.updateResult')}
                          >
                            <Pencil size={13} />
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

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={allOrdersWithSr.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Results Record Sheet Form (Opens from the right side) */}
      <Sheet open={showResultForm && (!!selectedOrder || isStandaloneEnter)} onOpenChange={(val) => { if (!val) { setShowResultForm(false); setIsStandaloneEnter(false); } }}>
        <SheetContent className="w-full sm:max-w-md md:max-w-lg lg:max-w-xl bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          {(selectedOrder || isStandaloneEnter) && (
            <>
              <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
                <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                  {formMode === 'enter' ? (
                    <span>{t('labTestProcessingPage.enterResult')}</span>
                  ) : formMode === 'view' ? (
                    <>
                      <span className="p-1 rounded-md bg-cyan-500/10 text-cyan-500 dark:text-cyan-400">
                        <Eye size={16} />
                      </span>
                      <span>{t('labTestProcessingPage.viewDiagnostic')}</span>
                    </>
                  ) : (
                    <>
                      <span className="p-1 rounded-md bg-amber-500/10 text-amber-500 dark:text-amber-400">
                        <Pencil size={16} />
                      </span>
                      <span>{t('labTestProcessingPage.updateResult')}</span>
                    </>
                  )}
                </SheetTitle>
                <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
              </SheetHeader>

              <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
                {/* Order Summary info card with proper Sample ID */}
                <div className="p-3 bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/5 rounded-xl grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.sampleId')}</span>
                    <span className="font-bold text-cyan-600 dark:text-cyan-300 text-xs font-mono">
                      {sampleCodeDisplay || sampleId || <span className="text-neutral-500 font-normal">{t('labTestProcessingPage.pending')}</span>}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.orderId')}</span>
                    <span className="text-neutral-900 dark:text-white text-xs font-mono">{selectedOrder?.id || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.patientName')}</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-xs truncate block">{selectedOrder?.patientName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.diagnosticTest')}</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-xs truncate block">{selectedOrder?.testType || parameterName || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.priority')}</span>
                    {selectedOrder?.priority ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold w-fit block ${getPriorityBadgeClass(selectedOrder?.priority)}`}>
                        {getPriorityLabel(selectedOrder?.priority)}
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-500">—</span>
                    )}
                  </div>
                  {selectedResultId && (
                    <div>
                      <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.resultId')}</span>
                      <span className="text-amber-500 dark:text-amber-400 text-xs font-mono">{selectedResultId}</span>
                    </div>
                  )}
                </div>

                {isLoadingDetails ? (
                  <div className="flex flex-col items-center justify-center py-10 text-neutral-500 dark:text-neutral-400 gap-2">
                    <Loader2 size={24} className="animate-spin text-cyan-500 dark:text-cyan-400" />
                    <p className="text-xs">{t('labTestProcessingPage.loadingDetails')}</p>
                  </div>
                ) : formMode === 'view' ? (
                  /* VIEW MODE (GET /api/v1/lab/results/{id}) */
                  <div className="space-y-3">
                    {resultValue || selectedResultId ? (
                      <div className="p-3.5 bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/5 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">{t('labTestProcessingPage.parameter')}</span>
                          <span className="text-xs font-bold text-neutral-900 dark:text-white">{parameterName || selectedOrder?.testType}</span>
                        </div>
                        <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('labTestProcessingPage.resultValue')}</span>
                          <div className="p-2.5 rounded-lg bg-neutral-100 dark:bg-black/40 border border-neutral-200 dark:border-white/5 font-mono text-xs text-cyan-700 dark:text-cyan-300 whitespace-pre-wrap">
                            {resultValue || t('labTestProcessingPage.noResultValues')}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.sampleId')}</span>
                            <span className="text-xs text-cyan-600 dark:text-cyan-300 font-mono font-bold">
                              {sampleCodeDisplay || sampleId || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.table.orderId')}</span>
                            <span className="text-xs text-neutral-900 dark:text-white font-mono">{selectedOrder?.id}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.unit')}</span>
                            <span className="text-xs text-neutral-900 dark:text-white">{unit || '—'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">{t('labTestProcessingPage.normalRange')}</span>
                            <span className="text-neutral-700 dark:text-neutral-300">{normalRange || '—'}</span>
                          </div>
                        </div>
                        <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5 flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">{t('labTestProcessingPage.abnormalIndicator')}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${abnormalFlag === 'Critical'
                            ? 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border border-rose-500/20'
                            : abnormalFlag === 'Abnormal'
                              ? 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            }`}>
                            {getFlagLabel(abnormalFlag)}
                          </span>
                        </div>
                        {remarks && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold mb-1">{t('labTestProcessingPage.technicalRemarks')}</span>
                            <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-black/20 p-2.5 rounded-lg border border-neutral-200 dark:border-white/5">{remarks}</p>
                          </div>
                        )}
                        {enteredAt && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5 flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400">
                            <span>{t('labTestProcessingPage.recordedTimestamp')}</span>
                            <span className="text-neutral-700 dark:text-neutral-300 font-mono">{new Date(enteredAt).toLocaleString()}</span>
                          </div>
                        )}
                        {uploadedFiles.length > 0 && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold mb-1">{t('labTestProcessingPage.attachments', { count: uploadedFiles.length })}</span>
                            <div className="space-y-1">
                              {uploadedFiles.map((f, i) => (
                                <div key={i} className="flex items-center justify-between p-2 rounded bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/5 text-[10px] text-neutral-700 dark:text-neutral-300">
                                  <span className="truncate">{f.name}</span>
                                  {f.url && f.url !== '#' && (
                                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-cyan-600 dark:text-cyan-400 hover:underline">
                                      {t('labTestProcessingPage.viewDownload')}
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 text-center bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/5 rounded-xl space-y-2">
                        <AlertCircle size={28} className="mx-auto text-amber-500 opacity-60" />
                        <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{t('labTestProcessingPage.noResultsTitle')}</p>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 max-w-xs mx-auto">
                          {t('labTestProcessingPage.noResultsDesc')}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ENTER (POST) or UPDATE (PUT) MODE */
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-500 dark:text-neutral-400">
                          {t('labTestProcessingPage.table.sampleId')} {isStandaloneEnter ? '*' : ''}
                        </label>
                        {isStandaloneEnter ? (
                          <select
                            className="w-full h-8 rounded-lg bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                            value={sampleDbId ? String(sampleDbId) : ''}
                            onChange={(e) => {
                              const chosen = sampleOptions.find((opt) => String(opt.id) === e.target.value);
                              setSampleDbId(chosen ? chosen.id : null);
                              setSampleId(chosen ? chosen.sampleCode : '');
                              setSampleCodeDisplay(chosen ? chosen.sampleCode : '');
                              setSelectedOrder(chosen?.order || null);
                              if (chosen?.order?.testType) {
                                setParameterName(chosen.order.testType);
                              }
                            }}
                            required
                          >
                            <option value="" disabled>{t('labTestProcessingPage.table.sampleId')}</option>
                            {sampleOptions.map((opt) => (
                              <option key={opt.id} value={String(opt.id)}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            type="text"
                            className="h-8 text-xs bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-cyan-700 dark:text-cyan-300 cursor-not-allowed opacity-80 font-mono"
                            placeholder={t('labTestProcessingPage.table.sampleId')}
                            value={sampleCodeDisplay || (typeof sampleId === 'string' && !/^\d+$/.test(sampleId) ? sampleId : '')}
                            readOnly
                            disabled
                          />
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-500 dark:text-neutral-400">{t('labTestProcessingPage.table.orderId')}</label>
                        <Input
                          className="h-8 text-xs bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 cursor-not-allowed opacity-75 font-mono"
                          value={selectedOrder?.id || ''}
                          readOnly
                          disabled
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.parameterName')}</label>
                      <Input
                        className="h-8 text-xs bg-white dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
                        placeholder={t('labTestProcessingPage.parameterPlaceholder')}
                        value={parameterName}
                        onChange={(e) => setParameterName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.resultValues')}</label>
                      <textarea
                        className="w-full min-h-[70px] rounded-lg bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                        placeholder={t('labTestProcessingPage.resultPlaceholder')}
                        value={resultValue}
                        onChange={(e) => setResultValue(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">
                          {t('labTestProcessingPage.unitOfMeasurement')} *
                        </label>
                        <Input
                          className={`h-8 text-xs bg-white dark:bg-white/5 text-neutral-900 dark:text-white ${
                            formErrors.unit
                              ? 'border-rose-500 dark:border-rose-500 focus-visible:ring-rose-500'
                              : 'border-neutral-200 dark:border-white/10'
                          }`}
                          placeholder={t('labTestProcessingPage.unitPlaceholder')}
                          value={unit}
                          onChange={(e) => {
                            const val = e.target.value;
                            setUnit(val);
                            if (val.trim() && formErrors.unit) {
                              setFormErrors((prev) => ({ ...prev, unit: undefined }));
                            }
                          }}
                          required
                        />
                        {formErrors.unit && (
                          <p className="text-[10px] text-rose-500 font-medium">{formErrors.unit}</p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">
                          {t('labTestProcessingPage.referenceRange')} *
                        </label>
                        <Input
                          className={`h-8 text-xs bg-white dark:bg-white/5 text-neutral-900 dark:text-white ${
                            formErrors.normalRange
                              ? 'border-rose-500 dark:border-rose-500 focus-visible:ring-rose-500'
                              : 'border-neutral-200 dark:border-white/10'
                          }`}
                          placeholder={t('labTestProcessingPage.rangePlaceholder')}
                          value={normalRange}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNormalRange(val);
                            if (val.trim() && formErrors.normalRange) {
                              setFormErrors((prev) => ({ ...prev, normalRange: undefined }));
                            }
                          }}
                          required
                        />
                        {formErrors.normalRange && (
                          <p className="text-[10px] text-rose-500 font-medium">{formErrors.normalRange}</p>
                        )}
                      </div>
                    </div>

                    <div className={formMode === 'update' ? 'grid grid-cols-2 gap-2' : ''}>
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.abnormalIndicator')}</label>
                        <select
                          className="w-full h-8 rounded-lg bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                          value={abnormalFlag}
                          onChange={(e) => setAbnormalFlag(e.target.value as any)}
                        >
                          <option value="Normal">{t('labTestProcessingPage.flags.normal')}</option>
                          <option value="Abnormal">{t('labTestProcessingPage.flags.abnormal')}</option>
                          <option value="Critical">{t('labTestProcessingPage.flags.critical')}</option>
                        </select>
                      </div>

                      {formMode === 'update' && (
                        <div className="space-y-1">
                          <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.table.status')}</label>
                          <select
                            className="w-full h-8 rounded-lg bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                            value={resultStatus}
                            onChange={(e) => setResultStatus(e.target.value)}
                          >
                            <option value="Pending">{t('labTestProcessingPage.status.pending')}</option>
                            <option value="In Progress">{t('labTestProcessingPage.status.inProgress')}</option>
                            <option value="Processing">{t('labTestProcessingPage.status.processing')}</option>
                            <option value="Completed">{t('labTestProcessingPage.status.completed')}</option>
                            <option value="Pending Approval">{t('labTestProcessingPage.status.pendingApproval')}</option>
                            <option value="Approved">{t('labTestProcessingPage.status.approved')}</option>
                            <option value="Rejected">{t('labTestProcessingPage.status.rejected')}</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.remark')}</label>
                        <button
                          type="button"
                          onClick={() => setRemarks(t('labTestProcessingPage.standardRemarkText'))}
                          className="text-[10px] text-neutral-500 dark:text-neutral-400 hover:text-cyan-500 transition-colors hover:underline cursor-pointer"
                        >
                          {t('labTestProcessingPage.standardRemark')}
                        </button>
                      </div>
                      <textarea
                        className="w-full min-h-[50px] rounded-lg bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        placeholder={t('labTestProcessingPage.remarkPlaceholder')}
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        required
                      />
                    </div>

                    {/* Attachment Section */}
                    <div className="space-y-2">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">{t('labTestProcessingPage.attachmentsLabel')}</label>

                      <div className="border border-dashed border-neutral-300 dark:border-white/10 rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-neutral-50 dark:bg-white/5 relative">
                        <FileUp size={20} className="text-neutral-400" />
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 text-center">{t('labTestProcessingPage.dragFiles')}</span>
                        <input
                          type="file"
                          accept="application/pdf,image/*"
                          onChange={handleFileUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </div>

                      {uploadedFiles.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[9px] font-semibold text-neutral-500">{t('labTestProcessingPage.uploadedAttachments', { count: uploadedFiles.length })}</p>
                          {uploadedFiles.map((f, i) => (
                            <div key={i} className="flex justify-between items-center p-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/5">
                              <span className="truncate max-w-[200px] text-[10px] text-neutral-700 dark:text-neutral-300 font-mono">{f.name}</span>
                              <button
                                type="button"
                                onClick={() => setUploadedFiles(prev => prev.filter((_, idx) => idx !== i))}
                                className="text-rose-500 hover:text-rose-600 cursor-pointer"
                              >
                                <X size={10} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </SheetBody>

              <div className="p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 flex justify-between gap-2 text-xs shrink-0">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowResultForm(false)} className="text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/5 cursor-pointer">
                  {t('labTestProcessingPage.close')}
                </Button>
                {formMode !== 'view' && (
                  <div className="flex gap-2">
                    {formMode === 'enter' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSaveResult}
                        disabled={isSubmitting}
                        className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 cursor-pointer"
                      >
                        {isSubmitting && (
                          <Loader2 size={13} className="mr-1 animate-spin" />
                        )}
                        {t('labTestProcessingPage.saveResult', 'Save Result')}
                      </Button>
                    )}
                    {formMode === 'update' && selectedOrder?.status !== 'Approved' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleSaveResult}
                        disabled={isSubmitting}
                        className="text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10 cursor-pointer"
                      >
                        {isSubmitting ? (
                          <Loader2 size={13} className="mr-1 animate-spin" />
                        ) : (
                          <Pencil size={13} className="mr-1" />
                        )}
                        {t('labTestProcessingPage.updateResultBtn')}
                      </Button>
                    )}
                    {selectedOrder?.status !== 'Approved' ? (
                      selectedOrder && (
                        <Button type="button" size="sm" onClick={handleSubmitApproval} disabled={isSubmitting} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold cursor-pointer">
                          {isSubmitting ? <Loader2 size={13} className="mr-1 animate-spin" /> : <ShieldCheck size={14} className="mr-1" />}
                          {t('labTestProcessingPage.submitApproval')}
                        </Button>
                      )
                    ) : (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg flex items-center">
                        {t('labTestProcessingPage.reportApproved')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}
