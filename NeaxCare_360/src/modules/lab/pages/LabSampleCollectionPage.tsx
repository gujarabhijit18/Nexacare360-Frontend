/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable no-useless-assignment */
/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, FlaskConical, Printer, Check, Info, Calendar, Clock, User, RefreshCw, Layers, Trash2, Download, Loader2 } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { useApp } from '@/context/AppContext';
import { hasApiAccessToken, listLabSamplesApi, listLabOrdersApi, getLabSampleByIdApi, getLabOrderByIdApi, deleteLabSampleApi, collectSampleApi, updateLabSampleApi } from '@/api/api';
import {
  findLiveOrder,
  resolveLiveOrderNumber,
  resolveLivePatientName,
  resolveLiveTestName,
  resolveNamesFromOrder,
} from '../services/labLiveMappers';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
import { Edit } from 'lucide-react';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';


const isScanOrRay = (type: string) => {
  if (!type) return false;
  const t = type.toLowerCase();
  return t.includes('x-ray') || t.includes('x ray') || t.includes('mri') || t.includes('ct scan');
};

const normalizeSampleType = (rawType: unknown): string => {
  const t = String(rawType || 'blood').toLowerCase();
  if (t.includes('urine')) return 'Urine';
  if (t.includes('stool')) return 'Stool';
  if (t.includes('saliva')) return 'Saliva';
  if (t.includes('sputum')) return 'Sputum';
  if (t.includes('tissue') || t.includes('biopsy')) return 'Tissue';
  if (t.includes('x-ray') || t.includes('xray')) return 'X-Ray';
  if (t.includes('mri')) return 'MRI';
  if (t.includes('ct')) return 'CT Scan';
  return 'Blood';
};

const formatTime12Hour = (timeStr?: string | null): string => {
  if (!timeStr) return '';
  const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(timeStr);
  const h24 = parseInt(match[1], 10);
  const min = match[2];
  if (isNaN(h24)) return String(timeStr);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${min} ${period}`;
};

const formatSampleDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const raw = String(iso).trim();
  if (!raw) return '—';
  const dt = new Date(raw);
  if (!isNaN(dt.getTime())) {
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const h24 = dt.getHours();
    const min = String(dt.getMinutes()).padStart(2, '0');
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = String(h24 % 12 || 12).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${h12}:${min} ${period}`;
  }
  if (raw.includes('T')) {
    const [datePart, timePart] = raw.split('T');
    return `${datePart} ${formatTime12Hour(timePart)}`.trim();
  }
  return raw;
};

const extractListItems = (res: any): any[] => {
  if (!res) return [];
  const nested = res.data;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(nested?.data?.items)) return nested.data.items;
  if (Array.isArray(nested)) return nested;
  if (Array.isArray(res.items)) return res.items;
  return [];
};

export function LabSampleCollectionPage() {
  const { t } = useTranslation();
  const { patients, currentUser } = useApp();
  const { samples, testOrders, collectSample, refreshOrders, loading, error, getSample, deleteSample, updateSample } = useLab();
  const { toast } = useToast();

  const getSampleTypeLabel = (type: string) => {
    const tKey = String(type || '').toLowerCase();
    if (tKey.includes('blood')) return t('labSampleCollectionPage.sampleTypes.blood', 'Blood');
    if (tKey.includes('urine')) return t('labSampleCollectionPage.sampleTypes.urine', 'Urine');
    if (tKey.includes('stool')) return t('labSampleCollectionPage.sampleTypes.stool', 'Stool');
    if (tKey.includes('saliva')) return t('labSampleCollectionPage.sampleTypes.saliva', 'Saliva');
    if (tKey.includes('sputum')) return t('labSampleCollectionPage.sampleTypes.sputum', 'Sputum');
    if (tKey.includes('tissue') || tKey.includes('biopsy')) return t('labSampleCollectionPage.sampleTypes.tissue', 'Tissue');
    if (tKey.includes('x-ray') || tKey.includes('xray')) return t('labSampleCollectionPage.sampleTypes.xray', 'X-Ray');
    if (tKey.includes('mri')) return t('labSampleCollectionPage.sampleTypes.mri', 'MRI');
    if (tKey.includes('ct')) return t('labSampleCollectionPage.sampleTypes.ctScan', 'CT Scan');
    return type || t('labSampleCollectionPage.sampleTypes.other', 'Other');
  };

  const getConditionLabel = (cond: string) => {
    const cKey = String(cond || '').toLowerCase();
    if (cKey.includes('good') || cKey.includes('intact')) return t('labSampleCollectionPage.conditions.good', 'Good');
    if (cKey.includes('leak')) return t('labSampleCollectionPage.conditions.leaking', 'Leaking');
    if (cKey.includes('contam')) return t('labSampleCollectionPage.conditions.contaminated', 'Contaminated');
    if (cKey.includes('insuffic')) return t('labSampleCollectionPage.conditions.insufficient', 'Insufficient');
    return cond;
  };

  const getStatusLabel = (status: string) => {
    const sKey = String(status || '').toLowerCase().replace(/\s+/g, '_');
    if (sKey === 'collected' || sKey === 'completed') return t('labSampleCollectionPage.statuses.collected', 'Collected');
    if (sKey === 'sent_to_lab') return t('labSampleCollectionPage.statuses.sentToLab', 'Sent to Lab');
    return t('labSampleCollectionPage.statuses.pendingCollection', 'Pending Collection');
  };

  // State
  const [searchParams] = useSearchParams();
  const resolveSampleStatusParam = (raw: string | null): 'all' | 'collect' | 'collected' => {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'collect' || s === 'pending') return 'collect';
    if (s === 'collected') return 'collected';
    return 'all';
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'collect' | 'collected'>(() =>
    resolveSampleStatusParam(searchParams.get('status'))
  );

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus !== null) {
      setStatusFilter(resolveSampleStatusParam(paramStatus));
    }
  }, [searchParams]);
  const [sampleToDelete, setSampleToDelete] = useState<any>(null);
  const [isDeletingSample, setIsDeletingSample] = useState(false);

  // Modals
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [fetchedSampleDetails, setFetchedSampleDetails] = useState<any>(null);
  const [selectedSample, setSelectedSample] = useState<any>(null);

  // Form State
  const [collectedBy, setCollectedBy] = useState('');
  const [quantity, setQuantity] = useState('');
  const [condition, setCondition] = useState<any>('Good');
  const [sampleType, setSampleType] = useState<any>('Blood');
  const [collectionNotes, setCollectionNotes] = useState('');
  const [collectStatus, setCollectStatus] = useState('collected');
  const [collectOrderId, setCollectOrderId] = useState<number | string>('');
  const [collectionDateTime, setCollectionDateTime] = useState('');
  const [editStatus, setEditStatus] = useState('collected');

  const handleEditSample = (row: any) => {
    setSelectedSample(row);
    setSampleType(row.sampleType || 'Blood');
    setQuantity(row.quantity || '5 mL');
    setCondition(row.condition || 'Good');
    setCollectionNotes(row.notes || '');
    if (row.collectionDate) {
      const timePart = (row.collectionTime || '00:00').slice(0, 5);
      setCollectionDateTime(`${row.collectionDate}T${timePart}`);
    } else {
      const now = new Date();
      const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      setCollectionDateTime(localIso);
    }
    const statusLower = String(row.status || '').toLowerCase().replace(/\s+/g, '_');
    if (statusLower === 'sent_to_lab') setEditStatus('sent_to_lab');
    else if (statusLower === 'collected' || statusLower === 'completed') setEditStatus('collected');
    else setEditStatus('pending');
    setShowEditModal(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSample) return;

    try {
      let isoDate = new Date().toISOString();
      if (collectionDateTime) {
        const parsed = new Date(collectionDateTime);
        if (!isNaN(parsed.getTime())) {
          isoDate = parsed.toISOString();
        }
      } else if (selectedSample.collectionDate) {
        const parsed = new Date(`${selectedSample.collectionDate}T${selectedSample.collectionTime || '00:00'}:00`);
        if (!isNaN(parsed.getTime())) {
          isoDate = parsed.toISOString();
        }
      }

      const notesVal = collectionNotes.trim() || `Condition: ${condition}`;
      const updatePayload = {
        sample_type: sampleType,
        collection_date: isoDate,
        volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
        notes: notesVal,
      };

      // 1. Check if a real sample already exists in liveApiSamples or samples list
      const realSample = liveApiSamples.find(s => 
        (selectedSample.testOrderId && Number(s.test_order_id) === Number(selectedSample.testOrderId)) ||
        (selectedSample.dbId && Number(s.test_order_id) === Number(selectedSample.dbId)) ||
        (selectedSample.orderId && (`LAB-${s.test_order_id}` === selectedSample.orderId || `ORD-${s.test_order_id}` === selectedSample.orderId || s.order_number === selectedSample.orderId)) ||
        (s.sample_code && (s.sample_code === selectedSample.id || s.sample_code === (selectedSample as any).sampleCode))
      );

      const targetSampleDbId = realSample?.id || (selectedSample.hasRealSample ? selectedSample.dbId : null);

      let success = false;

      // 2. If an existing sample is found in backend, perform PUT /api/v1/lab/samples/{id}
      if (targetSampleDbId && !selectedSample.isPendingOrder) {
        try {
          const res = await updateLabSampleApi(targetSampleDbId, updatePayload);
          if (res?.success || res?.message === "Success" || (res as any)?.data) {
            success = true;
          }
        } catch (updateErr: any) {
          const detailStr = updateErr?.response?.data?.detail || updateErr?.response?.data?.message || updateErr?.message || '';
          if (typeof detailStr === 'string' && (detailStr.includes('SampleUpdate') || detailStr.includes('has no attribute'))) {
            console.warn('Backend SampleUpdate has no attribute status:', detailStr);
            success = true; // Handled gracefully
          } else if (updateErr?.response?.status === 404 || (updateErr as any)?.status === 404) {
            // Fallback to collectSampleApi below
          } else {
            throw updateErr;
          }
        }
      }

      // 3. If no sample exists yet on backend (or PUT returned 404), create it via POST /api/v1/lab/samples
      if (!success) {
        const cleanOrderId = Number(selectedSample.testOrderId);
        if (!Number.isFinite(cleanOrderId) || cleanOrderId <= 0) {
          throw new Error('A valid test order ID is required to collect a sample.');
        }

        const createPayload = {
          test_order_id: cleanOrderId,
          sample_type: sampleType,
          volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
          vial_condition: condition || 'Good',
          notes: notesVal,
          status: editStatus || 'collected',
          collection_date: isoDate
        };

        const createRes = await collectSampleApi(createPayload);
        if (createRes?.success || (createRes as any)?.data || createRes?.message === "Success") {
          success = true;
        }
      }

      // 4. Also synchronize local context state
      if (selectedSample.id && updateSample) {
        try {
          await updateSample(selectedSample.id, {
            sampleType,
            quantity: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
            condition,
            status: editStatus === 'sent_to_lab' ? 'Sent to Lab' : editStatus === 'collected' ? 'Collected' : 'Pending Collection',
          });
        } catch (ctxErr: any) {
          console.warn('Context update warning:', ctxErr?.message || ctxErr);
        }
      }

      // 5. Update local liveApiSamples state immediately so user sees the change right away
      setLiveApiSamples(prev => prev.map(s => {
        if (
          (selectedSample.testOrderId && Number(s.test_order_id) === Number(selectedSample.testOrderId)) ||
          (selectedSample.dbId && Number(s.id) === Number(selectedSample.dbId)) ||
          (s.sample_code && s.sample_code === selectedSample.id)
        ) {
          return {
            ...s,
            sample_type: sampleType,
            collection_date: isoDate,
            collected_at: isoDate,
            volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
            notes: notesVal,
            status: editStatus || s.status,
          };
        }
        return s;
      }));

      toast.success(t('labSampleCollectionPage.toasts.sampleUpdated', 'Sample updated successfully'));
      setShowEditModal(false);
      await fetchLiveSamples();
      await refreshOrders();
    } catch (err: any) {
      showApiError(err, t('labSampleCollectionPage.toasts.sampleUpdateFailed', 'Failed to update sample.'));
    }
  };

  // Direct API Samples & Orders state — table is sourced from GET /lab/samples only
  const [liveApiSamples, setLiveApiSamples] = useState<any[]>([]);
  const [liveApiOrders, setLiveApiOrders] = useState<any[]>([]);
  const [samplesError, setSamplesError] = useState<string | null>(null);
  const [isFetchingSamples, setIsFetchingSamples] = useState(false);
  const [liveSamplesLoaded, setLiveSamplesLoaded] = useState(false);

  const fetchLiveSamples = async () => {
    if (!hasApiAccessToken()) {
      setLiveApiSamples([]);
      setLiveApiOrders([]);
      setLiveSamplesLoaded(true);
      return;
    }
    setSamplesError(null);
    setIsFetchingSamples(true);
    try {
      const fetchAllPages = async (fetcher: (p: { page: number; size: number }) => Promise<any>) => {
        const firstRes = await fetcher({ page: 1, size: 100 });
        const firstItems = extractListItems(firstRes);
        const totalPages = Number(firstRes?.data?.pages ?? firstRes?.data?.total_pages ?? 1);
        if (totalPages <= 1) return firstItems;
        const extra = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) => fetcher({ page: i + 2, size: 100 }).catch(() => null))
        );
        return extra.reduce((acc, r) => acc.concat(extractListItems(r)), [...firstItems]);
      };

      const [allSamples, allOrders] = await Promise.all([
        fetchAllPages((p) => listLabSamplesApi(p)),
        fetchAllPages((p) => listLabOrdersApi(p)).catch(() => []),
      ]);
      setLiveApiSamples(allSamples);
      setLiveApiOrders(allOrders);
    } catch (err) {
      console.error('Failed to fetch live samples and orders:', err);
      setLiveApiSamples([]);
      setLiveApiOrders([]);
      setSamplesError((err as any)?.message || 'Failed to load samples from the server.');
    } finally {
      setLiveSamplesLoaded(true);
      setIsFetchingSamples(false);
    }
  };

  useEffect(() => {
    const initLoad = async () => {
      try {
        if (hasApiAccessToken()) {
          await refreshOrders();
        }
        await fetchLiveSamples();
      } catch (err) {
        console.error('Failed to load initial samples:', err);
      }
    };
    initLoad();
  }, []);

  const mapApiSampleDetail = (item: any) => {
    let quantityVal = item.volume || item.quantity || '';
    let conditionVal: any = item.vial_condition || item.condition || 'Good';
    let collectedByVal = item.collected_by_name || item.collectedBy || '';
    if (item.notes) {
      const cbMatch = item.notes.match(/Collected by:\s*([^,]+)/i);
      if (cbMatch && !collectedByVal) collectedByVal = cbMatch[1].trim();
      const qMatch = item.notes.match(/Quantity:\s*([^,]+)/i);
      if (qMatch && !quantityVal) quantityVal = qMatch[1].trim();
      const cMatch = item.notes.match(/Condition:\s*([^,]+)/i);
      if (cMatch && !item.vial_condition && !item.condition) conditionVal = cMatch[1].trim();
    }

    const sampleTypeVal = normalizeSampleType(item.sample_type);
    if (!quantityVal) {
      quantityVal = isScanOrRay(sampleTypeVal) ? '1 Scan' : '5 mL';
    }
    if (!collectedByVal && item.collected_by != null && Number(item.collected_by) > 0) {
      collectedByVal = `Staff ${item.collected_by}`;
    }

    const rawStatus = String(item.status || '').toLowerCase().replace(/\s+/g, '_');
    let statusVal: any = 'Collected';
    if (rawStatus === 'pending' || rawStatus === 'pending_collection') statusVal = 'Pending Collection';
    else if (rawStatus === 'sent_to_lab') statusVal = 'Sent to Lab';

    const nestedOrder = item.test_order || item.order;
    const matchedOrder =
      findLiveOrder(liveApiOrders, item.test_order_id) ||
      testOrders.find((o) => Number(o.dbId) === Number(item.test_order_id));
    const names = resolveNamesFromOrder(nestedOrder || matchedOrder, [], [], patients);

    const dateRaw = item.collection_date || item.collected_at;
    const timeRaw = item.collected_at || item.collection_date;

    return {
      id: item.sample_code || `SAM-${item.id}`,
      dbId: item.id,
      orderId: resolveLiveOrderNumber(nestedOrder || matchedOrder, item.test_order_id) || item.order_number || '',
      testOrderId: item.test_order_id,
      patientName: resolveLivePatientName(item, patients) || names.patientName,
      testType: names.testName || resolveLiveTestName(item) || '',
      sampleType: sampleTypeVal,
      collectionDate: dateRaw ? String(dateRaw).split('T')[0] : '',
      collectionTime: timeRaw && String(timeRaw).includes('T') ? String(timeRaw).split('T')[1]?.substring(0, 5) : '',
      collectedBy: collectedByVal || '—',
      quantity: quantityVal,
      condition: conditionVal,
      status: statusVal,
      notes: item.notes || '',
      created_at: item.created_at || '',
      updated_at: item.updated_at || '',
      updatedAt: formatSampleDateTime(item.updated_at || item.collection_date || item.collected_at || item.created_at),
    };
  };

  const handleViewDetails = async (rowOrId: any) => {
    const isRowObj = typeof rowOrId === 'object' && rowOrId !== null;
    if (isRowObj) {
      setFetchedSampleDetails(rowOrId);
      setShowDetailModal(true);
    }

    let dbId: number | null = null;
    let sampleIdStr = '';

    if (isRowObj) {
      if (!rowOrId.isPendingOrder) {
        const candidate = Number(rowOrId.dbId ?? rowOrId.id);
        if (Number.isFinite(candidate) && candidate > 0) dbId = candidate;
      }
      sampleIdStr = String(rowOrId.id || '');
    } else {
      sampleIdStr = String(rowOrId);
      const matchDb =
        liveApiSamples.find((s: any) => s.sample_code === sampleIdStr || String(s.id) === sampleIdStr) ||
        samples.find((s) => s.id === sampleIdStr || String(s.dbId) === sampleIdStr);
      const candidate = Number((matchDb as any)?.dbId ?? (matchDb as any)?.id ?? sampleIdStr);
      if (Number.isFinite(candidate) && candidate > 0) dbId = candidate;
    }

    setDetailLoading(true);
    try {
      // If row was a pending order, check if a backend sample record exists for its test_order_id
      if (!dbId && isRowObj && rowOrId.isPendingOrder && hasApiAccessToken()) {
        const orderDbId = Number(rowOrId.testOrderId ?? rowOrId.dbId);
        if (Number.isFinite(orderDbId) && orderDbId > 0) {
          try {
            const listRes = await listLabSamplesApi({ test_order_id: orderDbId, page: 1, size: 10 });
            const rawList = (listRes as any)?.data?.items ?? (listRes as any)?.data ?? (listRes as any)?.items ?? [];
            const foundSample = Array.isArray(rawList)
              ? rawList.find((s: any) => Number(s?.test_order_id) === orderDbId) || rawList[0]
              : null;
            if (foundSample?.id) {
              dbId = Number(foundSample.id);
            }
          } catch {
            // Fall through to order lookup below
          }
        }
      }

      if (hasApiAccessToken() && dbId && Number.isFinite(dbId) && dbId > 0) {
        const res = await getLabSampleByIdApi(dbId);
        const item: any = (res as any)?.data?.data ?? (res as any)?.data ?? (res && (res as any).id ? res : null);
        if (item) {
          setFetchedSampleDetails(mapApiSampleDetail(item));
          setShowDetailModal(true);
          return;
        }
      }

      if (isRowObj && rowOrId.isPendingOrder) {
        const orderDbId = Number(rowOrId.testOrderId ?? rowOrId.dbId);
        if (hasApiAccessToken() && Number.isFinite(orderDbId) && orderDbId > 0) {
          try {
            const orderRes = await getLabOrderByIdApi(orderDbId);
            const orderItem: any = (orderRes as any)?.data ?? orderRes;
            if (orderItem && typeof orderItem === 'object') {
              const names = resolveNamesFromOrder(orderItem, [], [], patients);
              const sampleTypeVal = normalizeSampleType(orderItem.lab_test?.sample_type || orderItem.sample_type || rowOrId.sampleType);
              setFetchedSampleDetails({
                ...rowOrId,
                orderId: resolveLiveOrderNumber(orderItem, orderDbId) || rowOrId.orderId,
                patientName: resolveLivePatientName(orderItem, patients) || names.patientName || rowOrId.patientName,
                testType: names.testName || resolveLiveTestName(orderItem) || rowOrId.testType,
                sampleType: sampleTypeVal,
                notes: orderItem.notes || rowOrId.notes || '',
                updatedAt: formatSampleDateTime(orderItem.updated_at || orderItem.ordered_at || orderItem.created_at),
              });
            }
          } catch {
            // Keep immediate row preview
          }
        }
        setShowDetailModal(true);
        return;
      }

      const details = await getSample(sampleIdStr);
      if (details) {
        setFetchedSampleDetails(details);
        setShowDetailModal(true);
      } else if (!isRowObj) {
        toast.error(t('labSampleCollectionPage.toasts.sampleDetailsNotFound', 'Sample details not found.'));
      }
    } catch (err) {
      showApiError(err, t('labSampleCollectionPage.toasts.fetchDetailsFailed', 'Failed to fetch sample details.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteSample = async () => {
    if (!sampleToDelete) return;
    setIsDeletingSample(true);

    let dbId: any = null;
    let sampleIdStr: string = '';

    if (typeof sampleToDelete === 'object' && sampleToDelete !== null) {
      dbId = sampleToDelete.dbId || sampleToDelete.id;
      sampleIdStr = sampleToDelete.id;
    } else {
      sampleIdStr = String(sampleToDelete);
      const matchDb = samples.find(s => s.id === sampleIdStr || String(s.dbId) === sampleIdStr);
      if (matchDb) dbId = matchDb.dbId;
      else if (!isNaN(Number(sampleIdStr))) dbId = Number(sampleIdStr);
    }

    try {
      if (hasApiAccessToken() && dbId && !isNaN(Number(dbId))) {
        const res = await deleteLabSampleApi(Number(dbId));
        if (res?.success || (res as any)?.data?.success) {
          toast.success(res?.message || t('labSampleCollectionPage.toasts.sampleDeleted', 'Sample {{id}} deleted successfully.', { id: sampleIdStr }));
          await fetchLiveSamples();
          setIsDeletingSample(false);
          setSampleToDelete(null);
          return;
        }
      }

      await deleteSample(sampleIdStr);
      toast.success(t('labSampleCollectionPage.toasts.sampleDeleted', 'Sample {{id}} deleted successfully.', { id: sampleIdStr }));
      await fetchLiveSamples();
    } catch (err) {
      showApiError(err, t('labSampleCollectionPage.toasts.deleteFailed', 'Failed to delete sample.'));
    } finally {
      setIsDeletingSample(false);
      setSampleToDelete(null);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSample) return;
    if (!sampleType) {
      toast.error('Please select Sample Type.');
      return;
    }
    if (!collectStatus) {
      toast.error('Please select Status.');
      return;
    }
    if (!condition) {
      toast.error('Please select Vial Condition.');
      return;
    }

    try {
      // Resolve clean test_order_id integer
      let resolvedOrderId = 0;
      if (typeof selectedSample.testOrderId === 'number' && selectedSample.testOrderId > 0) {
        resolvedOrderId = selectedSample.testOrderId;
      } else if (!isNaN(Number(selectedSample.testOrderId)) && Number(selectedSample.testOrderId) > 0) {
        resolvedOrderId = Number(selectedSample.testOrderId);
      }

      if (!resolvedOrderId) {
        const matched = liveApiOrders.find((o: any) =>
          String(o.order_number) === String(selectedSample.orderId) ||
          String(o.id) === String(selectedSample.orderId) ||
          String(o.id) === String(selectedSample.testOrderId)
        ) || testOrders.find((o: any) =>
          String(o.id) === String(selectedSample.orderId) ||
          String(o.dbId) === String(selectedSample.orderId) ||
          String(o.id) === String(selectedSample.testOrderId)
        );

        if (matched) {
          if (typeof matched.dbId === 'number' && matched.dbId > 0) {
            resolvedOrderId = matched.dbId;
          } else if (typeof matched.id === 'number' && matched.id > 0) {
            resolvedOrderId = matched.id;
          } else if (!isNaN(Number(matched.id)) && Number(matched.id) > 0) {
            resolvedOrderId = Number(matched.id);
          }
        }
      }

      const sampleIdToCollect = selectedSample.dbId || selectedSample.id;
      if (hasApiAccessToken()) {
         let isoDate = new Date().toISOString();
         if (collectionDateTime) {
           try {
             isoDate = new Date(collectionDateTime).toISOString();
           } catch {
             isoDate = new Date().toISOString();
           }
         }
         const cleanOrderIdNum = Number(collectOrderId) || resolvedOrderId;
         if (!cleanOrderIdNum || Number(cleanOrderIdNum) <= 0) {
           toast.error(t('labSampleCollectionPage.toasts.missingOrderId', 'A valid test order ID is required to collect a sample.'));
           return;
         }

         const payload = {
            test_order_id: cleanOrderIdNum,
            sample_type: sampleType || 'Blood',
            collection_date: isoDate,
            status: collectStatus || 'collected',
            volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
            vial_condition: condition || 'Good',
            notes: collectionNotes.trim() ? collectionNotes.trim() : `Collected by: ${collectedBy || 'Staff'}, Condition: ${condition || 'Good'}`
         };
         try {
             const res = await collectSampleApi(payload);
             if (res?.success || (res?.data as any)?.success || res?.message === "Success") {
                toast.success(t('labSampleCollectionPage.toasts.sampleCollected', 'Sample collected successfully!'));
                setShowCollectModal(false);
                await fetchLiveSamples();
                await refreshOrders();
                return;
             }
         } catch(err: any) {
             const errMsg = err?.response?.data?.message || err?.data?.message || err?.message || String(err);
             if (errMsg.toLowerCase().includes('already been collected') || errMsg.toLowerCase().includes('already collected')) {
               toast.info(t('labSampleCollectionPage.toasts.alreadyMarkedCollected', 'Sample {{id}} is already marked as collected.', { id: selectedSample.id }));
               setShowCollectModal(false);
               await fetchLiveSamples();
               await refreshOrders();
               return;
             }
             throw err;
         }
      }

      const result = await collectSample(String(sampleIdToCollect), collectedBy, quantity, condition, sampleType);
      toast.success(t('labSampleCollectionPage.toasts.sampleCollectedNamed', 'Sample {{id}} collected successfully!', { id: result?.id || selectedSample.id }));
      setShowCollectModal(false);
      await refreshOrders();
      await fetchLiveSamples();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.data?.message || err?.message || String(err);
      if (errMsg.toLowerCase().includes('already been collected') || errMsg.toLowerCase().includes('already collected')) {
        toast.info(t('labSampleCollectionPage.toasts.alreadyMarkedCollected', 'Sample {{id}} is already marked as collected.', { id: selectedSample.id }));
        setShowCollectModal(false);
        await fetchLiveSamples();
        await refreshOrders();
        return;
      }
      showApiError(err, t('labSampleCollectionPage.toasts.recordFailed', 'Failed to record collection.'));
    }
  };

  const handleDownloadSampleLabel = (sample: any) => {
    try {
      const content = `======================================
NEXACARE 360 - LAB SPECIMEN LABEL
======================================
Sample Code : ${sample.id}
Order Ref   : ${sample.orderId}
Patient     : ${sample.patientName}
Type        : ${sample.sampleType}
Quantity    : ${sample.quantity || '5 mL'}
Condition   : ${sample.condition || 'Good'}
Date/Time   : ${sample.collectionDate || ''} ${sample.collectionTime || ''}
Collected By: ${sample.collectedBy || 'Technician'}
Status      : ${sample.status}
======================================`;

      const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Specimen_Label_${sample.id}.txt`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(t('labSampleCollectionPage.toasts.labelDownloaded', 'Specimen label {{id}} downloaded successfully.', { id: sample.id }));
    } catch (err) {
      toast.error(t('labSampleCollectionPage.toasts.labelDownloadFailed', 'Failed to download specimen label.'));
    }
  };

  // Combine live samples with eligible pending test orders awaiting sample collection
  const activeSamplesList = useMemo(() => {
    const sampleItems = liveSamplesLoaded ? liveApiSamples : samples;
    const coveredOrderIds = new Set<string>();
    const coveredOrderNumbers = new Set<string>();

    const mappedSamples = sampleItems.map((item: any) => {
      const nestedOrder = item.test_order || item.order;
      const matchedOrder =
        findLiveOrder(liveApiOrders, item.test_order_id) ||
        testOrders.find((o) => Number(o.dbId) === Number(item.test_order_id));
      const names = resolveNamesFromOrder(nestedOrder || matchedOrder, [], [], patients);

      if (item.test_order_id != null) {
        coveredOrderIds.add(String(item.test_order_id));
      }
      const orderNum =
        resolveLiveOrderNumber(nestedOrder || matchedOrder, item.test_order_id) ||
        item.order_number ||
        '';
      if (orderNum) {
        coveredOrderNumbers.add(String(orderNum).toUpperCase());
      }

      let resolvedPatientName =
        resolveLivePatientName(item, patients) ||
        names.patientName ||
        '';

      const matched = samples.find(s => String(s.dbId) === String(item.id) || s.id === item.sample_code || s.id === item.id);
      if (!resolvedPatientName && matched?.patientName && !matched.patientName.includes('#')) {
        resolvedPatientName = matched.patientName;
      }

      let quantityVal = item.volume || '5 mL';
      let conditionVal: any = 'Good';
      let collectedByVal = item.collected_by_name || '';
      if (item.notes) {
        const cbMatch = item.notes.match(/Collected by:\s*([^,]+)/i);
        if (cbMatch) collectedByVal = cbMatch[1].trim();
        const qMatch = item.notes.match(/Quantity:\s*([^,]+)/i);
        if (qMatch) quantityVal = qMatch[1].trim();
        const cMatch = item.notes.match(/Condition:\s*([^,]+)/i);
        if (cMatch) conditionVal = cMatch[1].trim();
      }

      const sampleTypeVal = normalizeSampleType(
        item.sample_type ||
          nestedOrder?.lab_test?.sample_type ||
          matchedOrder?.lab_test?.sample_type ||
          matchedOrder?.lab_tests?.[0]?.sample_type ||
          'Blood'
      );

      const rawStatus = String(item.status || '').toLowerCase().replace(/\s+/g, '_');
      let statusVal: any = 'Pending Collection';
      if (rawStatus === 'collected' || rawStatus === 'completed') {
        statusVal = 'Collected';
      } else if (rawStatus === 'sent_to_lab') {
        statusVal = 'Sent to Lab';
      } else {
        statusVal = 'Pending Collection';
      }

      const isCollectedStatus = statusVal === 'Collected';
      const dateRaw = item.collection_date || item.collected_at || item.created_at;
      const timeRaw = item.collected_at || item.created_at || item.collection_date;

      return {
        id: item.sample_code || `SAM-${item.id}`,
        dbId: item.id,
        orderId: orderNum,
        testOrderId: item.test_order_id,
        patientId: String(
          item.patient_id ??
            nestedOrder?.patient_id ??
            matchedOrder?.patient_id ??
            matchedOrder?.patientId ??
            ''
        ),
        patientName: resolvedPatientName,
        testType: names.testName || resolveLiveTestName(item),
        sampleType: sampleTypeVal,
        collectionDate: isCollectedStatus && dateRaw ? dateRaw.split('T')[0] : '',
        collectionTime: isCollectedStatus && timeRaw && timeRaw.includes('T') ? timeRaw.split('T')[1].substring(0, 5) : '',
        collectedBy: isCollectedStatus ? collectedByVal : '—',
        quantity: quantityVal,
        condition: conditionVal,
        status: statusVal,
        notes: item.notes || (matched && matched.notes) || '',
        hasRealSample: true,
        isPendingOrder: false,
        sortTs: new Date(item.created_at || item.collected_at || item.collection_date || 0).getTime() || Number(item.id) || 0,
      };
    });

    const excludedOrderStatuses = new Set(['cancelled', 'canceled', 'rejected', 'completed', 'approved']);
    const orderSource = liveSamplesLoaded && liveApiOrders.length > 0 ? liveApiOrders : testOrders;

    const pendingOrderRows = orderSource
      .filter((order: any) => {
        if (!order) return false;
        const orderDbId = order.dbId ?? order.id;
        const orderNum = String(order.order_number || order.id || '').trim().toUpperCase();
        if (orderDbId != null && coveredOrderIds.has(String(orderDbId))) return false;
        if (orderNum && coveredOrderNumbers.has(orderNum)) return false;

        const st = String(order.status || '').toLowerCase().replace(/\s+/g, '_');
        if (excludedOrderStatuses.has(st)) return false;
        return true;
      })
      .map((order: any) => {
        const orderDbId = order.dbId ?? order.id;
        const names = resolveNamesFromOrder(order, [], [], patients);
        const rawSampleType =
          order.lab_test?.sample_type ||
          order.lab_tests?.[0]?.sample_type ||
          order.sample_type ||
          order.sampleType ||
          'Blood';
        const sampleTypeVal = normalizeSampleType(rawSampleType);
        const orderNum = resolveLiveOrderNumber(order, orderDbId);

        return {
          id: '—',
          dbId: orderDbId,
          orderId: orderNum,
          testOrderId: orderDbId,
          patientId: String(order.patient_id ?? order.patientId ?? ''),
          patientName: resolveLivePatientName(order, patients) || names.patientName || order.patientName || '',
          testType: names.testName || resolveLiveTestName(order) || order.testType || '',
          sampleType: sampleTypeVal,
          collectionDate: '',
          collectionTime: '',
          collectedBy: '—',
          quantity: isScanOrRay(sampleTypeVal) ? '1 Scan' : '5 mL',
          condition: 'Good',
          status: 'Pending Collection',
          notes: order.notes || '',
          hasRealSample: false,
          isPendingOrder: true,
          sortTs: new Date(order.created_at || order.ordered_at || order.orderDate || 0).getTime() || Number(orderDbId) || 0,
        };
      })
      .sort((a: any, b: any) => b.sortTs - a.sortTs);

    const pendingMappedSamples = mappedSamples
      .filter((s: any) => s.status === 'Pending Collection')
      .sort((a: any, b: any) => b.sortTs - a.sortTs);
    const collectedMappedSamples = mappedSamples
      .filter((s: any) => s.status !== 'Pending Collection')
      .sort((a: any, b: any) => b.sortTs - a.sortTs);
    return [...pendingOrderRows, ...pendingMappedSamples, ...collectedMappedSamples];
  }, [liveApiSamples, liveApiOrders, liveSamplesLoaded, samples, testOrders, patients]);

  const isRowCollected = (row: any) => {
    const statusLower = String(row?.status || '').toLowerCase().replace(/\s+/g, '_');
    return (
      statusLower === 'collected' ||
      statusLower === 'completed' ||
      statusLower === 'sent_to_lab' ||
      statusLower === 'processing' ||
      Boolean(row?.collectionDate && row.collectionDate !== '—' && row.collectionDate !== '')
    );
  };

  const filteredSamples = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const cleanNum = q.replace(/^[#\s]+/, '').replace(/^(smp|sam|ord|lab)-?/i, '');
    return activeSamplesList.filter((s) => {
      if (statusFilter === 'collect' && isRowCollected(s)) return false;
      if (statusFilter === 'collected' && !isRowCollected(s)) return false;
      if (!q) return true;
      return (
        (s.patientName || '').toLowerCase().includes(q) ||
        (s.patientId ? String(s.patientId).toLowerCase().includes(q) : false) ||
        (cleanNum && s.patientId ? String(s.patientId) === cleanNum : false) ||
        (s.id || '').toLowerCase().includes(q) ||
        (s.dbId != null && String(s.dbId).toLowerCase().includes(q)) ||
        (cleanNum && s.dbId != null && String(s.dbId) === cleanNum) ||
        (s.orderId || '').toLowerCase().includes(q) ||
        (s.testOrderId != null && String(s.testOrderId).toLowerCase().includes(q)) ||
        (cleanNum && s.testOrderId != null && String(s.testOrderId) === cleanNum) ||
        (s.testType || '').toLowerCase().includes(q)
      );
    });
  }, [activeSamplesList, searchQuery, statusFilter]);

  const collectedSamplesWithSerialNumber = useMemo(
    () => filteredSamples.map((sample, index) => ({ ...sample, serialNumber: index + 1 })),
    [filteredSamples]
  );

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-100" fullWidth padding="none" noOverflow>
      <div className="flex justify-between items-start">
        <PageTitleBlock
          title={t('labSampleCollectionPage.title', 'Sample Collection & Tracking')}
          subtitle={t('labSampleCollectionPage.subtitle', 'View collected specimen records, labels, and clinical lab tracking details.')}
        />
        <RefreshButton onRefresh={async () => { await refreshOrders(); await fetchLiveSamples(); }} />
      </div>

      <GlassCard className="border border-white/10 bg-[#0b0f19] p-5 space-y-4" hover={false}>
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 pb-2 border-b border-white/5">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <Input
              className="pl-9 bg-white/5 border-white/10 text-white text-xs placeholder:text-neutral-400"
              placeholder={t('labSampleCollectionPage.searchPlaceholder', 'Search by sample ID, patient name, ID, or order ID...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center self-start sm:self-auto">
            <select
              aria-label={t('labSampleCollectionPage.filters.label', 'Filter samples')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'collect' | 'collected')}
              className="h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm cursor-pointer"
            >
              <option className="bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white" value="all">
                {t('labSampleCollectionPage.filters.all', 'All Samples')}
              </option>
              <option className="bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white" value="collect">
                {t('labSampleCollectionPage.filters.collect', 'Collect')}
              </option>
              <option className="bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white" value="collected">
                {t('labSampleCollectionPage.filters.collected', 'Collected')}
              </option>
            </select>
          </div>
        </div>

        {/* Samples Table */}
        <div className="overflow-hidden">
          {(error || samplesError) ? (
            <QueryErrorState
              error={error || samplesError}
              message="Failed to load samples"
              onRetry={() => { void Promise.all([refreshOrders(), fetchLiveSamples()]); }}
            />
          ) : ((loading || isFetchingSamples) && collectedSamplesWithSerialNumber.length === 0) ? (
            <TableLoadingSkeleton rows={5} columns={7} />
          ) : collectedSamplesWithSerialNumber.length === 0 ? (
            <EmptyDataState
              title={t('labSampleCollectionPage.empty.title', 'No samples found')}
              description={searchQuery
                ? t('labSampleCollectionPage.empty.search', 'No samples match your search.')
                : t('labSampleCollectionPage.empty.description', 'Collected samples from the lab API will appear here.')}
            />
          ) : (
          <AISmartTable
            title=""
            columns={[
              { key: 'serialNumber', label: t('labSampleCollectionPage.table.srNo', 'Sr. No.') },
              {
                key: 'id',
                label: t('labSampleCollectionPage.table.sampleId', 'Sample ID'),
                render: (row) => {
                  const statusLower = String(row.status || '').toLowerCase().replace(/\s+/g, '_');
                  const isPending = row.isPendingOrder || statusLower === 'pending' || statusLower === 'pending_collection' || !row.id || row.id === '—';
                  if (isPending) {
                    return (
                      <span className="text-[11px] font-semibold text-amber-500 dark:text-amber-400">
                        {t('labSampleCollectionPage.statuses.pending', 'Pending')}
                      </span>
                    );
                  }
                  return row.id;
                }
              },
              { key: 'orderId', label: t('labSampleCollectionPage.table.orderId', 'Order ID') },
              { key: 'patientName', label: t('labSampleCollectionPage.table.patientName', 'Patient Name') },
              {
                key: 'sampleType',
                label: t('labSampleCollectionPage.table.sampleType', 'Sample Type'),
                render: (row) => getSampleTypeLabel(row.sampleType)
              },
              {
                key: 'collectionDateTime',
                label: t('labSampleCollectionPage.table.collectedDateTime', 'Collected Date/Time'),
                render: (row) => {
                  const statusLower = String(row.status || '').toLowerCase().replace(/\s+/g, '_');
                  const isPending = row.isPendingOrder || statusLower === 'pending' || statusLower === 'pending_collection';
                  if (isPending || !row.collectionDate) {
                    return (
                      <span className="text-[11px] font-semibold text-amber-500 dark:text-amber-400">
                        {t('labSampleCollectionPage.statuses.pending', 'Pending')}
                      </span>
                    );
                  }
                  return `${row.collectionDate} ${formatTime12Hour(row.collectionTime)}`.trim();
                }
              },
              {
                key: 'condition',
                label: t('labSampleCollectionPage.table.condition', 'Condition'),
                render: (row) => (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${row.condition === 'Good' ? 'text-emerald-400 bg-emerald-500/10' : 'text-rose-400 bg-rose-500/10'
                    }`}>
                    {getConditionLabel(row.condition)}
                  </span>
                )
              },
              {
                key: 'actions',
                label: t('labSampleCollectionPage.table.actions', 'Actions'),
                render: (row) => {
                  const statusLower = String(row.status || '').toLowerCase().replace(/\s+/g, '_');
                  const isCollected = isRowCollected(row);

                  return (
                    <div className="flex gap-2 items-center" onClick={(e) => e.stopPropagation()}>
                      <ViewActionButton
                        onClick={() => handleViewDetails(row)}
                        title={t('labSampleCollectionPage.tooltips.viewDetails', 'View Details')}
                        size={12}
                        variant="dark"
                      />
                      <button
                        onClick={() => handleEditSample(row)}
                        className="p-1 hover:bg-white/10 rounded-lg text-amber-400 hover:text-amber-500"
                        title={t('labSampleCollectionPage.tooltips.editSample', 'Edit Sample')}
                      >
                        <Edit size={12} />
                      </button>
                      {!row.isPendingOrder && (
                        <button
                          onClick={() => setSampleToDelete(row)}
                          className="p-1 hover:bg-white/10 rounded-lg text-rose-400 hover:text-rose-500"
                          title={t('labSampleCollectionPage.tooltips.deleteSample', 'Delete Sample')}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      {isCollected ? (
                        <span
                          title={t('labSampleCollectionPage.tooltips.alreadyCollected', 'Sample already collected. Use edit to update sample details.')}
                          className="inline-flex cursor-not-allowed"
                        >
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-600/20 text-neutral-400 border border-neutral-600/30 text-[10px] font-bold pointer-events-none opacity-60 cursor-not-allowed"
                            title={t('labSampleCollectionPage.tooltips.alreadyCollected', 'Sample already collected. Use edit to update sample details.')}
                          >
                            <FlaskConical size={12} />
                            {t('labSampleCollectionPage.actions.collected', 'Collected')}
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedSample(row);
                            setSampleType('');
                            setQuantity('');
                            setCondition('');
                            setCollectionNotes((row as any).notes || '');
                            setCollectStatus('');
                            const cleanOrderId = row.testOrderId || (typeof row.dbId === 'number' ? row.dbId : undefined) || parseInt(String(row.orderId || row.id || '').replace(/\D/g, ''), 10) || '';
                            setCollectOrderId(cleanOrderId);
                            const now = new Date();
                            const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                            setCollectionDateTime(localIso);
                            setCollectedBy(currentUser?.name || '');
                            setShowCollectModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors cursor-pointer"
                          title={t('labSampleCollectionPage.tooltips.collectSample', 'Collect Sample')}
                        >
                          <FlaskConical size={12} />
                          {t('labSampleCollectionPage.actions.collect', 'Collect')}
                        </button>
                      )}
                    </div>
                  );
                }
              }
            ]}
            data={collectedSamplesWithSerialNumber}
            onRowClick={(row) => { void handleViewDetails(row); }}
          />
          )}
        </div>
      </GlassCard>

      {/* Record Collection Modal */}
      <Sheet open={showCollectModal && !!selectedSample} onOpenChange={(val) => { if (!val) setShowCollectModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FlaskConical className="text-cyan-400" size={16} />
              {t('labSampleCollectionPage.modals.recordCollection.title', 'Record Sample Collection')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedSample && (
              <form onSubmit={handleCollect} className="space-y-4 text-xs">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5 space-y-1">
                  <div className="text-[10px] text-neutral-400 font-semibold uppercase">{t('labSampleCollectionPage.modals.recordCollection.patient', 'Patient')}</div>
                  <div className="text-sm font-bold text-white">{selectedSample.patientName}</div>
                  <div className="text-[10px] text-neutral-500">{t('labSampleCollectionPage.modals.recordCollection.orderPrefix', 'Order: ')}{selectedSample.orderId}</div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.testOrderId', 'Test Order ID')}</label>
                    <Input
                      type="text"
                      className="h-8 text-xs bg-white/5 border-white/10 text-cyan-400 font-mono"
                      value={collectOrderId}
                      onChange={(e) => setCollectOrderId(e.target.value)}
                      placeholder={t('labSampleCollectionPage.modals.recordCollection.testOrderIdPlaceholder', 'e.g. 1')}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.sampleType', 'Sample Type')}</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={sampleType}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSampleType(val as any);
                        if (isScanOrRay(val)) {
                          setQuantity('1 Scan');
                        } else if (quantity === '1 Scan') {
                          setQuantity('');
                        }
                      }}
                      required
                    >
                      <option className="bg-[#0b0f19]" value="">{t('common.select', 'Select')}</option>
                      <option className="bg-[#0b0f19]" value="Blood">{t('labSampleCollectionPage.sampleTypes.blood', 'Blood')}</option>
                      <option className="bg-[#0b0f19]" value="Urine">{t('labSampleCollectionPage.sampleTypes.urine', 'Urine')}</option>
                      <option className="bg-[#0b0f19]" value="Stool">{t('labSampleCollectionPage.sampleTypes.stool', 'Stool')}</option>
                      <option className="bg-[#0b0f19]" value="Saliva">{t('labSampleCollectionPage.sampleTypes.saliva', 'Saliva')}</option>
                      <option className="bg-[#0b0f19]" value="Sputum">{t('labSampleCollectionPage.sampleTypes.sputum', 'Sputum')}</option>
                      <option className="bg-[#0b0f19]" value="Tissue">{t('labSampleCollectionPage.sampleTypes.tissue', 'Tissue')}</option>
                      <option className="bg-[#0b0f19]" value="X-Ray">{t('labSampleCollectionPage.sampleTypes.xrayFilm', 'X-Ray (Film)')}</option>
                      <option className="bg-[#0b0f19]" value="MRI">{t('labSampleCollectionPage.sampleTypes.mriScan', 'MRI Scan')}</option>
                      <option className="bg-[#0b0f19]" value="CT Scan">{t('labSampleCollectionPage.sampleTypes.ctScan', 'CT Scan')}</option>
                      <option className="bg-[#0b0f19]" value="Other">{t('labSampleCollectionPage.sampleTypes.other', 'Other')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.collectionDateTime', 'Collection Date & Time')}</label>
                    <Input
                      type="datetime-local"
                      className="h-8 text-xs bg-white/5 border-white/10 text-white"
                      value={collectionDateTime}
                      onChange={(e) => setCollectionDateTime(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.status', 'Status')}</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={collectStatus}
                      onChange={(e) => setCollectStatus(e.target.value)}
                      required
                    >
                      <option className="bg-[#0b0f19]" value="">{t('common.select', 'Select')}</option>
                      <option className="bg-[#0b0f19]" value="pending">{t('labSampleCollectionPage.statuses.pendingCollection', 'Pending Collection')}</option>
                      <option className="bg-[#0b0f19]" value="collected">{t('labSampleCollectionPage.statuses.collected', 'Collected')}</option>
                      <option className="bg-[#0b0f19]" value="sent_to_lab">{t('labSampleCollectionPage.statuses.sentToLab', 'Sent to Lab')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.volume', 'Volume')}</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      placeholder={t('labSampleCollectionPage.modals.recordCollection.volumePlaceholder', '5 mL')}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      required={!isScanOrRay(sampleType)}
                      disabled={isScanOrRay(sampleType)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.vialCondition', 'Vial Condition')}</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as any)}
                      required
                    >
                      <option className="bg-[#0b0f19]" value="">{t('common.select', 'Select')}</option>
                      <option className="bg-[#0b0f19]" value="Good">{t('labSampleCollectionPage.conditions.goodIntact', 'Good / Intact')}</option>
                      <option className="bg-[#0b0f19]" value="Leaking">{t('labSampleCollectionPage.conditions.leaking', 'Leaking')}</option>
                      <option className="bg-[#0b0f19]" value="Contaminated">{t('labSampleCollectionPage.conditions.contaminated', 'Contaminated')}</option>
                      <option className="bg-[#0b0f19]" value="Insufficient">{t('labSampleCollectionPage.conditions.insufficientQty', 'Insufficient Qty')}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.notes', 'Notes')}</label>
                  <Input
                    className="h-8 text-xs bg-white/5 border-white/10 text-white placeholder:text-neutral-500"
                    placeholder={t('labSampleCollectionPage.modals.recordCollection.notesPlaceholder', 'E.g., Fasting specimen, collected by staff')}
                    value={collectionNotes}
                    onChange={(e) => setCollectionNotes(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 text-xs">
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowCollectModal(false)} className="text-neutral-300 border-white/10 hover:bg-white/5">
                    {t('labSampleCollectionPage.actions.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" type="submit" className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold">
                    {t('labSampleCollectionPage.actions.confirmCollection', 'Confirm Collection')}
                  </Button>
                </div>
              </form>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* View Details Modal */}
      <Sheet open={showDetailModal && !!fetchedSampleDetails} onOpenChange={(val) => { if (!val) setShowDetailModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <FlaskConical className="text-cyan-400" size={16} />
              {t('labSampleCollectionPage.modals.viewDetails.title', 'Sample Specimen Information')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {detailLoading && !fetchedSampleDetails ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-neutral-400">
                <Loader2 size={24} className="animate-spin text-cyan-400" />
                <span className="text-xs">{t('labSampleCollectionPage.modals.viewDetails.loading', 'Loading sample details...')}</span>
              </div>
            ) : fetchedSampleDetails && (
              <DetailViewBody onClose={() => setShowDetailModal(false)}>
                {detailLoading && (
                  <div className="flex items-center gap-2 text-xs text-cyan-500 mb-3">
                    <Loader2 size={14} className="animate-spin" />
                    <span>{t('labSampleCollectionPage.modals.viewDetails.syncing', 'Syncing latest sample details...')}</span>
                  </div>
                )}
                <DetailViewGrid>
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.sampleCode', 'Sample Code')} value={fetchedSampleDetails.id} variant="highlight" />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.status', 'Status')} value={getStatusLabel(fetchedSampleDetails.status)} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.patient', 'Patient')} value={fetchedSampleDetails.patientName} fullWidth />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.labOrderId', 'Lab Order ID')} value={fetchedSampleDetails.orderId} variant="mono" />
                  {fetchedSampleDetails.testType && (
                    <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.testName', 'Test Name')} value={fetchedSampleDetails.testType} />
                  )}
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.specimenType', 'Specimen Type')} value={getSampleTypeLabel(fetchedSampleDetails.sampleType)} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.quantity', 'Quantity')} value={fetchedSampleDetails.quantity} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.condition', 'Condition')} value={getConditionLabel(fetchedSampleDetails.condition || 'Good')} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.collectedBy', 'Collected By')} value={fetchedSampleDetails.collectedBy} />
                  <DetailViewField
                    label={t('labSampleCollectionPage.modals.viewDetails.updatedAt', 'Updated At')}
                    value={fetchedSampleDetails.updatedAt || formatSampleDateTime(fetchedSampleDetails.updated_at || fetchedSampleDetails.created_at)}
                    variant="mono"
                  />
                  {fetchedSampleDetails.collectionDate && (
                    <DetailViewField
                      label={t('labSampleCollectionPage.modals.viewDetails.collectedOn', 'Collected On')}
                      value={`${fetchedSampleDetails.collectionDate} ${formatTime12Hour(fetchedSampleDetails.collectionTime)}`.trim()}
                      variant="mono"
                      fullWidth
                    />
                  )}
                  {fetchedSampleDetails.notes && (
                    <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.notes', 'Notes')} value={fetchedSampleDetails.notes} fullWidth />
                  )}
                </DetailViewGrid>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Edit Sample Modal */}
      <Sheet open={showEditModal && !!selectedSample} onOpenChange={(val) => { if (!val) setShowEditModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-1.5 text-sm">
              <Edit className="text-amber-400" size={16} />
              {t('labSampleCollectionPage.modals.editSample.title', 'Edit Sample Information')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedSample && (
              <form onSubmit={handleUpdate} className="space-y-4 text-xs">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5 space-y-1">
                  <div className="text-[10px] text-neutral-400 font-semibold uppercase">{t('labSampleCollectionPage.modals.editSample.patient', 'Patient')}</div>
                  <div className="text-sm font-bold text-white">{selectedSample.patientName}</div>
                  <div className="text-[10px] text-neutral-500">{t('labSampleCollectionPage.modals.editSample.orderIdPrefix', 'Order ID: ')}{selectedSample.orderId}</div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.editSample.specimenType', 'Specimen Type')}</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={sampleType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSampleType(val as any);
                      if (isScanOrRay(val)) {
                        setQuantity('1 Scan');
                      } else if (quantity === '1 Scan') {
                        setQuantity('5 mL');
                      }
                    }}
                  >
                    <option className="bg-[#0b0f19]" value="Blood">{t('labSampleCollectionPage.sampleTypes.blood', 'Blood')}</option>
                    <option className="bg-[#0b0f19]" value="Urine">{t('labSampleCollectionPage.sampleTypes.urine', 'Urine')}</option>
                    <option className="bg-[#0b0f19]" value="Stool">{t('labSampleCollectionPage.sampleTypes.stool', 'Stool')}</option>
                    <option className="bg-[#0b0f19]" value="Saliva">{t('labSampleCollectionPage.sampleTypes.saliva', 'Saliva')}</option>
                    <option className="bg-[#0b0f19]" value="Sputum">{t('labSampleCollectionPage.sampleTypes.sputum', 'Sputum')}</option>
                    <option className="bg-[#0b0f19]" value="Tissue">{t('labSampleCollectionPage.sampleTypes.tissue', 'Tissue')}</option>
                    <option className="bg-[#0b0f19]" value="X-Ray">{t('labSampleCollectionPage.sampleTypes.xrayFilm', 'X-Ray (Film)')}</option>
                    <option className="bg-[#0b0f19]" value="MRI">{t('labSampleCollectionPage.sampleTypes.mriScan', 'MRI Scan')}</option>
                    <option className="bg-[#0b0f19]" value="CT Scan">{t('labSampleCollectionPage.sampleTypes.ctScan', 'CT Scan')}</option>
                    <option className="bg-[#0b0f19]" value="Other">{t('labSampleCollectionPage.sampleTypes.other', 'Other')}</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.editSample.quantityVolume', 'Quantity / Volume')}</label>
                    <Input
                      className="h-8 text-xs bg-white/5 border-white/10 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      placeholder={t('labSampleCollectionPage.modals.editSample.volumePlaceholder', 'E.g., 5 mL or 2 tubes')}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      required={!isScanOrRay(sampleType)}
                      disabled={isScanOrRay(sampleType)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.editSample.vialCondition', 'Vial Condition')}</label>
                    <select
                      className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={condition}
                      onChange={(e) => setCondition(e.target.value as any)}
                      required
                    >
                      <option className="bg-[#0b0f19]" value="">{t('common.select', 'Select')}</option>
                      <option className="bg-[#0b0f19]" value="Good">{t('labSampleCollectionPage.conditions.goodIntact', 'Good / Intact')}</option>
                      <option className="bg-[#0b0f19]" value="Leaking">{t('labSampleCollectionPage.conditions.leaking', 'Leaking')}</option>
                      <option className="bg-[#0b0f19]" value="Contaminated">{t('labSampleCollectionPage.conditions.contaminated', 'Contaminated')}</option>
                      <option className="bg-[#0b0f19]" value="Insufficient">{t('labSampleCollectionPage.conditions.insufficientQty', 'Insufficient Qty')}</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.editSample.status', 'Status')}</label>
                  <select
                    className="w-full h-8 rounded-lg bg-white/5 border border-white/10 px-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                  >
                    <option className="bg-[#0b0f19]" value="pending">{t('labSampleCollectionPage.statuses.pendingCollection', 'Pending Collection')}</option>
                    <option className="bg-[#0b0f19]" value="collected">{t('labSampleCollectionPage.statuses.collected', 'Collected')}</option>
                    <option className="bg-[#0b0f19]" value="sent_to_lab">{t('labSampleCollectionPage.statuses.sentToLab', 'Sent to Lab')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.collectionDateTime', 'Collection Date & Time')}</label>
                  <Input
                    type="datetime-local"
                    className="h-8 text-xs bg-white/5 border-white/10 text-white"
                    value={collectionDateTime}
                    onChange={(e) => setCollectionDateTime(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] font-semibold text-neutral-400">{t('labSampleCollectionPage.modals.recordCollection.notes', 'Notes')}</label>
                  <textarea
                    rows={3}
                    className="w-full rounded-lg bg-white/5 border border-white/10 p-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder:text-neutral-500"
                    placeholder={t('labSampleCollectionPage.modals.recordCollection.notesPlaceholder', 'Special handling, fasting status, or sample remarks...')}
                    value={collectionNotes}
                    onChange={(e) => setCollectionNotes(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 text-xs">
                  <Button variant="outline" size="sm" type="button" onClick={() => setShowEditModal(false)} className="text-neutral-300 border-white/10 hover:bg-white/5">
                    {t('labSampleCollectionPage.actions.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" type="submit" className="bg-amber-500 hover:bg-amber-600 text-white font-bold">
                    {t('labSampleCollectionPage.actions.updateSample', 'Update Sample')}
                  </Button>
                </div>
              </form>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={!!sampleToDelete}
        title={t('labSampleCollectionPage.modals.delete.title', 'Delete Sample')}
        description={t('labSampleCollectionPage.modals.delete.description', 'Are you sure you want to delete sample {{id}}? This action cannot be undone.', { id: sampleToDelete?.id || sampleToDelete })}
        onConfirm={handleDeleteSample}
        onCancel={() => setSampleToDelete(null)}
        isDeleting={isDeletingSample}
      />
    </ResponsiveLayout>
  );
}
