/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search, ClipboardList, Trash2, FileText, X, User, Check,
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
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/SearchableSelect';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { motion, AnimatePresence } from 'framer-motion';
import {
  listLabTestsApi, hasApiAccessToken, getLabOrderByIdApi, listDoctorsApi, listAppointmentsApi,
  getTodayAppointmentsApi, downloadLabOrdersBulkTemplateApi, uploadLabOrdersBulkApi, exportLabOrdersApi,
  listLabOrdersApi, deleteLabOrderApi, updateLabOrderApi
} from '@/api/api';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { resolveLiveTestName } from '../services/labLiveMappers';
import type { LabTest, LabOrder, PatientLabOrderGroup } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { Appointment } from '@/data/appointments';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { QueryErrorState } from '@/shared/performance';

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
    labTestId?: number | null;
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

function extractOrdersListTotal(res: any): number {
  const n = Number(res?.data?.total ?? res?.total);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function countOrdersByUiStatus(orders: Array<{ status?: string }>) {
  return orders.reduce(
    (acc, order) => {
      const status = mapApiStatus(order.status);
      if (status === 'Approved') acc.approved += 1;
      else if (status === 'Completed') acc.completed += 1;
      else if (status === 'In Progress') acc.inProgress += 1;
      else acc.pending += 1;
      return acc;
    },
    { pending: 0, inProgress: 0, completed: 0, approved: 0 }
  );
}

function flattenGroupedOrders(groups: PatientLabOrderGroup[]): LabOrder[] {
  return groups.flatMap((group) =>
    group.tests.map((test) => ({
      id: test.test_order_id,
      order_number: test.order_number,
      patient_id: group.patient_id,
      patient_name: group.patient_name ?? undefined,
      doctor_id: test.doctor_id ?? null,
      doctor_name: test.doctor_name ?? null,
      lab_test_id: test.lab_test_id,
      department_id: test.department_id,
      appointment_id: test.appointment_id ?? null,
      status: test.status,
      priority: test.priority,
      notes: test.notes ?? '',
      ordered_at: test.ordered_at,
      completed_at: test.completed_at ?? null,
      lab_test: test.lab_test ?? undefined,
      created_at: test.created_at,
      created_by_name: test.created_by_name ?? undefined,
      test_name: test.test_name ?? undefined,
      test_code: test.test_code ?? undefined,
      category: test.category ?? undefined,
      sample_type: test.sample_type ?? undefined,
      department_name: test.department_name ?? undefined,
    }))
  );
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

function formatListedDoctorName(doc: any): string {
  if (!doc) return '';
  const user = doc.user || {};
  const fromParts = `${doc.first_name || user.first_name || ''} ${doc.last_name || user.last_name || ''}`.trim();
  const name = fromParts || doc.name || doc.full_name || user.name || user.full_name || '';
  if (!name) return '';
  return name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
}

function unwrapDoctorList(res: any): any[] {
  const data = res?.data ?? res;
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  return items.filter(Boolean);
}

function liveDoctorId(value: unknown): string {
  const id = String(value ?? '').trim();
  if (!id || id === 'undefined' || id === 'null') return '';
  if (/^doc-/i.test(id) || /^d-\d+$/i.test(id)) return '';
  return id;
}

function resolveDoctorFromAppointment(
  appt: any,
  doctors: any[],
  orders: LabOrder[] = []
): { id: string; name: string } {
  if (!appt) return { id: '', name: '' };

  const doctorId = liveDoctorId(appt.doctor_id ?? appt.doctorId);
  const found = doctorId
    ? (doctors || []).find((doc) =>
        String(doc?.id ?? '') === doctorId || String(doc?.doctor_id ?? '') === doctorId
      )
    : undefined;

  const apptId = String(appt.id || appt.appointment_id || '').trim();
  const linked = apptId
    ? orders.find((order) => String(order?.appointment_id || '') === apptId && order?.doctor_name)
    : undefined;

  const liveName = formatListedDoctorName(found);
  const orderName = String(linked?.doctor_name || '').trim();
  const apiName = String(appt.doctor_name || '').trim();
  const rawName = liveName || orderName || apiName;
  const name = rawName
    ? (rawName.toLowerCase().startsWith('dr.') ? rawName : `Dr. ${rawName}`)
    : '';

  return {
    id: found
      ? String(found.id ?? found.doctor_id ?? '').trim()
      : (linked?.doctor_id != null ? String(linked.doctor_id) : doctorId),
    name,
  };
}

export interface ResolvedLabOrder {
  id: string;
  dbId?: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  testType: string;
  labTestId?: number | null;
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
  const { t } = useTranslation();
  const { testOrders, createOrderFromPrescription, cancelOrder, updateOrderStatus, refreshOrders } = useLab();
  const { patients, appointments } = useApp();
  const { toast } = useToast();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const getPriorityLabel = (priority: string) => {
    const p = priority?.toLowerCase() ?? '';
    if (p.includes('critical') || p.includes('stat')) return t('labTestOrderManagementPage.priorities.critical', 'Critical (STAT)');
    if (p.includes('urgent')) return t('labTestOrderManagementPage.priorities.urgent', 'Urgent');
    return t('labTestOrderManagementPage.priorities.normal', 'Normal');
  };

  const getStatusLabel = (status: string) => {
    const s = String(status || '').toLowerCase().replace(/\s+/g, '_');
    if (s.includes('approved')) return t('labTestOrderManagementPage.statuses.approved', 'Approved');
    if (s.includes('completed')) return t('labTestOrderManagementPage.statuses.completed', 'Completed');
    if (s.includes('progress') || s.includes('processing') || s.includes('collected')) return t('labTestOrderManagementPage.statuses.inProgress', 'In Progress');
    return t('labTestOrderManagementPage.statuses.pending', 'Pending');
  };

  // Pagination & API State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [apiOrders, setApiOrders] = useState<LabOrder[]>([]);
  const [isApiLoading, setIsApiLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Search & Filters
  const [searchParams] = useSearchParams();
  const resolveOrderStatusParam = (raw: string | null): string => {
    const s = String(raw || '').trim().toLowerCase().replace(/[\s_-]+/g, '_');
    if (s === 'pending') return 'Pending';
    if (s === 'in_progress' || s === 'inprogress') return 'In Progress';
    if (s === 'completed') return 'Completed';
    if (s === 'approved') return 'Approved';
    return 'All';
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => resolveOrderStatusParam(searchParams.get('status')));

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus !== null) {
      setStatusFilter(resolveOrderStatusParam(paramStatus));
      setCurrentPage(1);
    }
  }, [searchParams]);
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
  const [selectedTestTypes, setSelectedTestTypes] = useState<string[]>([]);
  const [testTypeSearch, setTestTypeSearch] = useState('');
  const [isCreatingOrders, setIsCreatingOrders] = useState(false);
  const [prescriptionPriority, setPrescriptionPriority] = useState<'Normal' | 'Urgent' | 'Critical'>('Normal');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');

  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [editOrderData, setEditOrderData] = useState({ lab_test_id: '', priority: 'Normal', notes: '', order_id: null as any });

  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [appointmentsList, setAppointmentsList] = useState<Appointment[]>([]);

  useEffect(() => {
    const fetchDoctors = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        const items = unwrapDoctorList(res);
        if (items.length) setDoctorsList(items);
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

  const applyLiveOrderStats = useCallback((orders: Array<{ status?: string }>, total?: number) => {
    const counts = countOrdersByUiStatus(orders);
    setStats({
      total: total ?? orders.length,
      pending: counts.pending,
      inProgress: counts.inProgress,
      completed: counts.completed,
      approved: counts.approved,
    });
  }, []);

  const fetchStats = useCallback(async () => {
    if (!hasApiAccessToken()) {
      if (testOrders && testOrders.length > 0) {
        applyLiveOrderStats(testOrders, testOrders.length);
      }
      return;
    }

    // Live /lab/orders records are the source of truth for KPI cards.
    if (apiOrders.length > 0) {
      applyLiveOrderStats(apiOrders, totalItems || apiOrders.length);
      return;
    }

    try {
      const [allRes, pendingRes, inProgRes, compRes, appRes] = await Promise.all([
        listLabOrdersApi({ page: 1, size: 1 }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'pending' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'in_progress' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'completed' }).catch(() => null),
        listLabOrdersApi({ page: 1, size: 1, status: 'approved' }).catch(() => null),
      ]);

      const totalCount = extractOrdersListTotal(allRes);
      const pendingApi = extractOrdersListTotal(pendingRes);
      const inProgCount = extractOrdersListTotal(inProgRes);
      const compCount = extractOrdersListTotal(compRes);
      const appCount = extractOrdersListTotal(appRes);

      // Pending card = live pending orders. Fall back to remaining orders if the
      // pending filter is empty because the API stores new orders as "ordered".
      const pendingCount = pendingApi > 0
        ? pendingApi
        : Math.max(0, totalCount - inProgCount - compCount - appCount);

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
  }, [apiOrders, applyLiveOrderStats, testOrders, totalItems]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const fetchOrders = useCallback(async () => {
    if (!hasApiAccessToken()) return;
    setIsApiLoading(true);
    setOrdersError(null);
    try {
      const res = await listLabOrdersApi({
        page: 1,
        size: 100,
      } as any);

      if (res?.success && res?.data) {
        const firstPageItems = res.data.items;
        const totalPagesCount = Number(res.data.pages || 1);
        let allItems = [...firstPageItems];

        if (totalPagesCount > 1) {
          const pageSizeParam = res.data?.size || 20;
          const additionalResponses = await Promise.all(
            Array.from({ length: totalPagesCount - 1 }, (_, index) =>
              listLabOrdersApi({ page: index + 2, size: pageSizeParam } as any).catch(() => null)
            )
          );
          additionalResponses.forEach((extraRes) => {
            if (extraRes?.success && extraRes.data?.items) {
              allItems = allItems.concat(extraRes.data.items);
            }
          });
        }

        const liveOrders = flattenGroupedOrders(allItems);
        setApiOrders(liveOrders);
        const liveTotal = liveOrders.length;
        setTotalItems(liveTotal);
        setTotalPages(totalPagesCount);
        applyLiveOrderStats(liveOrders, liveTotal);
      } else {
        setApiOrders([]);
        applyLiveOrderStats([], 0);
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
      setApiOrders([]);
      setOrdersError((err as any)?.message || 'Failed to load test orders from the server.');
    } finally {
      setIsApiLoading(false);
    }
  }, [applyLiveOrderStats]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const fetchAppointments = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const [res, todayRes] = await Promise.allSettled([
          listAppointmentsApi({ page: 1, size: 1000 }),
          getTodayAppointmentsApi(),
        ]);

        const rawList: any[] = [];
        if (res.status === 'fulfilled' && res.value?.success && res.value?.data) {
          const rawItems = res.value.data.items || (Array.isArray(res.value.data) ? res.value.data : []);
          rawList.push(...rawItems);
        }
        if (todayRes.status === 'fulfilled' && todayRes.value?.success && todayRes.value?.data) {
          const rawToday = Array.isArray(todayRes.value.data) ? todayRes.value.data : ((todayRes.value.data as any).items || []);
          rawList.push(...rawToday);
        }

        const map = new Map<string, any>();
        rawList.forEach((item: any) => {
          if (item) {
            const mapped = mapApiAppointmentToFrontend(item);
            const resolved = resolveDoctorFromAppointment(item, doctorsList);
            map.set(String(mapped.id || item.id), {
              ...mapped,
              doctor_id: item.doctor_id,
              doctor_name: item.doctor_name,
              doctorId: resolved.id || (item.doctor_id != null ? String(item.doctor_id) : ''),
              doctorName: resolved.name,
            });
          }
        });
        setAppointmentsList(Array.from(map.values()));
      } catch (err) {
        console.error('Failed to fetch appointments:', err);
      }
    };
    fetchAppointments();
  }, [doctorsList]);

  const todayCompletedAppts = useMemo(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    const map = new Map<string, any>();
    [...appointments, ...appointmentsList].forEach(a => {
      if (a && (a.id || (a as any).appointment_id)) {
        map.set(String(a.id || (a as any).appointment_id), a);
      }
    });

    return Array.from(map.values()).filter(appt => {
      // 1. Check if date is today
      const d = appt.date || (appt as any).appointment_date || (appt as any).appointmentDate || '';
      let isToday = false;
      if (d) {
        const trimmed = String(d).trim();
        if (trimmed.startsWith(todayStr) || trimmed === todayStr) {
          isToday = true;
        } else if (trimmed.includes('T') && trimmed.split('T')[0] === todayStr) {
          isToday = true;
        } else {
          try {
            const dt = new Date(d);
            if (!isNaN(dt.getTime())) {
              const y = dt.getFullYear();
              const m = String(dt.getMonth() + 1).padStart(2, '0');
              const day = String(dt.getDate()).padStart(2, '0');
              if (`${y}-${m}-${day}` === todayStr) isToday = true;
            }
          } catch {
            // ignore
          }
        }
      }
      if (!isToday) return false;

      // 2. Check if status is completed
      const st = String(
        appt.status ||
        (appt as any).appointment_status ||
        (appt as any).visit_status ||
        (appt as any).visitStatus ||
        (appt as any).queue_status ||
        (appt as any).queueStatus ||
        (appt as any).queue?.status ||
        (appt as any).queue?.queue_status ||
        ''
      ).trim().toLowerCase();

      const notes = String(appt.notes || (appt as any).case_notes || (appt as any).caseNotes || '').trim().toLowerCase();

      return (
        st === 'completed' ||
        st === 'done' ||
        st === 'attended' ||
        st === 'visited' ||
        st === 'fulfilled' ||
        st === 'served' ||
        st === 'finished' ||
        st === 'checked-out' ||
        st === 'checked_out' ||
        st === 'checked out' ||
        st === 'consulted' ||
        st === 'completed consultation' ||
        st.includes('completed') ||
        st.includes('checked-out') ||
        st.includes('checked out') ||
        st.includes('checked_out') ||
        Boolean((appt as any).is_completed || (appt as any).isCompleted || (appt as any).completed) ||
        notes.includes('completed') ||
        notes.includes('checked-out') ||
        notes.includes('checked out') ||
        notes.includes('checked_out') ||
        notes.includes('visit_status:completed')
      );
    });
  }, [appointments, appointmentsList]);

  const todayCompletedPatients = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string | number; name: string }[] = [];

    todayCompletedAppts.forEach(appt => {
      const patId = String(appt.patientId || (appt as any).patient_id || (appt as any).patient?.id || '').trim();
      let patName = String(
        appt.patientName ||
        (appt as any).patient_name ||
        ((appt as any).patient ? `${(appt as any).patient.first_name || ''} ${(appt as any).patient.last_name || ''}`.trim() || (appt as any).patient.name : '') ||
        ''
      ).trim();

      const matched = patients.find(p =>
        (patId && String(p.id) === patId) ||
        (patName && p.name.toLowerCase().trim() === patName.toLowerCase().trim())
      );

      const resolvedId = matched ? matched.id : (patId || patName);
      const resolvedName = matched ? matched.name : patName;

      if (!resolvedName) return;

      const dedupeKey = resolvedName.toLowerCase().trim();
      if (!seen.has(dedupeKey)) {
        seen.add(dedupeKey);
        list.push({
          id: resolvedId,
          name: resolvedName,
        });
      }
    });

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [todayCompletedAppts, patients]);

  const patientAppointments = useMemo(() => {
    if (!prescriptionPatientName) return [];

    const selectedPatient = patients.find(p => p.name.toLowerCase().trim() === prescriptionPatientName.toLowerCase().trim());
    const sourceList = todayCompletedAppts.length > 0 ? todayCompletedAppts : [...appointmentsList, ...appointments];

    return sourceList.filter(appt => {
      const apptPatName = (appt.patientName || (appt as any).patient_name || '').toLowerCase().trim();
      const selPatName = prescriptionPatientName.toLowerCase().trim();
      const nameMatch = apptPatName && (apptPatName === selPatName || apptPatName.includes(selPatName) || selPatName.includes(apptPatName));
      const idMatch = selectedPatient ? String(appt.patientId || (appt as any).patient_id || '') === String(selectedPatient.id) : false;
      return nameMatch || idMatch;
    }).map(appt => {
      const resolved = resolveDoctorFromAppointment(appt, doctorsList, apiOrders);
      return {
        ...appt,
        doctorId: resolved.id || appt.doctorId,
        doctorName: resolved.name,
      };
    });
  }, [todayCompletedAppts, appointmentsList, appointments, prescriptionPatientName, patients, doctorsList, apiOrders]);

  useEffect(() => {
    const fetchLabTests = async () => {
      if (!hasApiAccessToken()) return;
      try {
        const res = await listLabTestsApi({ page: 1, size: 20 });
        if (res?.success && res?.data?.items) {
          let allItems = [...res.data.items];
          const totalPagesCount = Number(res.data.pages || 1);
          if (totalPagesCount > 1) {
            const extraResponses = await Promise.all(
              Array.from({ length: Math.min(totalPagesCount, 25) - 1 }, (_, i) =>
                listLabTestsApi({ page: i + 2, size: 20 }).catch(() => null)
              )
            );
            for (const extraRes of extraResponses) {
              if (extraRes?.success && Array.isArray(extraRes?.data?.items)) {
                allItems = allItems.concat(extraRes.data.items);
              }
            }
          }
          setLabTests(allItems);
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
    const resolved = resolveDoctorFromAppointment({ doctorId }, doctorsList);
    return resolved.name || fallback || `Doctor #${doctorId}`;
  }, [doctorsList]);

  const applyDoctorFromAppointment = useCallback((apptId: string) => {
    if (!apptId) {
      setSelectedDoctorId('');
      setPrescriptionDoctorName('');
      return;
    }
    const appt = patientAppointments.find((item) => String(item.id) === String(apptId));
    const resolved = resolveDoctorFromAppointment(appt, doctorsList, apiOrders);
    setSelectedDoctorId(resolved.id);
    setPrescriptionDoctorName(resolved.name);
  }, [patientAppointments, doctorsList, apiOrders]);

  useEffect(() => {
    if (!showCreateModal) return;
    applyDoctorFromAppointment(selectedAppointmentId);
  }, [showCreateModal, selectedAppointmentId, applyDoctorFromAppointment]);

  const handleRefresh = async () => {
    if (!hasApiAccessToken()) return;
    setIsRefreshing(true);
    try {
      await Promise.all([refreshOrders(), fetchOrders()]);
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

  const uniqueLabTests = useMemo(() => {
    const seen = new Set<string>();
    return (labTests || []).filter((test): test is LabTest => {
      const name = String(test?.test_name || '').trim();
      if (!name) return false;
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [labTests]);

  const filteredModalLabTests = useMemo(() => {
    const q = testTypeSearch.toLowerCase().trim();
    if (!q) return uniqueLabTests;
    return uniqueLabTests.filter((test) => {
      const name = String(test.test_name || '').toLowerCase();
      const cat = String(test.category || '').toLowerCase();
      const code = String(test.test_code || '').toLowerCase();
      return name.includes(q) || cat.includes(q) || code.includes(q);
    });
  }, [uniqueLabTests, testTypeSearch]);

  const toggleTestSelection = (testName: string) => {
    setSelectedTestTypes((prev) =>
      prev.includes(testName) ? prev.filter((item) => item !== testName) : [...prev, testName]
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prescriptionPatientName) {
      toast.error(t('labTestOrderManagementPage.createModal.patientLabel', 'Select Patient *'));
      return;
    }
    if (selectedTestTypes.length === 0) {
      toast.error(t('labTestOrderManagementPage.createModal.selectAtLeastOneTest', 'Select at least one test type'));
      return;
    }
    if (!selectedAppointmentId) {
      toast.error(t('labTestOrderManagementPage.createModal.selectAppointment', 'Select Appointment'));
      return;
    }

    setIsCreatingOrders(true);
    try {
      await createOrderFromPrescription({
        patientName: prescriptionPatientName,
        doctorName: prescriptionDoctorName,
        testTypes: selectedTestTypes,
        priority: prescriptionPriority,
        notes: prescriptionNotes,
        doctorId: selectedDoctorId ? Number(selectedDoctorId) : null,
        appointmentId: Number(selectedAppointmentId),
        skipRefresh: true,
      });

      await refreshOrders();
      fetchOrders();

      toast.success(
        t('labTestOrderManagementPage.toasts.orderCreated', 'Test order created successfully!')
      );
      setShowCreateModal(false);
      setPrescriptionPatientName('');
      setPrescriptionDoctorName('');
      setSelectedTestTypes([]);
      setTestTypeSearch('');
      setPrescriptionPriority('Normal');
      setPrescriptionNotes('');
      setSelectedAppointmentId('');
      setSelectedDoctorId('');
    } catch (err) {
      showApiError(
        err,
        t('labTestOrderManagementPage.toasts.orderCreateFailed', 'Failed to create test order.')
      );
    } finally {
      setIsCreatingOrders(false);
    }
  };

  const handleCancel = async () => {
    if (!selectedOrder) return;
    setIsDeletingOrder(true);
    try {
      if (selectedOrder.dbId) {
        const res = await deleteLabOrderApi(selectedOrder.dbId);
        if (res?.success) {
          toast.success(t('labTestOrderManagementPage.toasts.orderCancelled', 'Test order cancelled.'));
          refreshOrders();
          fetchOrders();
        } else {
          toast.error(res?.message || t('labTestOrderManagementPage.toasts.orderCancelFailed', 'Failed to cancel test order.'));
        }
      } else {
        cancelOrder(selectedOrder.id);
        toast.success(t('labTestOrderManagementPage.toasts.orderCancelled', 'Test order cancelled.'));
        fetchStats();
        fetchOrders();
      }
      setShowCancelModal(false);
      setSelectedOrder(null);
    } catch (err) {
      showApiError(err, t('labTestOrderManagementPage.toasts.orderCancelFailed', 'Failed to cancel test order.'));
    } finally {
      setIsDeletingOrder(false);
    }
  };

  const labTestEditOptions = useMemo<SearchableSelectOption[]>(() => {
    const opts: SearchableSelectOption[] = (labTests || [])
      .filter((test): test is LabTest => Boolean(test?.id))
      .map((test) => ({
        value: String(test.id),
        label: test.test_code || String(test.id),
        details: [test.test_name, test.category].filter(Boolean).join(' • ') || undefined,
        badge: test.price != null ? `₹${Number(test.price).toLocaleString('en-IN')}` : undefined,
      }));
    if (
      editOrderData.lab_test_id &&
      !opts.some((opt) => opt.value === String(editOrderData.lab_test_id))
    ) {
      opts.unshift({
        value: String(editOrderData.lab_test_id),
        label: selectedOrder?.testCode || String(editOrderData.lab_test_id),
        details: selectedOrder?.testType || undefined,
      });
    }
    return opts;
  }, [labTests, editOrderData.lab_test_id, selectedOrder?.testCode, selectedOrder?.testType]);

  const handleEditClick = (order: any) => {
    setSelectedOrder(order);
    const resolvedLabTestId =
      order.labTestId ??
      order.apiOriginal?.lab_test_id ??
      order.apiOriginal?.lab_test?.id ??
      '';
    setEditOrderData({
      lab_test_id: resolvedLabTestId ? String(resolvedLabTestId) : '',
      priority: order.priority || 'Normal',
      notes: order.notes || '',
      order_id: order.dbId
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrderData.order_id || isUpdatingOrder) {
      if (!editOrderData.order_id) toast.error('Cannot edit local order via API.');
      return;
    }
    const parsedLabTestId = Number(editOrderData.lab_test_id);
    if (!Number.isFinite(parsedLabTestId) || parsedLabTestId <= 0) {
      toast.error(t('labTestOrderManagementPage.editModal.labTestRequired', 'Please select a valid Lab Test ID.'));
      return;
    }
    setIsUpdatingOrder(true);
    try {
      const res = await updateLabOrderApi(editOrderData.order_id, {
        lab_test_id: parsedLabTestId,
        priority: editOrderData.priority,
        notes: editOrderData.notes
      });
      if (res?.success) {
        toast.success(t('labTestOrderManagementPage.toasts.orderUpdated', 'Order updated successfully.'));
        setShowEditModal(false);
        await Promise.all([refreshOrders(), fetchOrders()]);
      } else {
        toast.error(res?.message || t('labTestOrderManagementPage.toasts.orderUpdateFailed', 'Failed to update test order.'));
      }
    } catch (err) {
      showApiError(err, t('labTestOrderManagementPage.toasts.orderUpdateFailed', 'Failed to update test order.'));
    } finally {
      setIsUpdatingOrder(false);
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
    return apiOrders.filter(Boolean).map(item => {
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

      const matchedPatient = (patients || []).find(p => p && String(p.id) === String(item.patient_id));
      const patientPhone = (matchedPatient as any)?.contact || (matchedPatient as any)?.phone || '';

      const allKnownAppointments = [...appointmentsList, ...appointments];
      const matchedAppt = item.appointment_id
        ? allKnownAppointments.find(
            (a: any) =>
              a &&
              (String(a.id) === String(item.appointment_id) ||
                String(a.appointment_id) === String(item.appointment_id))
          )
        : allKnownAppointments.find(
            (a: any) =>
              a &&
              item.patient_id != null &&
              String(a.patientId ?? a.patient_id ?? '') === String(item.patient_id) &&
              Boolean(a.doctorName || a.doctor_name || a.doctorId || a.doctor_id)
          );

      const apptResolvedDoc = matchedAppt
        ? resolveDoctorFromAppointment(matchedAppt, doctorsList, apiOrders)
        : { id: '', name: '' };

      const patientDocId =
        (matchedPatient as any)?.doctor_id ??
        (matchedPatient as any)?.assigned_doctor_id ??
        (matchedPatient as any)?.doctorId;
      const patientDocName =
        (matchedPatient as any)?.doctor_name ||
        (matchedPatient as any)?.doctorName ||
        (matchedPatient as any)?.assignedDoctor ||
        (patientDocId ? resolveDoctorName(Number(patientDocId)) : '');

      let doctorName =
        item.doctor_name ||
        (item as any).referred_doctor ||
        (item as any).referred_by ||
        (item as any).doctor?.name ||
        ((item as any).doctor?.first_name
          ? `Dr. ${(item as any).doctor.first_name} ${(item as any).doctor.last_name || ''}`.trim()
          : '') ||
        '';
      if (!doctorName || doctorName === 'Unknown' || doctorName === '—') {
        const fromId = item.doctor_id ? resolveDoctorName(item.doctor_id) : '';
        doctorName =
          (fromId && fromId !== '—' ? fromId : '') ||
          apptResolvedDoc.name ||
          (patientDocName && patientDocName !== '—' ? patientDocName : '') ||
          item.created_by_name ||
          '';
      }
      if (doctorName && doctorName !== '—' && doctorName !== 'Unknown' && !/^dr\.?\s/i.test(doctorName)) {
        doctorName = `Dr. ${doctorName}`;
      }

      const matchedLabTest = (labTests || []).find(lt =>
        lt && (
          lt.id === item.lab_test_id ||
          (item.lab_test && lt.id === item.lab_test.id) ||
          (item.test_name && lt.test_name?.toLowerCase() === item.test_name?.toLowerCase())
        )
      );

      const labTestId = item.lab_test_id ?? item.lab_test?.id ?? matchedLabTest?.id ?? null;
      const testType = resolveLiveTestName(item, labTests) || item.lab_test?.test_name || matchedLabTest?.test_name || 'Unknown Test';
      const category = item.category || item.lab_test?.category || matchedLabTest?.category || '';
      const testCode = item.test_code || item.lab_test?.test_code || matchedLabTest?.test_code || '';
      const sampleType = item.sample_type || item.lab_test?.sample_type || matchedLabTest?.sample_type || '';
      const department = item.department_name || item.lab_test?.department || matchedLabTest?.department || '';

      const rawOrderDate =
        item.ordered_at ||
        (item as any).created_at ||
        (item as any).order_date ||
        (item as any).created_date ||
        (item as any).ordered_date ||
        (item as any).ordered_on ||
        (item as any).date ||
        (item as any).updated_at ||
        matchedAppt?.date ||
        '';

      const formatOrderDateStr = (raw: unknown, orderNum?: string): string => {
        if (raw) {
          const s = String(raw).trim();
          const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
          if (isoMatch) return isoMatch[1];
          const dmyMatch = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
          if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
          const dt = new Date(s);
          if (!isNaN(dt.getTime())) return dt.toISOString().split('T')[0];
        }
        if (orderNum) {
          const numMatch = String(orderNum).match(/(?:LAB|ORD)-(\d{4})(\d{2})(\d{2})/i);
          if (numMatch) return `${numMatch[1]}-${numMatch[2]}-${numMatch[3]}`;
        }
        return '—';
      };

      const orderDate = formatOrderDateStr(rawOrderDate, item.order_number);

      return {
        id: item.order_number || `ORD-${item.id}`,
        dbId: item.id,
        patientId: String(item.patient_id),
        patientName,
        patientPhone,
        doctorName: doctorName || '—',
        testType,
        labTestId,
        category,
        testCode,
        sampleType,
        department,
        orderDate,
        priority: priorityStr,
        status: statusStr,
        notes: item.notes || '',
        apiOriginal: item
      };
    });
  }, [apiOrders, labTests, patients, appointmentsList, appointments, doctorsList, resolvePatientName, resolveDoctorName]);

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

            // Test Type & Category (test name, lab_test_id, code, category, sample type, department)
            o.testType?.toLowerCase().includes(term) ||
            (o.labTestId != null && String(o.labTestId) === (cleanNum || term)) ||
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
      toast.success(t('labTestOrderManagementPage.toasts.templateDownloaded', 'Bulk template downloaded.'));
    } catch (err) {
      showApiError(err, t('labTestOrderManagementPage.toasts.templateFailed', 'Failed to download bulk template.'));
    }
  };

  const handleBulkUpload = async () => {
    if (!bulkFile) {
      toast.error(t('labTestOrderManagementPage.toasts.selectExcelFirst', 'Select an Excel file first.'));
      return;
    }
    setBulkUploading(true);
    try {
      await uploadLabOrdersBulkApi(bulkFile);
      toast.success(t('labTestOrderManagementPage.toasts.uploadSuccess', 'Lab orders uploaded successfully.'));
      setBulkFile(null);
      setShowBulkActions(false);
      await refreshOrders();
      await fetchOrders();
    } catch (err) {
      showApiError(err, t('labTestOrderManagementPage.toasts.uploadFailed', 'Failed to upload lab orders.'));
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

      let finalBlob = blob;
      if (format === 'excel') {
        try {
          const XLSX = await import('xlsx');
          const buffer = await blob.arrayBuffer();
          const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
          if (sheet && sheet['!ref']) {
            const range = XLSX.utils.decode_range(sheet['!ref']);
            let testNameCol = -1;
            let headerRow = -1;
            for (let r = range.s.r; r <= Math.min(range.e.r, 15); r++) {
              for (let c = range.s.c; c <= range.e.c; c++) {
                const cell = sheet[XLSX.utils.encode_cell({ r, c })];
                const val = String(cell?.v ?? cell?.w ?? '').trim().toLowerCase();
                if (val === 'lab test name' || val === 'test name') {
                  testNameCol = c;
                  headerRow = r;
                  break;
                }
              }
              if (testNameCol !== -1) break;
            }
            if (testNameCol !== -1) {
              for (let r = headerRow + 1; r <= range.e.r; r++) {
                const addr = XLSX.utils.encode_cell({ r, c: testNameCol });
                const cell = sheet[addr];
                const rawVal = cell?.v ?? cell?.w;
                if (cell && typeof rawVal === 'string') {
                  const cleaned = rawVal.replace(/\s*\[TST-[^\]]+\]\s*$/i, '').trim();
                  cell.v = cleaned;
                  cell.w = cleaned;
                  delete cell.r;
                  delete cell.h;
                }
              }
              const out = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
              finalBlob = new Blob([out], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              });
            }
          }
        } catch {
          finalBlob = blob;
        }
      }

      downloadBlob(
        finalBlob,
        `lab-orders-${new Date().toISOString().slice(0, 10)}.${format === 'excel' ? 'xlsx' : 'pdf'}`
      );
      toast.success(t('labTestOrderManagementPage.toasts.exportSuccess', 'Lab orders exported as {{format}}.', { format: format === 'excel' ? 'Excel' : 'PDF' }));
      setShowBulkActions(false);
    } catch (err) {
      showApiError(err, t('labTestOrderManagementPage.toasts.exportFailed', 'Failed to export lab orders.'));
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <ResponsiveLayout className="w-full space-y-4 sm:space-y-6" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 px-1">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <ClipboardList size={20} className="text-blue-500 dark:text-blue-400" />
          </div>
          <PageTitleBlock
            title={t('labTestOrderManagementPage.pageTitle', 'Test Order Management')}
            subtitle={t('labTestOrderManagementPage.pageSubtitle', 'Manage prescriptions, track order lifecycles, and view order details')}
          />
        </div>
        {/* Right top corner: Refresh button and New Test Order button right after it */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {hasApiAccessToken() && (
            <RefreshButton
              onRefresh={handleRefresh}
              loading={isRefreshing}
              className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-600 dark:text-neutral-300 h-9"
            />
          )}
          <Button
            onClick={() => {
              setPrescriptionPatientName('');
              setSelectedAppointmentId('');
              setPrescriptionDoctorName('');
              setSelectedTestTypes([]);
              setTestTypeSearch('');
              setShowCreateModal(true);
            }}
            className="h-9 px-3.5 sm:px-4 text-xs sm:text-sm bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold cursor-pointer whitespace-nowrap shadow-sm flex items-center"
          >
            <ClipboardList size={15} className="mr-1.5 sm:mr-2 shrink-0" />
            {t('labTestOrderManagementPage.actions.newTestOrder', 'New Test Order')}
          </Button>
        </div>
      </div>

      {/* KPI Cards - Clickable to filter table data while card counts remain constant */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 px-1">
        <StatCard
          title={t('labTestOrderManagementPage.kpis.totalOrders', 'Total Orders')}
          value={stats.total}
          icon={ClipboardList}
          color="blue"
          hint={t('labTestOrderManagementPage.kpis.totalOrdersHint', 'All test orders')}
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('All'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title={t('labTestOrderManagementPage.kpis.pending', 'Pending')}
          value={stats.pending}
          icon={Clock}
          color="amber"
          hint={t('labTestOrderManagementPage.kpis.pendingHint', 'Awaiting processing')}
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Pending'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title={t('labTestOrderManagementPage.kpis.inProgress', 'In Progress')}
          value={stats.inProgress}
          icon={Activity}
          color="cyan"
          hint={t('labTestOrderManagementPage.kpis.inProgressHint', 'Currently active')}
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('In Progress'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title={t('labTestOrderManagementPage.kpis.completed', 'Completed')}
          value={stats.completed}
          icon={CheckCircle}
          color="emerald"
          hint={t('labTestOrderManagementPage.kpis.completedHint', 'Finished orders')}
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Completed'); setCurrentPage(1); }}
          className="cursor-pointer"
        />
        <StatCard
          title={t('labTestOrderManagementPage.kpis.approved', 'Approved')}
          value={stats.approved}
          icon={ShieldCheck}
          color="purple"
          hint={t('labTestOrderManagementPage.kpis.approvedHint', 'Clinically approved')}
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); setStatusFilter('Approved'); setCurrentPage(1); }}
          className="cursor-pointer col-span-2 sm:col-span-1 xl:col-span-1"
        />
      </div>

      <GlassCard hover={false} className="w-full transition-colors overflow-hidden p-0 sm:p-0 border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]">
        {/* Search & Actions Toolbar */}
        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 flex-1">
            <div className="relative flex-1 sm:max-w-md w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500 dark:text-neutral-400" />
              <Input
                className="pl-9 h-9 w-full bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs sm:text-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder={t('labTestOrderManagementPage.filters.searchPlaceholder', 'Search order, patient, test type...')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* In front of search box: Bulk Template, Bulk Upload, Export */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="h-9 px-3 text-xs sm:text-sm font-medium border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <FileSpreadsheet size={15} className="mr-1.5 sm:mr-2 text-emerald-600 dark:text-emerald-400 shrink-0" />
                {t('labTestOrderManagementPage.actions.bulkTemplate', 'Bulk Template')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBulkActionMode('upload');
                  setShowBulkActions(true);
                }}
                className="h-9 px-3 text-xs sm:text-sm font-medium border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Upload size={15} className="mr-1.5 sm:mr-2 text-cyan-600 dark:text-cyan-400 shrink-0" />
                {t('labTestOrderManagementPage.actions.bulkUpload', 'Bulk Upload')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBulkActionMode('export');
                  setShowBulkActions(true);
                }}
                className="h-9 px-3 text-xs sm:text-sm font-medium border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Download size={15} className="mr-1.5 sm:mr-2 text-neutral-600 dark:text-neutral-300 shrink-0" />
                {t('labTestOrderManagementPage.actions.export', 'Export')}
              </Button>
            </div>
          </div>

          {statusFilter !== 'All' && (
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/50 self-start lg:self-auto shrink-0">
              <span className="text-xs text-neutral-600 dark:text-neutral-300 font-medium">
                {t('labTestOrderManagementPage.filters.activeFilter', 'Active Filter:')}{' '}
                <span className="font-bold text-blue-600 dark:text-blue-400">
                  {statusFilter === 'All' ? t('labTestOrderManagementPage.statuses.all', 'All') : getStatusLabel(statusFilter)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => { setStatusFilter('All'); setCurrentPage(1); }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold cursor-pointer underline ml-1"
              >
                {t('labTestOrderManagementPage.filters.resetToAll', 'Reset to All')}
              </button>
            </div>
          )}
        </div>

        {/* Order Table */}
        {ordersError ? (
          <QueryErrorState
            error={ordersError}
            message="Failed to load test orders"
            onRetry={fetchOrders}
          />
        ) : (isRefreshing || (isApiLoading && apiOrders.length === 0)) ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={28} className="text-neutral-600 dark:text-neutral-300 animate-spin" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="h-16 w-16 rounded-xl bg-neutral-50 dark:bg-slate-900/80 border border-neutral-100 dark:border-white/10 flex items-center justify-center mb-3">
              <Inbox size={28} className="text-neutral-400 dark:text-neutral-500" />
            </div>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.table.noOrdersFound', 'No test orders found')}</p>
          </div>
        ) : (
          <>
            <div className="w-full overflow-x-auto bg-white dark:bg-[#0b0f19]">
              <table className="w-full min-w-[780px] text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <th className="py-3 px-3 sm:px-4 text-center w-14 sm:w-16">{t('labTestOrderManagementPage.table.srNo', 'Sr No')}</th>
                    <th className="py-3 px-3 sm:px-4">{t('labTestOrderManagementPage.table.patientName', 'Patient Name')}</th>
                    <th className="py-3 px-3 sm:px-4">{t('labTestOrderManagementPage.table.testType', 'Test Type')}</th>
                    <th className="py-3 px-3 sm:px-4">{t('labTestOrderManagementPage.table.referredDoctor', 'Referred Doctor')}</th>
                    <th className="py-3 px-3 sm:px-4 text-center">{t('labTestOrderManagementPage.table.priority', 'Priority')}</th>
                    <th className="py-3 px-3 sm:px-4 text-center">{t('labTestOrderManagementPage.table.status', 'Status')}</th>
                    <th className="py-3 px-3 sm:px-4">{t('labTestOrderManagementPage.table.orderDate', 'Order Date')}</th>
                    <th className="py-3 px-3 sm:px-4 text-right pr-4 sm:pr-6">{t('labTestOrderManagementPage.table.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-white/10 text-neutral-700 dark:text-neutral-200 font-medium">
                  {paginatedOrders.map((order, index) => (
                    <tr
                      key={order.dbId ?? order.id}
                      className="hover:bg-neutral-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      onClick={() => handleViewDetail(order)}
                    >
                      <td className="py-3 px-3 sm:px-4 text-center text-neutral-500 dark:text-neutral-400 font-medium text-xs sm:text-sm">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                        <span className="font-semibold text-neutral-900 dark:text-white text-xs sm:text-sm">{order.patientName}</span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 whitespace-nowrap">
                        <span className="text-neutral-700 dark:text-neutral-200 text-xs sm:text-sm">{order.testType}</span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap text-xs sm:text-sm">
                        {order.doctorName}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                        <span className={`text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full font-semibold border ${priorityClass(order.priority)}`}>
                          {getPriorityLabel(order.priority)}
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                        <span className={`text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full font-semibold border ${statusClass(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </span>
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap text-xs sm:text-sm">
                        {order.orderDate}
                      </td>
                      <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap pr-4 sm:pr-6" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1 shrink-0">
                          <button
                            onClick={() => handleViewDetail(order)}
                            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                            title={t('labTestOrderManagementPage.tooltips.viewOrder', 'View order')}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleEditClick(order)}
                            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 text-amber-500 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 transition-colors cursor-pointer ml-1"
                            title={t('labTestOrderManagementPage.tooltips.editOrder', 'Edit order')}
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => { setSelectedOrder(order); setShowCancelModal(true); }}
                            className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer ml-1"
                            title={t('labTestOrderManagementPage.tooltips.deleteOrder', 'Delete order')}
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
        <SheetContent className="w-full sm:max-w-sm max-w-[100vw] bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="text-neutral-900 dark:text-white font-bold text-sm">
              {bulkActionMode === 'upload'
                ? t('labTestOrderManagementPage.bulk.uploadTitle', 'Bulk Upload Orders')
                : t('labTestOrderManagementPage.bulk.exportTitle', 'Export Lab Orders')}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-4 sm:p-5 space-y-4 bg-white dark:bg-[#0b0f19]">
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
                    {bulkFile ? bulkFile.name : t('labTestOrderManagementPage.bulk.chooseFile', 'Choose Bulk Upload File')}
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
                    {bulkUploading
                      ? t('labTestOrderManagementPage.bulk.uploading', 'Uploading...')
                      : t('labTestOrderManagementPage.bulk.uploadButton', 'Bulk Upload')}
                  </Button>
                </div>
              ) : (
                <div className="border border-neutral-200 dark:border-white/10 rounded-xl bg-neutral-50 dark:bg-slate-900/60 p-3 space-y-2">
                  <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    {t('labTestOrderManagementPage.bulk.exportFilters', 'Export Filters')}
                  </p>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      {t('labTestOrderManagementPage.bulk.statusLabel', 'Status')}
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      {['All', 'Pending', 'In Progress', 'Completed', 'Approved'].map((status) => (
                        <option key={status} value={status} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                          {getStatusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      {t('labTestOrderManagementPage.bulk.patientLabel', 'Patient')}
                    </label>
                    <select
                      value={exportPatientId}
                      onChange={(event) => setExportPatientId(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                        {t('labTestOrderManagementPage.bulk.allPatients', 'All Patients')}
                      </option>
                      {(patients || []).filter(Boolean).map((patient) => (
                        <option key={patient?.id} value={patient?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{patient?.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      {t('labTestOrderManagementPage.bulk.doctorLabel', 'Doctor')}
                    </label>
                    <select
                      value={exportDoctorId}
                      onChange={(event) => setExportDoctorId(event.target.value)}
                      className="w-full h-9 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 px-2 text-xs text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                        {t('labTestOrderManagementPage.bulk.allDoctors', 'All Doctors')}
                      </option>
                      {(doctorsList || []).filter(Boolean).map((doctor) => (
                        <option key={doctor?.id} value={doctor?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">
                          Dr. {doctor?.first_name || ''} {doctor?.last_name || ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                      {t('labTestOrderManagementPage.bulk.formatLabel', 'Format')}
                    </label>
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
                      {exportingFormat
                        ? t('labTestOrderManagementPage.bulk.exporting', 'Exporting...')
                        : t('labTestOrderManagementPage.bulk.exportFormat', `Export ${exportFormat === 'excel' ? 'Excel' : 'PDF'}`, { format: exportFormat === 'excel' ? 'Excel' : 'PDF' })}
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
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md w-full max-w-[100vw] p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
              <ClipboardList className="text-blue-600 dark:text-blue-400" size={16} />
              {t('labTestOrderManagementPage.createModal.title', 'Create Test Order')}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19]">
            <form onSubmit={handleCreateOrder} className="p-4 sm:p-5 space-y-4 text-sm">
              {/* 1. Patient Selection - Only patients with completed appointments today */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.createModal.patientLabel', 'Select Patient *')}
                </label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={prescriptionPatientName}
                  onChange={(e) => {
                    const newPatient = e.target.value;
                    setPrescriptionPatientName(newPatient);
                    setSelectedAppointmentId('');
                    setSelectedDoctorId('');
                    setPrescriptionDoctorName('');
                  }}
                  required
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">
                    {todayCompletedPatients.length === 0
                      ? t('labTestOrderManagementPage.createModal.noTodayPatients', '-- No Patients with Completed Appointments Today --')
                      : t('labTestOrderManagementPage.createModal.selectPatientPlaceholder', '-- Select Patient --')}
                  </option>
                  {todayCompletedPatients.map(p => (
                    <option key={p?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={p?.name}>{p?.name}</option>
                  ))}
                </select>
                {todayCompletedPatients.length === 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    {t('labTestOrderManagementPage.createModal.onlyTodayCompletedHint', 'Only patients with a completed appointment today are listed.')}
                  </p>
                )}
              </div>

              {/* 2. Appointment Selection — appointment_id is required by POST /lab/orders */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.createModal.appointmentLabel', 'Select Appointment *')}
                </label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={selectedAppointmentId}
                  onChange={(e) => {
                    const apptId = e.target.value;
                    setSelectedAppointmentId(apptId);
                    applyDoctorFromAppointment(apptId);
                  }}
                  required
                  disabled={!prescriptionPatientName}
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="">
                    {!prescriptionPatientName
                      ? t('labTestOrderManagementPage.createModal.selectPatientFirst', '-- Select Patient First --')
                      : (patientAppointments || []).length === 0
                        ? t('labTestOrderManagementPage.createModal.noAppointments', '-- No Appointments Found --')
                        : t('labTestOrderManagementPage.createModal.selectAppointmentPlaceholder', '-- Select Appointment --')}
                  </option>
                  {(patientAppointments || []).filter(Boolean).map(appt => (
                    <option key={appt?.id} className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value={appt?.id}>
                      {appt?.date || 'N/A'}{appt?.time ? ` ${appt.time}` : ''} - {appt?.type || 'Consultation'}{appt?.doctorName ? ` (${appt.doctorName})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Doctor — auto-filled from selected appointment (doctor_id required by POST /lab/orders) */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.createModal.doctorLabel', 'Doctor Name')}
                </label>
                <input
                  type="text"
                  readOnly
                  value={prescriptionDoctorName}
                  placeholder={
                    !selectedAppointmentId
                      ? t('labTestOrderManagementPage.createModal.selectAppointmentPlaceholder', '-- Select Appointment --')
                      : t('labTestOrderManagementPage.createModal.noDoctorAssigned', 'No doctor assigned to this appointment')
                  }
                  className="w-full h-9 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm cursor-not-allowed"
                />
                <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                  {t('labTestOrderManagementPage.createModal.doctorAutoFetched', 'Automatically fetched from selected appointment')}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    {t('labTestOrderManagementPage.createModal.testTypeMultiLabel', 'Test Types *')}
                  </label>
                  <div className="flex items-center gap-2">
                    {selectedTestTypes.length > 0 && (
                      <>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30">
                          {t('labTestOrderManagementPage.createModal.selectedTestsCount', '{{count}} selected', {
                            count: selectedTestTypes.length,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTestTypes([])}
                          className="text-[11px] font-medium text-neutral-500 hover:text-rose-500 dark:text-neutral-400 dark:hover:text-rose-400 cursor-pointer"
                        >
                          {t('labTestOrderManagementPage.createModal.clearTests', 'Clear')}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {selectedTestTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    {selectedTestTypes.map((testName) => (
                      <span
                        key={testName}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                      >
                        <span>{testName}</span>
                        <button
                          type="button"
                          onClick={() => toggleTestSelection(testName)}
                          aria-label={`Remove ${testName}`}
                          className="text-blue-500 hover:text-rose-600 dark:text-blue-300 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 overflow-hidden shadow-sm">
                  <div className="relative border-b border-neutral-200 dark:border-white/10">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400 pointer-events-none" />
                    <input
                      type="text"
                      value={testTypeSearch}
                      onChange={(e) => setTestTypeSearch(e.target.value)}
                      placeholder={t('labTestOrderManagementPage.createModal.searchTestTypes', 'Search and select multiple tests...')}
                      className="w-full h-8 pl-8 pr-3 bg-transparent text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-neutral-100 dark:divide-white/5">
                    {filteredModalLabTests.length === 0 ? (
                      <div className="p-3 text-center text-xs text-neutral-400 dark:text-neutral-500">
                        {t('labTestOrderManagementPage.createModal.noMatchingTests', 'No matching tests found')}
                      </div>
                    ) : (
                      filteredModalLabTests.map((test) => {
                        const isSelected = selectedTestTypes.includes(test.test_name);
                        return (
                          <button
                            key={test.id ?? test.test_name}
                            type="button"
                            onClick={() => toggleTestSelection(test.test_name)}
                            aria-pressed={isSelected}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50/80 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold'
                                : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-4 w-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'border-neutral-300 dark:border-white/25 bg-white dark:bg-slate-900'
                                }`}
                              >
                                {isSelected && <Check size={11} strokeWidth={3} />}
                              </span>
                              <span className="truncate">{test.test_name}</span>
                            </div>
                            {test.category && (
                              <span className="text-[10px] text-neutral-400 dark:text-neutral-500 shrink-0">
                                {test.category}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.createModal.priorityLabel', 'Priority Level')}
                </label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={prescriptionPriority}
                  onChange={(e) => setPrescriptionPriority(e.target.value as any)}
                >
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Normal">{getPriorityLabel('Normal')}</option>
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Urgent">{getPriorityLabel('Urgent')}</option>
                  <option className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white" value="Critical">{getPriorityLabel('Critical')}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.createModal.notesLabel', 'Prescription / Clinical Notes')}
                </label>
                <textarea
                  className="w-full min-h-[70px] rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 p-3 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  placeholder={t('labTestOrderManagementPage.createModal.notesPlaceholder', 'E.g., fast for 12 hours prior to collection...')}
                  value={prescriptionNotes}
                  onChange={(e) => setPrescriptionNotes(e.target.value)}
                />
              </div>

              <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2 pb-6">
                <Button variant="outline" type="button" disabled={isCreatingOrders} onClick={() => setShowCreateModal(false)} className="w-full sm:w-auto text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 shadow-sm cursor-pointer">
                  {t('labTestOrderManagementPage.createModal.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={isCreatingOrders} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm cursor-pointer inline-flex items-center justify-center gap-1.5">
                  {isCreatingOrders && <Loader2 size={14} className="animate-spin" />}
                  {isCreatingOrders
                    ? t('labTestOrderManagementPage.createModal.creating', 'Creating...')
                    : selectedTestTypes.length > 1
                      ? t('labTestOrderManagementPage.createModal.submitMultiple', 'Create {{count}} Orders', {
                          count: selectedTestTypes.length,
                        })
                      : t('labTestOrderManagementPage.createModal.submit', 'Create Order')}
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>


      {/* Cancel Order Modal */}
      <ConfirmDeleteDialog
        open={showCancelModal && !!selectedOrder}
        title={t('labTestOrderManagementPage.cancelModal.title', 'Cancel Order {{id}}?', { id: selectedOrder?.id })}
        description={t('labTestOrderManagementPage.cancelModal.description', 'This will permanently cancel and delete the test order and its sample tracking records.')}
        onConfirm={handleCancel}
        onCancel={() => { setShowCancelModal(false); setSelectedOrder(null); }}
        isDeleting={isDeletingOrder}
        confirmLabel={t('labTestOrderManagementPage.cancelModal.confirm', 'Confirm Cancel')}
        cancelLabel={t('labTestOrderManagementPage.cancelModal.cancel', 'Discard')}
      />



      {/* Order Detail Sheet — connected to GET /lab/orders/:id */}
      <Sheet open={showDetailModal && !!selectedOrder} onOpenChange={(open) => { if (!open) setShowDetailModal(false); }}>
        <SheetContent className="w-full sm:max-w-lg max-w-[100vw] bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white flex flex-col">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="flex items-center gap-2 text-sm text-neutral-900 dark:text-white font-bold">
              <ClipboardList className="text-blue-600 dark:text-blue-400" size={16} />
              {t('labTestOrderManagementPage.detailModal.title', 'Lab Order Details')}
              {detailedOrder?.api && (
                <span className={`ml-1 text-[10px] px-2 py-0.5 rounded-full font-bold border ${statusClass(mapApiStatus(detailedOrder.api.status))}`}>
                  {getStatusLabel(mapApiStatus(detailedOrder.api.status))}
                </span>
              )}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>

          <SheetBody className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 sm:space-y-5 bg-white dark:bg-[#0b0f19]">
            {loadingDetail ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <Loader2 size={28} className="text-cyan-400 animate-spin" />
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t('labTestOrderManagementPage.detailModal.loading', 'Loading order from API...')}
                </p>
              </div>
            ) : detailedOrder ? (
              <div className="space-y-4 sm:space-y-5">
                {/* Order header */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        {t('labTestOrderManagementPage.detailModal.orderNumber', 'Order Number')}
                      </p>
                      <p className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                        {detailedOrder.api?.order_number || detailedOrder.listOrder?.id}
                      </p>
                      {detailedOrder.api?.id && (
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                          {t('labTestOrderManagementPage.detailModal.dbId', 'DB ID: {{id}}', { id: detailedOrder.api.id })}
                        </p>
                      )}
                    </div>
                    <span className={`text-[10px] px-2 py-1 rounded-full font-bold uppercase border ${priorityClass(detailedOrder.api?.priority || detailedOrder.listOrder?.priority || 'Normal')}`}>
                      {getPriorityLabel(detailedOrder.api?.priority || detailedOrder.listOrder?.priority || 'Normal')}
                    </span>
                  </div>
                </div>

                {/* Patient & Doctor */}
                <div className="grid grid-cols-1 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mb-1">
                      <User size={11} /> {t('labTestOrderManagementPage.detailModal.patient', 'Patient')}
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.patientName}</p>
                    {detailedOrder.api?.patient_id && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {t('labTestOrderManagementPage.detailModal.patientId', 'ID: {{id}}', { id: detailedOrder.api.patient_id })}
                      </p>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mb-1">
                      <Stethoscope size={11} /> {t('labTestOrderManagementPage.detailModal.referredDoctor', 'Referring Doctor')}
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.doctorName}</p>
                    {detailedOrder.api?.doctor_id && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {t('labTestOrderManagementPage.detailModal.doctorId', 'ID: {{id}}', { id: detailedOrder.api.doctor_id })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Timeline */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                    <Clock size={11} /> {t('labTestOrderManagementPage.detailModal.timeline', 'Timeline')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {t('labTestOrderManagementPage.detailModal.orderedAt', 'Ordered At')}
                      </span>
                      <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">
                        {formatDateTime(detailedOrder.api?.ordered_at || detailedOrder.listOrder?.orderDate)}
                      </p>
                    </div>
                    {detailedOrder.api?.completed_at && (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {t('labTestOrderManagementPage.detailModal.completedAt', 'Completed At')}
                        </span>
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {formatDateTime(detailedOrder.api.completed_at)}
                        </p>
                      </div>
                    )}
                    {detailedOrder.api?.created_at && (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {t('labTestOrderManagementPage.detailModal.createdAt', 'Created At')}
                        </span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">
                          {formatDateTime(detailedOrder.api.created_at)}
                        </p>
                      </div>
                    )}
                    {detailedOrder.api?.appointment_id ? (
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {t('labTestOrderManagementPage.detailModal.appointment', 'Appointment')}
                        </span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-0.5">{detailedOrder.api.appointment_id}</p>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Lab Test Details from API */}
                {detailedOrder.api?.lab_test ? (
                  <div className="p-4 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900/40 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 flex items-center gap-1">
                      <FlaskConical size={11} /> {t('labTestOrderManagementPage.detailModal.testDetails', 'Lab Test Details')}
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.api.lab_test.test_name}</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.labTestId', 'Lab Test ID')}</span>
                        <p className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">
                          #{detailedOrder.api.lab_test_id ?? detailedOrder.api.lab_test.id}
                        </p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.code', 'Code')}</span>
                        <p className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.test_code}</p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.category', 'Category')}</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.category}</p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.sampleType', 'Sample Type')}</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.sample_type}</p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.price', 'Price')}</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">₹{detailedOrder.api.lab_test.price?.toLocaleString('en-IN')}</p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.turnaround', 'Turnaround')}</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">{detailedOrder.api.lab_test.turnaround_hours}h</p>
                      </div>
                      <div>
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.status', 'Status')}</span>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {detailedOrder.api.lab_test.is_active
                            ? t('labTestOrderManagementPage.detailModal.active', 'Active')
                            : t('labTestOrderManagementPage.detailModal.inactive', 'Inactive')}
                        </p>
                      </div>
                    </div>
                    {detailedOrder.api.lab_test.normal_range && (
                      <div className="text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.normalRange', 'Normal Range')}</span>
                        <p className="font-mono text-neutral-800 dark:text-neutral-200 mt-0.5 p-2 bg-white dark:bg-slate-900/80 rounded-lg border border-cyan-100 dark:border-cyan-900/40">{detailedOrder.api.lab_test.normal_range}</p>
                      </div>
                    )}
                    {detailedOrder.api.lab_test.description && (
                      <div className="text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">{t('labTestOrderManagementPage.detailModal.description', 'Description')}</span>
                        <p className="text-neutral-700 dark:text-neutral-300 mt-0.5 leading-relaxed">{detailedOrder.api.lab_test.description}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
                      {t('labTestOrderManagementPage.detailModal.test', 'Test')}
                    </p>
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">{detailedOrder.listOrder.testType}</p>
                  </div>
                )}

                {/* Clinical Notes */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {t('labTestOrderManagementPage.detailModal.clinicalNotes', 'Clinical Notes')}
                  </p>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                    {detailedOrder.api?.notes || detailedOrder.listOrder.notes || t('labTestOrderManagementPage.detailModal.noNotes', 'No notes provided.')}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-sm text-neutral-500 dark:text-neutral-400">
                {t('labTestOrderManagementPage.detailModal.unavailable', 'Order details unavailable.')}
              </div>
            )}
          </SheetBody>

          {detailedOrder && !loadingDetail && (
            <div className="flex justify-end gap-2 px-4 sm:px-6 py-3.5 sm:py-4 shrink-0 bg-neutral-50 dark:bg-slate-900/60 border-t border-neutral-200 dark:border-white/10">
              <Button variant="outline" size="sm" onClick={() => setShowDetailModal(false)} className="w-full sm:w-auto text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 border-neutral-200 dark:border-white/10 cursor-pointer">
                {t('labTestOrderManagementPage.detailModal.close', 'Close')}
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
      {/* Edit Order Modal */}
      <Sheet open={showEditModal} onOpenChange={setShowEditModal}>
        <SheetContent className="bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 sm:max-w-md w-full max-w-[100vw] p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Edit2 className="text-amber-500 dark:text-amber-400" size={16} />
              {t('labTestOrderManagementPage.editModal.title', 'Edit Order {{id}}', { id: selectedOrder?.id })}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white" />
          </SheetHeader>
          <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19]">
            <form onSubmit={handleEditSubmit} className="p-4 sm:p-5 space-y-4 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.editModal.priorityLabel', 'Priority Level')}
                </label>
                <select
                  className="w-full h-9 rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 px-3 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
                  value={editOrderData.priority}
                  onChange={(e) => setEditOrderData({ ...editOrderData, priority: e.target.value })}
                >
                  <option value="Normal" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{getPriorityLabel('Normal')}</option>
                  <option value="Urgent" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{getPriorityLabel('Urgent')}</option>
                  <option value="Critical" className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-white">{getPriorityLabel('Critical')}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.editModal.notesLabel', 'Prescription / Clinical Notes')}
                </label>
                <textarea
                  className="w-full min-h-[100px] rounded-lg bg-white dark:bg-slate-900/80 border border-neutral-200 dark:border-white/10 p-3 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
                  placeholder={t('labTestOrderManagementPage.editModal.notesPlaceholder', 'Update clinical notes...')}
                  value={editOrderData.notes}
                  onChange={(e) => setEditOrderData({ ...editOrderData, notes: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  {t('labTestOrderManagementPage.editModal.labTestIdLabel', 'Lab Test ID')}
                </label>
                <SearchableSelect
                  options={labTestEditOptions}
                  value={editOrderData.lab_test_id}
                  onChange={(val) => setEditOrderData({ ...editOrderData, lab_test_id: val })}
                  placeholder={t('labTestOrderManagementPage.editModal.labTestIdPlaceholder', 'Select lab test (ID)...')}
                  searchPlaceholder={t('labTestOrderManagementPage.editModal.labTestIdSearch', 'Search by test ID, name or code...')}
                />
              </div>

              <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2 pb-6">
                <Button variant="outline" type="button" onClick={() => setShowEditModal(false)} disabled={isUpdatingOrder} className="w-full sm:w-auto text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 shadow-sm cursor-pointer">
                  {t('labTestOrderManagementPage.editModal.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={isUpdatingOrder} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm cursor-pointer inline-flex items-center justify-center gap-1.5">
                  {isUpdatingOrder && <Loader2 size={14} className="animate-spin" />}
                  {isUpdatingOrder
                    ? t('labTestOrderManagementPage.editModal.saving', 'Saving...')
                    : t('labTestOrderManagementPage.editModal.save', 'Save Changes')}
                </Button>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}