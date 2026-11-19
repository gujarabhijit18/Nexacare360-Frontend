/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable no-useless-assignment */
/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, FlaskConical, Printer, Check, Info, Calendar, Clock, User, RefreshCw, Layers, Trash2, Download } from 'lucide-react';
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
import { hasApiAccessToken, listLabSamplesApi, listLabOrdersApi, getLabSampleByIdApi, deleteLabSampleApi, collectSampleApi, updateLabSampleApi } from '@/api/api';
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

export function LabSampleCollectionPage() {
  const { t } = useTranslation();
  const { patients } = useApp();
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
  const [searchQuery, setSearchQuery] = useState('');
  const [sampleToDelete, setSampleToDelete] = useState<any>(null);
  const [isDeletingSample, setIsDeletingSample] = useState(false);

  // Modals
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [fetchedSampleDetails, setFetchedSampleDetails] = useState<any>(null);
  const [selectedSample, setSelectedSample] = useState<any>(null);

  // Form State
  const [collectedBy, setCollectedBy] = useState('Sarah Jenkins');
  const [quantity, setQuantity] = useState('5 mL');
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
      if (selectedSample.collectionDate) {
        try {
          isoDate = new Date(`${selectedSample.collectionDate}T${selectedSample.collectionTime || '00:00'}:00`).toISOString();
        } catch {
          // Keep current fallback isoDate
        }
      }
      
      const updatePayload = {
        sample_type: sampleType,
        volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
        notes: `Condition: ${condition}`,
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
          notes: `Condition: ${condition}`,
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
            volume: quantity || (isScanOrRay(sampleType) ? '1 Scan' : '5 mL'),
            notes: `Condition: ${condition}`,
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

  // Direct API Samples & Orders state
  const [liveApiSamples, setLiveApiSamples] = useState<any[]>([]);
  const [liveApiOrders, setLiveApiOrders] = useState<any[]>([]);
  const [samplesError, setSamplesError] = useState<string | null>(null);

  const fetchLiveSamples = async () => {
    if (hasApiAccessToken()) {
      setSamplesError(null);
      try {
        const [samplesRes, ordersRes] = await Promise.all([
          listLabSamplesApi({ page: 1, size: 500 }),
          listLabOrdersApi({ page: 1, size: 500 }).catch(() => null)
        ]);
        const sampleItems = (samplesRes as any)?.data?.items ?? (Array.isArray((samplesRes as any)?.data) ? (samplesRes as any).data : []);
        setLiveApiSamples(Array.isArray(sampleItems) ? sampleItems : []);
        const orderItems = (ordersRes as any)?.data?.items ?? (Array.isArray((ordersRes as any)?.data) ? (ordersRes as any).data : []);
        setLiveApiOrders(Array.isArray(orderItems) ? orderItems : []);
      } catch (err) {
        console.error('Failed to fetch live samples and orders:', err);
        setLiveApiSamples([]);
        setLiveApiOrders([]);
        setSamplesError((err as any)?.message || 'Failed to load samples from the server.');
      }
    }
  };

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        try {
          await refreshOrders();
          await fetchLiveSamples();
        } catch (err) {
          console.error('Failed to load initial samples:', err);
        }
      }
    };
    initLoad();
  }, []);

  const handleViewDetails = async (rowOrId: any) => {
    let dbId: any = null;
    let sampleIdStr: string = '';

    if (typeof rowOrId === 'object' && rowOrId !== null) {
      dbId = rowOrId.dbId || rowOrId.id;
      sampleIdStr = rowOrId.id;
    } else {
      sampleIdStr = String(rowOrId);
      const matchDb = samples.find(s => s.id === sampleIdStr || String(s.dbId) === sampleIdStr);
      if (matchDb) dbId = matchDb.dbId;
      else if (!isNaN(Number(sampleIdStr))) dbId = Number(sampleIdStr);
    }

    try {
      if (hasApiAccessToken() && dbId && !isNaN(Number(dbId))) {
        const res = await getLabSampleByIdApi(Number(dbId));
        if (res?.success && res?.data) {
          const item = res.data;
          let quantityVal = item.volume || '5 mL';
          let conditionVal: any = 'Good';
          let collectedByVal = item.collected_by ? `Technician #${item.collected_by}` : 'System Migrated';
          if (item.notes) {
            const cbMatch = item.notes.match(/Collected by:\s*([^,]+)/i);
            if (cbMatch) collectedByVal = cbMatch[1].trim();
            const qMatch = item.notes.match(/Quantity:\s*([^,]+)/i);
            if (qMatch) quantityVal = qMatch[1].trim();
            const cMatch = item.notes.match(/Condition:\s*([^,]+)/i);
            if (cMatch) conditionVal = cMatch[1].trim();
          }

          const rawType = String(item.sample_type || 'blood').toLowerCase();
          let sampleTypeVal = 'Blood';
          if (rawType.includes('urine')) sampleTypeVal = 'Urine';
          else if (rawType.includes('stool')) sampleTypeVal = 'Stool';
          else if (rawType.includes('saliva')) sampleTypeVal = 'Saliva';
          else if (rawType.includes('sputum')) sampleTypeVal = 'Sputum';
          else if (rawType.includes('tissue')) sampleTypeVal = 'Tissue';
          else if (rawType.includes('ct')) sampleTypeVal = 'CT Scan';

          let statusVal: any = 'Collected';
          if (item.status === 'pending') statusVal = 'Pending Collection';
          else if (item.status === 'sent_to_lab') statusVal = 'Sent to Lab';

          const mappedDetail = {
            id: item.sample_code || `SAM-${item.id}`,
            dbId: item.id,
            orderId: `LAB-${item.test_order_id}`,
            patientName: `Patient #${item.test_order_id}`,
            sampleType: sampleTypeVal,
            collectionDate: item.collection_date ? item.collection_date.split('T')[0] : (item.collected_at ? item.collected_at.split('T')[0] : ''),
            collectionTime: item.collected_at ? item.collected_at.split('T')[1]?.substring(0, 5) : '',
            collectedBy: collectedByVal,
            quantity: quantityVal,
            condition: conditionVal,
            status: statusVal,
            notes: item.notes || '',
            created_at: item.created_at || '',
          };

          setFetchedSampleDetails(mappedDetail);
          setShowDetailModal(true);
          return;
        }
      }

      const details = await getSample(sampleIdStr);
      if (details) {
        setFetchedSampleDetails(details);
        setShowDetailModal(true);
      } else {
        toast.error(t('labSampleCollectionPage.toasts.sampleDetailsNotFound', 'Sample details not found.'));
      }
    } catch (err) {
      showApiError(err, t('labSampleCollectionPage.toasts.fetchDetailsFailed', 'Failed to fetch sample details.'));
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

  // Process live samples or context samples
  const activeSamplesList = useMemo(() => {
    const sampleItems = liveApiSamples.length > 0 ? liveApiSamples : samples;

    const mappedExistingSamples = sampleItems.map((item: any) => {
      const matched = samples.find(s => String(s.dbId) === String(item.id) || s.id === item.sample_code || s.id === item.id);
      if (matched && matched.patientName && !matched.patientName.includes('#')) {
        return {
          ...matched,
          hasRealSample: true,
          isPendingOrder: false,
        };
      }

      // Resolve real Patient Name
      let resolvedPatientName = '';

      // 1. Try matching with testOrders / liveApiOrders
      const matchedOrder = testOrders.find(
        o => Number(o.dbId) === Number(item.test_order_id) || o.id === `LAB-${item.test_order_id}` || o.id === `ORD-${item.test_order_id}`
      ) || liveApiOrders.find(o => Number(o.id) === Number(item.test_order_id));

      if (matchedOrder) {
        if (matchedOrder.patientName && !matchedOrder.patientName.includes('#')) {
          resolvedPatientName = matchedOrder.patientName;
        } else if (matchedOrder.patient_name && !matchedOrder.patient_name.includes('#')) {
          resolvedPatientName = matchedOrder.patient_name;
        }
      }

      // 2. Try matching with patients array from useApp
      if (!resolvedPatientName && patients && patients.length > 0) {
        const patId = item.patient_id || (matchedOrder ? (matchedOrder.patientId || matchedOrder.patient_id) : undefined);
        const matchedPatient = patients.find(
          p => String(p.id) === String(patId) || String(p.dbId) === String(patId) || String(p.id) === String(item.test_order_id)
        );
        if (matchedPatient) {
          const fName = (matchedPatient as any).first_name || '';
          const lName = (matchedPatient as any).last_name || '';
          resolvedPatientName = `${fName} ${lName}`.trim() || matchedPatient.name;
        }
      }

      // 3. Fallback to order patientName
      if (!resolvedPatientName && matchedOrder && matchedOrder.patientName) {
        resolvedPatientName = matchedOrder.patientName;
      }

      // 4. Final fallback
      if (!resolvedPatientName) {
        resolvedPatientName = `Patient #${item.test_order_id || item.id}`;
      }

      let quantityVal = item.volume || '5 mL';
      let conditionVal: any = 'Good';
      let collectedByVal = item.collected_by ? `Technician #${item.collected_by}` : 'System Migrated';
      if (item.notes) {
        const cbMatch = item.notes.match(/Collected by:\s*([^,]+)/i);
        if (cbMatch) collectedByVal = cbMatch[1].trim();
        const qMatch = item.notes.match(/Quantity:\s*([^,]+)/i);
        if (qMatch) quantityVal = qMatch[1].trim();
        const cMatch = item.notes.match(/Condition:\s*([^,]+)/i);
        if (cMatch) conditionVal = cMatch[1].trim();
      }

      const rawType = String(item.sample_type || 'blood').toLowerCase();
      let sampleTypeVal = 'Blood';
      if (rawType.includes('urine')) sampleTypeVal = 'Urine';
      else if (rawType.includes('stool')) sampleTypeVal = 'Stool';
      else if (rawType.includes('saliva')) sampleTypeVal = 'Saliva';
      else if (rawType.includes('sputum')) sampleTypeVal = 'Sputum';
      else if (rawType.includes('tissue')) sampleTypeVal = 'Tissue';
      else if (rawType.includes('x-ray') || rawType.includes('xray')) sampleTypeVal = 'X-Ray';
      else if (rawType.includes('mri')) sampleTypeVal = 'MRI';
      else if (rawType.includes('ct')) sampleTypeVal = 'CT Scan';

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
        orderId: matchedOrder ? (matchedOrder.id || `ORD-${matchedOrder.id}`) : `LAB-${item.test_order_id}`,
        testOrderId: item.test_order_id,
        patientName: resolvedPatientName,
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
      };
    });

    // 2. Add pending test orders that don't have sample collection recorded yet
    const extraOrdersList = testOrders.length > 0 ? testOrders : liveApiOrders;
    extraOrdersList.forEach((order: any) => {
      const orderDbId = order.dbId || order.id;
      const orderNumStr = order.id || `ORD-${orderDbId}`;

      const sampleExists = mappedExistingSamples.some(
        (s: any) => Number(s.testOrderId) === Number(orderDbId) || s.orderId === orderNumStr || s.orderId === `ORD-${orderDbId}`
      );

      if (!sampleExists) {
        let pName = order.patientName || order.patient_name || '';
        if (!pName || pName.includes('#')) {
          const pId = order.patientId || order.patient_id;
          const foundP = patients.find(p => String(p.id) === String(pId) || String(p.dbId) === String(pId));
          if (foundP) {
            pName = `${(foundP as any).first_name || ''} ${(foundP as any).last_name || ''}`.trim() || foundP.name;
          }
        }
        if (!pName) pName = `Patient #${order.patientId || order.patient_id || orderDbId}`;

        let sType = 'Blood';
        const tType = String(order.testType || order.lab_test?.test_name || '').toLowerCase();
        if (tType.includes('urine')) sType = 'Urine';
        else if (tType.includes('stool')) sType = 'Stool';
        else if (tType.includes('saliva')) sType = 'Saliva';
        else if (tType.includes('sputum')) sType = 'Sputum';
        else if (tType.includes('tissue') || tType.includes('biopsy')) sType = 'Tissue';
        else if (tType.includes('x-ray') || tType.includes('xray')) sType = 'X-Ray';
        else if (tType.includes('mri')) sType = 'MRI';
        else if (tType.includes('ct')) sType = 'CT Scan';

        mappedExistingSamples.push({
          id: `SAM-${orderDbId}`,
          dbId: orderDbId,
          orderId: orderNumStr,
          testOrderId: orderDbId,
          patientName: pName,
          sampleType: sType,
          collectionDate: '',
          collectionTime: '',
          collectedBy: '—',
          quantity: isScanOrRay(sType) ? '1 Scan' : '5 mL',
          condition: 'Good',
          status: 'Pending Collection',
          notes: '',
          hasRealSample: false,
          isPendingOrder: true,
        });
      }
    });

    return mappedExistingSamples;
  }, [liveApiSamples, liveApiOrders, samples, testOrders, patients]);

  const filteredSamples = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return activeSamplesList;
    return activeSamplesList.filter((s) => {
      return (s.patientName || '').toLowerCase().includes(q);
    });
  }, [activeSamplesList, searchQuery]);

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
              placeholder={t('labSampleCollectionPage.searchPlaceholder', 'Search by patient name...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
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
          ) : (loading && collectedSamplesWithSerialNumber.length === 0) ? (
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
              { key: 'id', label: t('labSampleCollectionPage.table.sampleId', 'Sample ID') },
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
                  const isPending = statusLower === 'pending' || statusLower === 'pending_collection';
                  if (isPending) return '—';
                  return row.collectionDate ? `${row.collectionDate} ${row.collectionTime || ''}`.trim() : '—';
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
                  const isCollected =
                    statusLower === 'collected' ||
                    statusLower === 'completed' ||
                    statusLower === 'sent_to_lab' ||
                    statusLower === 'processing' ||
                    Boolean(row.collectionDate && row.collectionDate !== '—' && row.collectionDate !== '') ||
                    Boolean(row.hasRealSample);

                  return (
                    <div className="flex gap-2 items-center">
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
                      <button
                        onClick={() => setSampleToDelete(row)}
                        className="p-1 hover:bg-white/10 rounded-lg text-rose-400 hover:text-rose-500"
                        title={t('labSampleCollectionPage.tooltips.deleteSample', 'Delete Sample')}
                      >
                        <Trash2 size={12} />
                      </button>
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
                            setSampleType(row.sampleType || 'Blood');
                            setQuantity(row.quantity || (isScanOrRay(row.sampleType) ? '1 Scan' : '5 mL'));
                            setCondition(row.condition || 'Good');
                            setCollectionNotes((row as any).notes || '');
                            const statusLower = String(row.status || '').toLowerCase().replace(/\s+/g, '_');
                            setCollectStatus(statusLower === 'sent_to_lab' ? 'sent_to_lab' : statusLower === 'pending' || statusLower === 'pending_collection' ? 'pending' : 'collected');
                            const cleanOrderId = row.testOrderId || (typeof row.dbId === 'number' ? row.dbId : undefined) || parseInt(String(row.orderId || row.id || '').replace(/\D/g, ''), 10) || '';
                            setCollectOrderId(cleanOrderId);
                            const now = new Date();
                            const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                            setCollectionDateTime(localIso);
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
                    >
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
                      placeholder={t('labSampleCollectionPage.modals.recordCollection.volumePlaceholder', 'E.g., 5 mL or 2 tubes')}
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
                    >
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
            {fetchedSampleDetails && (
              <DetailViewBody onClose={() => setShowDetailModal(false)}>
                <DetailViewGrid>
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.sampleCode', 'Sample Code')} value={fetchedSampleDetails.id} variant="highlight" />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.status', 'Status')} value={getStatusLabel(fetchedSampleDetails.status)} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.patient', 'Patient')} value={fetchedSampleDetails.patientName} fullWidth />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.labOrderId', 'Lab Order ID')} value={fetchedSampleDetails.orderId} variant="mono" />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.specimenType', 'Specimen Type')} value={getSampleTypeLabel(fetchedSampleDetails.sampleType)} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.quantity', 'Quantity')} value={fetchedSampleDetails.quantity} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.condition', 'Condition')} value={getConditionLabel(fetchedSampleDetails.condition || 'Good')} />
                  <DetailViewField label={t('labSampleCollectionPage.modals.viewDetails.collectedBy', 'Collected By')} value={fetchedSampleDetails.collectedBy} />
                  {fetchedSampleDetails.collectionDate && (
                    <DetailViewField
                      label={t('labSampleCollectionPage.modals.viewDetails.collectedOn', 'Collected On')}
                      value={`${fetchedSampleDetails.collectionDate} ${fetchedSampleDetails.collectionTime || ''}`.trim()}
                      variant="mono"
                      fullWidth
                    />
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
                    >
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
