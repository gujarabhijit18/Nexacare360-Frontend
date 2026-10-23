import React, { useState, useEffect, useMemo } from 'react';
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
  listLabResultsApi,
  listLabSamplesApi,
  getLabResultByIdApi,
  enterLabResultApi,
  updateLabResultApi
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import {
  TableLoadingSkeleton,
  EmptyDataState
} from '@/shared/performance';


export function LabTestProcessingPage() {
  const { testOrders, samples, testResults, submitForApproval, refreshOrders, loading } = useLab();
  const { toast } = useToast();

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [liveSamples, setLiveSamples] = useState<any[]>([]);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  // Modals & Action Modes: 'enter' (POST) | 'view' (GET) | 'update' (PUT)
  const [showResultForm, setShowResultForm] = useState(false);
  const [formMode, setFormMode] = useState<'enter' | 'view' | 'update'>('enter');
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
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

  // Attachment state & file upload
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; type: 'pdf' | 'image' | 'scan'; url: string }>>([]);
  const [documentFile, setDocumentFile] = useState<File | null>(null);

  const fetchLiveSamples = async () => {
    if (hasApiAccessToken()) {
      try {
        const res = await listLabSamplesApi({ page: 1, size: 500 });
        const items = (res as any)?.data?.items || (res as any)?.data || [];
        if (Array.isArray(items)) {
          setLiveSamples(items);
        }
      } catch (err) {
        console.warn('Failed to load live lab samples:', err);
      }
    }
  };

  const fetchLiveResults = async () => {
    if (hasApiAccessToken()) {
      try {
        const res = await listLabResultsApi({ page: 1, size: 500 });
        const items = (res as any)?.data?.items || (res as any)?.data || [];
        if (Array.isArray(items)) {
          setLiveResults(items);
        }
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
            fetchLiveSamples(),
            fetchLiveResults()
          ]);
        } catch (err) {
          console.error('Failed to load initial lab results and samples:', err);
        }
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
        const code = match.sample_code || (rawDbId ? `SAM-${rawDbId}` : '');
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
        const code = (typeof ctxMatch.id === 'string' && ctxMatch.id) || (ctxMatch as any).sampleCode || (rawDbId ? `SAM-${rawDbId}` : '');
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
      const sCode = order.sampleCode || order.sample_code || (typeof sId === 'string' && !/^\d+$/.test(sId) ? sId : '') || (numericId ? `SAM-${numericId}` : '');
      return {
        id: numericId || sCode,
        dbId: numericId,
        sample_code: sCode,
        sample_type: order.sample_type || order.sampleType || 'Blood',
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
            || items.find((s: any) => s.order_number === order.id || String(s.test_order_id) === String(order.id))
            || items[0];
          if (matched) {
            const rawDbId = typeof matched.id === 'number' ? matched.id : Number(matched.id);
            setLiveSamples(prev => {
              const ids = new Set(prev.map(p => p.id));
              const newOnes = items.filter((it: any) => !ids.has(it.id));
              return [...prev, ...newOnes];
            });
            return {
              ...matched,
              id: rawDbId,
              dbId: rawDbId,
              sample_code: matched.sample_code || (rawDbId ? `SAM-${rawDbId}` : ''),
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
    const code = sample?.sample_code || sample?.code || (typeof sample?.id === 'string' ? sample.id : '') || (dbId ? `SAM-${dbId}` : '');
    return {
      dbId,
      code: code || (dbId ? `SAM-${dbId}` : ''),
      type: sample?.sample_type || sample?.sampleType || '',
    };
  };

  const getDefaultResultValue = (testType: string = '') => {
    const t = (testType || '').toLowerCase();
    if (t.includes('lipid') || t.includes('cholesterol')) {
      return 'Total Cholesterol: 185 mg/dL\nTriglycerides: 130 mg/dL\nHDL: 48 mg/dL\nLDL: 111 mg/dL';
    }
    if (t.includes('cbc') || t.includes('blood count') || t.includes('hemogram')) {
      return 'WBC: 6.8 x10^3/uL\nRBC: 4.8 x10^6/uL\nHb: 14.2 g/dL\nPlatelets: 240 x10^3/uL';
    }
    if (t.includes('lft') || t.includes('liver')) {
      return 'Total Bilirubin: 0.8 mg/dL\nDirect Bilirubin: 0.2 mg/dL\nALT (SGPT): 28 U/L\nAST (SGOT): 24 U/L';
    }
    if (t.includes('troponin')) {
      return 'Troponin I: < 0.01 ng/mL (Normal)';
    }
    if (t.includes('tsh') || t.includes('thyroid')) {
      return 'TSH: 2.1 mIU/L';
    }
    if (t.includes('urinalysis') || t.includes('urine')) {
      return 'Color: Pale Yellow\npH: 6.0\nSpecific Gravity: 1.015\nProtein: Negative\nGlucose: Negative';
    }
    return 'Diagnostic parameter values within normal limits.';
  };

  const populateDefaultParameters = (testType: string) => {
    const testNameLower = (testType || '').toLowerCase();
    if (testNameLower.includes('cbc') || testNameLower.includes('blood count')) {
      setParameterName('Complete Blood Count');
      setNormalRange('WBC: 4.5-11.0 x10^3, Hb: 12.0-15.5 g/dL');
      setUnit('Multi');
    } else if (testNameLower.includes('lipid') || testNameLower.includes('cholesterol')) {
      setParameterName('Lipid Profile');
      setNormalRange('Cholesterol < 200 mg/dL, Triglycerides < 150 mg/dL');
      setUnit('mg/dL');
    } else if (testNameLower.includes('troponin')) {
      setParameterName('Troponin I');
      setNormalRange('< 0.04 ng/mL');
      setUnit('ng/mL');
    } else if (testNameLower.includes('lft') || testNameLower.includes('liver')) {
      setParameterName('Liver Function Test');
      setNormalRange('ALT: 7-56 U/L, AST: 10-40 U/L');
      setUnit('U/L');
    } else if (testNameLower.includes('tsh') || testNameLower.includes('thyroid')) {
      setParameterName('TSH');
      setNormalRange('0.4 - 4.0 mIU/L');
      setUnit('mIU/L');
    } else {
      setParameterName(testType || '');
      setNormalRange('N/A');
      setUnit('');
    }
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
      return { id: orderDbId || 1, status: order.status, isStatusOnly: true };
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

  // Button 1: Enter Result (POST /api/v1/lab/results)
  const handleOpenEnter = async (order: any) => {
    setSelectedOrder(order);
    setFormMode('enter');
    setSelectedResultId(null);
    setDocumentFile(null);
    setUploadedFiles([]);
    setIsLoadingDetails(false);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    populateDefaultParameters(order.testType);
    setResultValue('');
    setAbnormalFlag('Normal');
    setRemarks('Normal reference limits observed. Test findings verified.');
    setResultStatus('Pending');
    setEnteredAt('');
    setShowResultForm(true);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }
  };

  // Button 2: View Result (GET /api/v1/lab/results/{result_id})
  const handleOpenView = async (order: any) => {
    setSelectedOrder(order);
    setFormMode('view');
    setShowResultForm(true);
    setIsLoadingDetails(true);
    setDocumentFile(null);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }

    const existingResult = await fetchResultForOrder(order);

    if (existingResult) {
      setSelectedResultId(existingResult.id);
      if (existingResult.sample_id) {
        setSampleDbId(Number(existingResult.sample_id));
        const resCode = `SAM-${existingResult.sample_id}`;
        setSampleId(sampleCode || resCode);
        if (!sampleCode) {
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
        setUploadedFiles([{ name: 'Diagnostic Report Document', type: 'pdf', url: existingResult.document_url }]);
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
    setSelectedOrder(order);
    setFormMode('update');
    setShowResultForm(true);
    setIsLoadingDetails(true);
    setDocumentFile(null);

    let sData = resolveSampleData(order);
    let sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
    setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
    setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
    setSampleCodeDisplay(sampleCode);

    if (!sData.dbId || !sampleCode) {
      const liveSample = await findSampleForOrderAsync(order);
      if (liveSample) {
        sData = resolveSampleData(order, liveSample);
        sampleCode = sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '');
        setSampleDbId(typeof sData.dbId === 'number' ? sData.dbId : null);
        setSampleId(sampleCode || (sData.dbId ? String(sData.dbId) : ''));
        setSampleCodeDisplay(sampleCode);
      }
    }

    const existingResult = await fetchResultForOrder(order);

    if (existingResult && !existingResult.isStatusOnly) {
      const resId = existingResult.id || existingResult.dbId;
      setSelectedResultId(typeof resId === 'number' ? resId : (Number(String(resId).replace(/\D+/g, '')) || null));
      if (existingResult.sample_id || existingResult.sampleId) {
        const sId = Number(existingResult.sample_id || existingResult.sampleId);
        setSampleDbId(sId);
        const resCode = `SAM-${sId}`;
        setSampleId(sampleCode || resCode);
        if (!sampleCode) {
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
      setResultStatus(existingResult.status || order.status || 'In Progress');
      setEnteredAt(existingResult.entered_at || existingResult.created_at || existingResult.processedDate || '');

      if (existingResult.document_url || (existingResult.attachments && existingResult.attachments.length > 0)) {
        if (existingResult.document_url) {
          setUploadedFiles([{ name: 'Diagnostic Report Document', type: 'pdf', url: existingResult.document_url }]);
        } else {
          setUploadedFiles(existingResult.attachments);
        }
      } else {
        setUploadedFiles([]);
      }
    } else {
      // Keep in update mode, populate with existing order notes/template values
      setSelectedResultId(typeof order.dbId === 'number' ? order.dbId : null);
      populateDefaultParameters(order.testType);
      const defVal = getDefaultResultValue(order.testType);
      setResultValue(order.resultValue || order.notes || defVal);
      setRemarks('Diagnostic findings updated and verified.');
      setResultStatus(order.status || 'In Progress');
      setEnteredAt(new Date().toISOString());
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
      toast.success(`Attachment ${file.name} uploaded successfully!`);
    }
  };

  const handleSaveResult = async () => {
    if (!selectedOrder) return;
    if (!resultValue.trim()) {
      toast.error('Result value is required. Please enter or auto-fill findings.');
      return;
    }
    if (!remarks.trim()) {
      toast.error('Remark is required by laboratory protocol.');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderDbId = typeof selectedOrder.dbId === 'number' && !isNaN(selectedOrder.dbId)
        ? selectedOrder.dbId
        : (typeof selectedOrder.id === 'number' && !isNaN(selectedOrder.id)
          ? selectedOrder.id
          : (/^\d+$/.test(String(selectedOrder.id || '')) ? Number(selectedOrder.id) : undefined));

      let cleanSampleId: number | null = null;
      if (typeof sampleDbId === 'number' && !isNaN(sampleDbId) && sampleDbId > 0) {
        cleanSampleId = sampleDbId;
      } else {
        const sData = resolveSampleData(selectedOrder);
        if (typeof sData.dbId === 'number' && !isNaN(sData.dbId) && sData.dbId > 0) {
          cleanSampleId = sData.dbId;
        } else if (typeof selectedOrder.sampleId === 'number' && selectedOrder.sampleId > 0) {
          cleanSampleId = selectedOrder.sampleId;
        }
      }

      if (!cleanSampleId) {
        const liveSample = await findSampleForOrderAsync(selectedOrder);
        if (liveSample && typeof liveSample.dbId === 'number' && liveSample.dbId > 0) {
          cleanSampleId = liveSample.dbId;
          setSampleDbId(cleanSampleId);
        }
      }

      if (!cleanSampleId) {
        if (orderDbId && typeof orderDbId === 'number' && orderDbId > 0) {
          cleanSampleId = orderDbId;
        } else {
          const digits = String(selectedOrder.sampleId || sampleCodeDisplay || '').match(/\d+/);
          cleanSampleId = digits ? parseInt(digits[0], 10) : 1;
        }
      }

      const updateResultId = selectedResultId || getOrderResult(selectedOrder)?.id;
      if (formMode === 'update' && updateResultId) {
        // PUT /api/v1/lab/results/{result_id}
        const updatePayload: any = {
          remark: remarks.trim() || 'Result updated',
          parameter_name: parameterName.trim() || null,
          result_value: resultValue.trim() || null,
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
          status: resultStatus || selectedOrder.status || null,
        };
        if (documentFile) {
          updatePayload.document = documentFile;
        }

        await updateLabResultApi(updateResultId, updatePayload);
        toast.success('Test result updated successfully.');
      } else {
        // POST /api/v1/lab/results
        const enterPayload: any = {
          sample_id: cleanSampleId,
          parameter_name: parameterName.trim() || selectedOrder.testType || 'Diagnostic Test',
          result_value: resultValue.trim(),
          remark: remarks.trim() || 'Result recorded',
          unit: unit.trim() || null,
          normal_range: normalRange.trim() || null,
          is_critical: abnormalFlag === 'Critical',
        };
        if (orderDbId) {
          enterPayload.test_order_id = orderDbId;
        }
        if (documentFile) {
          enterPayload.document = documentFile;
        }

        const res = await enterLabResultApi(enterPayload);
        if ((res as any)?.data?.id) {
          setSelectedResultId((res as any).data.id);
        }
        toast.success('Test result entered successfully.');
      }

      await refreshOrders();
      await fetchLiveResults();
      setShowResultForm(false);
    } catch (err) {
      showApiError(err, formMode === 'update' ? 'Failed to update result.' : 'Failed to enter result.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitApproval = async () => {
    if (!selectedOrder) return;
    if (!resultValue.trim()) {
      toast.error('Result value must be filled before submitting for approval.');
      return;
    }
    if (!remarks.trim()) {
      toast.error('Remark is required before submitting for approval.');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderDbId = typeof selectedOrder.dbId === 'number' && !isNaN(selectedOrder.dbId)
        ? selectedOrder.dbId
        : (typeof selectedOrder.id === 'number' && !isNaN(selectedOrder.id)
          ? selectedOrder.id
          : (/^\d+$/.test(String(selectedOrder.id || '')) ? Number(selectedOrder.id) : undefined));

      let cleanSampleId: number | null = null;
      if (typeof sampleDbId === 'number' && !isNaN(sampleDbId) && sampleDbId > 0) {
        cleanSampleId = sampleDbId;
      } else {
        const sData = resolveSampleData(selectedOrder);
        if (typeof sData.dbId === 'number' && !isNaN(sData.dbId) && sData.dbId > 0) {
          cleanSampleId = sData.dbId;
        } else if (typeof selectedOrder.sampleId === 'number' && selectedOrder.sampleId > 0) {
          cleanSampleId = selectedOrder.sampleId;
        }
      }

      if (!cleanSampleId) {
        const liveSample = await findSampleForOrderAsync(selectedOrder);
        if (liveSample && typeof liveSample.dbId === 'number' && liveSample.dbId > 0) {
          cleanSampleId = liveSample.dbId;
          setSampleDbId(cleanSampleId);
        }
      }

      if (!cleanSampleId) {
        if (orderDbId && typeof orderDbId === 'number' && orderDbId > 0) {
          cleanSampleId = orderDbId;
        } else {
          const digits = String(selectedOrder.sampleId || sampleCodeDisplay || '').match(/\d+/);
          cleanSampleId = digits ? parseInt(digits[0], 10) : 1;
        }
      }

      const updateResultId = selectedResultId || getOrderResult(selectedOrder)?.id;
      let resultDbId = updateResultId;

      if (formMode === 'update' && updateResultId) {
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
        if (orderDbId) {
          enterPayload.test_order_id = orderDbId;
        }
        if (documentFile) {
          enterPayload.document = documentFile;
        }
        const res = await enterLabResultApi(enterPayload);
        resultDbId = (res as any)?.data?.id;
      }

      await submitForApproval(selectedOrder.id, resultDbId && !isNaN(Number(resultDbId)) ? Number(resultDbId) : undefined);
      toast.success('Results submitted for doctor review and approval.');
      await refreshOrders();
      await fetchLiveResults();
      setShowResultForm(false);
      setSelectedOrder(null);
    } catch (err: any) {
      console.error(err);
      showApiError(err, 'Failed to submit results.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const allOrders = useMemo(() => {
    return (testOrders || []).filter(Boolean).filter(o => {
      if (!o) return false;
      const sData = resolveSampleData(o);
      const sampleCodeStr = (sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '')).toLowerCase();
      const q = searchQuery.toLowerCase();

      const matchSearch =
        (o.id ? String(o.id).toLowerCase() : '').includes(q) ||
        (o.patientName ? String(o.patientName).toLowerCase() : '').includes(q) ||
        (o.testType ? String(o.testType).toLowerCase() : '').includes(q) ||
        sampleCodeStr.includes(q);

      return matchSearch;
    });
  }, [testOrders, searchQuery, liveSamples, samples]);

  const allOrdersWithSr = useMemo(() => {
    return allOrders.filter(Boolean).map((order, idx) => {
      const sData = resolveSampleData(order);
      return {
        ...order,
        srNo: idx + 1,
        sampleId: sData.dbId,
        sampleCode: sData.code || (sData.dbId ? `SAM-${sData.dbId}` : '—'),
        sampleType: sData.type,
      };
    });
  }, [allOrders, liveSamples, samples]);

  const totalPages = Math.max(1, Math.ceil(allOrdersWithSr.length / pageSize));
  const paginatedOrders = useMemo(() => {
    const start = (page - 1) * pageSize;
    return allOrdersWithSr.slice(start, start + pageSize);
  }, [allOrdersWithSr, page, pageSize]);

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
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title="Test Processing"
          subtitle="Analyze patient specimens, record diagnostic values, and submit for clinical sign-off."
        />
        <RefreshButton onRefresh={async () => { await Promise.all([refreshOrders(), fetchLiveSamples(), fetchLiveResults()]); }} />
      </div>

      <div className="bg-white dark:bg-[#0b0f19] rounded-xl border border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col transition-colors">
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 p-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-lg shadow-sm h-9 focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500"
              placeholder="Search by Sample ID, patient, order..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
            Total: <span className="font-semibold text-neutral-800 dark:text-white">{allOrdersWithSr.length}</span> {allOrdersWithSr.length === 1 ? 'test' : 'tests'}
          </div>
        </div>

        {/* Table Content */}
        <div className="min-h-[360px]">
          {loading && allOrders.length === 0 ? (
            <div className="p-5"><TableLoadingSkeleton rows={5} columns={8} /></div>
          ) : allOrders.length === 0 ? (
            <EmptyDataState
              icon={<Beaker className="h-8 w-8 text-neutral-400 dark:text-neutral-500" />}
              title="No tests available"
              description={searchQuery ? "No tests match your search." : "There are currently no tests available for processing."}
            />
          ) : (
            <div className="overflow-x-auto min-w-0 bg-white dark:bg-[#0b0f19]">
              <table className="w-full min-w-[760px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <th className="px-4 py-3 text-center w-16">Sr. No</th>
                    <th className="px-4 py-3">Sample ID</th>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Patient Name</th>
                    <th className="px-4 py-3">Test Type</th>
                    <th className="px-4 py-3 text-center">Priority</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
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
                            <span className="text-neutral-400 dark:text-neutral-500 font-normal">Pending</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-neutral-600 dark:text-neutral-400 whitespace-nowrap font-medium">
                        {row.id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                        {row.patientName}
                      </td>
                      <td className="px-4 py-3 text-neutral-700 dark:text-neutral-300">
                        {row.testType}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${getPriorityBadgeClass(row.priority)}`}>
                          {row.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${getStatusBadgeClass(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Button 1: Enter Result (hidden once result is entered) */}
                          {!hasEnteredResult(row) && (
                            <button
                              type="button"
                              onClick={() => handleOpenEnter(row)}
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/10 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-all cursor-pointer"
                              title="Enter Test Result (POST /api/v1/lab/results)"
                            >
                              <Plus size={13} />
                            </button>
                          )}

                          {/* Button 2: View Result */}
                          <ViewActionButton
                            onClick={() => handleOpenView(row)}
                            title="View Test Result (GET /api/v1/lab/results/{id})"
                            size={13}
                          />

                          {/* Button 3: Update Result (shown only after result is entered) */}
                          {hasEnteredResult(row) && (
                            <button
                              type="button"
                              onClick={() => handleOpenUpdate(row)}
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/10 text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-all cursor-pointer"
                              title="Update Test Result (PUT /api/v1/lab/results/{id})"
                            >
                              <Pencil size={13} />
                            </button>
                          )}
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
      <Sheet open={showResultForm && !!selectedOrder} onOpenChange={(val) => { if (!val) setShowResultForm(false); }}>
        <SheetContent className="w-full sm:max-w-md md:max-w-lg lg:max-w-xl bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          {selectedOrder && (
            <>
              <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
                <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                  {formMode === 'enter' ? (
                    <>
                      <span className="p-1 rounded-md bg-emerald-500/10 text-emerald-500 dark:text-emerald-400">
                        <Plus size={16} />
                      </span>
                      <span>Enter Test Result</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-normal">
                        POST
                      </span>
                    </>
                  ) : formMode === 'view' ? (
                    <>
                      <span className="p-1 rounded-md bg-cyan-500/10 text-cyan-500 dark:text-cyan-400">
                        <Eye size={16} />
                      </span>
                      <span>View Diagnostic Results</span>
                      {selectedResultId ? (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-normal">
                          GET #{selectedResultId}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <span className="p-1 rounded-md bg-amber-500/10 text-amber-500 dark:text-amber-400">
                        <Pencil size={16} />
                      </span>
                      <span>Update Test Result</span>
                      {selectedResultId ? (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-normal">
                          PUT #{selectedResultId}
                        </span>
                      ) : null}
                    </>
                  )}
                </SheetTitle>
                <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
              </SheetHeader>

              <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
                {/* Order Summary info card with proper Sample ID */}
                <div className="p-3 bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/5 rounded-xl grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Sample ID</span>
                    <span className="font-bold text-cyan-600 dark:text-cyan-300 text-xs font-mono">
                      {sampleCodeDisplay || (sampleId ? (String(sampleId).startsWith('SAM-') ? String(sampleId) : `SAM-${sampleId}`) : <span className="text-neutral-500 font-normal">Pending</span>)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Order ID</span>
                    <span className="text-neutral-900 dark:text-white text-xs font-mono">{selectedOrder?.id}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Patient Name</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-xs truncate block">{selectedOrder?.patientName}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Diagnostic Test</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-xs truncate block">{selectedOrder?.testType}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Priority</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold w-fit block ${getPriorityBadgeClass(selectedOrder?.priority)}`}>
                      {selectedOrder?.priority}
                    </span>
                  </div>
                  {selectedResultId && (
                    <div>
                      <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Result ID</span>
                      <span className="text-amber-500 dark:text-amber-400 text-xs font-mono">#{selectedResultId}</span>
                    </div>
                  )}
                </div>

                {isLoadingDetails ? (
                  <div className="flex flex-col items-center justify-center py-10 text-neutral-500 dark:text-neutral-400 gap-2">
                    <Loader2 size={24} className="animate-spin text-cyan-500 dark:text-cyan-400" />
                    <p className="text-xs">Loading diagnostic result details from API...</p>
                  </div>
                ) : formMode === 'view' ? (
                  /* VIEW MODE (GET /api/v1/lab/results/{id}) */
                  <div className="space-y-3">
                    {resultValue || selectedResultId ? (
                      <div className="p-3.5 bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/5 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">Parameter</span>
                          <span className="text-xs font-bold text-neutral-900 dark:text-white">{parameterName || selectedOrder?.testType}</span>
                        </div>
                        <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Result Value</span>
                          <div className="p-2.5 rounded-lg bg-neutral-100 dark:bg-black/40 border border-neutral-200 dark:border-white/5 font-mono text-xs text-cyan-700 dark:text-cyan-300 whitespace-pre-wrap">
                            {resultValue || 'No result values recorded.'}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Sample ID</span>
                            <span className="text-xs text-cyan-600 dark:text-cyan-300 font-mono font-bold">
                              {sampleCodeDisplay || (sampleId ? (String(sampleId).startsWith('SAM-') ? String(sampleId) : `SAM-${sampleId}`) : '—')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Order ID</span>
                            <span className="text-xs text-neutral-900 dark:text-white font-mono">{selectedOrder?.id}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 dark:border-white/5 pt-2.5">
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Unit</span>
                            <span className="text-xs text-neutral-900 dark:text-white">{unit || '—'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold">Normal / Reference Range</span>
                            <span className="text-neutral-700 dark:text-neutral-300">{normalRange || '—'}</span>
                          </div>
                        </div>
                        <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5 flex items-center justify-between">
                          <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">Abnormal Indicator</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${abnormalFlag === 'Critical'
                            ? 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border border-rose-500/20'
                            : abnormalFlag === 'Abnormal'
                              ? 'bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            }`}>
                            {abnormalFlag}
                          </span>
                        </div>
                        {remarks && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold mb-1">Technical Remarks</span>
                            <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-black/20 p-2.5 rounded-lg border border-neutral-200 dark:border-white/5">{remarks}</p>
                          </div>
                        )}
                        {enteredAt && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5 flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400">
                            <span>Recorded Timestamp</span>
                            <span className="text-neutral-700 dark:text-neutral-300 font-mono">{new Date(enteredAt).toLocaleString()}</span>
                          </div>
                        )}
                        {uploadedFiles.length > 0 && (
                          <div className="border-t border-neutral-200 dark:border-white/5 pt-2.5">
                            <span className="text-[9px] text-neutral-500 dark:text-neutral-400 block font-semibold mb-1">Attachments ({uploadedFiles.length})</span>
                            <div className="space-y-1">
                              {uploadedFiles.map((f, i) => (
                                <div key={i} className="flex items-center justify-between p-2 rounded bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/5 text-[10px] text-neutral-700 dark:text-neutral-300">
                                  <span className="truncate">{f.name}</span>
                                  {f.url && f.url !== '#' && (
                                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-cyan-600 dark:text-cyan-400 hover:underline">
                                      View / Download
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
                        <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">No Results Recorded Yet</p>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 max-w-xs mx-auto">
                          Diagnostic results have not been saved for this order yet.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ENTER (POST) or UPDATE (PUT) MODE */
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-500 dark:text-neutral-400">Sample ID</label>
                        <Input
                          type="text"
                          className="h-8 text-xs bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-cyan-700 dark:text-cyan-300 cursor-not-allowed opacity-80 font-mono"
                          placeholder="Sample ID"
                          value={sampleCodeDisplay || sampleId || (sampleDbId ? `SAM-${sampleDbId}` : '')}
                          readOnly
                          disabled
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-500 dark:text-neutral-400">Order ID</label>
                        <Input
                          className="h-8 text-xs bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 cursor-not-allowed opacity-75 font-mono"
                          value={selectedOrder?.id || ''}
                          readOnly
                          disabled
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Parameter Name *</label>
                      <Input
                        className="h-8 text-xs bg-white dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
                        placeholder="E.g., Hemoglobin, WBC, Cholesterol"
                        value={parameterName}
                        onChange={(e) => setParameterName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Result Value(s) *</label>
                        <button
                          type="button"
                          onClick={() => {
                            const val = getDefaultResultValue(selectedOrder?.testType || parameterName);
                            setResultValue(val);
                            if (!remarks.trim()) {
                              setRemarks('Normal reference limits observed. Test findings verified.');
                            }
                          }}
                          className="text-[10px] text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 transition-colors font-medium hover:underline cursor-pointer"
                        >
                          Auto-fill Normal Template
                        </button>
                      </div>
                      <textarea
                        className="w-full min-h-[70px] rounded-lg bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
                        placeholder="Enter specific result details, counts, or findings..."
                        value={resultValue}
                        onChange={(e) => setResultValue(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Unit of Measurement</label>
                        <Input
                          className="h-8 text-xs bg-white dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
                          placeholder="E.g., mg/dL, g/dL, U/L"
                          value={unit}
                          onChange={(e) => setUnit(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Reference / Normal Range</label>
                        <Input
                          className="h-8 text-xs bg-white dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
                          placeholder="E.g., 4.5 - 11.0"
                          value={normalRange}
                          onChange={(e) => setNormalRange(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Abnormal Indicator</label>
                      <select
                        className="w-full h-8 rounded-lg bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        value={abnormalFlag}
                        onChange={(e) => setAbnormalFlag(e.target.value as any)}
                      >
                        <option value="Normal">Normal</option>
                        <option value="Abnormal">Abnormal</option>
                        <option value="Critical">Critical (STAT Alert)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Remark *</label>
                        <button
                          type="button"
                          onClick={() => setRemarks('Diagnostic findings recorded and verified within standard acceptable limits.')}
                          className="text-[10px] text-neutral-500 dark:text-neutral-400 hover:text-cyan-500 transition-colors hover:underline cursor-pointer"
                        >
                          Standard Remark
                        </button>
                      </div>
                      <textarea
                        className="w-full min-h-[50px] rounded-lg bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        placeholder="Add required laboratory remark or diagnostic notes..."
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        required
                      />
                    </div>

                    {/* Attachment Section */}
                    <div className="space-y-2">
                      <label className="text-[9px] font-semibold text-neutral-600 dark:text-neutral-400">Lab Reports & Scan Attachments (document)</label>

                      <div className="border border-dashed border-neutral-300 dark:border-white/10 rounded-xl p-4 flex flex-col items-center justify-center gap-2 bg-neutral-50 dark:bg-white/5 relative">
                        <FileUp size={20} className="text-neutral-400" />
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 text-center">Drag files here or click to upload PDF/Image reports</span>
                        <input
                          type="file"
                          accept="application/pdf,image/*"
                          onChange={handleFileUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </div>

                      {uploadedFiles.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[9px] font-semibold text-neutral-500">Uploaded Attachments ({uploadedFiles.length})</p>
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
                  Close
                </Button>
                {formMode !== 'view' && (
                  <div className="flex gap-2">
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
                        Update Result
                      </Button>
                    )}
                    {selectedOrder?.status !== 'Approved' ? (
                      <Button type="button" size="sm" onClick={handleSubmitApproval} disabled={isSubmitting} className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold cursor-pointer">
                        {isSubmitting ? <Loader2 size={13} className="mr-1 animate-spin" /> : <ShieldCheck size={14} className="mr-1" />}
                        Submit for Approval
                      </Button>
                    ) : (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg flex items-center">
                        Report Approved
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
