import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, FlaskConical, Loader2, Edit2, Trash2, Plus, ClipboardList, Download, Ban, CheckCircle } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';
import { listLabTestsApi, getLabTestByIdApi, updateLabTestApi, deleteLabTestApi, createLabTestApi, hasApiAccessToken, listPatientsApi, listDoctorsApi, getDoctorByIdApi, searchDoctorsApi, listLabOrdersApi, createLabOrderApi, updateLabOrderApi, deleteLabOrderApi, deleteLabReportApi, downloadLabReportFileApi, listLabReportsApi, getLabReportByIdApi, listAppointmentsApi, getAppointmentByIdApi, getLabOrderByIdApi, listDepartmentsApi, clearApiCache, updateAppointmentApi, verifyLabReportDoctorApi } from '@/api/api';
import type { LabTest, Department } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { Pagination } from '@/components/ui/Pagination';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  isBrowserOffline,
  isNetworkFailureError,
  subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
  createTempLabOrderId,
  isTempLabOrderId,
  saveOfflinePatients,
  readOfflinePatients,
  saveOfflineDoctors,
  readOfflineDoctors,
  saveOfflineAppointments,
  readOfflineAppointments,
  saveOfflineLabOrders,
  replaceOfflineLabOrders,
  readOfflineLabOrders,
  deleteOfflineLabOrder,
  saveOfflineLabTests,
  replaceOfflineLabTests,
  readOfflineLabTests,
  saveOfflineDepartments,
  readOfflineDepartments,
  readScopeSyncQueue,
  enqueueOfflineMutation,
  drainOfflineSyncQueue,
  subscribeOfflineSyncResult,
  isOfflineVerifiedMode,
} from '@/offline';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


interface TestOrder {
  id: number;
  report_id?: number;
  order_id?: number;
  order_number: string;
  report_number?: string;
  report_path?: string;
  test_order_id?: number;
  patient_id: number;
  patient_name: string;
  doctor_id?: number | null;
  doctor_name?: string | null;
  lab_test_id: number;
  lab_test_name: string;
  appointment_id?: number | null;
  status: 'ordered' | 'collected' | 'completed' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  notes?: string | null;
  ordered_at: string;
  created_at: string;
  department_id?: number | null;
  technician_verified_by?: number | null;
  technician_verified_at?: string | null;
  technician_remarks?: string | null;
  doctor_verified_by?: number | null;
  doctor_verified_at?: string | null;
  doctor_remarks?: string | null;
  approved_by?: number | null;
  approved_at?: string | null;
  rawReport?: any;
  lab_test?: {
    test_code?: string;
    test_name?: string;
    category?: string;
    description?: string;
    price?: number;
    sample_type?: string;
    turnaround_hours?: number;
    normal_range?: string;
    is_active?: boolean;
    department_id?: number | null;
  } | null;
}

const formatPatientRecordName = (patient: any): string | null => {
  if (!patient || typeof patient !== 'object') return null;
  const combined = `${patient.first_name || patient.firstName || ''} ${patient.last_name || patient.lastName || ''}`.trim();
  return (
    combined ||
    patient.name ||
    patient.full_name ||
    patient.fullName ||
    patient.patient_name ||
    patient.patientName ||
    null
  );
};

const findPatientById = (patientId: string | number | null | undefined, patients: any[]): any | undefined => {
  if (patientId == null || patientId === '') return undefined;
  const idStr = String(patientId);
  const idNum = idStr.replace(/\D/g, '');
  return patients.find(
    (p: any) =>
      String(p.id) === idStr ||
      String(p.patient_id) === idStr ||
      String(p.patientId) === idStr ||
      (idNum !== '' && String(p.id).replace(/\D/g, '') === idNum)
  );
};

const resolveOrderPatientName = (
  order: any,
  patients: any[] = [],
  appointments: any[] = []
): string => {
  const patientId = order.patient_id ?? order.patientId ?? order.patient?.id ?? order.patient?.patient_id;

  const fromNestedPatient = formatPatientRecordName(order.patient);
  if (fromNestedPatient) return fromNestedPatient;

  const rawOrderName = order.patient_name ?? order.patientName;
  if (typeof rawOrderName === 'string' && rawOrderName.trim() && !/^patient\s*#\d+$/i.test(rawOrderName.trim())) {
    return rawOrderName.trim();
  }

  const matchedPatient = findPatientById(patientId, patients);
  const fromPatientList = formatPatientRecordName(matchedPatient);
  if (fromPatientList) return fromPatientList;

  const appointmentId = order.appointment_id ?? order.appointmentId;
  const matchedAppt = appointments.find(
    (a: any) =>
      (appointmentId != null && String(a.id) === String(appointmentId)) ||
      (patientId != null && String(a.patient_id || a.patientId || a.patient?.id) === String(patientId))
  );
  if (matchedAppt) {
    const apptName =
      (typeof matchedAppt.patient_name === 'string' && matchedAppt.patient_name.trim() ? matchedAppt.patient_name.trim() : null) ||
      (typeof matchedAppt.patientName === 'string' && matchedAppt.patientName.trim() ? matchedAppt.patientName.trim() : null) ||
      formatPatientRecordName(matchedAppt.patient);
    if (apptName) return apptName;
  }

  return patientId != null ? `Patient #${patientId}` : '—';
};

const isOfflineOrNetworkFailure = (err: unknown): boolean => {
  if (isBrowserOffline() || isNetworkFailureError(err)) return true;
  if (!err || typeof err !== 'object') return false;
  const e = err as {
    message?: unknown;
    detail?: unknown;
    response?: { data?: { detail?: unknown; message?: unknown } };
  };
  const msg = String(
    e.message || e.detail || e.response?.data?.detail || e.response?.data?.message || ''
  ).toLowerCase();
  return (
    msg.includes('you are currently offline') ||
    msg.includes('your session is still saved') ||
    msg.includes('cannot reach the backend server') ||
    msg.includes('backend api unreachable')
  );
};

export function LabReportsPage() {
  const { t } = useTranslation();
  const { theme, currentUser } = useApp();
  const [tests, setTests] = useState<any[]>([]);
  const [dropdownTests, setDropdownTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Sub-module tabs & orders states
  const [activeTab, setActiveTab] = useState<'templates' | 'orders'>('templates');
  const [orders, setOrders] = useState<TestOrder[]>([]);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [showVerifyDoctorModal, setShowVerifyDoctorModal] = useState(false);
  const [verifyingOrder, setVerifyingOrder] = useState<TestOrder | null>(null);
  const [doctorRemarks, setDoctorRemarks] = useState('');
  const [verifyingAction, setVerifyingAction] = useState(false);
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  const [loggedInDoctor, setLoggedInDoctor] = useState<any | null>(null);
  const [loadingDoctorProfile, setLoadingDoctorProfile] = useState(false);

  const [ordersPagination, setOrdersPagination] = useState({
    page: 1,
    size: 10,
    total: 0,
    pages: 1,
  });

  // Order actions states
  const [orderModalMode, setOrderModalMode] = useState<'create' | 'edit'>('create');
  const [editingOrder, setEditingOrder] = useState<TestOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<TestOrder | null>(null);
  const [showViewOrderModal, setShowViewOrderModal] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [deleteOrderConfirm, setDeleteOrderConfirm] = useState<TestOrder | null>(null);

  // Form states for Ordering
  const [orderPatientId, setOrderPatientId] = useState('');
  const [orderDoctorId, setOrderDoctorId] = useState('');
  const [orderLabTestId, setOrderLabTestId] = useState('');
  const [orderAppointmentId, setOrderAppointmentId] = useState('');
  const [orderPriority, setOrderPriority] = useState<TestOrder['priority']>('normal');
  const [orderStatus, setOrderStatus] = useState<TestOrder['status']>('ordered');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [testStatusFilter, setTestStatusFilter] = useState<string>('all');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});
  const [linkedEditAppointment, setLinkedEditAppointment] = useState<any | null>(null);

  const loggedInDoctorDept = useMemo(() => {
    return loggedInDoctor?.department || null;
  }, [loggedInDoctor]);

  const patientsListRef = useRef<any[]>(patientsList);
  patientsListRef.current = patientsList;

  const appointmentsListRef = useRef<any[]>(appointmentsList);
  appointmentsListRef.current = appointmentsList;

  const doctorsListRef = useRef<any[]>(doctorsList);
  doctorsListRef.current = doctorsList;

  const dropdownTestsRef = useRef<LabTest[]>(dropdownTests);
  dropdownTestsRef.current = dropdownTests;

  const testsRef = useRef<any[]>(tests);
  testsRef.current = tests;

  const getTranslatedStatusLabel = useCallback((st: string) => {
    const raw = (st || '').trim();
    const lower = raw.toLowerCase().replace(/[\s-]+/g, '_');
    switch (lower) {
      case 'ordered':
        return t('labReportsPage.statusOptions.ordered', 'Ordered');
      case 'pending':
        return t('labReportsPage.statusOptions.pending', 'Pending');
      case 'collected':
      case 'sample_collected':
        return 'Sample Collected';
      case 'in_progress':
      case 'inprogress':
      case 'processing':
        return 'In Progress';
      case 'completed':
        return t('labReportsPage.statusOptions.completed', 'Completed');
      case 'cancelled':
      case 'canceled':
        return t('labReportsPage.statusOptions.cancelled', 'Cancelled');
      case 'active':
        return t('labReportsPage.statusOptions.active', 'Active');
      case 'inactive':
        return t('labReportsPage.statusOptions.inactive', 'Inactive');
      default:
        return raw ? raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : raw;
    }
  }, [t]);

  const getTranslatedPriorityLabel = useCallback((pr: string) => {
    const lower = (pr || '').toLowerCase();
    switch (lower) {
      case 'low': return t('labReportsPage.priorityOptions.low');
      case 'normal': return t('labReportsPage.priorityOptions.normal');
      case 'high': return t('labReportsPage.priorityOptions.high');
      case 'urgent': return t('labReportsPage.priorityOptions.urgent');
      default: return pr;
    }
  }, [t]);

  const loggedInDoctorId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    if (loggedInDoctor?.id) return String(loggedInDoctor.id);
    const curEmail = (currentUser.email || '').toLowerCase().trim();
    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();

    const match = doctorsList.find(
      (d: any) => {
        const dEmail = (d.email || '').toLowerCase().trim();
        if (curEmail && dEmail && curEmail === dEmail) return true;

        const dUserId = String(d.user_id || d.userId || '');
        if (currentUser.id && dUserId && dUserId === String(currentUser.id)) return true;

        const dFullName = `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().replace(/^dr\.\s*/i, '').trim();
        if (curNameClean && dFullName && (dFullName === curNameClean || dFullName.includes(curNameClean) || curNameClean.includes(dFullName))) return true;

        const dNameClean = (d.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
        if (curNameClean && dNameClean && (dNameClean === curNameClean || dNameClean.includes(curNameClean) || curNameClean.includes(dNameClean))) return true;

        return false;
      }
    );

    if (match) return String(match.id);
    return (currentUser as any).doctor_id ? String((currentUser as any).doctor_id) : currentUser.id ? String(currentUser.id) : null;
  }, [currentUser, doctorsList, loggedInDoctor]);

  const loggedInDoctorIdRef = useRef<string | null>(loggedInDoctorId);
  loggedInDoctorIdRef.current = loggedInDoctorId;

  const isAppointmentForDoctor = useCallback((a: any) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const docId = String(a.doctor_id || a.doctorId || a.doctor?.id || a.doctor_info?.id || '');
    if (loggedInDoctorId && docId && docId === String(loggedInDoctorId)) return true;
    if (currentUser.id && docId === String(currentUser.id)) return true;
    if ((currentUser as any).doctor_id && docId === String((currentUser as any).doctor_id)) return true;

    const docUserId = String(a.doctor?.user_id || a.doctor_info?.user_id || a.doctor_user_id || '');
    if (currentUser.id && docUserId && docUserId === String(currentUser.id)) return true;

    const curEmail = (currentUser.email || '').toLowerCase().trim();
    if (curEmail && (a.doctor?.email || a.doctor_email) && String(a.doctor?.email || a.doctor_email).toLowerCase().trim() === curEmail) return true;

    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const apptDocName = String(a.doctor_name || a.doctorName || a.doctor?.name || a.doctor_info?.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    if (curNameClean && apptDocName && (apptDocName.includes(curNameClean) || curNameClean.includes(apptDocName))) return true;

    return false;
  }, [currentUser, loggedInDoctorId]);

  const isReportOrOrderForDoctor = useCallback((item: any) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const curDocId = loggedInDoctorIdRef.current || loggedInDoctorId;
    const docId = String(
      item.doctor_id ??
      item.doctorId ??
      item.referring_doctor_id ??
      item.referringDoctorId ??
      item.doctor?.id ??
      item.test_order?.doctor_id ??
      item.test_order?.referring_doctor_id ??
      ''
    ).trim();

    // 1. Direct doctor ID match
    if (curDocId && docId && docId === String(curDocId)) return true;
    if (currentUser.id && docId && docId === String(currentUser.id)) return true;
    if ((currentUser as any).doctor_id && docId && docId === String((currentUser as any).doctor_id)) return true;

    // 2. Doctor Name match
    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const itemDocName = String(
      item.doctor_name ||
      item.doctorName ||
      item.doctor?.name ||
      item.test_order?.doctor_name ||
      item.test_order?.doctorName ||
      ''
    ).toLowerCase().replace(/^dr\.\s*/i, '').trim();

    if (curNameClean && itemDocName && (itemDocName.includes(curNameClean) || curNameClean.includes(itemDocName))) {
      return true;
    }

    // 3. Appointment doctor match
    const apptId = String(
      item.appointment_id ||
      item.appointmentId ||
      item.test_order?.appointment_id ||
      item.test_order?.appointmentId ||
      ''
    ).trim();
    const curAppts = appointmentsListRef.current.length > 0 ? appointmentsListRef.current : appointmentsList;
    if (apptId) {
      const matchedAppt = curAppts.find((a: any) => String(a.id) === apptId);
      if (matchedAppt && isAppointmentForDoctor(matchedAppt)) {
        return true;
      }
    }

    // 4. Patient appointments with this doctor
    const patientId = String(
      item.patient_id ||
      item.patientId ||
      item.patient?.id ||
      item.test_order?.patient_id ||
      item.test_order?.patientId ||
      ''
    ).trim();
    if (patientId) {
      const hasApptWithDoctor = curAppts.some((a: any) => {
        const aPatId = String(a.patient_id || a.patientId || a.patient?.id || '').trim();
        return aPatId === patientId && isAppointmentForDoctor(a);
      });
      if (hasApptWithDoctor) return true;
    }

    return false;
  }, [currentUser, loggedInDoctorId, isAppointmentForDoctor, appointmentsList]);

  const [patientAppointmentsList, setPatientAppointmentsList] = useState<any[]>([]);

  useEffect(() => {
    if (!orderPatientId) {
      setPatientAppointmentsList([]);
      return;
    }

    const fetchPatientAppointments = async () => {
      if (isBrowserOffline()) {
        const cached = await readOfflineAppointments();
        setPatientAppointmentsList(
          cached.filter((a: any) => String(a.patient_id || a.patientId || '') === String(orderPatientId))
        );
        return;
      }
      try {
        clearApiCache('/appointments');
        const params: any = { patient_id: Number(orderPatientId), page: 1, size: 1000 };
        const res = await listAppointmentsApi(params);
        if (res?.success && res?.data) {
          const data = res.data as any;
          const items = Array.isArray(data) ? data : (data.items || data.data || []);
          setPatientAppointmentsList(items);
          if (items.length > 0) void saveOfflineAppointments(items);
        }
      } catch (err) {
        if (isOfflineOrNetworkFailure(err)) {
          const cached = await readOfflineAppointments();
          setPatientAppointmentsList(
            cached.filter((a: any) => String(a.patient_id || a.patientId || '') === String(orderPatientId))
          );
        } else {
          console.error('Failed to fetch patient appointments for order:', err);
        }
      }
    };

    fetchPatientAppointments();
  }, [orderPatientId, currentUser, loggedInDoctorId]);

  const loadLinkedEditAppointment = useCallback(async (apptId: string | number, patientId?: string | number) => {
    if (!apptId) {
      setLinkedEditAppointment(null);
      return;
    }

    const apptIdStr = String(apptId);
    const existing =
      appointmentsList.find((a) => String(a.id) === apptIdStr) ||
      patientAppointmentsList.find((a) => String(a.id) === apptIdStr);

    if (existing) {
      setLinkedEditAppointment(existing);
      return;
    }

    if (!hasApiAccessToken() || isBrowserOffline()) {
      setLinkedEditAppointment(null);
      return;
    }

    try {
      const res = await getAppointmentByIdApi(apptId);
      if (res?.success && res?.data) {
        const appt = res.data as any;
        setLinkedEditAppointment({
          ...appt,
          patient_id: appt.patient_id || appt.patientId || patientId,
        });
      } else {
        setLinkedEditAppointment(null);
      }
    } catch (err) {
      console.error('Failed to load linked appointment for edit:', err);
      setLinkedEditAppointment(null);
    }
  }, [appointmentsList, patientAppointmentsList]);

  const filteredPatientsList = useMemo(() => {
    if (currentUser?.role !== 'doctor') {
      return patientsList;
    }

    const doctorCompletedPatientIds = new Set<string>();
    const doctorCompletedPatientNames = new Set<string>();
    const dynamicPatientsFromAppts: any[] = [];

    const combinedAppts = patientAppointmentsList.length > 0
      ? [...appointmentsList, ...patientAppointmentsList]
      : appointmentsList;

    combinedAppts.forEach((a: any) => {
      if (!isAppointmentForDoctor(a)) return;

      const frontendAppt = mapApiAppointmentToFrontend(a);
      const st = String(
        frontendAppt.status ||
        a.appointment_status ||
        a.status ||
        a.visit_status ||
        a.visitStatus ||
        a.queue_status ||
        a.queueStatus ||
        a.queue?.status ||
        a.queue?.queue_status ||
        ''
      ).trim().toLowerCase();
      const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

      const isCompleted =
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
        Boolean(a.is_completed || a.isCompleted || a.completed) ||
        notes.includes('completed') ||
        notes.includes('checked-out') ||
        notes.includes('checked out') ||
        notes.includes('checked_out') ||
        notes.includes('visit_status:completed');

      if (!isCompleted) return;

      const patId = String(a.patient_id || a.patientId || a.patient?.id || '');
      if (patId) {
        doctorCompletedPatientIds.add(patId);
      }

      const patName = String(
        a.patient_name ||
        a.patientName ||
        (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
        ''
      ).toLowerCase().replace(/^patient\s*#/i, '').trim();

      if (patName) {
        doctorCompletedPatientNames.add(patName);
      }

      if (patId && !dynamicPatientsFromAppts.some((p: any) => String(p.id) === patId)) {
        const rawPatName =
          a.patient_name ||
          a.patientName ||
          (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
          `Patient #${patId}`;
        const parts = rawPatName.split(' ');
        dynamicPatientsFromAppts.push({
          id: patId,
          first_name: parts[0] || rawPatName,
          last_name: parts.slice(1).join(' ') || '',
          name: rawPatName,
        });
      }
    });

    const matchedFromMain = patientsList.filter((p: any) => {
      const pId = String(p.id);

      if (orderPatientId && String(orderPatientId) === pId) {
        return true;
      }

      if (doctorCompletedPatientIds.has(pId)) {
        return true;
      }

      const pFullName = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().trim();
      const pName = (p.name || '').toLowerCase().trim();

      if (pFullName && doctorCompletedPatientNames.has(pFullName)) {
        return true;
      }
      if (pName && doctorCompletedPatientNames.has(pName)) {
        return true;
      }

      for (const name of doctorCompletedPatientNames) {
        if (pFullName && (pFullName.includes(name) || name.includes(pFullName))) return true;
        if (pName && (pName.includes(name) || name.includes(pName))) return true;
      }

      return false;
    });

    const existingIds = new Set(matchedFromMain.map((p: any) => String(p.id)));
    const extraPatients = dynamicPatientsFromAppts.filter((p: any) => !existingIds.has(String(p.id)));

    return [...matchedFromMain, ...extraPatients];
  }, [currentUser, isAppointmentForDoctor, patientsList, appointmentsList, patientAppointmentsList, orderPatientId]);

  const patientSelectOptions = useMemo(() => {
    return filteredPatientsList.map((p: any) => {
      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${p.id}`;
      return {
        value: String(p.id),
        label: name,
      };
    });
  }, [filteredPatientsList]);

  const filteredOrderAppointments = useMemo(() => {
    if (!orderPatientId) return [];

    const combinedBase = patientAppointmentsList.length > 0
      ? [...patientAppointmentsList, ...appointmentsList]
      : appointmentsList;
    const combined = linkedEditAppointment
      ? [linkedEditAppointment, ...combinedBase]
      : combinedBase;

    const seenIds = new Set<string>();
    const uniqueAppts: any[] = [];
    combined.forEach((a: any) => {
      const idStr = String(a.id);
      if (!seenIds.has(idStr)) {
        seenIds.add(idStr);
        uniqueAppts.push(a);
      }
    });

    return uniqueAppts.filter((a: any) => {
      if (orderAppointmentId && String(a.id) === String(orderAppointmentId)) {
        return true;
      }

      const patId = String(a.patient_id || a.patientId || a.patient?.id || '');
      const selPatId = String(orderPatientId);

      const patName = String(
        a.patient_name ||
        a.patientName ||
        (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
        ''
      ).toLowerCase();

      const selectedPatObj = patientsList.find((p: any) => String(p.id) === selPatId);
      const selectedPatName = selectedPatObj
        ? `${selectedPatObj.first_name || ''} ${selectedPatObj.last_name || ''}`.trim().toLowerCase() || (selectedPatObj.name || '').toLowerCase()
        : '';

      const isPatientMatch =
        (patId && patId === selPatId) ||
        (selectedPatName && patName && (patName.includes(selectedPatName) || selectedPatName.includes(patName)));

      if (!isPatientMatch) return false;

      if (currentUser?.role === 'doctor' && loggedInDoctorId) {
        if (!isAppointmentForDoctor(a)) return false;
      }

      const frontendAppt = mapApiAppointmentToFrontend(a);
      const st = String(
        frontendAppt.status ||
        a.appointment_status ||
        a.status ||
        a.visit_status ||
        a.visitStatus ||
        a.queue_status ||
        a.queueStatus ||
        a.queue?.status ||
        a.queue?.queue_status ||
        ''
      ).trim().toLowerCase();
      const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

      const isCompleted =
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
        Boolean(a.is_completed || a.isCompleted || a.completed) ||
        notes.includes('completed') ||
        notes.includes('checked-out') ||
        notes.includes('checked out') ||
        notes.includes('checked_out') ||
        notes.includes('visit_status:completed');

      return isCompleted;
    });
  }, [orderPatientId, orderAppointmentId, patientAppointmentsList, appointmentsList, patientsList, currentUser, loggedInDoctorId, isAppointmentForDoctor, linkedEditAppointment]);

  const extractPaginatedItems = (res: any): any[] => {
    const d = res?.data ?? res;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.items)) return d.items;
    if (Array.isArray(d?.data?.items)) return d.data.items;
    if (Array.isArray(d?.data)) return d.data;
    if (Array.isArray(d?.patients)) return d.patients;
    if (Array.isArray(d?.appointments)) return d.appointments;
    return [];
  };

  const fetchAllPaginated = async (
    fetcher: (params: Record<string, any>) => Promise<any>,
    baseParams: Record<string, any> = {},
    pageSize = 200
  ): Promise<any[]> => {
    const firstRes: any = await fetcher({ ...baseParams, page: 1, size: pageSize });
    const rawData = firstRes?.data ?? firstRes;
    const firstPageItems = extractPaginatedItems(firstRes);

    const totalPages = Number(
      rawData?.pages ??
      rawData?.total_pages ??
      rawData?.totalPages ??
      firstRes?.pages ??
      firstRes?.total_pages ??
      1
    );
    const totalCount = Number(
      rawData?.total ??
      rawData?.total_items ??
      rawData?.total_count ??
      firstRes?.total ??
      firstPageItems.length
    );

    if (totalPages <= 1 && totalCount <= firstPageItems.length) {
      return firstPageItems;
    }

    const pagesToFetch =
      totalPages > 1
        ? totalPages
        : firstPageItems.length > 0 && totalCount > firstPageItems.length
          ? Math.ceil(totalCount / firstPageItems.length)
          : 1;

    if (pagesToFetch <= 1) {
      return firstPageItems;
    }

    const pagePromises: Promise<any[]>[] = [];
    for (let p = 2; p <= Math.min(pagesToFetch, 50); p++) {
      pagePromises.push(
        fetcher({ ...baseParams, page: p, size: pageSize })
          .then((res: any) => extractPaginatedItems(res))
          .catch(() => [])
      );
    }

    const restPages = await Promise.all(pagePromises);
    const allItems = [...firstPageItems];
    const seenIds = new Set(firstPageItems.map((item: any) => String(item?.id ?? '')));

    for (const chunk of restPages) {
      for (const item of chunk) {
        const key = String(item?.id ?? '');
        if (!key || !seenIds.has(key)) {
          if (key) seenIds.add(key);
          allItems.push(item);
        }
      }
    }

    return allItems;
  };

  const loadOrderDropdownData = useCallback(async () => {
    setLoadingLists(true);
    try {
      if (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken()) {
        const [cachedPatients, cachedDoctors, cachedAppts, cachedTests] = await Promise.all([
          readOfflinePatients(),
          readOfflineDoctors(),
          readOfflineAppointments(),
          readOfflineLabTests(),
        ]);
        setPatientsList(cachedPatients);
        setDoctorsList(cachedDoctors);
        setAppointmentsList(cachedAppts);
        setDropdownTests(cachedTests as LabTest[]);
        return;
      }

      clearApiCache('/appointments');
      clearApiCache('/patients');
      const appointmentParams: any = {};

      const docId = loggedInDoctorIdRef.current || loggedInDoctorId;
      if (currentUser?.role === 'doctor' && docId) {
        appointmentParams.doctor_id = Number(docId);
      }

      const [patientsRes, doctorsRes, appointmentsRes, testsRes] = await Promise.allSettled([
        fetchAllPaginated(listPatientsApi, {}, 200),
        listDoctorsApi({ page: 1, size: 1000 }),
        fetchAllPaginated(listAppointmentsApi, appointmentParams, 200),
        listLabTestsApi({ page: 1, size: 1000 })
      ]);

      if (patientsRes.status === 'fulfilled') {
        const items = patientsRes.value;
        setPatientsList(items);
        if (items.length > 0) void saveOfflinePatients(items);
      } else {
        setPatientsList(await readOfflinePatients());
      }

      if (doctorsRes.status === 'fulfilled' && doctorsRes.value?.success) {
        const dData = doctorsRes.value.data as any;
        const items = Array.isArray(dData) ? dData : (dData?.items || dData?.data || []);
        setDoctorsList(items);
        if (items.length > 0) void saveOfflineDoctors(items);
      } else {
        setDoctorsList(await readOfflineDoctors());
      }

      let apptItems: any[] = [];
      if (appointmentsRes.status === 'fulfilled') {
        apptItems = appointmentsRes.value;
      }

      // Merge all appointments to ensure completed appointments are available if filtered by doctor_id
      if (appointmentParams.doctor_id) {
        try {
          const fallbackItems = await fetchAllPaginated(listAppointmentsApi, {}, 200);
          const existingIds = new Set(apptItems.map((a: any) => String(a.id)));
          fallbackItems.forEach((item: any) => {
            if (!existingIds.has(String(item.id))) {
              apptItems.push(item);
            }
          });
        } catch (e) {
          // ignore fallback error
        }
      }
      if (apptItems.length > 0) {
        setAppointmentsList(apptItems);
        void saveOfflineAppointments(apptItems);
      } else if (appointmentsRes.status === 'rejected') {
        setAppointmentsList(await readOfflineAppointments());
      } else {
        setAppointmentsList(apptItems);
      }

      if (testsRes.status === 'fulfilled' && testsRes.value?.success) {
        const tData = testsRes.value.data as any;
        const items = Array.isArray(tData) ? tData : (tData?.items || tData?.data || []);
        setDropdownTests(items);
        if (items.length > 0) void replaceOfflineLabTests(items);
      } else {
        setDropdownTests((await readOfflineLabTests()) as LabTest[]);
      }
    } catch (err) {
      console.error('Failed to load patient/doctor/appointment options:', err);
    } finally {
      setLoadingLists(false);
    }
  }, [currentUser]);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [downloadingOrderId, setDownloadingOrderId] = useState<number | null>(null);

  // Modals
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);


  const fetchDepartments = useCallback(async () => {
    if (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken()) {
      const cached = await readOfflineDepartments();
      setDepartments(cached as Department[]);
      return;
    }
    setLoadingDepartments(true);
    try {
      const res = await listDepartmentsApi({ page: 1, size: 100 });
      if (res?.success && res?.data?.items) {
        setDepartments(res.data.items);
        void saveOfflineDepartments(res.data.items as unknown as Record<string, unknown>[]);
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err)) {
        const cached = await readOfflineDepartments();
        setDepartments(cached as Department[]);
      } else {
        console.error('Failed to load departments:', err);
      }
    } finally {
      setLoadingDepartments(false);
    }
  }, []);

  const fetchLabOrders = useCallback(async () => {
    setLoadingLists(true);
    try {
      const docId = loggedInDoctorIdRef.current || loggedInDoctorId;
      const params: any = {
        page: ordersPagination.page,
        size: ordersPagination.size,
      };
      if (currentUser?.role === 'doctor' && docId) {
        params.doctor_id = Number(docId);
      }
      if (orderStatusFilter && orderStatusFilter !== 'all') {
        params.status = orderStatusFilter;
      }
      const res = await listLabReportsApi(params);
      if (res?.success && res?.data) {
        let rawItems = res.data.items || (Array.isArray(res.data) ? res.data : [res.data]);
        if (params.status) {
          const filterNorm = String(params.status).toLowerCase().replace(/[\s-]+/g, '_');
          rawItems = rawItems.filter((item: any) => {
            const raw = String(item.status || item.order_status || '').toLowerCase().replace(/[\s-]+/g, '_');
            if (filterNorm === 'in_progress') {
              return raw === 'in_progress' || raw === 'inprogress' || raw === 'processing';
            }
            return raw === filterNorm;
          });
        }
        const curPatients = patientsListRef.current.length > 0 ? patientsListRef.current : patientsList;
        const curDoctors = doctorsListRef.current.length > 0 ? doctorsListRef.current : doctorsList;
        const curDropdownTests = dropdownTestsRef.current.length > 0 ? dropdownTestsRef.current : dropdownTests;
        const curTests = testsRef.current.length > 0 ? testsRef.current : tests;

        const mappedOrders: any[] = rawItems.map((report: any) => {
          const order = report.test_order || report;
          const testOrderId = report.test_order_id || order.test_order_id || order.id;
          const matchedTestOrder = curTests.find(
            (t: any) => String(t.order_id || t.id || t.test_order_id) === String(testOrderId)
          );

          const patientId = order.patient_id ?? report.patient_id ?? report.patient?.id ?? matchedTestOrder?.patient_id;
          const matchedPatient = curPatients.find((p: any) => String(p.id) === String(patientId));
          const resolvedPatientName =
            order.patient_name ||
            (order.patient ? `${order.patient.first_name || ''} ${order.patient.last_name || ''}`.trim() || order.patient.name : null) ||
            (report.patient ? `${report.patient.first_name || ''} ${report.patient.last_name || ''}`.trim() || report.patient.name : null) ||
            report.patient_name ||
            matchedTestOrder?.patient_name ||
            (matchedPatient ? `${matchedPatient.first_name || ''} ${matchedPatient.last_name || ''}`.trim() || matchedPatient.name : null) ||
            (patientId ? `Patient #${patientId}` : '—');

          const doctorId = order.doctor_id ?? report.doctor_id ?? report.approved_by ?? matchedTestOrder?.doctor_id;
          const matchedDoctor = curDoctors.find((d: any) => String(d.id) === String(doctorId));
          const resolvedDoctorName =
            order.doctor_name ||
            (order.doctor ? `Dr. ${order.doctor.first_name || ''} ${order.doctor.last_name || ''}`.trim() : null) ||
            (report.doctor ? `Dr. ${report.doctor.first_name || ''} ${report.doctor.last_name || ''}`.trim() : null) ||
            report.doctor_name ||
            matchedTestOrder?.doctor_name ||
            (matchedDoctor ? `Dr. ${matchedDoctor.first_name || ''} ${matchedDoctor.last_name || ''}`.trim() || matchedDoctor.name : null) ||
            (doctorId ? `Doctor #${doctorId}` : '—');

          const labTestId = order.lab_test_id ?? report.lab_test_id ?? matchedTestOrder?.lab_test_id;
          const matchedLabTest = curDropdownTests.find((t: any) => String(t.id) === String(labTestId));
          const resolvedLabTestName =
            order.lab_test?.test_name ||
            order.lab_test_name ||
            report.lab_test_name ||
            matchedTestOrder?.lab_test_name ||
            matchedTestOrder?.test_name ||
            matchedLabTest?.test_name ||
            (report.summary && report.summary !== 'string' ? report.summary : null) ||
            (labTestId ? `Lab Report #${labTestId}` : (report.report_number || `Report #${report.id}`));

          return {
            id: report.id,
            report_id: report.id,
            order_id: order.id || report.id,
            order_number: report.report_number || order.order_number || `RPT-${report.id}`,
            patient_id: patientId,
            patient_name: resolvedPatientName,
            doctor_id: doctorId,
            doctor_name: resolvedDoctorName,
            lab_test_id: labTestId,
            lab_test_name: resolvedLabTestName,
            appointment_id: order.appointment_id ?? report.appointment_id ?? matchedTestOrder?.appointment_id,
            status: report.status || order.status || 'approved',
            priority: order.priority || report.priority || matchedTestOrder?.priority || 'normal',
            notes: report.remarks || report.summary || order.notes,
            ordered_at: report.created_at || report.generated_at || order.ordered_at || order.created_at,
            created_at: report.created_at || report.generated_at,
            report_number: report.report_number,
            report_path: report.report_path,
            test_order_id: testOrderId,
            approved_by: report.approved_by,
            approved_at: report.approved_at,
            generated_at: report.generated_at,
            summary: report.summary,
            remarks: report.remarks,
            technician_verified_by: report.technician_verified_by,
            technician_verified_at: report.technician_verified_at,
            technician_remarks: report.technician_remarks,
            doctor_verified_by: report.doctor_verified_by,
            doctor_verified_at: report.doctor_verified_at,
            doctor_remarks: report.doctor_remarks,
            rawReport: report,
          };
        });

        const filteredOrders = currentUser?.role === 'doctor'
          ? mappedOrders.filter((ord: any) => isReportOrOrderForDoctor(ord))
          : mappedOrders;

        setOrders(filteredOrders);
        const totalCount = currentUser?.role === 'doctor' ? filteredOrders.length : (res.data.total ?? mappedOrders.length);
        const pageSize = res.data.size || ordersPagination.size || 10;
        const calculatedPages = Math.ceil(totalCount / pageSize) || 1;
        setOrdersPagination({
          page: res.data.page || ordersPagination.page,
          size: pageSize,
          total: totalCount,
          pages: calculatedPages,
        });
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.error('Failed to load lab reports:', err);
      setOrders([]);
    } finally {
      setLoadingLists(false);
    }
  }, [ordersPagination.page, ordersPagination.size, orderStatusFilter, loggedInDoctorId, currentUser, isReportOrOrderForDoctor]);

  useEffect(() => {
    const fetchDoctorProfile = async () => {
      if (!currentUser || currentUser.role !== 'doctor') return;
      const matchFromList = (list: any[]) =>
        list.find(
          (d: any) =>
            (d.email || '').toLowerCase() === (currentUser.email || '').toLowerCase() ||
            `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase() === (currentUser.name || '').toLowerCase() ||
            (d.name || '').toLowerCase() === (currentUser.name || '').toLowerCase()
        );

      if (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken()) {
        const cachedDocs = await readOfflineDoctors();
        const match = matchFromList(cachedDocs);
        if (match) setLoggedInDoctor(match);
        return;
      }

      setLoadingDoctorProfile(true);
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        if (res?.success && res?.data?.items) {
          void saveOfflineDoctors(res.data.items as unknown as Record<string, unknown>[]);
          const match = matchFromList(res.data.items);
          if (match) {
            const detailRes = await getDoctorByIdApi(match.id);
            if (detailRes?.success && detailRes?.data) {
              setLoggedInDoctor(detailRes.data);
            } else {
              setLoggedInDoctor(match);
            }
          }
        }
      } catch (err) {
        if (isOfflineOrNetworkFailure(err)) {
          const cachedDocs = await readOfflineDoctors();
          const match = matchFromList(cachedDocs);
          if (match) setLoggedInDoctor(match);
        } else {
          console.error('Failed to load logged-in doctor profile:', err);
        }
      } finally {
        setLoadingDoctorProfile(false);
      }
    };

    fetchDoctorProfile();
  }, [currentUser]);

  useEffect(() => {
    loadOrderDropdownData();
    fetchDepartments();
  }, [loadOrderDropdownData, fetchDepartments]);

  useEffect(() => {
    if (activeTab === 'orders') {
      fetchLabOrders();
    }
  }, [activeTab, fetchLabOrders, orderStatusFilter]);



  // Auto-select logged-in doctor for Order Lab Report modal
  useEffect(() => {
    if (currentUser?.role === 'doctor' && loggedInDoctor && showOrderModal && orderModalMode === 'create') {
      setOrderDoctorId(String(loggedInDoctor.id));
    }
  }, [currentUser, loggedInDoctor, showOrderModal, orderModalMode]);

  const handleOpenVerifyDoctorModal = useCallback((order: TestOrder) => {
    setVerifyingOrder(order);
    setDoctorRemarks('');
    setShowVerifyDoctorModal(true);
  }, []);

  const handleConfirmVerifyDoctor = useCallback(async () => {
    if (!verifyingOrder) return;
    const reportId = Number(verifyingOrder.report_id || verifyingOrder.id);
    setVerifyingAction(true);
    try {
      const payload = {
        doctor_remarks: doctorRemarks.trim() || 'Verified and approved by doctor',
        approved: true,
      };
      const res = await verifyLabReportDoctorApi(reportId, payload);
      if (res?.success) {
        showToast(res.message || t('labReportsPage.verifySuccess', 'Lab report verified successfully.'), 'success');
        setShowVerifyDoctorModal(false);
        setVerifyingOrder(null);
        await fetchLabOrders();
      } else {
        showToast(res?.message || t('labReportsPage.verifyFailed', 'Failed to verify lab report.'), 'error');
      }
    } catch (err: any) {
      showApiError(err, 'Failed to verify lab report.');
    } finally {
      setVerifyingAction(false);
    }
  }, [verifyingOrder, doctorRemarks, showToast, t, fetchLabOrders]);

  const handleOpenOrderModal = () => {
    clearApiCache('/appointments');
    setOrderModalMode('create');
    setEditingOrder(null);
    setOrderPatientId('');
    setOrderDoctorId((currentUser?.role === 'doctor' && loggedInDoctor) ? String(loggedInDoctor.id) : '');
    setOrderLabTestId('');
    setOrderAppointmentId('');
    setOrderPriority('normal');
    setOrderNotes('');
    setOrderErrors({});
    setShowOrderModal(true);
    loadOrderDropdownData();
  };

  const handleEditOrder = (order: TestOrder) => {
    setOrderModalMode('edit');
    setEditingOrder(order);
    setOrderPatientId(String(order.patient_id));
    setOrderDoctorId(order.doctor_id ? String(order.doctor_id) : '');
    setOrderLabTestId(String(order.lab_test_id));
    setOrderAppointmentId(order.appointment_id ? String(order.appointment_id) : '');
    setOrderPriority(order.priority);
    setOrderNotes(order.notes || '');
    setOrderErrors({});
    setShowOrderModal(true);
  };

  const handleViewOrder = async (order: TestOrder) => {
    setSelectedOrder(order);
    setShowViewOrderModal(true);
    setLoadingOrder(true);
    try {
      if (hasApiAccessToken()) {
        const orderIdToFetch = (order as any).test_order_id || (order as any).order_id || order.id;
        const res = await getLabOrderByIdApi(orderIdToFetch);
        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);

          const freshOrder: TestOrder = {
            id: item.id,
            order_number: item.order_number || `ORD-${item.id}`,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at,
            department_id: item.department_id,
            lab_test: item.lab_test ? {
              test_code: item.lab_test.test_code,
              test_name: item.lab_test.test_name,
              category: item.lab_test.category,
              description: item.lab_test.description,
              price: item.lab_test.price,
              sample_type: item.lab_test.sample_type,
              turnaround_hours: item.lab_test.turnaround_hours,
              normal_range: item.lab_test.normal_range,
              is_active: item.lab_test.is_active,
              department_id: item.lab_test.department_id
            } : null
          };
          setSelectedOrder(freshOrder);
        }
      }
    } catch (err) {
      console.error('Failed to load lab order details from API:', err);
    } finally {
      setLoadingOrder(false);
    }
  };

  const handleDeleteOrderClick = (order: TestOrder) => {
    setDeleteOrderConfirm(order);
  };

  const executeConfirmedDeleteOrder = async () => {
    if (!deleteOrderConfirm) return;
    try {
      const reportIdToDelete = deleteOrderConfirm.id;
      const res = await deleteLabReportApi(reportIdToDelete);
      if (res?.success) {
        showToast(res.message || `Lab report deleted successfully`, 'success');
        fetchLabOrders();
      } else {
        showToast(res?.message || 'Failed to delete lab report', 'error');
      }
    } catch (err) {
      showApiError(err, 'Failed to delete lab report');
    } finally {
      setDeleteOrderConfirm(null);
    }
  };

  const handleDownloadReport = async (order: TestOrder) => {
    if (isBrowserOffline()) {
      showToast('Lab report download requires an internet connection.', 'error');
      return;
    }
    const reportId = (order as any).report_id ?? order.id;
    if (!reportId) {
      showToast('Report ID is missing. Unable to download.', 'error');
      return;
    }

    setDownloadingOrderId(order.id);
    try {
      if (!hasApiAccessToken()) {
        showToast('Authentication required to download reports.', 'error');
        return;
      }

      const { blob, filename } = await downloadLabReportFileApi(reportId);

      if (blob.type?.includes('application/json')) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text);
          showApiError(parsed, 'Failed to download lab report.');
          return;
        } catch {
          // Treat as a downloadable file if it is not a JSON error payload.
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      if (filename) {
        a.download = filename;
      } else {
        const fallbackName = (order as any).report_number || order.order_number;
        if (fallbackName) {
          a.download = String(fallbackName);
        }
      }
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showToast(`Report downloaded successfully for ${order.order_number}`, 'success');
    } catch (err) {
      console.error('Failed to download lab report:', err);
      showApiError(err, 'Failed to download lab report.');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, string> = {};
    if (!orderPatientId) errors.patient = 'Patient is required';
    if (!orderLabTestId) errors.labTest = 'Lab report is required';
    if (!orderDoctorId) errors.doctor = 'Referring doctor is required';
    if (!orderAppointmentId) errors.appointment = 'Appointment is required';

    if (Object.keys(errors).length > 0) {
      setOrderErrors(errors);
      return;
    }

    setSubmittingOrder(true);
    try {
      if (orderModalMode === 'edit' && editingOrder) {
        const payload: any = {
          patient_id: Number(orderPatientId),
          lab_test_id: Number(orderLabTestId),
          priority: orderPriority,
        };
        if (orderDoctorId) payload.doctor_id = Number(orderDoctorId);
        else payload.doctor_id = null;
        if (orderAppointmentId) payload.appointment_id = Number(orderAppointmentId);
        else payload.appointment_id = null;
        if (orderNotes.trim()) payload.notes = orderNotes.trim();

        const res = await updateLabOrderApi(editingOrder.id, payload);
        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);
          const updatedOrder: TestOrder = {
            ...editingOrder,
            order_number: item.order_number || editingOrder.order_number,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at,
            department_id: item.department_id,
            lab_test: item.lab_test ? {
              test_code: item.lab_test.test_code,
              test_name: item.lab_test.test_name,
              category: item.lab_test.category,
              description: item.lab_test.description,
              price: item.lab_test.price,
              sample_type: item.lab_test.sample_type,
              turnaround_hours: item.lab_test.turnaround_hours,
              normal_range: item.lab_test.normal_range,
              is_active: item.lab_test.is_active,
              department_id: item.lab_test.department_id,
            } : null,
          };
          setOrders(prev => prev.map(o => o.id === editingOrder.id ? updatedOrder : o));
          setShowOrderModal(false);
          showToast(res.message || 'Lab report order updated successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to update lab report order', 'error');
        }
      } else {
        const payload: any = {
          patient_id: Number(orderPatientId),
          lab_test_id: Number(orderLabTestId),
          priority: orderPriority,
        };

        if (orderDoctorId) {
          payload.doctor_id = Number(orderDoctorId);
        }
        if (orderAppointmentId) {
          payload.appointment_id = Number(orderAppointmentId);
        }
        if (orderNotes.trim()) {
          payload.notes = orderNotes.trim();
        }

        let res: any = null;
        try {
          res = await createLabOrderApi(payload);
        } catch (initialErr: any) {
          const errMsg = String(
            initialErr?.response?.data?.detail ||
            initialErr?.response?.data?.message ||
            initialErr?.message ||
            ''
          ).toLowerCase();

          if (errMsg.includes('completed') && orderAppointmentId) {
            try {
              await updateAppointmentApi(Number(orderAppointmentId), { appointment_status: 'completed' });
              res = await createLabOrderApi(payload);
            } catch (retryErr) {
              throw initialErr;
            }
          } else {
            throw initialErr;
          }
        }

        if (res?.success && res?.data) {
          const item = res.data as any;
          const pat = patientsList.find(p => p.id === item.patient_id);
          const doc = doctorsList.find(d => d.id === item.doctor_id);
          const newOrder: TestOrder = {
            id: item.id,
            order_number: item.order_number || `ORD-${item.id}`,
            patient_id: item.patient_id,
            patient_name: pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : item.patient_name || `Patient #${item.patient_id}`,
            doctor_id: item.doctor_id,
            doctor_name: item.doctor_id ? (doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : item.doctor_name || `Doctor #${item.doctor_id}`) : null,
            lab_test_id: item.lab_test_id,
            lab_test_name: item.lab_test?.test_name || `Lab Report #${item.lab_test_id}`,
            appointment_id: item.appointment_id,
            status: item.status as any,
            priority: item.priority as any,
            notes: item.notes,
            ordered_at: item.ordered_at || item.created_at,
            created_at: item.created_at
          };
          setOrders(prev => [newOrder, ...prev]);
          setShowOrderModal(false);
          showToast(res.message || 'Lab report ordered successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to order lab report', 'error');
        }
      }
    } catch (err) {
      console.error('Failed to order lab test:', err);
      showApiError(err);
    } finally {
      setSubmittingOrder(false);
    }
  };



  const mergeLabOrdersWithQueue = useCallback(async (serverItems: any[]) => {
    const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'lab_orders');
    const cachedAll = await readOfflineLabOrders();

    const deletedIds = new Set(
      queue.filter((q) => q.action === 'delete').map((q) => String(q.localId))
    );
    const updateByTargetId = new Map(
      queue.filter((q) => q.action === 'update').map((q) => [String(q.localId), q])
    );
    const pendingCreates = queue.filter((q) => q.action === 'create');

    const merged = serverItems
      .filter((order) => !deletedIds.has(String(order.order_id ?? order.id ?? order._localId)))
      .map((order) => {
        const orderKey = String(order.order_id ?? order.id ?? order._localId);
        const pendingUpdate = updateByTargetId.get(orderKey);
        if (!pendingUpdate) return order;
        const p = pendingUpdate.payload || {};
        return {
          ...order,
          ...(p.patient_id !== undefined ? { patient_id: p.patient_id } : {}),
          ...(p.lab_test_id !== undefined ? { lab_test_id: p.lab_test_id } : {}),
          ...(p.doctor_id !== undefined ? { doctor_id: p.doctor_id } : {}),
          ...(p.appointment_id !== undefined ? { appointment_id: p.appointment_id } : {}),
          ...(p.priority !== undefined ? { priority: p.priority } : {}),
          ...(p.status !== undefined ? { status: p.status, order_status: p.status } : {}),
          ...(p.notes !== undefined ? { notes: p.notes } : {}),
          _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
          _offlineSyncError: pendingUpdate.error,
        };
      });

    const existingIds = new Set(merged.map((o) => String(o.order_id ?? o.id ?? o._localId)));
    const localPendingOrders: any[] = [];
    for (const q of pendingCreates) {
      if (existingIds.has(String(q.localId))) continue;
      const cached = cachedAll.find(
        (c) => String(c.order_id ?? c.id) === String(q.localId) || String(c._localId) === String(q.localId)
      );
      const base = cached || { id: q.localId, order_id: q.localId, _localId: q.localId, ...(q.payload || {}) };
      localPendingOrders.push({
        ...base,
        _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
        _offlineSyncError: q.error,
      });
    }

    return [...localPendingOrders, ...merged];
  }, []);

  const mapRawOrdersToTableRows = useCallback(
    (rawItems: any[]) => {
      const curPatients = patientsListRef.current.length > 0 ? patientsListRef.current : patientsList;
      const curDropdownTests = dropdownTestsRef.current.length > 0 ? dropdownTestsRef.current : dropdownTests;
      const curAppointments = appointmentsListRef.current.length > 0 ? appointmentsListRef.current : appointmentsList;

      return rawItems
        .map((order: any) => {
          const matchedDropdownTest = curDropdownTests.find(
            (t: any) => String(t.id) === String(order.lab_test_id)
          );
          const testObj = order.lab_test || matchedDropdownTest || {};
          const resolvedTestName =
            testObj.test_name ||
            testObj.name ||
            order.lab_test_name ||
            order.test_name ||
            (order.lab_test_id ? `Lab Test #${order.lab_test_id}` : undefined);
          const resolvedPrice =
            testObj.price ??
            order.price ??
            order.test_price ??
            matchedDropdownTest?.price;
          const resolvedPatientName = resolveOrderPatientName(order, curPatients, curAppointments);

          return {
            ...testObj,
            lab_test: order.lab_test || (matchedDropdownTest ? { ...matchedDropdownTest } : undefined),
            test_name: resolvedTestName,
            price: resolvedPrice,
            patient_name: resolvedPatientName,
            patient_id: order.patient_id,
            patient: order.patient,
            doctor_id: order.doctor_id,
            lab_test_id: order.lab_test_id,
            appointment_id: order.appointment_id,
            priority: order.priority,
            notes: order.notes,
            id: order.lab_test_id || order.id,
            order_id: order.order_id ?? order.id,
            _localId: order._localId,
            _offlineSyncStatus: order._offlineSyncStatus,
            _offlineSyncError: order._offlineSyncError,
            status: order.status || (order as any).order_status || testObj.status,
            order_status: order.status || (order as any).order_status || testObj.status,
            order_number: order.order_number,
            ordered_at: order.ordered_at || order.created_at,
            created_at: order.created_at,
          };
        })
        .filter(Boolean);
    },
    [patientsList, dropdownTests, appointmentsList]
  );

  const fetchTests = useCallback(async () => {
    const canLoadOffline = isBrowserOffline() || isOfflineVerifiedMode() || Boolean(currentUser);
    if (!hasApiAccessToken() && !canLoadOffline) {
      setTests([]);
      return;
    }

    const loadOfflineTests = async () => {
      const cached = await readOfflineLabOrders();
      const merged = await mergeLabOrdersWithQueue(cached);
      let mapped = mapRawOrdersToTableRows(merged);

      if (currentUser?.role === 'doctor') {
        mapped = mapped.filter((t: any) => isReportOrOrderForDoctor(t));
      }

      const q = debouncedSearch.toLowerCase().trim();
      if (q) {
        mapped = mapped.filter((t: any) => {
          const hay = [t.test_name, t.category, t.test_code, t.order_number, t.patient_name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
      }

      if (testStatusFilter && testStatusFilter !== 'all') {
        const filterNorm = String(testStatusFilter).toLowerCase().replace(/[\s-]+/g, '_');
        mapped = mapped.filter((order: any) => {
          const raw = String(order.status || order.order_status || '').toLowerCase().replace(/[\s-]+/g, '_');
          if (filterNorm === 'in_progress') {
            return raw === 'in_progress' || raw === 'inprogress' || raw === 'processing';
          }
          return raw === filterNorm;
        });
      }

      const totalCount = mapped.length;
      const pageSize = pagination.size || 20;
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      const safePage = Math.min(Math.max(1, pagination.page), totalPages);
      const start = (safePage - 1) * pageSize;

      setTests(mapped.slice(start, start + pageSize));
      setPagination((prev) => ({
        ...prev,
        page: safePage,
        total: totalCount,
        pages: totalPages,
      }));
    };

    setLoading(true);
    try {
      if (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken()) {
        await loadOfflineTests();
        return;
      }

      const docId = loggedInDoctorIdRef.current || loggedInDoctorId;
      const params: any = {
        page: pagination.page,
        size: pagination.size,
        sort_by: 'created_at',
        sort_order: 'desc',
      };
      if (currentUser?.role === 'doctor' && docId) {
        params.doctor_id = Number(docId);
      }
      if (debouncedSearch.trim()) {
        params.q = debouncedSearch.trim();
      }
      if (testStatusFilter && testStatusFilter !== 'all') {
        params.status = testStatusFilter;
      }
      const res = await listLabOrdersApi(params);
      if (res?.success && res?.data) {
        let rawItems = res.data.items || [];
        rawItems = await mergeLabOrdersWithQueue(rawItems);

        if (!debouncedSearch.trim() && (!testStatusFilter || testStatusFilter === 'all') && pagination.page === 1) {
          await replaceOfflineLabOrders(rawItems as unknown as Record<string, unknown>[]);
        } else {
          await saveOfflineLabOrders(rawItems as unknown as Record<string, unknown>[]);
        }

        if (params.status) {
          const filterNorm = String(params.status).toLowerCase().replace(/[\s-]+/g, '_');
          rawItems = rawItems.filter((order: any) => {
            const raw = String(order.status || order.order_status || '').toLowerCase().replace(/[\s-]+/g, '_');
            if (filterNorm === 'in_progress') {
              return raw === 'in_progress' || raw === 'inprogress' || raw === 'processing';
            }
            return raw === filterNorm;
          });
        }

        const mappedData = mapRawOrdersToTableRows(rawItems);
        const filteredTests = currentUser?.role === 'doctor'
          ? mappedData.filter((t: any) => isReportOrOrderForDoctor(t))
          : mappedData;

        setTests(filteredTests);
        const totalCount = currentUser?.role === 'doctor' ? filteredTests.length : (res.data.total ?? 0);
        const totalPages = Math.ceil(totalCount / (pagination.size || 20)) || 1;
        setPagination({
          page: res.data.page ?? pagination.page,
          size: res.data.size ?? pagination.size,
          total: totalCount,
          pages: totalPages,
        });
      } else {
        setTests([]);
        setPagination((prev) => ({ ...prev, total: 0, pages: 1 }));
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err)) {
        await loadOfflineTests();
      } else {
        console.error('Failed to load lab tests:', err);
        setTests([]);
        setPagination((prev) => ({ ...prev, total: 0, pages: 1 }));
      }
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.size,
    debouncedSearch,
    testStatusFilter,
    loggedInDoctorId,
    currentUser,
    isReportOrOrderForDoctor,
    mergeLabOrdersWithQueue,
    mapRawOrdersToTableRows,
  ]);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch, testStatusFilter]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const handleRefresh = useCallback(async () => {
    if (!isBrowserOffline()) {
      await drainOfflineSyncQueue();
    }
    if (activeTab === 'templates') {
      await fetchTests();
    } else {
      await fetchLabOrders();
    }
    await loadOrderDropdownData();
  }, [activeTab, fetchTests, fetchLabOrders, loadOrderDropdownData]);

  // Auto-refresh on network reconnect and lab order sync events
  useEffect(() => {
    let wasOffline = isBrowserOffline();
    const unsubNet = subscribeNetworkStatus((status) => {
      if (status === 'offline') {
        wasOffline = true;
      } else if (status === 'online' && wasOffline) {
        wasOffline = false;
        void loadOrderDropdownData();
        void fetchDepartments();
        void fetchTests();
      }
    });

    const unsubSync = subscribeOfflineSyncResult((event) => {
      if (event.entity !== 'lab_orders') return;
      if (event.success) {
        const verb =
          event.action === 'create' ? 'created' : event.action === 'update' ? 'updated' : 'deleted';
        toast.success(`Offline lab test order ${verb} and synced.`);
      } else {
        toast.error(`Lab test order sync failed: ${event.error || 'Will retry when online'}`);
      }
      void fetchTests();
    });

    return () => {
      unsubNet();
      unsubSync();
    };
  }, [loadOrderDropdownData, fetchDepartments, fetchTests, toast]);

  const openViewModal = async (t: any) => {
    setSelectedTest(t);
    setShowViewModal(true);

    const orderId = t.order_id || t.id;
    if (isBrowserOffline() || isTempLabOrderId(orderId)) {
      return;
    }

    setLoadingDetail(true);
    try {
      if (activeTab === 'orders') {
        const reportId = t.id;
        const res = await getLabReportByIdApi(reportId);
        if (res?.success && res?.data) {
          const reportData = res.data;
          setSelectedTest({
            ...t,
            ...reportData,
            order_number: reportData.report_number || t.order_number,
            status: reportData.status || t.status,
            notes: reportData.remarks || reportData.summary || t.notes,
            ordered_at: reportData.created_at || reportData.generated_at || t.ordered_at,
            technician_verified_by: reportData.technician_verified_by ?? t.technician_verified_by,
            technician_verified_at: reportData.technician_verified_at ?? t.technician_verified_at,
            technician_remarks: reportData.technician_remarks ?? t.technician_remarks,
            doctor_verified_by: reportData.doctor_verified_by ?? t.doctor_verified_by,
            doctor_verified_at: reportData.doctor_verified_at ?? t.doctor_verified_at,
            doctor_remarks: reportData.doctor_remarks ?? t.doctor_remarks,
            rawReport: reportData,
          });
        }
      } else {
        const res = await getLabOrderByIdApi(orderId);
        if (res?.success && res?.data) {
          setSelectedTest({
            ...res.data,
            _offlineSyncStatus: t._offlineSyncStatus,
            _offlineSyncError: t._offlineSyncError,
          });
        }
      }
    } catch (err) {
      if (!isOfflineOrNetworkFailure(err)) {
        console.error('Failed to load details:', err);
        showApiError(err);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTest, setEditTest] = useState<any>(null);
  const [testCode, setTestCode] = useState('');
  const [testName, setTestName] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [department, setDepartment] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(0);
  const [sampleType, setSampleType] = useState('');
  const [customSampleType, setCustomSampleType] = useState('');
  const [turnaroundHours, setTurnaroundHours] = useState(0);
  const [normalRange, setNormalRange] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Delete State
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number | string; label: string } | null>(null);

  const openCreateModal = () => {
    clearApiCache('/appointments');
    clearApiCache('/patients');
    setEditTest(null);
    setOrderPatientId('');
    setOrderDoctorId((currentUser?.role === 'doctor' && loggedInDoctor) ? String(loggedInDoctor.id) : '');
    setOrderLabTestId('');
    setOrderAppointmentId('');
    setLinkedEditAppointment(null);
    setOrderPriority('normal');
    setOrderNotes('');
    setOrderErrors({});
    setShowEditModal(true);
    void loadOrderDropdownData();
  };

  const openEditModal = async (t: any) => {
    setEditTest(t);
    const patId = t.patient_id || t.patientId || (t.patient?.id ? String(t.patient.id) : '');
    const docId = t.doctor_id || t.doctorId || (t.doctor?.id ? String(t.doctor.id) : '');
    const testId = t.lab_test_id || t.labTestId || (t.lab_test?.id ? String(t.lab_test.id) : '');
    const apptId = t.appointment_id || t.appointmentId || (t.appointment?.id ? String(t.appointment.id) : '');

    setLinkedEditAppointment(null);
    setOrderPatientId(patId ? String(patId) : '');
    setOrderDoctorId(docId ? String(docId) : '');
    setOrderLabTestId(testId ? String(testId) : '');
    setOrderAppointmentId(apptId ? String(apptId) : '');
    setOrderPriority(t.priority || 'normal');
    setOrderStatus(t.status || 'ordered');
    setOrderNotes(t.notes || '');
    setOrderErrors({});
    setShowEditModal(true);

    let resolvedApptId = apptId ? String(apptId) : '';
    let resolvedPatId = patId ? String(patId) : '';

    const orderIdToFetch = t.order_id || t.test_order_id;
    if (orderIdToFetch && hasApiAccessToken() && !isBrowserOffline() && !isTempLabOrderId(orderIdToFetch)) {
      try {
        const res = await getLabOrderByIdApi(orderIdToFetch);
        if (res?.success && res?.data) {
          const detail = res.data as any;
          setEditTest((prev: any) => ({ ...prev, ...detail }));
          if (detail.patient_id) {
            resolvedPatId = String(detail.patient_id);
            setOrderPatientId(resolvedPatId);
          }
          if (detail.doctor_id) setOrderDoctorId(String(detail.doctor_id));
          if (detail.lab_test_id) setOrderLabTestId(String(detail.lab_test_id));
          const detailApptId = detail.appointment_id ?? detail.appointment?.id ?? detail.appointmentId;
          if (detailApptId) {
            resolvedApptId = String(detailApptId);
            setOrderAppointmentId(resolvedApptId);
          }
          if (detail.priority) setOrderPriority(detail.priority);
          if (detail.status) setOrderStatus(detail.status);
          if (detail.notes !== undefined && detail.notes !== null) setOrderNotes(detail.notes);
        }
      } catch (err) {
        console.error('Failed to auto-fetch lab order details for edit:', err);
      }
    }

    if (resolvedApptId) {
      await loadLinkedEditAppointment(resolvedApptId, resolvedPatId);
    }
  };

  const [togglingStatusId, setTogglingStatusId] = useState<number | null>(null);

  const handleToggleStatus = async (test: LabTest) => {
    if (togglingStatusId === test.id) return;
    setTogglingStatusId(test.id);
    try {
      const newStatus = !test.is_active;
      const res = await updateLabTestApi(test.id, { is_active: newStatus });
      if (res?.success && res?.data) {
        setTests((prev) => prev.map((t) => t.id === test.id ? res.data! : t));
        showToast(`Lab report ${newStatus ? 'activated' : 'deactivated'} successfully.`, 'success');
      } else {
        // Optimistic local update on partial success
        setTests((prev) => prev.map((t) => t.id === test.id ? { ...t, is_active: newStatus } : t));
        showToast(`Lab report ${newStatus ? 'activated' : 'deactivated'}.`, 'success');
      }
    } catch (err) {
      showApiError(err, 'Failed to update status.');
    } finally {
      setTogglingStatusId(null);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const errors: Record<string, string> = {};
    if (!orderPatientId) errors.patient = 'Patient is required';
    if (!orderLabTestId) errors.labTest = 'Lab report is required';
    if (!orderDoctorId) errors.doctor = 'Referring doctor is required';
    if (!orderAppointmentId) errors.appointment = 'Appointment is required';

    if (Object.keys(errors).length > 0) {
      setOrderErrors(errors);
      return;
    }

    setSubmitting(true);
    const payload: any = {
      patient_id: Number(orderPatientId),
      lab_test_id: Number(orderLabTestId),
      priority: orderPriority,
    };
    if (editTest) {
      payload.status = orderStatus;
    }
    if (orderDoctorId) payload.doctor_id = Number(orderDoctorId);
    if (orderAppointmentId) payload.appointment_id = Number(orderAppointmentId);
    if (orderNotes.trim()) payload.notes = orderNotes.trim();

    const saveOrderOffline = async () => {
      const selectedTemplate = dropdownTests.find((t) => String(t.id) === String(orderLabTestId));
      const matchedPatient = findPatientById(orderPatientId, patientsList);
      const resolvedPatName =
        formatPatientRecordName(matchedPatient) ||
        resolveOrderPatientName({ patient_id: Number(orderPatientId), appointment_id: Number(orderAppointmentId) }, patientsList, appointmentsList);

      if (editTest) {
        const targetLocalId = String(editTest._localId || editTest.order_id || editTest.id);
        const cachedAll = await readOfflineLabOrders();
        const existingRaw = cachedAll.find(
          (c) => String(c.order_id ?? c.id) === targetLocalId || String(c._localId) === targetLocalId
        );

        const updatedRaw: Record<string, unknown> = {
          ...(existingRaw || {}),
          ...payload,
          id: existingRaw?.id ?? editTest.order_id ?? editTest.id,
          order_id: existingRaw?.order_id ?? editTest.order_id ?? editTest.id,
          ...(editTest._localId ? { _localId: editTest._localId } : {}),
          order_number: existingRaw?.order_number ?? editTest.order_number,
          patient_name: resolvedPatName,
          lab_test: selectedTemplate ? { ...selectedTemplate } : (existingRaw?.lab_test ?? editTest.lab_test),
          ordered_at: existingRaw?.ordered_at ?? editTest.ordered_at ?? new Date().toISOString(),
          created_at: existingRaw?.created_at ?? editTest.created_at ?? new Date().toISOString(),
          _offlineSyncStatus: 'pending',
        };

        await saveOfflineLabOrders([updatedRaw]);
        await enqueueOfflineMutation({
          entity: 'lab_orders',
          action: 'update',
          apiKind: 'updateLabOrder',
          localId: targetLocalId,
          payload,
        });

        const [mappedRow] = mapRawOrdersToTableRows([updatedRaw]);
        if (mappedRow) {
          setTests((prev) =>
            prev.map((row) =>
              String(row.order_id ?? row.id) === String(editTest.order_id ?? editTest.id) ? mappedRow : row
            )
          );
        }
        setShowEditModal(false);
        showToast('Lab test order updated offline (Pending Sync)', 'success');
      } else {
        const tempId = createTempLabOrderId();
        const nowIso = new Date().toISOString();
        const rawOfflineOrder: Record<string, unknown> = {
          ...payload,
          id: tempId,
          order_id: tempId,
          _localId: tempId,
          order_number: `LOCAL-LO-${tempId.slice(-6).toUpperCase()}`,
          patient_name: resolvedPatName,
          status: 'ordered',
          order_status: 'ordered',
          lab_test: selectedTemplate ? { ...selectedTemplate } : undefined,
          ordered_at: nowIso,
          created_at: nowIso,
          _offlineSyncStatus: 'pending',
        };

        await saveOfflineLabOrders([rawOfflineOrder]);
        await enqueueOfflineMutation({
          entity: 'lab_orders',
          action: 'create',
          apiKind: 'createLabOrder',
          localId: tempId,
          payload,
        });

        const [mappedRow] = mapRawOrdersToTableRows([rawOfflineOrder]);
        if (mappedRow) {
          setTests((prev) => [mappedRow, ...prev]);
        }
        setShowEditModal(false);
        showToast('Lab test order saved offline (Pending Sync)', 'success');
      }
    };

    try {
      const targetOrderId = editTest ? (editTest.order_id || editTest.id) : null;
      if (isBrowserOffline() || (targetOrderId != null && isTempLabOrderId(targetOrderId))) {
        await saveOrderOffline();
        return;
      }

      if (editTest) {
        const res = await updateLabOrderApi(editTest.order_id || editTest.id, payload);
        if (res?.success && res?.data) {
          void saveOfflineLabOrders([res.data as unknown as Record<string, unknown>]);
          setShowEditModal(false);
          fetchTests();
          showToast(res.message || 'Test order updated successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to update test order', 'error');
        }
      } else {
        const res = await createLabOrderApi(payload);
        if (res?.success && res?.data) {
          void saveOfflineLabOrders([res.data as unknown as Record<string, unknown>]);
          setShowEditModal(false);
          fetchTests();
          showToast(res.message || 'Test order created successfully', 'success');
        } else {
          showToast(res?.message || 'Failed to create test order', 'error');
        }
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err)) {
        await saveOrderOffline();
        return;
      }
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const orderId = deleteConfirm.id;
    const matchedRow = tests.find((t) => String(t.order_id ?? t.id) === String(orderId));
    const targetLocalId = String(matchedRow?._localId || orderId);

    const deleteOffline = async () => {
      await deleteOfflineLabOrder(targetLocalId);
      if (String(orderId) !== targetLocalId) {
        await deleteOfflineLabOrder(orderId);
      }
      await enqueueOfflineMutation({
        entity: 'lab_orders',
        action: 'delete',
        apiKind: 'deleteLabOrder',
        localId: targetLocalId,
      });
      setTests((prev) => prev.filter((t) => String(t.order_id ?? t.id) !== String(orderId)));
      showToast('Test order deleted offline', 'success');
    };

    try {
      if (isBrowserOffline() || isTempLabOrderId(orderId)) {
        await deleteOffline();
        return;
      }

      const res = await deleteLabOrderApi(orderId);
      if (res?.success) {
        await deleteOfflineLabOrder(orderId);
        setTests((prev) => prev.filter((t) => String(t.order_id ?? t.id) !== String(orderId)));
        showToast('Test order deleted successfully', 'success');
        fetchTests();
      } else {
        showToast(res?.message || 'Failed to delete test order. Please try again.', 'error');
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err)) {
        await deleteOffline();
        return;
      }
      console.error('Failed to delete test order:', err);
      showApiError(err, 'Failed to delete test order');
    } finally {
      setDeleteConfirm(null);
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-800 dark:text-white" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-neutral-200 dark:border-white/10 pb-4">
        <div>
          <PageHeader title={t('labReportsPage.pageTitle')} />
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">
            {t('labReportsPage.pageSubtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={loading || loadingLists}
          />
          {activeTab === 'templates' && (
            <Button
              onClick={openCreateModal}
              className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-2"
            >
              <Plus size={16} />
              {t('labReportsPage.createLabTest')}
            </Button>
          )}
        </div>
      </div>



      {activeTab === 'templates' ? (
        <>
          {/* Toolbar */}
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
              <Input
                className="pl-10 bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                placeholder={t('labReportsPage.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">{t('labReportsPage.statusFilter')}</span>
              <select
                value={testStatusFilter}
                onChange={(e) => {
                  setTestStatusFilter(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white font-medium cursor-pointer"
              >
                <option value="all">{t('labReportsPage.allStatuses')}</option>
                <option value="ordered">{t('labReportsPage.statusOptions.ordered')}</option>
                <option value="pending">{t('labReportsPage.statusOptions.pending')}</option>
                <option value="in_progress">{t('labReportsPage.statusOptions.inProgress', 'In Progress')}</option>
                <option value="collected">{t('labReportsPage.statusOptions.collected')}</option>
                <option value="completed">{t('labReportsPage.statusOptions.completed')}</option>
                <option value="cancelled">{t('labReportsPage.statusOptions.cancelled')}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              {t('labReportsPage.showingText')} <span className="font-bold text-neutral-800">{tests.length}</span> {t('labReportsPage.ofText')}{' '}
              <span className="font-bold text-neutral-800">{pagination.total}</span> {t('labReportsPage.testOrdersText')}
            </p>
            <p className="text-xs text-neutral-400 font-mono">
              {t('labReportsPage.pageText')} {pagination.page} / {pagination.pages}
            </p>
          </div>

          {/* List/Table */}
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-[#0b0f19]/70 backdrop-blur-xs z-10">
                <Loader2 className="animate-spin text-cyan-600" size={32} />
              </div>
            )}
            <AISmartTable
              title=""
              columns={[
                {
                  key: 'sr_no',
                  label: t('common.srNo', 'Sr. No.'),
                  render: (_row: LabTest, idx: number) => (
                    <span className="font-mono text-neutral-500 dark:text-neutral-400 font-semibold text-xs">
                      {(pagination.page - 1) * pagination.size + idx + 1}
                    </span>
                  )
                },
                {
                  key: 'test_code',
                  label: t('labReportsPage.table.testCode'),
                  render: (row: LabTest) => (
                    <span className="font-mono text-neutral-600 dark:text-neutral-300 font-semibold text-xs">
                      {row.test_code}
                    </span>
                  )
                },
                {
                  key: 'test_name',
                  label: t('labReportsPage.table.testName'),
                  render: (row: LabTest) => (
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      <ExpandableText text={row.test_name} maxLength={60} />
                    </span>
                  )
                },
                {
                  key: 'patient_name',
                  label: t('labReportsPage.table.patientName'),
                  render: (row: any) => {
                    const displayName = resolveOrderPatientName(row, patientsList, appointmentsList);
                    return (
                      <span className="font-semibold text-neutral-800">
                        <ExpandableText text={displayName} maxLength={50} />
                      </span>
                    );
                  }
                },
                {
                  key: 'category',
                  label: t('labReportsPage.table.category'),
                  render: (row: LabTest) => (
                    <Badge variant="secondary" className="bg-neutral-100 text-neutral-700 hover:bg-neutral-100 border-none">
                      {row.category}
                    </Badge>
                  )
                },
                {
                  key: 'sample_type',
                  label: t('labReportsPage.table.sampleType'),
                  render: (row: LabTest) => (
                    <span className="capitalize text-neutral-600 font-medium">
                      {row.sample_type}
                    </span>
                  )
                },
                {
                  key: 'turnaround_hours',
                  label: t('labReportsPage.table.turnaround'),
                  render: (row: LabTest) => (
                    <span className="font-medium text-neutral-700 dark:text-neutral-200">
                      {row.turnaround_hours} hrs
                    </span>
                  )
                },
                {
                  key: 'priority',
                  label: t('labReportsPage.table.priority'),
                  render: (row: any) => {
                    const pr = String(row.priority || 'normal').toLowerCase().trim();
                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' = 'secondary';
                    let colorClass = 'text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 bg-neutral-100 dark:bg-white/5';

                    if (pr === 'urgent') {
                      variant = 'destructive';
                      colorClass = 'text-rose-700 dark:text-rose-300 border-rose-500/30 bg-rose-500/10 font-semibold';
                    } else if (pr === 'high') {
                      variant = 'warning';
                      colorClass = 'text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10 font-semibold';
                    } else if (pr === 'low') {
                      variant = 'secondary';
                      colorClass = 'text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5';
                    }

                    return (
                      <Badge variant={variant} className={`capitalize ${colorClass}`}>
                        {getTranslatedPriorityLabel(row.priority || 'normal')}
                      </Badge>
                    );
                  }
                },
                {
                  key: 'status',
                  label: t('labReportsPage.table.status'),
                  render: (row: any) => {
                    const rawStatus = row.status ?? row.order_status;
                    const statusStr = String(rawStatus || '').toLowerCase().trim().replace(/[\s-]+/g, '_');

                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' | 'default' = 'secondary';
                    let label = '';
                    let colorClass = '';

                    if (
                      statusStr === 'completed' ||
                      statusStr === 'approved' ||
                      statusStr.includes('approved') ||
                      statusStr === 'verified' ||
                      statusStr === 'ready' ||
                      statusStr === 'report_ready'
                    ) {
                      variant = 'success';
                      colorClass = 'text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10';
                      label = getTranslatedStatusLabel(rawStatus);
                    } else if (
                      statusStr === 'collected' ||
                      statusStr === 'sample_collected' ||
                      statusStr === 'draft' ||
                      statusStr.includes('draft')
                    ) {
                      variant = 'warning';
                      colorClass = 'text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10';
                      label = getTranslatedStatusLabel(rawStatus);
                    } else if (statusStr === 'in_progress' || statusStr === 'inprogress' || statusStr === 'processing') {
                      variant = 'default';
                      colorClass = 'text-cyan-700 dark:text-cyan-300 border-cyan-500/30 bg-cyan-500/10';
                      label = 'In Progress';
                    } else if (statusStr === 'pending') {
                      variant = 'default';
                      colorClass = 'text-blue-700 dark:text-blue-300 border-blue-500/30 bg-blue-500/10';
                      label = t('labReportsPage.statusOptions.pending', 'Pending');
                    } else if (statusStr === 'ordered') {
                      variant = 'secondary';
                      colorClass = 'text-blue-600 dark:text-blue-300 border-blue-500/30 bg-blue-500/10';
                      label = t('labReportsPage.statusOptions.ordered', 'Ordered');
                    } else if (statusStr === 'cancelled' || statusStr === 'canceled' || statusStr === 'rejected') {
                      variant = 'destructive';
                      colorClass = 'text-rose-700 dark:text-rose-300 border-rose-500/30 bg-rose-500/10';
                      label = t('labReportsPage.statusOptions.cancelled', 'Cancelled');
                    } else if (rawStatus) {
                      variant = 'secondary';
                      colorClass = 'text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-white/10';
                      label = getTranslatedStatusLabel(rawStatus);
                    } else {
                      variant = row.is_active ? 'success' : 'secondary';
                      colorClass = row.is_active ? 'text-emerald-700 dark:text-emerald-300' : '';
                      label = row.is_active ? t('labReportsPage.statusOptions.active', 'Active') : t('labReportsPage.statusOptions.inactive', 'Inactive');
                    }

                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={variant} className={colorClass}>
                          {label}
                        </Badge>
                        {row._offlineSyncStatus === 'pending' && (
                          <Badge variant="warning" className="text-[10px]">Pending Sync</Badge>
                        )}
                        {row._offlineSyncStatus === 'failed' && (
                          <Badge variant="destructive" className="text-[10px]" title={row._offlineSyncError || 'Sync failed'}>
                            Sync Failed
                          </Badge>
                        )}
                      </div>
                    );
                  }
                },
                {
                  key: 'actions',
                  label: t('labReportsPage.table.actions'),
                  render: (row: LabTest) => (
                    <div className="flex items-center gap-2">
                      <ViewActionButton
                        onClick={() => openViewModal(row)}
                        title={t('labReportsPage.actions.viewDetails')}
                        size={14}
                      />
                      <button
                        onClick={() => openEditModal(row)}
                        className="p-1 text-neutral-500 hover:text-cyan-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title={t('labReportsPage.actions.edit')}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm({ id: (row as any).order_id || row.id, label: row.test_name })}
                        className="p-1 text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title={t('labReportsPage.actions.delete')}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )
                }
              ]}
              data={tests}
              hidePagination
            />
            {!loading && tests.length === 0 && (
              <div className="p-8 text-center text-neutral-500 dark:text-neutral-400">
                <FlaskConical className="mx-auto mb-2 text-neutral-300 dark:text-neutral-600" size={32} />
                <p className="text-sm font-semibold">{t('labReportsPage.noReportsFound')}</p>
                <p className="text-xs mt-1">{t('labReportsPage.noReportsDescription')}</p>
              </div>
            )}
            {pagination.total > 0 && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.pages}
                totalItems={pagination.total}
                pageSize={pagination.size}
                onPageChange={(newPage) => setPagination((p) => ({ ...p, page: newPage }))}
                onPageSizeChange={(newSize) => setPagination((p) => ({ ...p, page: 1, size: newSize }))}
                className="border-t border-neutral-100"
              />
            )}
          </div>


        </>
      ) : (
        <>
          {/* Order Lab Report Sub-module view */}
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 p-4 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">{t('labReportsPage.statusFilter')}</span>
              <select
                value={orderStatusFilter}
                onChange={(e) => {
                  setOrderStatusFilter(e.target.value);
                  setOrdersPagination((p) => ({ ...p, page: 1 }));
                }}
                className="h-9 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white font-medium cursor-pointer"
              >
                <option value="all">{t('labReportsPage.allStatuses')}</option>
                <option value="ordered">{t('labReportsPage.statusOptions.ordered')}</option>
                <option value="pending">{t('labReportsPage.statusOptions.pending')}</option>
                <option value="in_progress">{t('labReportsPage.statusOptions.inProgress', 'In Progress')}</option>
                <option value="collected">{t('labReportsPage.statusOptions.collected')}</option>
                <option value="completed">{t('labReportsPage.statusOptions.completed')}</option>
                <option value="cancelled">{t('labReportsPage.statusOptions.cancelled')}</option>
              </select>
            </div>
            {orderStatusFilter !== 'all' && (
              <button
                onClick={() => {
                  setOrderStatusFilter('all');
                  setOrdersPagination((p) => ({ ...p, page: 1 }));
                }}
                className="text-xs text-cyan-600 hover:text-cyan-700 font-medium transition-colors"
              >
                {t('labReportsPage.clearFilter')}
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
            {loadingLists && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-[#0b0f19]/70 backdrop-blur-xs z-10">
                <Loader2 className="animate-spin text-cyan-600" size={32} />
              </div>
            )}
            <AISmartTable
              title=""
              columns={[
                {
                  key: 'order_number',
                  label: t('labReportsPage.table.orderNumber'),
                  render: (row: TestOrder) => (
                    <span className="font-mono text-neutral-600 font-semibold text-xs">
                      {row.order_number}
                    </span>
                  )
                },
                {
                  key: 'patient_name',
                  label: t('labReportsPage.table.patient'),
                  render: (row: TestOrder) => {
                    const pat = patientsList.find(p => p.id === row.patient_id);
                    const name = pat ? `${pat.first_name || ''} ${pat.last_name || ''}`.trim() : row.patient_name || `Patient #${row.patient_id}`;
                    return (
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        <ExpandableText text={name} maxLength={50} />
                      </span>
                    );
                  }
                },
                {
                  key: 'lab_test_name',
                  label: t('labReportsPage.table.labReport'),
                  render: (row: TestOrder) => (
                    <span className="font-medium text-neutral-700">
                      <ExpandableText text={row.lab_test_name} maxLength={60} />
                    </span>
                  )
                },
                {
                  key: 'doctor_name',
                  label: t('labReportsPage.table.referringDoctor'),
                  render: (row: TestOrder) => {
                    const doc = doctorsList.find(d => d.id === row.doctor_id);
                    const name = doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : row.doctor_name || (row.doctor_id ? `Doctor #${row.doctor_id}` : '—');
                    return (
                      <span className="text-neutral-600 dark:text-neutral-300">
                        <ExpandableText text={name} maxLength={50} />
                      </span>
                    );
                  }
                },
                {
                  key: 'priority',
                  label: t('labReportsPage.table.priority'),
                  render: (row: TestOrder) => {
                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' = 'secondary';
                    if (row.priority === 'high') variant = 'warning';
                    if (row.priority === 'urgent') variant = 'destructive';
                    if (row.priority === 'low') variant = 'secondary';
                    return (
                      <Badge variant={variant} className="capitalize">
                        {getTranslatedPriorityLabel(row.priority)}
                      </Badge>
                    );
                  }
                },
                {
                  key: 'status',
                  label: t('labReportsPage.table.status'),
                  render: (row: TestOrder) => {
                    const statusStr = String(row.status || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
                    let variant: 'success' | 'warning' | 'destructive' | 'secondary' | 'default' = 'secondary';
                    let colorClass = '';

                    if (
                      statusStr === 'completed' ||
                      statusStr === 'approved' ||
                      statusStr.includes('approved') ||
                      statusStr === 'verified' ||
                      statusStr === 'ready' ||
                      statusStr === 'report_ready'
                    ) {
                      variant = 'success';
                      colorClass = 'text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10';
                    } else if (
                      statusStr === 'collected' ||
                      statusStr === 'sample_collected' ||
                      statusStr === 'draft' ||
                      statusStr.includes('draft')
                    ) {
                      variant = 'warning';
                      colorClass = 'text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10';
                    } else if (statusStr === 'in_progress' || statusStr === 'inprogress' || statusStr === 'pending' || statusStr === 'processing') {
                      variant = 'default';
                      colorClass = 'text-cyan-700 dark:text-cyan-300 border-cyan-500/30 bg-cyan-500/10';
                    } else if (statusStr === 'cancelled' || statusStr === 'canceled' || statusStr === 'rejected') {
                      variant = 'destructive';
                      colorClass = 'text-rose-700 dark:text-rose-300 border-rose-500/30 bg-rose-500/10';
                    } else if (statusStr === 'ordered') {
                      variant = 'secondary';
                      colorClass = 'text-blue-600 dark:text-blue-300 border-blue-500/30 bg-blue-500/10';
                    } else {
                      variant = 'secondary';
                      colorClass = 'text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-white/10';
                    }

                    return (
                      <Badge variant={variant} className={colorClass}>
                        {getTranslatedStatusLabel(row.status)}
                      </Badge>
                    );
                  }
                },
                {
                  key: 'ordered_at',
                  label: t('labReportsPage.table.orderedAt'),
                  render: (row: TestOrder) => (
                    <span>
                      {row.ordered_at.split('T')[0]}
                    </span>
                  )
                },
                {
                  key: 'actions',
                  label: t('labReportsPage.table.actions'),
                  render: (row: TestOrder) => {
                    const statusLower = String(row.status || '').toLowerCase().trim();
                    const canEdit = statusLower === 'ordered' || statusLower === 'pending';
                    const canDownload =
                      statusLower === 'completed' ||
                      statusLower === 'report ready' ||
                      statusLower === 'approved';

                    const isTechVerified = Boolean(
                      (row.technician_verified_at && String(row.technician_verified_at).trim() !== '') ||
                      (row.technician_verified_by != null && Number(row.technician_verified_by) > 0) ||
                      (row.rawReport?.technician_verified_at && String(row.rawReport.technician_verified_at).trim() !== '') ||
                      (row.rawReport?.technician_verified_by != null && Number(row.rawReport.technician_verified_by) > 0) ||
                      statusLower.includes('technician') ||
                      statusLower === 'verified'
                    );

                    const isDoctorVerified = Boolean(
                      (row.doctor_verified_at && String(row.doctor_verified_at).trim() !== '') ||
                      (row.doctor_verified_by != null && Number(row.doctor_verified_by) > 0) ||
                      (row.rawReport?.doctor_verified_at && String(row.rawReport.doctor_verified_at).trim() !== '') ||
                      (row.rawReport?.doctor_verified_by != null && Number(row.rawReport.doctor_verified_by) > 0) ||
                      statusLower === 'approved' ||
                      statusLower.includes('doctor_verified')
                    );

                    const canVerifyDoctor = isTechVerified && !isDoctorVerified;

                    return (
                      <div className="flex items-center gap-2">
                        {canVerifyDoctor && (
                          <button
                            onClick={() => handleOpenVerifyDoctorModal(row)}
                            className="inline-flex items-center justify-center p-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded-md transition-colors"
                            title={t('labReportsPage.actions.verifyDoctor', 'Verify Lab Report')}
                          >
                            <CheckCircle size={14} />
                          </button>
                        )}
                        <ViewActionButton
                          onClick={() => openViewModal(row)}
                          title={t('labReportsPage.actions.viewDetails')}
                          size={14}
                        />
                        <button
                          onClick={() => handleDeleteOrderClick(row)}
                          className="inline-flex items-center justify-center p-1 text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                          title={t('labReportsPage.actions.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDownloadReport(row)}
                          disabled={!canDownload || downloadingOrderId === row.id}
                          className={`inline-flex items-center justify-center p-1 rounded-md transition-colors ${canDownload
                            ? 'text-neutral-500 hover:text-emerald-600 hover:bg-neutral-100 dark:hover:bg-white/5'
                            : 'text-neutral-300 dark:text-neutral-600 cursor-not-allowed opacity-40'
                            }`}
                          title={t('labReportsPage.actions.downloadReport')}
                        >
                          {downloadingOrderId === row.id ? (
                            <Loader2 size={14} className="animate-spin text-emerald-600" />
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      </div>
                    );
                  }
                }
              ]}
              data={orders}
            />
            {orders.length === 0 && (
              <div className="p-8 text-center text-neutral-500 dark:text-neutral-400">
                <ClipboardList className="mx-auto mb-2 text-neutral-300 dark:text-neutral-600" size={32} />
                <p className="text-sm font-semibold">{t('labReportsPage.noOrdersFound')}</p>
                <p className="text-xs mt-1">{t('labReportsPage.noOrdersDescription')}</p>
              </div>
            )}
          </div>

        </>
      )}

      {/* View Order Details Sheet */}
      <Sheet open={showViewOrderModal && !!selectedOrder} onOpenChange={(open) => { if (!open) setShowViewOrderModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                Lab Order Details
                {loadingOrder && <Loader2 className="animate-spin text-cyan-600 h-4 w-4" />}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedOrder && (
              <DetailViewBody onClose={() => setShowViewOrderModal(false)}>
                <DetailViewGrid>
                  <DetailViewField
                    label="Patient"
                    value={resolveOrderPatientName(selectedOrder, patientsList, appointmentsList)}
                  />
                  <DetailViewField label="Order Number" value={selectedOrder.order_number} variant="highlight" />
                  <DetailViewField label="Status" value={selectedOrder.status} />
                  <DetailViewField label="Lab Report" value={selectedOrder.lab_test_name} />
                  <DetailViewField
                    label="Referring Doctor"
                    value={(() => {
                      const doc = doctorsList.find(d => d.id === selectedOrder.doctor_id);
                      return doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : selectedOrder.doctor_name || (selectedOrder.doctor_id ? `Doctor #${selectedOrder.doctor_id}` : '—');
                    })()}
                  />
                  <DetailViewField label="Priority" value={selectedOrder.priority} />
                  <DetailViewField label="Ordered At" value={selectedOrder.ordered_at?.split('T')[0]} variant="mono" />
                  {selectedOrder.appointment_id && (
                    <DetailViewField
                      label="Appointment Date"
                      value={(() => {
                        const appt = appointmentsList.find(a => String(a.id) === String(selectedOrder.appointment_id));
                        return appt ? (appt.appointment_date || appt.date || `Appointment #${selectedOrder.appointment_id}`) : `Appointment #${selectedOrder.appointment_id}`;
                      })()}
                      variant="mono"
                    />
                  )}
                  {selectedOrder.lab_test && (
                    <>
                      <DetailViewField label="Test Code" value={selectedOrder.lab_test.test_code} variant="mono" />
                      <DetailViewField label="Category" value={selectedOrder.lab_test.category} />
                      <DetailViewField label="Sample Type" value={selectedOrder.lab_test.sample_type} variant="mono" />
                      <DetailViewField
                        label="Price"
                        value={selectedOrder.lab_test.price !== undefined ? `₹${selectedOrder.lab_test.price}` : undefined}
                        variant="highlight"
                      />
                      <DetailViewField
                        label="Turnaround Time"
                        value={selectedOrder.lab_test.turnaround_hours ? `${selectedOrder.lab_test.turnaround_hours} hours` : undefined}
                        variant="mono"
                      />
                      <DetailViewField
                        label="Department"
                        value={(() => {
                          const deptId = selectedOrder.lab_test?.department_id ?? selectedOrder.department_id;
                          const dept = departments.find(d => d.department_id === deptId);
                          return dept ? dept.department_name : undefined;
                        })()}
                      />
                      <DetailViewField label="Normal Range" value={selectedOrder.lab_test.normal_range} fullWidth />
                    </>
                  )}
                </DetailViewGrid>

                <div className="space-y-1 border-t border-neutral-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Clinical Notes</span>
                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5">
                    <ExpandableText text={selectedOrder.notes || 'No notes provided.'} maxLength={100} />
                  </p>
                </div>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Order Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteOrderConfirm !== null}
        title="Delete Lab Report"
        description="Are you sure you want to delete this lab report? This action cannot be undone."
        itemLabel={deleteOrderConfirm?.order_number}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDeleteOrder}
        onCancel={() => setDeleteOrderConfirm(null)}
      />

      {/* View Report Details Sheet */}
      <Sheet open={showViewModal && !!selectedTest} onOpenChange={(open) => { if (!open) setShowViewModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <FlaskConical className="text-cyan-600 dark:text-cyan-400" />
                {activeTab === 'orders' ? 'Lab Report Details' : 'Lab Order Details'}
                {loadingDetail && <Loader2 className="animate-spin text-cyan-600 h-4 w-4" />}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {selectedTest && (
              <DetailViewBody onClose={() => setShowViewModal(false)}>
                {selectedTest._offlineSyncStatus && (
                  <div className="mb-3 flex flex-col gap-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Sync Status</span>
                      {selectedTest._offlineSyncStatus === 'pending' ? (
                        <Badge variant="warning" className="text-[10px]">Pending Sync</Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px]">Sync Failed</Badge>
                      )}
                    </div>
                    {selectedTest._offlineSyncStatus === 'failed' && selectedTest._offlineSyncError && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400">
                        {selectedTest._offlineSyncError}
                      </p>
                    )}
                  </div>
                )}
                <DetailViewGrid>
                  <DetailViewField label="Order Number" value={selectedTest.order_number} variant="highlight" />
                  <DetailViewField label="Test Name" value={selectedTest.lab_test?.test_name || selectedTest.test_name} />
                  <DetailViewField label="Test Code" value={selectedTest.lab_test?.test_code || selectedTest.test_code} variant="highlight" />

                  <DetailViewField
                    label="Status"
                    value={selectedTest.status ? getTranslatedStatusLabel(selectedTest.status) : (selectedTest.is_active ? 'Active' : 'Inactive')}
                    variant="badge"
                    badgeActive={selectedTest.status === 'completed' || selectedTest.status === 'ordered' || !!selectedTest.is_active}
                  />
                  <DetailViewField
                    label="Priority"
                    value={selectedTest.priority ? selectedTest.priority.toUpperCase() : undefined}
                    variant="badge"
                    badgeActive={selectedTest.priority === 'urgent' || selectedTest.priority === 'high'}
                  />
                  <DetailViewField label="Category" value={selectedTest.lab_test?.category || selectedTest.category} />
                  <DetailViewField label="Sample Type" value={selectedTest.lab_test?.sample_type || selectedTest.sample_type} variant="mono" />

                  <DetailViewField
                    label="Patient"
                    value={resolveOrderPatientName(selectedTest, patientsList, appointmentsList)}
                  />
                  <DetailViewField
                    label="Doctor"
                    value={(() => {
                      const doctorId = selectedTest.doctor_id;
                      const doc = doctorsList.find(d => d.id === doctorId);
                      return doc ? `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() : (doctorId ? `Doctor #${doctorId}` : undefined);
                    })()}
                  />
                  <DetailViewField
                    label="Appointment ID"
                    value={selectedTest.appointment_id ? `#${selectedTest.appointment_id}` : undefined}
                  />

                  <DetailViewField
                    label="Department"
                    value={(() => {
                      const dept = departments.find(d => d.department_id === (selectedTest.department_id || selectedTest.lab_test?.department_id));
                      return dept ? dept.department_name : undefined;
                    })()}
                  />
                  <DetailViewField label="Price" value={selectedTest.lab_test?.price || selectedTest.price ? `₹${selectedTest.lab_test?.price || selectedTest.price}` : undefined} variant="highlight" />
                  <DetailViewField
                    label="Turnaround Time"
                    value={(selectedTest.lab_test?.turnaround_hours || selectedTest.turnaround_hours) ? `${selectedTest.lab_test?.turnaround_hours || selectedTest.turnaround_hours} hours` : undefined}
                    variant="mono"
                  />
                  <DetailViewField label="Normal Range" value={selectedTest.lab_test?.normal_range || selectedTest.normal_range} />

                  <DetailViewField
                    label="Ordered At"
                    value={selectedTest.ordered_at ? new Date(selectedTest.ordered_at).toLocaleString() : '—'}
                  />
                  <DetailViewField
                    label="Completed At"
                    value={selectedTest.completed_at ? new Date(selectedTest.completed_at).toLocaleString() : '—'}
                  />
                </DetailViewGrid>

                <div className="space-y-1 border-t border-neutral-100 dark:border-white/5 pt-3">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Clinical Notes</span>
                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5 mb-4">
                    <ExpandableText text={selectedTest.notes || 'No notes provided.'} maxLength={100} />
                  </p>

                  {selectedTest.technician_remarks && (
                    <div className="mb-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Technician Remarks</span>
                      <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5">
                        <ExpandableText text={selectedTest.technician_remarks} maxLength={100} />
                      </p>
                    </div>
                  )}

                  {selectedTest.doctor_remarks && (
                    <div className="mb-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Doctor Remarks</span>
                      <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5">
                        <ExpandableText text={selectedTest.doctor_remarks} maxLength={100} />
                      </p>
                    </div>
                  )}

                  <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">Description</span>
                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-line bg-neutral-50 dark:bg-white/5 p-3 rounded-lg border border-neutral-100 dark:border-white/5">
                    <ExpandableText text={selectedTest.lab_test?.description || selectedTest.description || 'No description available for this report.'} maxLength={100} />
                  </p>

                  {activeTab === 'orders' && Boolean(
                    (selectedTest.technician_verified_at || (selectedTest.technician_verified_by != null && Number(selectedTest.technician_verified_by) > 0) || String(selectedTest.status || '').toLowerCase().includes('technician')) &&
                    !(selectedTest.doctor_verified_at || (selectedTest.doctor_verified_by != null && Number(selectedTest.doctor_verified_by) > 0) || String(selectedTest.status || '').toLowerCase() === 'approved')
                  ) && (
                    <div className="pt-4 border-t border-neutral-100 dark:border-white/5">
                      <Button
                        type="button"
                        onClick={() => {
                          setShowViewModal(false);
                          handleOpenVerifyDoctorModal(selectedTest);
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        <CheckCircle size={15} className="mr-2" />
                        {t('labReportsPage.actions.verifyDoctor', 'Verify Lab Report')}
                      </Button>
                    </div>
                  )}
                </div>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Edit/Create Report Sheet */}
      <Sheet open={showEditModal} onOpenChange={(open) => { if (!open) setShowEditModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                {editTest ? (
                  <Edit2 className="text-cyan-600 dark:text-cyan-400" size={20} />
                ) : (
                  <Plus className="text-cyan-600 dark:text-cyan-400" size={20} />
                )}
                {editTest ? 'Edit Lab Order' : 'Create Test Order'}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Select Patient <span className="text-rose-600">*</span>
                </label>
                <SearchableSelect
                  options={patientSelectOptions}
                  value={orderPatientId}
                  onChange={(val) => {
                    setOrderPatientId(val);
                    setOrderAppointmentId('');
                    setLinkedEditAppointment(null);
                  }}
                  placeholder="Select Patient"
                  searchPlaceholder="Search patient by name..."
                  className="w-full text-xs"
                  disabled={Boolean(editTest)}
                />
                {orderErrors.patient && <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.patient}</p>}
              </div>
              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Select Lab Test <span className="text-rose-600">*</span>
                </label>
                <select
                  value={orderLabTestId}
                  onChange={(e) => setOrderLabTestId(e.target.value)}
                  className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white ${orderErrors.labTest ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  required
                >
                  <option value="">Choose Lab Test</option>
                  {dropdownTests.map((t) => (
                    <option key={t.id} value={t.id}>{t.test_name} ({t.category})</option>
                  ))}
                </select>
                {orderErrors.labTest && <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.labTest}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Referring Doctor <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderDoctorId}
                    onChange={(e) => setOrderDoctorId(e.target.value)}
                    className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white disabled:opacity-75 disabled:cursor-not-allowed ${currentUser?.role === 'doctor' ? 'appearance-none' : ''} ${orderErrors.doctor ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    disabled={currentUser?.role === 'doctor'}
                    required
                  >
                    {currentUser?.role === 'doctor' && loggedInDoctor ? (
                      <option value={loggedInDoctor.id}>
                        {`Dr. ${loggedInDoctor.first_name || ''} ${loggedInDoctor.last_name || ''}`.trim() || `Doctor #${loggedInDoctor.id}`}
                      </option>
                    ) : (
                      <>
                        <option value="">Choose Doctor</option>
                        {doctorsList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {`Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim() || `Doctor #${d.id}`}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {orderErrors.doctor && <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.doctor}</p>}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Select Appointment <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderAppointmentId}
                    onChange={(e) => setOrderAppointmentId(e.target.value)}
                    className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white ${orderErrors.appointment ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    required
                  >
                    <option value="">Choose Appointment</option>
                    {filteredOrderAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        Date: {a.appointment_date || a.date || 'N/A'}{a.appointment_time || a.time ? ` - Timing: ${a.appointment_time || a.time}` : ''}
                      </option>
                    ))}
                  </select>
                  {orderErrors.appointment && <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.appointment}</p>}
                </div>
              </div>
              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Priority</label>
                <select
                  className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                  value={orderPriority}
                  onChange={(e) => setOrderPriority(e.target.value as any)}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              {editTest && (
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Status</label>
                  <select
                    className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white disabled:opacity-75 disabled:cursor-not-allowed appearance-none"
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value as any)}
                    disabled
                  >
                    <option value="ordered">Ordered</option>
                    <option value="collected">Collected</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              )}
              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Clinical Notes / Instructions</label>
                <textarea
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full min-h-[80px] rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                  placeholder="Describe context or prep requirements (e.g. 12-hr fasting)..."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowEditModal(false)}
                  className="border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="animate-spin mr-1 h-3 w-3" />
                      Saving...
                    </>
                  ) : (
                    editTest ? 'Save Changes' : 'Create Report'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete Lab Order"
        description="Are you sure you want to delete this lab order? This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      {/* Order Report Form Sheet */}
      <Sheet open={showOrderModal} onOpenChange={(open) => { if (!open) setShowOrderModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <span className="flex items-center gap-2">
                <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                {orderModalMode === 'edit' ? 'Edit Lab Report Order' : 'Order Lab Report'}
              </span>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleOrderSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Select Patient <span className="text-rose-600">*</span>
                </label>
                <SearchableSelect
                  options={patientSelectOptions}
                  value={orderPatientId}
                  onChange={(val) => {
                    setOrderPatientId(val);
                    setOrderAppointmentId('');
                  }}
                  placeholder="Select Patient"
                  searchPlaceholder="Search patient by name..."
                  className="w-full text-xs"
                />
                {orderErrors.patient && (
                  <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.patient}</p>
                )}
              </div>

              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Select Lab Report <span className="text-rose-600">*</span>
                </label>
                <select
                  value={orderLabTestId}
                  onChange={(e) => setOrderLabTestId(e.target.value)}
                  className={`w-full h-10 rounded-xl bg-neutral-50 border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 ${orderErrors.labTest ? 'border-rose-400' : 'border-neutral-200'
                    }`}
                  required
                >
                  <option value="">Choose Lab Report</option>
                  {dropdownTests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.test_name} ({t.category})
                    </option>
                  ))}
                </select>
                {orderErrors.labTest && (
                  <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.labTest}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Referring Doctor <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderDoctorId}
                    onChange={(e) => setOrderDoctorId(e.target.value)}
                    className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white disabled:opacity-75 disabled:cursor-not-allowed ${currentUser?.role === 'doctor' ? 'appearance-none' : ''} ${orderErrors.doctor ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    disabled={currentUser?.role === 'doctor'}
                    required
                  >
                    {currentUser?.role === 'doctor' && loggedInDoctor ? (
                      <option value={loggedInDoctor.id}>
                        {`Dr. ${loggedInDoctor.first_name || ''} ${loggedInDoctor.last_name || ''}`.trim() || `Doctor #${loggedInDoctor.id}`}
                      </option>
                    ) : (
                      <>
                        <option value="">Choose Doctor</option>
                        {doctorsList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {`Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim() || `Doctor #${d.id}`}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {orderErrors.doctor && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.doctor}</p>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    Select Appointment <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={orderAppointmentId}
                    onChange={(e) => setOrderAppointmentId(e.target.value)}
                    className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white ${orderErrors.appointment ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    required
                  >
                    <option value="">Choose Appointment</option>
                    {filteredOrderAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        Date: {a.appointment_date || a.date || 'N/A'}{a.appointment_time || a.time ? ` - Timing: ${a.appointment_time || a.time}` : ''}
                      </option>
                    ))}
                  </select>
                  {orderErrors.appointment && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{orderErrors.appointment}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Priority</label>
                <select
                  className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                  value={orderPriority}
                  onChange={(e) => setOrderPriority(e.target.value as any)}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  Clinical Notes / Instructions
                </label>
                <textarea
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full min-h-[80px] rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                  placeholder="Describe context or prep requirements (e.g. 12-hr fasting)..."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowOrderModal(false)}
                  className="border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
                  disabled={submittingOrder}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  disabled={submittingOrder}
                >
                  {submittingOrder ? (
                    <>
                      <Loader2 className="animate-spin mr-1 h-3 w-3" />
                      {orderModalMode === 'edit' ? 'Saving...' : 'Ordering...'}
                    </>
                  ) : (
                    orderModalMode === 'edit' ? 'Save Changes' : 'Order Report'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Verify Doctor Sheet */}
      <Sheet open={showVerifyDoctorModal && !!verifyingOrder} onOpenChange={(open) => { if (!open) setShowVerifyDoctorModal(false); }}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle size={16} />
              </span>
              <span>Verify Lab Report</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            {verifyingOrder && (
              <>
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 dark:text-neutral-400">Report / Order</span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-white">{verifyingOrder.order_number || `Report #${verifyingOrder.id}`}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 dark:text-neutral-400">Patient</span>
                    <span className="font-semibold text-neutral-900 dark:text-white">{verifyingOrder.patient_name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 dark:text-neutral-400">Test Name</span>
                    <span className="font-medium text-neutral-700 dark:text-neutral-200">{verifyingOrder.lab_test_name}</span>
                  </div>
                  {verifyingOrder.technician_remarks && (
                    <div className="pt-2 border-t border-neutral-200/60 dark:border-white/5">
                      <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block mb-0.5">Technician Remarks:</span>
                      <p className="text-xs text-neutral-700 dark:text-neutral-300 italic bg-white dark:bg-black/20 p-2 rounded-md border border-neutral-200/50 dark:border-white/5">
                        {verifyingOrder.technician_remarks}
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="doctor-verify-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Doctor Remarks <span className="text-neutral-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    id="doctor-verify-remarks"
                    rows={4}
                    value={doctorRemarks}
                    onChange={(e) => setDoctorRemarks(e.target.value)}
                    placeholder="Enter clinical findings, notes or verification remarks..."
                    className="w-full rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 p-3 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none"
                  />
                </div>
              </>
            )}
          </SheetBody>
          <div className="flex items-center justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowVerifyDoctorModal(false)}
              disabled={verifyingAction}
              className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmVerifyDoctor}
              disabled={verifyingAction}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
            >
              {verifyingAction ? (
                <>
                  <Loader2 size={14} className="animate-spin mr-1.5" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle size={14} className="mr-1.5" />
                  Verify & Approve
                </>
              )}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

    </ResponsiveLayout>
  );
}
