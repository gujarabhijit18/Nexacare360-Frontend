/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search, ClipboardList, Trash2, FileText, X, User,
  CheckCircle, RefreshCw, AlertTriangle, Loader2, FlaskConical, Clock,
  Hash, Stethoscope, TestTube2, Inbox, Activity, Download, Upload, FileSpreadsheet,
  Eye, Edit2, ShieldCheck
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLab } from '../context/LabContext';
import { useApp } from '@/context/AppContext';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Pagination } from '@/components/ui/Pagination';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { motion, AnimatePresence } from 'framer-motion';
import {
  listLabTestsApi, hasApiAccessToken, getLabOrderByIdApi, listDoctorsApi, listAppointmentsApi,
  downloadLabOrdersBulkTemplateApi, uploadLabOrdersBulkApi, exportLabOrdersApi, listLabOrdersApi,
  deleteLabOrderApi, updateLabOrderApi, getLabDashboardApi
} from '@/api/api';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import type { LabTest, LabOrder } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { Appointment } from '@/data/appointments';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';

interface OrderDetailView {
  api: LabOrder | null;
  patientName: string;
  doctorName: string;
  listOrder: {
    id: string;
    dbId?: number;
    patientId: string;
    patientName: string;
    doctorName: string;
    testType: string;
    orderDate: string;
    priority: string;
    notes: string;
    status: string;
  };
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function mapApiStatus(status?: string): string {
  const s = String(status || '').toLowerCase().replace(/\s+/g, '_');
  if (s.includes('approved')) return 'Approved';
  if (s.includes('completed')) return 'Completed';
  if (s.includes('progress') || s.includes('processing') || s.includes('collected')) return 'In Progress';
  return 'Pending';
}

function priorityClass(priority: string) {
  const p = priority?.toLowerCase() ?? '';
  if (p.includes('critical') || p.includes('stat')) return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400';
  if (p.includes('urgent') || p.includes('high')) return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400';
  return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
}

function statusClass(status: string) {
  const s = status?.toLowerCase() ?? '';
  if (s.includes('approved')) return 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400';
  if (s.includes('completed')) return 'bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20 text-purple-700 dark:text-purple-400';
  if (s.includes('progress')) return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
  return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400';
}

export interface ResolvedLabOrder {
  id: string;
  dbId?: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  testType: string;
  category: string;
  testCode: string;
  sampleType: string;
  department: string;
  orderDate: string;
  priority: string;
  status: string;
  notes: string;
  apiOriginal: LabOrder | null;
  [key: string]: any;
}

export function LabTestOrderManagementPage() {
  const { testOrders, createOrderFromPrescription, cancelOrder, updateOrderStatus, refreshOrders } = useLab();
  const { patients, appointments } = useApp();
  const { toast } = useToast();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Pagination & API State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [apiOrders, setApiOrders] = useState<LabOrder[]>([]);
  const [isApiLoading, setIsApiLoading] = useState(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [bulkActionMode, setBulkActionMode] = useState<'upload' | 'export'>('upload');
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'excel' | 'pdf' | null>(null);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [exportPatientId, setExportPatientId] = useState('');
  const [exportDoctorId, setExportDoctorId] = useState('');
  const bulkFileInputRef = useRef<HTMLInputElement>(null);

  // Form State for creating order
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [prescriptionPatientName, setPrescriptionPatientName] = useState('');
  const [prescriptionDoctorName, setPrescriptionDoctorName] = useState('');
  const [prescriptionTestType, setPrescriptionTestType] = useState('');
  const [prescriptionPriority, setPrescriptionPriority] = useState<'Normal' | 'Urgent' | 'Critical'>('Normal');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');

  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editOrderData, setEditOrderData] = useState({ priority: 'Normal', notes: '', order_id: null as any });

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);

  useEffect(() => {
    const fetchDoctors = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          setDoctorsList(res.data.items);
        }
      } catch (err) {
        console.error('Failed to fetch doctors:', err);
      }
    };
    fetchDoctors();
  }, []);

  // Stats state - decoupled so counts never change on card click
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    approved: 0,
  });

  const fetchStats = useCallback(async () => {
    if (!hasApiAccessToken()) {
      if (testOrders && testOrders.length > 0) {
        setStats({
          total: testOrders.length,
          pending: testOrders.filter(o => o.status === 'Pending').length,
          inProgress: testOrders.filter(o => o.status === 'In Progress').length,
          completed: testOrders.filter(o => o.status === 'Completed').length,
          approved: testOrders.filter(o => o.status === 'Approved').length,
        });
      }
      return;
    }

    try {
      const [dashRes, allRes, orderedRes, pendingRes, inProgRes, compRes, appRes] = await Promise.all([
        getLabDashboardApi().catch(() => null),
        listLabOrdersApi({ page: 1, size: 1 }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'ordered' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'pending' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'in_progress' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'completed' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'approved' }).catch(() => null),
      ]);

      const dash = (dashRes as any)?.data || dashRes || {};
      const totalCount = (allRes as any)?.data?.total ?? dash?.total_tests ?? dash?.total_orders ?? (testOrders?.length || 0);
      const pendingCount = Math.max(
        ((orderedRes as any)?.data?.total || 0) + ((pendingRes as any)?.data?.total || 0),
        dash?.pending_tests ?? 0
      );
      const inProgCount = (inProgRes as any)?.data?.total ?? dash?.tests_in_progress ?? 0;
      const compCount = (compRes as any)?.data?.total ?? dash?.completed_tests ?? 0;
      const appCount = (appRes as any)?.data?.total ?? dash?.approved_reports ?? 0;

      setStats({
        total: totalCount,
        pending: pendingCount,
        inProgress: inProgCount,
        completed: compCount,
        approved: appCount,
      });
    } catch (err) {
      console.error('Failed to fetch order stats:', err);
    }
  }, [testOrders]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const fetchOrders = useCallback(async () => {
    if (!hasApiAccessToken()) return;
    setIsApiLoading(true);
    try {
      const res = await listLabOrdersApi({
        page: 1,
        size: 100,
      } as any);

      if (res?.success && res?.data) {
        const rawFirstItems = res.data.items || (Array.isArray(res.data) ? res.data : []);
        const firstPageItems = Array.isArray(rawFirstItems) ? rawFirstItems.filter(Boolean) : [];
        const totalPagesCount = Number(res.data.pages || 1);
        let allItems = [...firstPageItems];

        if (totalPagesCount > 1) {
          const pageSizeParam = res.data?.size || 20;
          const additionalResponses = await Promise.all(
            Array.from({ length: totalPagesCount - 1 }, (_, index) =>
              listLabOrdersApi({ page: index + 2, size: pageSizeParam } as any).catch(() => null)
            )
          );
          additionalResponses.forEach((extraRes: any) => {
            if (extraRes?.success && Array.isArray(extraRes?.data?.items)) {
              allItems = allItems.concat(extraRes.data.items.filter(Boolean));
            }
          });
        }

        setApiOrders(allItems.filter(Boolean));
        setTotalItems(res.data?.total ?? allItems.length);
        setTotalPages(totalPagesCount);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setIsApiLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const fetchAppointments = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listAppointmentsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          const mapped = res.data.items.map((item: any) => mapApiAppointmentToFrontend(item));
          setAppointmentsList(mapped);
        }
      } catch (err) {
        console.error('Failed to fetch appointments:', err);
      }
    };
    fetchAppointments();
  }, []);



  const patientAppointments = useMemo(() => {
    if (!prescriptionPatientName) return [];

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const selectedPatient = patients.find(p => p.name.toLowerCase().trim() === prescriptionPatientName.toLowerCase().trim());
    const listToFilter = appointmentsList.length > 0 ? appointmentsList : appointments;

    return listToFilter.filter(appt => {
      const nameMatch = appt.patientName.toLowerCase().trim() === prescriptionPatientName.toLowerCase().trim();
      const idMatch = selectedPatient ? String(appt.patientId) === String(selectedPatient.id) : false;
      const dateMatch = appt.date ? appt.date <= todayStr : true;
      return (nameMatch || idMatch) && dateMatch;
    }).map(appt => {
      let doctorName = appt.doctorName;
      const isPlaceholder = !doctorName ||
        doctorName === 'Unknown Doctor' ||
        doctorName.toLowerCase().includes('doctor #') ||
        !isNaN(Number(doctorName)) ||
        doctorName.toLowerCase() === 'doctor';

      if (isPlaceholder && doctorsList.length > 0) {
        let lookupId = appt.doctorId && appt.doctorId !== 'undefined' ? appt.doctorId : '';
        if (!lookupId && doctorName) {
          if (!isNaN(Number(doctorName))) {
            lookupId = doctorName;
          } else {
            const numMatch = doctorName.match(/\d+/);
            if (numMatch) {
              lookupId = numMatch[0];
            }
          }
        }
        if (lookupId) {
          const matchedDoc = doctorsList.find(d => String(d.id) === String(lookupId));
          if (matchedDoc) {
            doctorName = `Dr. ${matchedDoc.first_name || ''} ${matchedDoc.last_name || ''}`.trim();
          }
        }
      }
      return { ...appt, doctorName };
    });
  }, [appointmentsList, appointments, prescriptionPatientName, patients, doctorsList]);

  useEffect(() => {
    const fetchLabTests = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listLabTestsApi({ page: 1, size: 100 });
        if (res?.success && res?.data?.items) {
          const apiItems = res.data.items;
          setLabTests(apiItems);
          if (apiItems.length > 0) {
            setPrescriptionTestType(apiItems[0].test_name);
          }
        }
      } catch (err) {
        console.error('Failed to fetch lab tests:', err);
      }
    };
    fetchLabTests();
  }, []);

  useEffect(() => {
    const initLoad = async () => {
      if (hasApiAccessToken()) {
        setIsRefreshing(true);
        try {
          await refreshOrders();
        } catch (err) {
          console.error('Failed to load initial orders:', err);
        } finally {
          setIsRefreshing(false);
        }
      }
    };
    initLoad();
  }, []);

  // Modals
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailedOrder, setDetailedOrder] = useState<OrderDetailView | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  useOverlayScrollLockAny(
    showCreateModal,
    showCancelModal && !!selectedOrder,
  );

  const resolvePatientName = useCallback((patientId: number | string, fallback?: string) => {
    const pat = patients.find(p => String(p.id) === String(patientId));
    return pat?.name || fallback || `Patient #${patientId}`;
  }, [patients]);

  const resolveDoctorName = useCallback((doctorId: number | null | undefined, fallback?: string) => {
    if (!doctorId) return fallback || '—';
    const doc = doctorsList.find(d => String(d.id) === String(doctorId));
    if (doc) return `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim();
    return fallback || `Doctor #${doctorId}`;
  }, [doctorsList]);

  const handleRefresh = async () => {
    if (!hasApiAccessToken()) return;
    setIsRefreshing(true);
    try {
      await Promise.all([refreshOrders(), fetchStats(), fetchOrders()]);
      toast.success('Orders refreshed successfully.');
    } catch (err) {
      showApiError(err, 'Failed to refresh orders.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleViewDetail = async (order: any) => {
    const initialResolvedName = resolvePatientName(order.patientId, order.patientName);
    const orderWithResolvedName = { ...order, patientName: initialResolvedName };

    setSelectedOrder(orderWithResolvedName);
    setDetailedOrder(null);
    setShowDetailModal(true);

    const idToFetch = order.dbId;
    if (!idToFetch || isNaN(Number(idToFetch)) || !hasApiAccessToken()) {
      setDetailedOrder({
        api: null,
        patientName: initialResolvedName,
        doctorName: order.doctorName,
        listOrder: orderWithResolvedName,
      });
      return;
    }

    setLoadingDetail(true);
    try {
      const res = await getLabOrderByIdApi(Number(idToFetch));
      if (res?.success && res?.data) {
        const data = res.data;
        const apiResolvedName = resolvePatientName(data.patient_id, initialResolvedName);
        setDetailedOrder({
          api: data,
          patientName: apiResolvedName,
          doctorName: resolveDoctorName(data.doctor_id, order.doctorName),
          listOrder: { ...orderWithResolvedName, patientName: apiResolvedName },
        });
      } else {
        setDetailedOrder({
          api: null,
          patientName: initialResolvedName,
          doctorName: order.doctorName,
          listOrder: orderWithResolvedName,
        });
      }
    } catch (err) {
      console.error('Failed to fetch order details:', err);
      setDetailedOrder({
        api: null,
        patientName: initialResolvedName,
        doctorName: order.doctorName,
        listOrder: orderWithResolvedName,
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionPatientName) {
      toast.error('Patient Name is required.');
      return;
    }

    try {
      const finalNotes = selectedAppointmentId
        ? `[Appointment: #${selectedAppointmentId}] ${prescriptionNotes}`.trim()
        : prescriptionNotes;

      await createOrderFromPrescription({
        patientName: prescriptionPatientName,
        doctorName: prescriptionDoctorName,
        testType: prescriptionTestType,
        priority: prescriptionPriority,
        notes: finalNotes,
      });

      toast.success('Order created from prescription successfully.');
      setShowCreateModal(false);

      // Reset form
      setPrescriptionPatientName('');
      setPrescriptionDoctorName('');
      setPrescriptionTestType(labTests.length > 0 ? labTests[0].test_name : 'Complete Blood Count (CBC)');
      setPrescriptionPriority('Normal');
      setPrescriptionNotes('');
      setSelectedAppointmentId('');
    } catch (err) {
      showApiError(err, 'Failed to create order.');
    }
  };

  const handleCancel = async () => {
    if (!selectedOrder) return;
    setIsDeletingOrder(true);
    try {
      if (selectedOrder.dbId) {
        const res = await deleteLabOrderApi(selectedOrder.dbId);
        if (res?.success) {
          toast.success(`Order ${selectedOrder.id} deleted successfully.`);
          refreshOrders();
          fetchStats();
        } else {
          toast.error(res?.message || 'Failed to delete order.');
        }
      } else {
        cancelOrder(selectedOrder.id);
        toast.success(`Order ${selectedOrder.id} canceled locally.`);
        fetchStats();
      }
      setShowCancelModal(false);
      setSelectedOrder(null);
    } catch (err) {
      showApiError(err, 'Failed to cancel/delete order.');
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const handleEditClick = (order: any) => {
    setSelectedOrder(order);
    setEditOrderData({
      priority: order.priority || 'Normal',
      notes: order.notes || '',
      order_id: order.dbId
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrderData.order_id) {
      toast.error('Cannot edit local order via API.');
      return;
    }
    try {
      const res = await updateLabOrderApi(editOrderData.order_id, {
        priority: editOrderData.priority,
        notes: editOrderData.notes
      });
      if (res?.success) {
        toast.success('Order updated successfully.');
        setShowEditModal(false);
        refreshOrders();
      } else {
        toast.error(res?.message || 'Failed to update order.');
      }
    } catch (err) {
      showApiError(err, 'Failed to update order.');
    }
  };

  const handleFetchStatus = async (order: any) => {
    const idToFetch = order.dbId;
    if (!idToFetch || isNaN(Number(idToFetch))) {
      toast.error('Cannot fetch status for local order.');
      return;
    }
    if (!hasApiAccessToken()) {
      toast.error('Access token not found.');
      return;
    }

    try {
      const res = await getLabOrderByIdApi(Number(idToFetch));
      if (res?.success && res?.data) {
        const status = mapApiStatus(res.data.status);
        updateOrderStatus(order.id, status as any);
        toast.success(`Latest status: ${status}`);
      } else {
        toast.error('Failed to fetch status from API.');
      }
    } catch (err) {
      console.error('Failed to fetch status from API:', err);
      showApiError(err, 'Failed to fetch status from API.');
    }
  };

  const resolvedOrders = useMemo((): ResolvedLabOrder[] => {
    const sourceList = apiOrders.length > 0 ? apiOrders : [];
    if (sourceList.length === 0 && testOrders && testOrders.length > 0) {
      return (testOrders || []).filter(Boolean).map(t => {
        const matchedLabTest = (labTests || []).find(lt =>
          lt && (
            lt.test_name?.toLowerCase() === t.testType?.toLowerCase() ||
            String(lt.id) === String((t as any).labTestId)
          )
        );
        const matchedPatient = (patients || []).find(p => p && String(p.id) === String(t.patientId));
        return {
          ...t,
          dbId: t.dbId ?? (Number(String(t.id).replace(/\D/g, '')) || undefined),
          category: matchedLabTest?.category || '',
          testCode: matchedLabTest?.test_code || '',
          sampleType: matchedLabTest?.sample_type || '',
          department: matchedLabTest?.department || '',
          patientPhone: (matchedPatient as any)?.contact || (matchedPatient as any)?.phone || '',
          apiOriginal: null
        };
      });
    }
    return sourceList.filter(Boolean).map(item => {
      let patientName = item.patient_name || `Patient #${item.patient_id}`;

      const isPlaceholder = !patientName || /^Patient\s*#\d+/i.test(patientName) || patientName.includes('#');
      if (isPlaceholder && item.patient_id) {
        const resolved = resolvePatientName(String(item.patient_id), patientName);
        if (resolved && !/^Patient\s*#\d+/i.test(resolved)) {
          patientName = resolved;
        }
      }

      let priorityStr = 'Normal';
      if (item.priority?.toLowerCase() === 'urgent') priorityStr = 'Urgent';
      if (item.priority?.toLowerCase() === 'critical') priorityStr = 'Critical';

      const statusStr = mapApiStatus(item.status);

      let doctorName = item.doctor_name || item.created_by_name;
      if (!doctorName || doctorName === 'Unknown') {
        doctorName = resolveDoctorName(item.doctor_id, doctorName);
      }

      const matchedLabTest = (labTests || []).find(lt =>
        lt && (
          lt.id === item.lab_test_id ||
          (item.lab_test && lt.id === item.lab_test.id) ||
          (item.test_name && lt.test_name?.toLowerCase() === item.test_name?.toLowerCase())
        )
      );

      const testType = item.test_name || item.lab_test?.test_name || matchedLabTest?.test_name || 'Unknown Test';
      const category = item.lab_test?.category || matchedLabTest?.category || '';
      const testCode = item.lab_test?.test_code || matchedLabTest?.test_code || '';
      const sampleType = item.lab_test?.sample_type || matchedLabTest?.sample_type || '';
      const department = item.lab_test?.department || matchedLabTest?.department || '';

      const matchedPatient = (patients || []).find(p => p && String(p.id) === String(item.patient_id));
      const patientPhone = (matchedPatient as any)?.contact || (matchedPatient as any)?.phone || '';

      return {
        id: item.order_number || `ORD-${item.id}`,
        dbId: item.id,
        patientId: String(item.patient_id),
        patientName,
        patientPhone,
        doctorName: doctorName || 'Unknown',
        testType,
        category,
        testCode,
        sampleType,
        department,
        orderDate: item.ordered_at ? new Date(item.ordered_at).toISOString().split('T')[0] : '—',
        priority: priorityStr,
        status: statusStr,
        notes: item.notes || '',
        apiOriginal: item
      };
    });
  }, [apiOrders, testOrders, labTests, patients, resolvePatientName, resolveDoctorName]);

  const filteredOrders = useMemo(() => {
    let result: ResolvedLabOrder[] = resolvedOrders;
    if (statusFilter !== 'All') {
      result = result.filter(o => o.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const terms = q.split(/\s+/).filter(Boolean);

      result = result.filter(o => {
        return terms.every(term => {
          const cleanNum = term.replace(/^[#\s]+/, '').replace(/^ord-?/i, '');

          return (
            // Order (id, dbId, order_number, e.g. "ORD-111", "111", "#111")
            o.id?.toLowerCase().includes(term) ||
            (o.dbId !== undefined && String(o.dbId).toLowerCase().includes(term)) ||
            (cleanNum && o.dbId !== undefined && String(o.dbId) === cleanNum) ||
            (cleanNum && o.id?.toLowerCase().includes(cleanNum)) ||
            (o.apiOriginal?.order_number && o.apiOriginal.order_number.toLowerCase().includes(term)) ||

            // Patient (name, patientId, phone/contact)
            o.patientName?.toLowerCase().includes(term) ||
            o.patientId?.toLowerCase().includes(term) ||
            (cleanNum && o.patientId === cleanNum) ||
            (o.patientPhone && o.patientPhone.toLowerCase().includes(term)) ||

            // Test Type & Category (test name, code, category, sample type, department)
            o.testType?.toLowerCase().includes(term) ||
            (o.category && o.category.toLowerCase().includes(term)) ||
            (o.testCode && o.testCode.toLowerCase().includes(term)) ||
            (o.sampleType && o.sampleType.toLowerCase().includes(term)) ||
            (o.department && o.department.toLowerCase().includes(term)) ||

            // Doctor (referred doctor name)
            o.doctorName?.toLowerCase().includes(term) ||

            // Priority, Status, Order Date, Notes
            o.priority?.toLowerCase().includes(term) ||
            o.status?.toLowerCase().includes(term) ||
            o.orderDate?.toLowerCase().includes(term) ||
            o.notes?.toLowerCase().includes(term)
          );
        });
      });
    }
    return result;
  }, [resolvedOrders, statusFilter, searchQuery]);

  const totalFilteredItems = filteredOrders.length;
  const totalFilteredPages = Math.max(1, Math.ceil(totalFilteredItems / pageSize));

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await downloadLabOrdersBulkTemplateApi();
      downloadBlob(blob, 'lab-orders-bulk-template.xlsx');
      toast.success('Bulk template downloaded.');
    } catch (err) {
      showApiError(err, 'Failed to download bulk template.');
    }
  };

  const handleBulkUpload = async () => {
    if (!bulkFile) {
      toast.error('Select an Excel file first.');
      return;
    }
    setBulkUploading(true);
    try {
      await uploadLabOrdersBulkApi(bulkFile);
      toast.success('Lab orders uploaded successfully.');
      setBulkFile(null);
      setShowBulkActions(false);
      await refreshOrders();
    } catch (err) {
      showApiError(err, 'Failed to upload lab orders.');
    } finally {
      setBulkUploading(false);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    setExportingFormat(format);
    try {
      const blob = await exportLabOrdersApi({
        format,
        status: statusFilter === 'All' ? undefined : statusFilter,
        patient_id: exportPatientId ? Number(exportPatientId) : undefined,
        doctor_id: exportDoctorId ? Number(exportDoctorId) : undefined,
      });
      downloadBlob(
        blob,
        `lab-orders-${new Date().toISOString().slice(0, 10)}.${format === 'excel' ? 'xlsx' : 'pdf'}`
      );
      toast.success(`Lab orders exported as ${format === 'excel' ? 'Excel' : 'PDF'}.`);
      setShowBulkActions(false);
    } catch (err) {
      showApiError(err, 'Failed to export lab orders.');
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <ResponsiveLayout className="w-full space-y-4 sm:space-y-6" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 px-1">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <ClipboardList size={20} className="text-blue-400" />
          </div>
          <PageTitleBlock
            title="Test Order Management"
            subtitle="Manage prescriptions, track order lifecycles, and view order details"
          />
        </div>
        <div className="flex items-center gap-2">
          {hasApiAccessToken() && (
            <RefreshButton
              onRefresh={handleRefresh}
              loading={isRefreshing}
              className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-600 dark:text-neutral-300"
            />
          )}
          <Button
            variant="outline"
            onClick={handleDownloadTemplate}
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileSpreadsheet size={15} className="mr-2 text-emerald-600 dark:text-emerald-400" />
            Bulk Template
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setBulkActionMode('upload');
              setShowBulkActions(true);
            }}
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload size={15} className="mr-2 text-cyan-600 dark:text-cyan-400" />
            Bulk Upload
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setBulkActionMode('export');
              setShowBulkActions(true);
            }}
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download size={15} className="mr-2 text-neutral-600 dark:text-neutral-300" />
            Export
          </Button>
          <Button
            onClick={() => {
              setPrescriptionPatientName('');
              setSelectedAppointmentId('');
              setPrescriptionDoctorName('');
              setShowCreateModal(true);
            }}
            className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold cursor-pointer"
          >
            <ClipboardList size={15} className="mr-2" />
            New Test Order
          </Button>
        </div>
      </div>

      {/* KPI Cards - Clickable to filter table data while card counts remain constant */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 px-1">
        <StatCard
          title="Total Orders"
          value={stats.total}
          icon={ClipboardList}
          color="blue"
          hint="All test orders"
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('All'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title="Pending"
          value={stats.pending}
          icon={Clock}
          color="amber"
          hint="Awaiting processing"
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Pending'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title="In Progress"
          value={stats.inProgress}
          icon={Activity}
          color="cyan"
          hint="Currently active"
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('In Progress'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title="Completed"
          value={stats.completed}
          icon={CheckCircle}
          color="emerald"
          hint="Finished orders"
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Completed'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title="Approved"
          value={stats.approved}
          icon={ShieldCheck}
          color="purple"
          hint="Clinically approved"
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Approved'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
      </div>

      <GlassCard hover={false} className="w-full transition-colors overflow-hidden p-0 sm:p-0 border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]">
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 px-4 sm:px-5 py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500 dark:text-neutral-400" />
            <Input
              className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              placeholder="Search order, patient, test type..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          {statusFilter !== 'All' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                Active Filter: <span className="font-bold text-neutral-800 dark:text-white">{statusFilter}</span>
              </span>
              <button
                type="button"
                onClick={() => { setStatusFilter('All'); setCurrentPage(1); }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold cursor-pointer underline"
              >
                Reset to All
              </button>
            </div>
          )}
        </div>

        {/* Order Table */}
        {(isRefreshing || (isApiLoading && apiOrders.length === 0)) ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={28} className="text-neutral-600 dark:text-neutral-300 animate-spin" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-xl bg-neutral-50 dark:bg-slate-900/80 border border-neutral-100 dark:border-white/10 flex items-center justify-center mb-3">
              <Inbox size={28} className="text-neutral-400 dark:text-neutral-500" />
            </div>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">No test orders found</p>
          </div>
        ) : (
          <>
            <div className="w-full overflow-x-auto bg-white dark:bg-[#0b0f19]">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <th className="py-3 px-4 text-center w-16">Sr No</th>
                    <th className="py-3 px-4">Patient Name</th>
                    <th className="py-3 px-4">Test Type</th>
                    <th className="py-3 px-4">Referred Doctor</th>
                    <th className="py-3 px-4 text-center">Priority</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Order Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-white/10 text-neutral-700 dark:text-neutral-200 font-medium">
                  {paginatedOrders.map((order, index) => (
                    <tr
                      key={order.dbId ?? order.id}
                      className="hover:bg-neutral-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 text-center text-neutral-500 dark:text-neutral-400 font-medium">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-neutral-900 dark:text-white">{order.patientName}</span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <TestTube2 size={16} className="text-blue-500 dark:text-blue-400 shrink-0" />
                          <span className="text-neutral-700 dark:text-neutral-200">{order.testType}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {order.doctorName}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${priorityClass(order.priority)}`}>
                          {order.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${statusClass(order.status)}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {order.orderDate}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1 shrink-0">
                          <button
                            onClick={() => handleViewDetail(order)}
                            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                            title="View order"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleEditClick(order)}
                            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-slate-800 text-amber-500 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 transition-colors cursor-pointer ml-1"
                            title="Edit order"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => { setSelectedOrder(order); setShowCancelModal(true); }}
                            className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer ml-1"
                            title="Delete order"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={currentPage}
              totalPages={totalFilteredPages}
              totalItems={totalFilteredItems}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50, 100]}
              alwaysShow
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </>
        )}
      </GlassCard>

      <Sheet open={showBulkActions} onOpenChange={setShowBulkActions}>
        <SheetContent className="sm:max-w-sm bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white">
          <SheetHeader className="p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="text-neutral-900 dark:text-white font-bold text-sm">
              {bulkActionMode === 'upload' ? 'Bulk Upload Orders' : 'Export Lab Orders'}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 bg-white dark:bg-[#0b0f19]">
            <div className="space-y-3">
              {bulkActionMode === 'upload' ? (
                <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/60 p-3 space-y-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => bulkFileInputRef.current?.click()}
                    className="w-full justify-start border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload size={16} className="mr-2 text-cyan-600 dark:text-cyan-400" />
                    {bulkFile ? bulkFile.name : 'Choose Bulk Upload File'}
                  </Button>
                  <input
                    ref={bulkFileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(event) => setBulkFile(event.target.files?.[0] ?? null)}
                  />
                  <Button
                    type="button"
                    onClick={handleBulkUpload}
                    disabled={!bulkFile || bulkUploading}
                    className="w-full bg-cyan-600 text-white hover:bg-cyan-700 cursor-pointer"
                  >
                    {bulkUploading ? 'Uploading...' : 'Bulk Upload'}
                  </Button>
                </div>
              ) : (
                <div className="border border-neutral-200 dark:border-white/10 rounded-xl bg-neutral-50 dark:bg-slate-900/60 p-3 space-y-2">
                  <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Export Filters</p>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">Status</label>
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {['All', 'Pending', 'In Progress', 'Completed', 'Approved'].map((status) => (
                        <option key={status} value={status} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{status}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">Patient</label>
                    <select
                      value={exportPatientId}
                      onChange={(event) => setExportPatientId(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">All Patients</option>
                      {(patients || []).filter(Boolean).map((patient) => (
                        <option key={patient?.id} value={patient?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{patient?.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">Doctor</label>
                    <select
                      value={exportDoctorId}
                      onChange={(event) => setExportDoctorId(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">All Doctors</option>
                      {(doctorsList || []).filter(Boolean).map((doctor) => (
                        <option key={doctor?.id} value={doctor?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                          Dr. {doctor?.first_name || ''} {doctor?.last_name || ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">Format</label>
                    <select
                      value={exportFormat}
                      onChange={(event) => setExportFormat(event.target.value as 'excel' | 'pdf')}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="excel" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">Excel</option>
                      <option value="pdf" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">PDF</option>
                    </select>
                  </div>
                  <div className="pt-1">
                    <Button
                      type="button"
                      onClick={() => handleExport(exportFormat)}
                      disabled={exportingFormat !== null}
                      className="w-full bg-cyan-600 text-white hover:bg-cyan-700 cursor-pointer"
                    >
                      <Download size={15} className="mr-1.5" />
                      {exportingFormat ? 'Exporting...' : `Export ${exportFormat === 'excel' ? 'Excel' : 'PDF'}`}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Prescription Order Modal */}
      <Sheet open={showCreateModal} onOpenChange={setShowCreateModal}>
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
              <ClipboardList className="text-blue-600 dark:text-blue-400" size={16} />
              Create Test Order
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19]">
            <form onSubmit={handleCreateOrder} className="p-5 space-y-4 text-sm">
              {/* 1. Patient Selection */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Select Patient *</label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={prescriptionPatientName}
                  onChange={(e) => {
                    const newPatient = e.target.value;
                    setPrescriptionPatientName(newPatient);
                    setSelectedAppointmentId('');
                    setPrescriptionDoctorName('');
                  }}
                  required
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">-- Select Patient --</option>
                  {(patients || []).filter(Boolean).map(p => (
                    <option key={p?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={p?.name}>{p?.name}</option>
                  ))}
                </select>
              </div>

              {/* 2. Appointment Selection - Only shown when patient is selected */}
              {prescriptionPatientName && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Select Appointment</label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={selectedAppointmentId}
                    onChange={(e) => {
                      const apptId = e.target.value;
                      setSelectedAppointmentId(apptId);
                      if (apptId) {
                        const appt = patientAppointments.find(a => String(a.id) === apptId);
                        if (appt?.doctorName) {
                          setPrescriptionDoctorName(appt.doctorName);
                        } else {
                          setPrescriptionDoctorName('');
                        }
                      } else {
                        setPrescriptionDoctorName('');
                      }
                    }}
                  >
                    <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">
                      {(patientAppointments || []).length === 0
                        ? '-- No Appointments Found --'
                        : '-- Select Appointment --'}
                    </option>
                    {(patientAppointments || []).filter(Boolean).map(appt => (
                      <option key={appt?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={appt?.id}>
                        {appt?.date} {appt?.time} - {appt?.type} ({appt?.doctorName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 3. Doctor Name - Auto-fetched from selected appointment (not showing doctor list beforehand) */}
              {prescriptionPatientName && selectedAppointmentId && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Doctor Name</label>
                  <Input
                    className="w-full h-9 rounded-lg bg-neutral-50 dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-700 dark:text-neutral-300 font-medium disabled:opacity-90 disabled:cursor-not-allowed shadow-sm"
                    value={prescriptionDoctorName || 'No doctor assigned to this appointment'}
                    disabled
                    readOnly
                  />
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    Automatically fetched from selected appointment
                  </span>
                </div>
              )}

              {/* Fallback doctor selection only if patient has no appointments */}
              {prescriptionPatientName && patientAppointments.length === 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Doctor Name</label>
                  <select
                    className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                    value={prescriptionDoctorName}
                    onChange={(e) => setPrescriptionDoctorName(e.target.value)}
                  >
                    <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">-- Select Doctor --</option>
                    {(doctorsList || []).filter(Boolean).map((d) => {
                      const fullName = `Dr. ${d?.first_name || ''} ${d?.last_name || ''}`.trim();
                      return (
                        <option key={d?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={fullName}>
                          {fullName} {d?.specialization ? `(${d.specialization})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Test Type</label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={prescriptionTestType}
                  onChange={(e) => setPrescriptionTestType(e.target.value)}
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">-- Select Test Type --</option>
                  {(labTests || []).filter(Boolean).map(t => (
                    <option key={t?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={t?.test_name}>{t?.test_name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Priority Level</label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={prescriptionPriority}
                  onChange={(e) => setPrescriptionPriority(e.target.value as any)}
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Normal">Normal</option>
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Urgent">Urgent</option>
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Critical">Critical (STAT)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Prescription / Clinical Notes</label>
                <textarea
                  className="w-full min-h-[70px] rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 p-3 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  placeholder="E.g., fast for 12 hours prior to collection..."
                  value={prescriptionNotes}
                  onChange={(e) => setPrescriptionNotes(e.target.value)}
                />
              </div>

              <div className="pt-4 flex justify-end gap-2 pb-6">
                <Button variant="outline" type="button" onClick={() => setShowCreateModal(false)} className="text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 shadow-sm cursor-pointer">
                  Cancel
                </Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm cursor-pointer">
                  Create Order
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>


      {/* Cancel Order Modal */}
      <ConfirmDeleteDialog
        open={showCancelModal && !!selectedOrder}
        title={`Cancel Order ${selectedOrder?.id}?`}
        description="This will permanently cancel and delete the test order and its sample tracking records."
        onConfirm={handleCancel}
        onCancel={() => { setShowCancelModal(false); setSelectedOrder(null); }}
        isDeleting={isDeletingOrder}
        confirmLabel="Confirm Cancel"
        cancelLabel="Discard"
      />



      {/* Order Detail Sheet — connected to GET /lab/orders/:id */}
      <Sheet open={showDetailModal && !!selectedOrder} onOpenChange={(open) => { if (!open) setShowDetailModal(false); }}>
        <SheetContent className="max-w-lg bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white">
          <SheetHeader className="p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 dark:text-white font-bold">
              <ClipboardList className="text-blue-600 dark:text-blue-400" size={16} />
              Lab Order Details
              {detailedOrder?.api && (
                <span className={`ml-1 text-[10px] px-2 py-0.5 rounded-full font-bold border ${statusClass(mapApiStatus(detailedOrder.api.status))}`}>
                  {mapApiStatus(detailedOrder.api.status)}
                </span>
              )}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>

          <SheetBody className="p-5 flex-1 overflow-y-auto space-y-5 bg-white dark:bg-[#0b0f19]">
            {loadingDetail ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <Loader2 size={28} className="text-cyan-400 animate-spin" />
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Loading order from API...</p>
              </div>
            ) : detailedOrder ? (
              <div className="space-y-5">
                {/* Order header */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Order Number</p>
                      <p className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                        {detailedOrder.api?.order_number || detailedOrder.listOrder?.id}
                      </p>
                      {detailedOrder.api?.id && (
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">DB ID: #{detailedOrder.api.id}</p>
                      )}
                    </div>
                    <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase border ${priorityClass(detailedOrder.api?.priority || detailedOrder.listOrder?.priority || 'Normal')}`}>
                      {detailedOrder.api?.priority || detailedOrder.listOrder?.priority || 'Normal'}
                    </span>
                  </div>
                </div>

                {/* Patient & Doctor */}
                <div className="grid grid-cols-1 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mb-1">
                      <User size={11} /> Patient
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.patientName}</p>
                    {detailedOrder.api?.patient_id && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">ID: #{detailedOrder.api.patient_id}</p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mb-1">
                      <Stethoscope size={11} /> Referring Doctor
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.doctorName}</p>
                    {detailedOrder.api?.doctor_id && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">ID: #{detailedOrder.api.doctor_id}</p>
                    )}
                  </div>
                </div>

                {/* Timeline */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Clock size={11} /> Timeline
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-neutral-500 dark:text-neutral-400">Ordered At</span>
                      <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">
                        {formatDateTime(detailedOrder.api?.ordered_at || detailedOrder.listOrder?.orderDate)}
                      </p>
                    </div>
                    {detailedOrder.api?.completed_at && (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">Completed At</span>
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {formatDateTime(detailedOrder.api.completed_at)}
                        </p>
                      </div>
                    )}
                    {detailedOrder.api?.created_at && (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">Created At</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">
                          {formatDateTime(detailedOrder.api.created_at)}
                        </p>
                      </div>
                    )}
                    {detailedOrder.api?.appointment_id ? (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">Appointment</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">#{detailedOrder.api.appointment_id}</p>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Lab Test Details from API */}
                {detailedOrder.api?.lab_test ? (
                  <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900/40 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 flex items-center gap-1">
                      <FlaskConical size={11} /> Lab Test Details
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.api.lab_test.test_name}</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div><span className="text-neutral-500 dark:text-neutral-400">Code</span><p className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.test_code}</p></div>
                      <div><span className="text-neutral-500 dark:text-neutral-400">Category</span><p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.category}</p></div>
                      <div><span className="text-neutral-500 dark:text-neutral-400">Sample Type</span><p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.sample_type}</p></div>
                      <div><span className="text-neutral-500 dark:text-neutral-400">Price</span><p className="font-semibold text-neutral-800 dark:text-neutral-200">₹{detailedOrder.api.lab_test.price?.toLocaleString('en-IN')}</p></div>
                      <div><span className="text-neutral-500 dark:text-neutral-400">Turnaround</span><p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.turnaround_hours}h</p></div>
                      <div><span className="text-neutral-500 dark:text-neutral-400">Status</span><p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.is_active ? 'Active' : 'Inactive'}</p></div>
                    </div>
                    {detailedOrder.api.lab_test.normal_range && (
                      <div className="text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">Normal Range</span>
                        <p className="font-mono text-neutral-800 dark:text-neutral-200 mt-0.5 p-2 bg-white dark:bg-slate-900/80 rounded-lg border border-cyan-100 dark:border-cyan-900/40">{detailedOrder.api.lab_test.normal_range}</p>
                      </div>
                    )}
                    {detailedOrder.api.lab_test.description && (
                      <div className="text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">Description</span>
                        <p className="text-neutral-700 dark:text-neutral-300 mt-0.5 leading-relaxed">{detailedOrder.api.lab_test.description}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">Test</p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.listOrder.testType}</p>
                  </div>
                )}

                {/* Clinical Notes */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Clinical Notes</p>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                    {detailedOrder.api?.notes || detailedOrder.listOrder.notes || 'No notes provided.'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-sm text-neutral-500 dark:text-neutral-400">Order details unavailable.</div>
            )}
          </SheetBody>

          {detailedOrder && !loadingDetail && (
            <div className="flex justify-end gap-2 px-6 py-4 shrink-0 bg-neutral-50 dark:bg-slate-900/60 border-t border-neutral-200 dark:border-white/10">
              <Button variant="outline" size="sm" onClick={() => setShowDetailModal(false)} className="text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/10 cursor-pointer">Close</Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
      {/* Edit Order Modal */}
      <Sheet open={showEditModal} onOpenChange={setShowEditModal}>
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md w-full p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Edit2 className="text-amber-500 dark:text-amber-400" size={16} />
              Edit Order {selectedOrder?.id}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19]">
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Priority Level</label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
                  value={editOrderData.priority}
                  onChange={(e) => setEditOrderData({ ...editOrderData, priority: e.target.value })}
                >
                  <option value="Normal" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">Normal</option>
                  <option value="Urgent" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">Urgent</option>
                  <option value="Critical" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">Critical (STAT)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Prescription / Clinical Notes</label>
                <textarea
                  className="w-full min-h-[100px] rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 p-3 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
                  placeholder="Update clinical notes..."
                  value={editOrderData.notes}
                  onChange={(e) => setEditOrderData({ ...editOrderData, notes: e.target.value })}
                />
              </div>

              <div className="pt-4 flex justify-end gap-2 pb-6">
                <Button variant="outline" type="button" onClick={() => setShowEditModal(false)} className="text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 shadow-sm cursor-pointer">
                  Cancel
                </Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm cursor-pointer">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}