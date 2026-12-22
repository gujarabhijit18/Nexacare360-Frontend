import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Barcode,
  BedDouble,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  Edit2,
  Eye,
  FileText,
  FlaskConical,
  LayoutGrid,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
  Upload,
  User,
  UsersRound,
  X,
} from 'lucide-react';
import {
  downloadLabReportFileApi,
  downloadMedicalRecordReportApi,
  downloadPrescriptionApi,
  listDepartmentsApi,
  listDoctorsApi,
  listLabOrdersApi,
  listLabReportsApi,
  listMedicalRecordsApi,
  listMedicinesApi,
  listPrescriptionsApi,
  viewMedicalRecordReportApi,
  type FamilyMember,
  type LabOrder,
  type LabReport,
  type Patient as PatientApi,
  type PatientAppointment,
  type PatientDocument,
  type PatientHistoryItem,
} from '@/api/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatCard } from '@/components/cards/StatCard';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { encodePatientBarcodeValue } from '@/utils/patientBarcode';

export type PatientDetailsTabId =
  | 'overview'
  | 'visits'
  | 'admissions'
  | 'documents'
  | 'prescriptions'
  | 'lab';

interface PatientDetailsViewProps {
  patient: PatientApi | null;
  loading: boolean;
  isNurseView: boolean;
  history: PatientHistoryItem[];
  documents: PatientDocument[];
  familyMembers: FamilyMember[];
  dbDoctors: any[];
  admissionStatus: string;
  showAppointmentsView: boolean;
  loadingAppointments: boolean;
  refreshing: boolean;
  refreshKey: number;
  patientAppointments: PatientAppointment[];
  onRefresh: () => void;
  onToggleAppointmentsView: () => void;
  onBack: () => void;
  onEdit: (patient: PatientApi) => void;
  onDelete: (patientId: number) => void;
  onOpenBarcodeCard: (patient: PatientApi) => void;
  uploadingDoc: boolean;
  downloadingDocId: string | number | null;
  viewingDocId: string | number | null;
  deletingDocId: string | number | null;
  onUploadDocument: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onViewDocument: (docId: string | number, fileName: string, filePath?: string) => void;
  onDownloadDocument: (docId: string | number, fileName: string, filePath?: string) => void;
  onDeleteDocument: (docId: string | number) => void;
  familyName: string;
  familyRelationship: string;
  familyPhone: string;
  familyEmail: string;
  familyFormErrors: Record<string, string | undefined>;
  familySubmitting: boolean;
  deletingFamilyMemberId: number | null;
  onFamilyNameChange: (val: string) => void;
  onFamilyNameBlur: () => void;
  onFamilyRelationshipChange: (val: string) => void;
  onFamilyPhoneChange: (val: string) => void;
  onFamilyPhoneBlur: () => void;
  onFamilyEmailChange: (val: string) => void;
  onFamilyEmailBlur: () => void;
  onAddFamilyMember: (e: React.FormEvent) => void;
  onDeleteFamilyMember: (memberId: number) => void;
}

const TABS: { id: PatientDetailsTabId; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'visits', label: 'Visits & History', icon: Calendar },
  { id: 'admissions', label: 'Admissions & Bed History', icon: BedDouble },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
  { id: 'lab', label: 'Lab & Reports', icon: FlaskConical },
];

const cleanVal = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return '';
  return s;
};

const displayOrDash = (v: unknown): string => cleanVal(v) || '—';

const getPatientFullName = (p: PatientApi): string => {
  const full = `${cleanVal(p.first_name)} ${cleanVal(p.last_name)}`.trim();
  return full || cleanVal(p.name) || cleanVal(p.full_name) || `Patient #${p.id}`;
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const calculateAge = (dob?: string | null): number | null => {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

const formatDisplayDate = (raw?: string | null): string => {
  const s = cleanVal(raw);
  if (!s) return '—';
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return s;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDisplayDateTime = (raw?: string | null): string => {
  const s = cleanVal(raw);
  if (!s) return '—';
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return s;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatTime12h = (rawTime?: string | null): string => {
  const s = cleanVal(rawTime);
  if (!s) return '';
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s);
  if (!match) return s;
  const h24 = parseInt(match[1], 10);
  const mins = match[2];
  if (Number.isNaN(h24)) return s;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mins} ${period}`;
};

const formatFileSize = (bytes?: number | null): string => {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const statusPillClass = (status?: string | null): string => {
  const s = cleanVal(status).toLowerCase();
  if (['active', 'completed', 'approved', 'dispensed', 'discharged', 'verified', 'normal'].includes(s)) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
  }
  if (['cancelled', 'rejected', 'inactive', 'critical'].includes(s)) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
  }
  if (['pending', 'ordered', 'sample_collected', 'in_progress', 'processing', 'scheduled'].includes(s)) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60';
};

const extractList = (res: any): any[] => {
  const data = res?.data ?? res;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const parseMedicalHistoryEntries = (raw?: string | null) => {
  const text = cleanVal(raw);
  if (!text) return { summary: '', events: [] as { tag: string; body: string; notes: string }[] };

  const regex = /\[([^\]]+)\]:\s*/g;
  const matches = Array.from(text.matchAll(regex));
  if (matches.length === 0) {
    return { summary: text, events: [] };
  }

  const firstIndex = matches[0].index ?? 0;
  const summary = text.slice(0, firstIndex).trim();
  const events: { tag: string; body: string; notes: string }[] = [];

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const tag = match[1].trim();
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const chunk = text.slice(start, end).trim();

    const notesMatch = /\b((?:Discharge\s+)?Notes\s*:\s*.*)$/i.exec(chunk);
    const notes = notesMatch ? notesMatch[1].trim() : '';
    const body = notesMatch ? chunk.slice(0, notesMatch.index).trim() : chunk;
    events.push({ tag, body, notes });
  }

  return { summary, events };
};

export const PatientDetailsView: React.FC<PatientDetailsViewProps> = ({
  patient,
  loading,
  isNurseView,
  history,
  documents,
  familyMembers,
  dbDoctors,
  admissionStatus,
  showAppointmentsView,
  loadingAppointments,
  refreshing,
  refreshKey,
  patientAppointments,
  onRefresh,
  onToggleAppointmentsView,
  onBack,
  onEdit,
  onDelete,
  onOpenBarcodeCard,
  uploadingDoc,
  downloadingDocId,
  viewingDocId,
  deletingDocId,
  onUploadDocument,
  onViewDocument,
  onDownloadDocument,
  onDeleteDocument,
  familyName,
  familyRelationship,
  familyPhone,
  familyEmail,
  familyFormErrors,
  familySubmitting,
  deletingFamilyMemberId,
  onFamilyNameChange,
  onFamilyNameBlur,
  onFamilyRelationshipChange,
  onFamilyPhoneChange,
  onFamilyPhoneBlur,
  onFamilyEmailChange,
  onFamilyEmailBlur,
  onAddFamilyMember,
  onDeleteFamilyMember,
}) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<PatientDetailsTabId>('overview');

  // Departments, Doctors & Medicines lookup
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
  const [localDoctors, setLocalDoctors] = useState<any[]>([]);
  const [medicinesList, setMedicinesList] = useState<any[]>([]);

  // Prescriptions state (Tab 5 & Overview count)
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loadingPrescriptions, setLoadingPrescriptions] = useState(false);
  const [prescriptionsError, setPrescriptionsError] = useState<string | null>(null);
  const [prescriptionsLoadedForId, setPrescriptionsLoadedForId] = useState<number | null>(null);
  const prescriptionsRefreshKeyRef = useRef(refreshKey);
  const [downloadingRxId, setDownloadingRxId] = useState<number | string | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<any | null>(null);

  // Lab & Reports state (Tab 6 & Overview count)
  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [labReports, setLabReports] = useState<LabReport[]>([]);
  const [loadingLab, setLoadingLab] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);
  const [labLoadedForId, setLabLoadedForId] = useState<number | null>(null);
  const labRefreshKeyRef = useRef(refreshKey);
  const [actingReportId, setActingReportId] = useState<number | null>(null);

  // Medical records lookup for visit-specific documents
  const [medicalRecords, setMedicalRecords] = useState<any[]>([]);
  const [medicalRecordsLoadedForId, setMedicalRecordsLoadedForId] = useState<number | null>(null);
  const medicalRecordsRefreshKeyRef = useRef(refreshKey);
  const [actingVisitDocKey, setActingVisitDocKey] = useState<string | null>(null);

  const activePatientIdRef = useRef<number | null>(null);
  const patientId = patient?.id ?? null;

  // Reset tab and patient-specific tab data immediately when switching patients
  useEffect(() => {
    activePatientIdRef.current = patientId;
    setActiveTab('overview');
    setPrescriptions([]);
    setPrescriptionsError(null);
    setPrescriptionsLoadedForId(null);
    setSelectedPrescription(null);
    setLabOrders([]);
    setLabReports([]);
    setLabError(null);
    setLabLoadedForId(null);
    setMedicalRecords([]);
    setMedicalRecordsLoadedForId(null);
  }, [patientId]);

  // Load departments, doctors, and medicines for resolving IDs
  useEffect(() => {
    let mounted = true;
    listDepartmentsApi({ page: 1, size: 200 })
      .then((res: any) => {
        if (!mounted) return;
        setDepartmentsList(extractList(res));
      })
      .catch(() => {
        // Non-blocking lookup
      });
    listMedicinesApi({ page: 1, size: 200 })
      .then((res: any) => {
        if (!mounted) return;
        setMedicinesList(extractList(res));
      })
      .catch(() => {
        // Non-blocking lookup
      });
    if (!dbDoctors || dbDoctors.length === 0) {
      listDoctorsApi({ page: 1, size: 200 })
        .then((res: any) => {
          if (!mounted) return;
          setLocalDoctors(extractList(res));
        })
        .catch(() => {
          // Non-blocking lookup
        });
    }
    return () => {
      mounted = false;
    };
  }, [dbDoctors]);

  // Fetch Prescriptions when patient is selected (cached per patientId)
  useEffect(() => {
    if (
      !patientId ||
      (prescriptionsLoadedForId === patientId &&
        prescriptionsRefreshKeyRef.current === refreshKey)
    ) {
      return;
    }

    let cancelled = false;
    prescriptionsRefreshKeyRef.current = refreshKey;
    setLoadingPrescriptions(true);
    setPrescriptionsError(null);

    listPrescriptionsApi({ patient_id: patientId, page: 1, size: 100 })
      .then((res: any) => {
        if (cancelled || activePatientIdRef.current !== patientId) return;
        const items = extractList(res).filter((rx: any) => {
          const rxPatId = rx.patient_id ?? rx.patientId ?? rx.patient?.id;
          return rxPatId == null || Number(rxPatId) === Number(patientId);
        });
        setPrescriptions(items);
        setPrescriptionsLoadedForId(patientId);
      })
      .catch((err: any) => {
        if (cancelled || activePatientIdRef.current !== patientId) return;
        setPrescriptionsError(err?.message || 'Failed to load prescriptions for this patient.');
      })
      .finally(() => {
        if (!cancelled && activePatientIdRef.current === patientId) {
          setLoadingPrescriptions(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, prescriptionsLoadedForId, refreshKey]);

  // Fetch Lab Orders & Lab Reports when patient is selected (cached per patientId)
  useEffect(() => {
    if (
      !patientId ||
      (labLoadedForId === patientId && labRefreshKeyRef.current === refreshKey)
    ) {
      return;
    }

    let cancelled = false;
    labRefreshKeyRef.current = refreshKey;
    setLoadingLab(true);
    setLabError(null);

    Promise.all([
      listLabOrdersApi({ patient_id: patientId, page: 1, size: 100 }).catch((err) => {
        throw err;
      }),
      listLabReportsApi({ page: 1, size: 200 }).catch(() => null),
    ])
      .then(([ordersRes, reportsRes]) => {
        if (cancelled || activePatientIdRef.current !== patientId) return;

        const orders = extractList(ordersRes).filter((o: any) => {
          const oPatId = o.patient_id ?? o.patientId ?? o.patient?.id;
          return Number(oPatId) === Number(patientId);
        }) as LabOrder[];

        const orderIds = new Set(orders.map((o) => Number(o.id)));
        const reports = extractList(reportsRes).filter((r: any) => {
          const rPatId = r.patient_id ?? r.patientId;
          if (rPatId != null && Number(rPatId) === Number(patientId)) return true;
          if (r.test_order_id != null && orderIds.has(Number(r.test_order_id))) return true;
          return false;
        }) as LabReport[];

        setLabOrders(orders);
        setLabReports(reports);
        setLabLoadedForId(patientId);
      })
      .catch((err: any) => {
        if (cancelled || activePatientIdRef.current !== patientId) return;
        setLabError(err?.message || 'Failed to load lab tests and reports.');
      })
      .finally(() => {
        if (!cancelled && activePatientIdRef.current === patientId) {
          setLoadingLab(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, labLoadedForId, refreshKey]);

  // Fetch patient's medical records (for visit-specific attached documents)
  useEffect(() => {
    if (
      !patientId ||
      (medicalRecordsLoadedForId === patientId &&
        medicalRecordsRefreshKeyRef.current === refreshKey)
    ) {
      return;
    }
    let cancelled = false;
    medicalRecordsRefreshKeyRef.current = refreshKey;
    listMedicalRecordsApi({ page: 1, size: 100 })
      .then((res: any) => {
        if (cancelled || activePatientIdRef.current !== patientId) return;
        const items = extractList(res).filter((mr: any) => Number(mr?.patient_id) === Number(patientId));
        setMedicalRecords(items);
        setMedicalRecordsLoadedForId(patientId);
      })
      .catch(() => {
        if (!cancelled && activePatientIdRef.current === patientId) {
          setMedicalRecordsLoadedForId(patientId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [patientId, medicalRecordsLoadedForId, refreshKey]);

  const doctorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    const combinedDocs = [...(dbDoctors || []), ...(localDoctors || [])];
    for (const d of combinedDocs) {
      const id = d?.id ?? d?.doctor_id;
      if (id == null) continue;
      const rawName =
        cleanVal(d.name) ||
        cleanVal(d.full_name) ||
        `${cleanVal(d.first_name)} ${cleanVal(d.last_name)}`.trim() ||
        (d.user ? `${cleanVal(d.user.first_name)} ${cleanVal(d.user.last_name)}`.trim() || cleanVal(d.user.name) : '');
      if (rawName) {
        map.set(String(id), rawName.toLowerCase().startsWith('dr') ? rawName : `Dr. ${rawName}`);
      }
    }
    return map;
  }, [dbDoctors, localDoctors]);

  const departmentNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const dept of departmentsList || []) {
      if (dept?.id != null && cleanVal(dept?.name || dept?.department_name)) {
        map.set(String(dept.id), cleanVal(dept.name || dept.department_name));
      }
    }
    return map;
  }, [departmentsList]);

  const medicineNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const med of medicinesList || []) {
      const id = med?.id ?? med?.medicine_id;
      const name = cleanVal(med?.name || med?.medicine_name);
      if (id != null && name) {
        map.set(String(id), name);
      }
    }
    return map;
  }, [medicinesList]);

  const resolveMedicineName = (item: any): string => {
    const direct = cleanVal(item?.medicine_name || item?.medicine?.name || item?.name);
    if (direct) return direct;
    const medId = item?.medicine_id ?? item?.medicineId ?? item?.medicine?.id;
    if (medId != null) {
      return medicineNameMap.get(String(medId)) || `Medicine #${medId}`;
    }
    return '—';
  };

  const resolveDoctorDisplay = (record: any): string => {
    const direct =
      cleanVal(record?.doctor_name) ||
      cleanVal(record?.doctorName) ||
      cleanVal(record?.doctor) ||
      (record?.doctor && typeof record.doctor === 'object'
        ? `${cleanVal(record.doctor.first_name)} ${cleanVal(record.doctor.last_name)}`.trim() || cleanVal(record.doctor.name)
        : '');
    if (direct) return direct;
    const docId = record?.doctor_id ?? record?.doctorId;
    if (docId != null) {
      return doctorNameMap.get(String(docId)) || `Doctor #${docId}`;
    }
    return '—';
  };

  const resolveDepartmentDisplay = (record: any): string => {
    const direct = cleanVal(record?.department_name) || cleanVal(record?.departmentName);
    if (direct) return direct;
    const deptId = record?.department_id ?? record?.departmentId;
    if (deptId != null) {
      return departmentNameMap.get(String(deptId)) || `Department #${deptId}`;
    }
    return '—';
  };

  // Sorted Visit History (newest first by appointment_date / visit_date / created_at)
  const sortedVisits = useMemo(() => {
    return [...(history || [])].sort((a: any, b: any) => {
      const da = new Date(a.appointment_date || a.visit_date || a.date || a.created_at || 0).getTime();
      const db = new Date(b.appointment_date || b.visit_date || b.date || b.created_at || 0).getTime();
      return (Number.isNaN(db) ? 0 : db) - (Number.isNaN(da) ? 0 : da);
    });
  }, [history]);

  // Combined Admissions & Bed History (from patient.bed_history + admission records in history)
  const bedAndAdmissionRecords = useMemo(() => {
    const bedEntries = Array.isArray(patient?.bed_history) ? patient!.bed_history! : [];
    const historyAdmissions: any[] = sortedVisits.filter(
      (v: any) =>
        cleanVal(v.admission_number) ||
        cleanVal(v.admission_status) ||
        cleanVal(v.recommended_ward) ||
        cleanVal(v.allocated_bed_name) ||
        v.admission_recommended
    );

    if (bedEntries.length === 0 && historyAdmissions.length === 0) {
      return [];
    }

    if (bedEntries.length > 0) {
      return bedEntries.map((bed: any, idx: number) => {
        const matchedVisit = historyAdmissions.find(
          (v: any) =>
            (bed.admission_number && v.admission_number === bed.admission_number) ||
            (bed.bed_name && v.allocated_bed_name === bed.bed_name)
        ) || historyAdmissions[idx];

        return {
          key: `${bed.bed_name || 'bed'}-${bed.admitted_date || idx}`,
          floor_name: cleanVal(bed.floor_name),
          room_name: cleanVal(bed.room_name),
          bed_name: cleanVal(bed.bed_name),
          admitted_date: cleanVal(bed.admitted_date || bed.admission_date),
          discharged_date: cleanVal(bed.discharged_date || bed.discharge_date),
          admission_number: cleanVal(bed.admission_number || matchedVisit?.admission_number),
          admission_status: cleanVal(bed.admission_status || bed.status || matchedVisit?.admission_status),
          admission_reason: cleanVal(bed.admission_reason || matchedVisit?.admission_reason),
          expected_los: bed.expected_los ?? matchedVisit?.expected_los ?? null,
          recommended_ward: cleanVal(bed.recommended_ward || matchedVisit?.recommended_ward),
        };
      });
    }

    return historyAdmissions.map((v: any, idx: number) => ({
      key: `hist-adm-${v.id ?? idx}`,
      floor_name: '',
      room_name: '',
      bed_name: cleanVal(v.allocated_bed_name),
      admitted_date: cleanVal(v.appointment_date || v.visit_date || v.created_at),
      discharged_date: '',
      admission_number: cleanVal(v.admission_number),
      admission_status: cleanVal(v.admission_status),
      admission_reason: cleanVal(v.admission_reason),
      expected_los: v.expected_los ?? null,
      recommended_ward: cleanVal(v.recommended_ward),
    }));
  }, [patient, sortedVisits]);

  // Combined Lab & Report rows (API labOrders + labReports + patient.lab_history)
  const combinedLabRows = useMemo(() => {
    const reportsByOrderId = new Map<number, LabReport>();
    for (const r of labReports) {
      if (r.test_order_id != null) {
        reportsByOrderId.set(Number(r.test_order_id), r);
      }
    }

    const rows: Array<{
      key: string;
      testId: string;
      testName: string;
      category: string;
      orderedDate: string;
      orderingDoctor: string;
      status: string;
      result: string;
      reportDate: string;
      reportNumber: string;
      reportId: number | null;
    }> = [];

    const matchedReportIds = new Set<number>();

    for (const order of labOrders) {
      const linkedReport = reportsByOrderId.get(Number(order.id));
      if (linkedReport) matchedReportIds.add(Number(linkedReport.id));

      rows.push({
        key: `order-${order.id}`,
        testId: cleanVal(order.order_number) || `ORD-${order.id}`,
        testName: cleanVal(order.lab_test?.test_name || order.test_name) || `Lab Test #${order.lab_test_id}`,
        category: cleanVal(order.lab_test?.category),
        orderedDate: cleanVal(order.ordered_at || order.created_at),
        orderingDoctor: resolveDoctorDisplay(order),
        status: cleanVal(linkedReport?.status || order.status),
        result: cleanVal(linkedReport?.summary || order.notes),
        reportDate: cleanVal(linkedReport?.generated_at || linkedReport?.created_at || order.completed_at),
        reportNumber: cleanVal(linkedReport?.report_number),
        reportId: linkedReport?.id ?? null,
      });
    }

    for (const rep of labReports) {
      if (matchedReportIds.has(Number(rep.id))) continue;
      rows.push({
        key: `report-${rep.id}`,
        testId: cleanVal(rep.report_number) || `RPT-${rep.id}`,
        testName: cleanVal(rep.test_name) || 'Lab Report',
        category: '',
        orderedDate: cleanVal(rep.created_at),
        orderingDoctor: cleanVal(rep.doctor_name) || '—',
        status: cleanVal(rep.status),
        result: cleanVal(rep.summary || rep.remarks),
        reportDate: cleanVal(rep.generated_at || rep.created_at),
        reportNumber: cleanVal(rep.report_number),
        reportId: rep.id,
      });
    }

    const legacyLabHistory = Array.isArray((patient as any)?.lab_history) ? (patient as any).lab_history : [];
    if (rows.length === 0 && legacyLabHistory.length > 0) {
      legacyLabHistory.forEach((lh: any, idx: number) => {
        rows.push({
          key: `lh-${lh.id ?? idx}`,
          testId: cleanVal(lh.order_number || lh.report_number || lh.id) || `LAB-${idx + 1}`,
          testName: cleanVal(lh.test_name || lh.lab_test?.test_name || lh.name) || 'Lab Test',
          category: cleanVal(lh.category || lh.lab_test?.category),
          orderedDate: cleanVal(lh.ordered_at || lh.date || lh.created_at),
          orderingDoctor: resolveDoctorDisplay(lh),
          status: cleanVal(lh.status),
          result: cleanVal(lh.result || lh.summary || lh.notes),
          reportDate: cleanVal(lh.report_date || lh.generated_at || lh.completed_at),
          reportNumber: cleanVal(lh.report_number),
          reportId: typeof lh.report_id === 'number' ? lh.report_id : null,
        });
      });
    }

    return rows;
  }, [labOrders, labReports, patient, doctorNameMap]);

  const consultationsCount = useMemo(() => {
    return sortedVisits.filter((v: any) => {
      const st = cleanVal(v.appointment_status || v.status).toLowerCase();
      return st !== 'cancelled';
    }).length;
  }, [sortedVisits]);

  const handleDownloadPrescriptionPdf = async (rx: any) => {
    const rxId = rx?.id;
    if (!rxId) return;
    setDownloadingRxId(rxId);
    try {
      const { blob, filename } = await downloadPrescriptionApi(rxId, {
        hospitalId: rx.hospital_id,
      });
      if (!(blob instanceof Blob) || blob.size === 0) {
        toast.error('Prescription PDF is empty.');
        return;
      }
      saveBlob(blob, filename || `prescription_${rx.prescription_number || rxId}.pdf`);
      toast.success('Prescription downloaded');
    } catch (err) {
      showApiError(err, 'Failed to download prescription PDF');
    } finally {
      setDownloadingRxId(null);
    }
  };

  const handleLabReportAction = async (reportId: number, mode: 'view' | 'download', reportNumber?: string) => {
    setActingReportId(reportId);
    try {
      const { blob, filename } = await downloadLabReportFileApi(reportId);
      if (!(blob instanceof Blob) || blob.size === 0) {
        toast.error('Lab report document is unavailable.');
        return;
      }
      if (mode === 'view') {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        toast.success('Lab report opened');
      } else {
        saveBlob(blob, filename || `${reportNumber || `lab_report_${reportId}`}.pdf`);
        toast.success('Lab report downloaded');
      }
    } catch (err) {
      showApiError(err, 'Failed to access lab report');
    } finally {
      setActingReportId(null);
    }
  };

  type VisitDocEntry = {
    key: string;
    name: string;
    sourceLabel: string;
    kind: 'patient_doc' | 'medical_record' | 'lab_report' | 'prescription';
    id: string | number;
    filePath?: string;
    reportNumber?: string;
    prescription?: any;
  };

  const getVisitSpecificDocuments = (visit: any): VisitDocEntry[] => {
    const visitId = visit?.appointment_id ?? visit?.appointmentId ?? visit?.id;
    const visitNum = visitId != null && Number.isFinite(Number(visitId)) ? Number(visitId) : null;
    const apptNumber = cleanVal(visit?.appointment_number);
    const result: VisitDocEntry[] = [];
    const seen = new Set<string>();

    const pushUnique = (entry: VisitDocEntry) => {
      if (seen.has(entry.key)) return;
      seen.add(entry.key);
      result.push(entry);
    };

    const inlineDocs = Array.isArray(visit?.documents)
      ? visit.documents
      : Array.isArray(visit?.attachments)
        ? visit.attachments
        : [];
    inlineDocs.forEach((doc: any, idx: number) => {
      const docId = doc?.id ?? `inline-${idx}`;
      const name = cleanVal(doc?.file_name || doc?.document_name || doc?.name) || `Document #${idx + 1}`;
      pushUnique({
        key: `pdoc-${docId}`,
        name,
        sourceLabel: cleanVal(doc?.document_type) || 'Document',
        kind: 'patient_doc',
        id: docId,
        filePath: doc?.file_path || doc?.url || doc?.file_url,
      });
    });

    (documents || []).forEach((doc: any, idx: number) => {
      const docApptId = doc?.appointment_id ?? doc?.appointmentId ?? doc?.visit_id ?? doc?.visitId;
      const docApptNum = cleanVal(doc?.appointment_number);
      const matchesById = visitNum != null && docApptId != null && Number(docApptId) === visitNum;
      const matchesByNum = Boolean(apptNumber && docApptNum && docApptNum === apptNumber);
      if (!matchesById && !matchesByNum) return;
      const docId = doc?.id ?? `doc-${idx}`;
      const name = cleanVal(doc?.file_name || doc?.document_name || doc?.name) || `Document #${idx + 1}`;
      pushUnique({
        key: `pdoc-${docId}`,
        name,
        sourceLabel: cleanVal(doc?.document_type) || 'Document',
        kind: 'patient_doc',
        id: docId,
        filePath: doc?.file_path || doc?.url || doc?.file_url,
      });
    });

    if (visitNum != null) {
      (medicalRecords || []).forEach((mr: any) => {
        if (mr?.appointment_id == null || Number(mr.appointment_id) !== visitNum) return;
        const name = cleanVal(mr.file_name || mr.report_title);
        if (!name && !cleanVal(mr.file_path)) return;
        pushUnique({
          key: `mr-${mr.id}`,
          name: name || `Medical Record #${mr.id}`,
          sourceLabel: cleanVal(mr.report_type) || 'Medical Record',
          kind: 'medical_record',
          id: mr.id,
        });
      });

      const reportsByOrderId = new Map<number, LabReport>();
      for (const r of labReports) {
        if (r.test_order_id != null) reportsByOrderId.set(Number(r.test_order_id), r);
      }
      (labOrders || []).forEach((order) => {
        if (order?.appointment_id == null || Number(order.appointment_id) !== visitNum) return;
        const linked = reportsByOrderId.get(Number(order.id));
        if (!linked?.id) return;
        pushUnique({
          key: `lab-${linked.id}`,
          name: cleanVal(linked.report_number || order.lab_test?.test_name || order.test_name) || `Lab Report #${linked.id}`,
          sourceLabel: 'Lab Report',
          kind: 'lab_report',
          id: linked.id,
          reportNumber: linked.report_number,
        });
      });

      (prescriptions || []).forEach((rx: any, idx: number) => {
        const rxApptId = rx?.appointment_id ?? rx?.appointmentId;
        const rxApptNum = cleanVal(rx?.appointment_number);
        const matchesById = rxApptId != null && Number(rxApptId) === visitNum;
        const matchesByNum = Boolean(apptNumber && rxApptNum && rxApptNum === apptNumber);
        if (!matchesById && !matchesByNum) return;
        const rxId = rx?.id ?? `rx-${idx}`;
        const rxNum = cleanVal(rx?.prescription_number);
        pushUnique({
          key: `rx-${rxId}`,
          name: rxNum ? `prescription_${rxNum}.pdf` : `Prescription #${rxId}`,
          sourceLabel: 'Prescription',
          kind: 'prescription',
          id: rxId,
          prescription: rx,
        });
      });
    }

    return result;
  };

  const handleVisitDocumentAction = async (entry: VisitDocEntry, mode: 'view' | 'download') => {
    if (entry.kind === 'patient_doc') {
      if (mode === 'view') {
        onViewDocument(entry.id, entry.name, entry.filePath);
      } else {
        onDownloadDocument(entry.id, entry.name, entry.filePath);
      }
      return;
    }

    if (entry.kind === 'lab_report') {
      await handleLabReportAction(Number(entry.id), mode, entry.reportNumber);
      return;
    }

    if (entry.kind === 'prescription' && entry.prescription) {
      if (mode === 'view') {
        setSelectedPrescription(entry.prescription);
      } else {
        await handleDownloadPrescriptionPdf(entry.prescription);
      }
      return;
    }

    setActingVisitDocKey(entry.key);
    try {
      if (mode === 'view') {
        const res = await viewMedicalRecordReportApi(entry.id);
        if (res?.blob instanceof Blob && res.blob.size > 0) {
          const url = URL.createObjectURL(res.blob);
          window.open(url, '_blank', 'noopener,noreferrer');
          setTimeout(() => URL.revokeObjectURL(url), 60_000);
          toast.success('Document opened');
        } else if (res?.url) {
          window.open(res.url, '_blank', 'noopener,noreferrer');
          toast.success('Document opened');
        } else {
          toast.error('Document content unavailable to view');
        }
      } else {
        const blob = await downloadMedicalRecordReportApi(entry.id);
        if (!(blob instanceof Blob) || blob.size === 0) {
          toast.error('Document is empty.');
          return;
        }
        saveBlob(blob, entry.name || `medical_record_${entry.id}`);
        toast.success('Document downloaded');
      }
    } catch (err) {
      showApiError(err, 'Failed to access visit document');
    } finally {
      setActingVisitDocKey(null);
    }
  };

  if (loading && !patient) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-500">
        <Loader2 className="animate-spin text-blue-600" size={28} />
        <p className="text-sm font-medium">Loading patient details...</p>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <AlertCircle className="mx-auto text-rose-500" size={32} />
        <p className="text-sm font-semibold text-neutral-800 dark:text-white">
          Patient details could not be loaded.
        </p>
        <Button variant="outline" onClick={onBack} className="rounded-xl">
          <ArrowLeft size={14} className="mr-1.5" /> Back to Patient Management
        </Button>
      </div>
    );
  }

  const fullName = getPatientFullName(patient);
  const initials = getInitials(fullName);
  const age = calculateAge(patient.dob);
  const fullAddress = [
    cleanVal(patient.address),
    cleanVal(patient.city),
    cleanVal(patient.state),
    cleanVal(patient.pincode),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="w-full min-w-0 pb-8 space-y-4 font-sans antialiased">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-neutral-500 hover:text-blue-600 dark:text-neutral-400 dark:hover:text-blue-400 font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Patient Management</span>
          </button>
          <ChevronRight size={15} className="text-neutral-400 shrink-0" />
          <span className="font-bold text-neutral-900 dark:text-white truncate">Patient Details</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton
            onRefresh={onRefresh}
            loading={loading || refreshing}
            className="h-9 min-h-9 rounded-xl border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-white/10 dark:bg-slate-900 dark:text-neutral-300 dark:hover:bg-slate-800"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={onToggleAppointmentsView}
            className={`rounded-xl border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold ${
              showAppointmentsView ? 'bg-blue-50 dark:bg-blue-950/50' : 'bg-white dark:bg-slate-900'
            }`}
          >
            <Calendar size={14} className="mr-1.5 shrink-0" />
            {showAppointmentsView ? 'Back to Details' : 'View Appointments'}
          </Button>

          {encodePatientBarcodeValue(patient) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpenBarcodeCard(patient)}
              className="rounded-xl border-cyan-200 dark:border-cyan-800 bg-white dark:bg-slate-900 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-xs font-semibold"
            >
              <Barcode size={14} className="mr-1.5 shrink-0" />
              Barcode Card
            </Button>
          )}

          {!isNurseView && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEdit(patient)}
                className="rounded-xl border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 text-xs font-semibold"
              >
                <Edit2 size={14} className="mr-1.5 shrink-0" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => onDelete(patient.id)}
                className="rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold"
              >
                <Trash2 size={14} className="mr-1.5 shrink-0" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Patient Header Card */}
      <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:px-5 sm:py-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-0">
          <div className="flex items-center gap-3.5 min-w-0 lg:pr-6 shrink-0">
            <div className="h-14 w-14 rounded-full bg-blue-100/90 dark:bg-blue-950/70 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-center shrink-0">
              <span className="text-lg font-bold text-blue-700 dark:text-blue-300">{initials}</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white truncate">
                  {fullName}
                </h1>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusPillClass(patient.status)}`}>
                  {displayOrDash(patient.status)}
                </span>
              </div>
              <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400 mt-0.5">
                {cleanVal(patient.patient_code) || `#${patient.id}`}
              </p>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center lg:justify-between lg:border-l lg:border-neutral-200/80 dark:lg:border-white/10 lg:pl-6 gap-3 lg:gap-0 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 border-t lg:border-t-0 pt-3 lg:pt-0 border-neutral-100 dark:border-white/10 min-w-0">
            <div className="flex items-center gap-2 lg:pr-4">
              <User size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="font-medium whitespace-nowrap">{displayOrDash(patient.gender)}</span>
            </div>
            <div className="flex items-center gap-2 lg:border-l lg:border-neutral-200/80 dark:lg:border-white/10 lg:px-4">
              <Calendar size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <div className="leading-tight">
                <span className="font-medium block whitespace-nowrap">{age !== null ? `${age} Years` : '—'}</span>
                {cleanVal(patient.dob) && (
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block whitespace-nowrap">
                    ({formatDisplayDate(patient.dob)})
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 lg:border-l lg:border-neutral-200/80 dark:lg:border-white/10 lg:px-4">
              <Droplets size={15} className="text-rose-500 shrink-0" />
              <span className="font-semibold whitespace-nowrap">{displayOrDash(patient.blood_group)}</span>
            </div>
            <div className="flex items-center gap-2 lg:border-l lg:border-neutral-200/80 dark:lg:border-white/10 lg:px-4">
              <Activity size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="leading-tight">
                <span className="font-semibold block whitespace-nowrap">
                  BP: {displayOrDash((patient as any).blood_pressure)}
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block whitespace-nowrap">
                  Wt: {cleanVal((patient as any).weight) ? `${(patient as any).weight} kg` : '—'}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-0.5 col-span-2 sm:col-span-1 lg:border-l lg:border-neutral-200/80 dark:lg:border-white/10 lg:pl-4 min-w-0 max-w-[230px]">
              <div className="flex items-center gap-1.5">
                <Phone size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="font-mono text-xs font-medium whitespace-nowrap">{displayOrDash(patient.phone)}</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate text-xs font-medium" title={fullAddress || undefined}>{fullAddress || '—'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Appointments Panel when View Appointments is toggled */}
      {showAppointmentsView ? (
        <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
            <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <Calendar size={16} className="text-blue-600" />
              Patient Appointments — {fullName}
            </h2>
            <Button size="sm" variant="outline" onClick={onToggleAppointmentsView} className="rounded-xl text-xs">
              Back to Tabs
            </Button>
          </div>
          {loadingAppointments ? (
            <div className="flex justify-center py-10 gap-2 text-neutral-400">
              <Loader2 className="animate-spin" size={18} />
              <span className="text-sm">Loading appointments...</span>
            </div>
          ) : patientAppointments.length === 0 ? (
            <div className="text-center py-10 text-neutral-400">
              <Calendar size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">No appointments found for this patient.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {patientAppointments.map((appt: any, idx: number) => (
                <div
                  key={appt.id ?? idx}
                  className="rounded-xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-800/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-900 dark:text-white">
                      {formatDisplayDate(appt.appointment_date)} {appt.appointment_time ? `· ${appt.appointment_time}` : ''}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusPillClass(appt.appointment_status)}`}>
                      {displayOrDash(appt.appointment_status || 'Scheduled')}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    <span className="font-semibold">Doctor:</span> {resolveDoctorDisplay(appt)}
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    <span className="font-semibold">Type:</span> {displayOrDash(appt.appointment_type)}
                  </p>
                  {cleanVal(appt.notes) && (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">{appt.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Six Horizontal Tabs */}
          <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-1.5 shadow-sm overflow-x-auto">
            <div className="flex items-center min-w-max lg:min-w-0 lg:w-full lg:divide-x lg:divide-neutral-200/70 dark:lg:divide-white/10">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer lg:flex-1 ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-white/5 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={15} className="shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* 6 Summary Cards (3 top + 3 bottom) + Clinical Information */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                <div className="xl:col-span-7 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center">
                  <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    <StatCard
                      title="Total Visits"
                      value={sortedVisits.length}
                      icon={Calendar}
                      color="indigo"
                      onClick={() => setActiveTab('visits')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />

                    <StatCard
                      title="Total Admissions"
                      value={bedAndAdmissionRecords.length}
                      icon={BedDouble}
                      color="emerald"
                      onClick={() => setActiveTab('admissions')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />

                    <StatCard
                      title="Consultations"
                      value={consultationsCount}
                      icon={Stethoscope}
                      color="purple"
                      onClick={() => setActiveTab('visits')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />

                    <StatCard
                      title="Documents"
                      value={documents.length}
                      icon={FileText}
                      color="blue"
                      onClick={() => setActiveTab('documents')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />

                    <StatCard
                      title="Lab Reports"
                      value={loadingLab && labLoadedForId !== patientId ? '...' : combinedLabRows.length}
                      icon={FlaskConical}
                      color="sky"
                      onClick={() => setActiveTab('lab')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />

                    <StatCard
                      title="Prescriptions"
                      value={loadingPrescriptions && prescriptionsLoadedForId !== patientId ? '...' : prescriptions.length}
                      icon={Pill}
                      color="violet"
                      onClick={() => setActiveTab('prescriptions')}
                      role="button"
                      tabIndex={0}
                      className="cursor-pointer !p-3.5"
                    />
                  </div>
                </div>

                {/* Clinical Information */}
                <div className="xl:col-span-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-white/10">
                    <div className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <FileText size={15} />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">Clinical Information</h2>
                  </div>

                  {/* Row 1: Diagnosis / Allergies / Chronic Disease */}
                  <div className="px-4 py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-3 border-b border-slate-100 dark:border-white/10 text-xs">
                    <div className="min-w-0">
                      <span className="text-slate-500 dark:text-neutral-400 block mb-0.5">Diagnosis</span>
                      {cleanVal(patient.diagnosis) ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800 max-w-full truncate">
                          {patient.diagnosis}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-900 dark:text-white">—</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 dark:text-neutral-400 block mb-0.5">Allergies</span>
                      <span className="font-semibold text-slate-900 dark:text-white break-words">{displayOrDash(patient.allergies)}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 dark:text-neutral-400 block mb-0.5">Chronic Disease</span>
                      <span className="font-semibold text-slate-900 dark:text-white break-words">{displayOrDash(patient.chronic_disease)}</span>
                    </div>
                  </div>

                  {/* Row 2: Structured Medical History */}
                  <div className="px-4 py-2.5 text-xs">
                    <span className="text-slate-500 dark:text-neutral-400 block mb-1.5">Medical History</span>
                    {(() => {
                      const parsed = parseMedicalHistoryEntries(patient.medical_history);
                      if (!parsed.summary && parsed.events.length === 0) {
                        return <span className="font-semibold text-slate-900 dark:text-white">—</span>;
                      }
                      if (parsed.events.length === 0) {
                        return <p className="font-semibold text-slate-900 dark:text-white break-words leading-relaxed">{parsed.summary}</p>;
                      }
                      return (
                        <div className="max-h-36 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/40 dark:bg-slate-800/40 divide-y divide-slate-100 dark:divide-white/5">
                          {parsed.summary && (
                            <div className="px-3 py-2 font-semibold text-slate-900 dark:text-white break-words">
                              {parsed.summary}
                            </div>
                          )}
                          {parsed.events.map((ev, idx) => {
                            const isDischarge = ev.tag.toLowerCase().includes('discharge');
                            return (
                              <div key={`${ev.tag}-${idx}`} className="px-3 py-2 space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className={`h-2 w-2 rounded-full shrink-0 ${isDischarge ? 'bg-amber-600' : 'bg-blue-600'}`} />
                                  <span className="font-bold text-slate-900 dark:text-white">{ev.tag}</span>
                                </div>
                                {ev.body && (
                                  <p className="text-slate-700 dark:text-neutral-300 break-words leading-snug">{ev.body}</p>
                                )}
                                {ev.notes && (
                                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 break-words leading-snug">{ev.notes}</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Overview Bottom Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Visit History Timeline */}
                <div className="lg:col-span-5 rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-white/10">
                    <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                      <Calendar size={16} className="text-blue-600" />
                      Visit History
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('visits')}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  {sortedVisits.length === 0 ? (
                    <div className="py-10 text-center text-neutral-400 flex-1 flex flex-col items-center justify-center">
                      <Clock size={28} className="mb-2 opacity-40" />
                      <p className="text-xs font-medium">No visit history available for this patient.</p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {sortedVisits.slice(0, 4).map((v: any, idx: number) => {
                        const visitStatus =
                          cleanVal(v.appointment_status) ||
                          cleanVal(v.status) ||
                          cleanVal(v.queue_status) ||
                          cleanVal(v.admission_status) ||
                          cleanVal(v.appointment_type) ||
                          'Consultation';
                        const formattedTime = formatTime12h(v.appointment_time);
                        return (
                          <div key={v.id ?? idx} className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-700 pb-4 last:pb-0">
                            <span
                              className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-white dark:bg-slate-900 border-[3px] ${
                                idx === 0 ? 'border-emerald-600' : 'border-blue-600'
                              }`}
                            />
                            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-white/5 pb-3 last:border-b-0 last:pb-0">
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                                  {formatDisplayDate(v.appointment_date || v.visit_date || v.date)}
                                  {formattedTime ? `, ${formattedTime}` : ''}
                                </p>
                                <p className="text-[13px] font-bold text-slate-800 dark:text-neutral-200 mt-0.5 leading-snug">
                                  {displayOrDash(v.appointment_type || v.consultation_type || v.diagnosis || 'Consultation')}
                                  {cleanVal(v.appointment_number) ? ` · ${v.appointment_number}` : ''}
                                </p>
                                <p className="text-xs font-medium text-slate-600 dark:text-neutral-400 mt-1 flex items-center gap-1.5">
                                  <User size={13} className="shrink-0 text-slate-500" />
                                  <span className="truncate">{resolveDoctorDisplay(v)}</span>
                                </p>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-xs font-semibold border capitalize shrink-0 ${statusPillClass(visitStatus)}`}>
                                {visitStatus}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Column: Admission & Bed History + Documents */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Admission & Bed History Summary */}
                  <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-white/10">
                      <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                        <BedDouble size={16} className="text-blue-600" />
                        Admission & Bed History
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('admissions')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                      >
                        View All
                      </button>
                    </div>

                    {bedAndAdmissionRecords.length === 0 ? (
                      <div className="py-8 text-center text-neutral-400">
                        <BedDouble size={28} className="mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-medium">No admission or bed history found.</p>
                      </div>
                    ) : (
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-neutral-100 dark:border-white/10 text-neutral-500 dark:text-neutral-400">
                              <th className="py-2 pr-3 font-semibold">#</th>
                              <th className="py-2 pr-3 font-semibold">Admission Date</th>
                              <th className="py-2 pr-3 font-semibold">Discharge Date</th>
                              <th className="py-2 pr-3 font-semibold">Bed / Room / Floor</th>
                              <th className="py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                            {bedAndAdmissionRecords.slice(0, 3).map((rec, idx) => (
                              <tr key={rec.key}>
                                <td className="py-2.5 pr-3 font-mono text-neutral-500">{idx + 1}</td>
                                <td className="py-2.5 pr-3 text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                                  {formatDisplayDate(rec.admitted_date)}
                                </td>
                                <td className="py-2.5 pr-3 text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                                  {formatDisplayDate(rec.discharged_date)}
                                </td>
                                <td className="py-2.5 pr-3 text-neutral-800 dark:text-neutral-200">
                                  {[rec.bed_name, rec.room_name, rec.floor_name].filter(Boolean).join(' · ') || '—'}
                                </td>
                                <td className="py-2.5">
                                  {rec.admission_status ? (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusPillClass(rec.admission_status)}`}>
                                      {rec.admission_status}
                                    </span>
                                  ) : (
                                    <span className="text-neutral-400">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Documents Summary */}
                  <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-white/10">
                      <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                        <FileText size={16} className="text-blue-600" />
                        Documents
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('documents')}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                      >
                        View All
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                      {!isNurseView && (
                        <label className="sm:col-span-4 rounded-xl border-2 border-dashed border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30 p-4 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors">
                          {uploadingDoc ? (
                            <Loader2 size={20} className="animate-spin text-blue-600" />
                          ) : (
                            <Upload size={20} className="text-blue-600" />
                          )}
                          <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                            {uploadingDoc ? 'Uploading...' : 'Upload Document'}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            disabled={uploadingDoc}
                            onChange={onUploadDocument}
                          />
                        </label>
                      )}

                      <div className={`${!isNurseView ? 'sm:col-span-8' : 'sm:col-span-12'} space-y-2`}>
                        {documents.length === 0 ? (
                          <div className="h-full min-h-[88px] rounded-xl border border-neutral-100 dark:border-white/10 bg-neutral-50/60 dark:bg-slate-800/40 flex items-center justify-center text-xs text-neutral-400">
                            No documents available for this patient.
                          </div>
                        ) : (
                          documents.slice(0, 3).map((doc: any, idx: number) => {
                            const docId = doc.id ?? idx;
                            const name = cleanVal(doc.file_name || doc.document_name || doc.name) || `Document #${idx + 1}`;
                            const uploadedAt = formatDisplayDateTime(doc.uploaded_at || doc.created_at);
                            const sizeText = formatFileSize(doc.file_size);
                            return (
                              <div
                                key={docId}
                                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-800/40 px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="h-9 w-9 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                    <FileText size={16} />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{name}</p>
                                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                                      {uploadedAt}{sizeText ? ` (${sizeText})` : ''}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onViewDocument(docId, name, doc.file_path)}
                                    disabled={viewingDocId === docId}
                                    title="View Document"
                                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-slate-600 hover:text-blue-600 hover:border-blue-200 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
                                  >
                                    {viewingDocId === docId ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDownloadDocument(docId, name, doc.file_path)}
                                    disabled={downloadingDocId === docId}
                                    title="Download Document"
                                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 text-slate-600 hover:text-emerald-600 hover:border-emerald-200 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
                                  >
                                    {downloadingDocId === docId ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Family & Guardian Information */}
              {(familyMembers.length > 0 || !isNurseView || patient.guardian_patient_id || patient.relationship_to_guardian) && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/10">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <UsersRound size={16} className="text-blue-600" />
                      <span>Family Members</span>
                      {familyMembers.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-bold border border-blue-100 dark:border-blue-800/60">
                          {familyMembers.length}
                        </span>
                      )}
                    </h2>
                  </div>

                  {(patient.guardian_patient_id || patient.relationship_to_guardian) && (
                    <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-neutral-300 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-white/10">
                      <span>
                        <strong className="text-slate-500">Guardian Patient ID:</strong>{' '}
                        {displayOrDash(patient.guardian_patient_id)}
                      </span>
                      <span>
                        <strong className="text-slate-500">Relationship:</strong>{' '}
                        {displayOrDash(patient.relationship_to_guardian)}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Family Members List */}
                    <div className={`${!isNurseView ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-2.5`}>
                      {familyMembers.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-slate-800/30 py-8 px-4 text-center text-slate-400">
                          <UsersRound size={26} className="mx-auto mb-1.5 opacity-40" />
                          <p className="text-xs font-medium">No family members listed.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {familyMembers.map((fm: any, idx: number) => {
                            const fmName = cleanVal(fm.full_name || fm.name) || 'Family Member';
                            const fmInitials = getInitials(fmName);
                            const rel = cleanVal(fm.relationship_type || fm.relationship) || 'Member';
                            return (
                              <div
                                key={fm.id ?? idx}
                                className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-slate-800/40 p-3 text-xs"
                              >
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  <div className="h-8 w-8 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-[10px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
                                    {fmInitials}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-slate-900 dark:text-white truncate">{fmName}</span>
                                      <Badge variant="secondary" className="text-[10px]">{rel}</Badge>
                                    </div>
                                    {cleanVal(fm.phone) && (
                                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 font-mono flex items-center gap-1 mt-1">
                                        <Phone size={10} className="shrink-0" />
                                        <span>{fm.phone}</span>
                                      </p>
                                    )}
                                    {cleanVal(fm.email) && (
                                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5 truncate">
                                        <Mail size={10} className="shrink-0" />
                                        <span className="truncate">{fm.email}</span>
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {!isNurseView && fm.id != null && (
                                  <button
                                    type="button"
                                    disabled={deletingFamilyMemberId === fm.id}
                                    onClick={() => onDeleteFamilyMember(fm.id)}
                                    title="Delete Family Member"
                                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer disabled:opacity-50"
                                  >
                                    {deletingFamilyMemberId === fm.id ? (
                                      <Loader2 size={12} className="animate-spin" />
                                    ) : (
                                      <Trash2 size={12} />
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Add Family Member Form */}
                    {!isNurseView && (
                      <form
                        noValidate
                        onSubmit={onAddFamilyMember}
                        className="lg:col-span-5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                          <Plus size={13} className="text-blue-600" />
                          <span>Add Family Member</span>
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <Input
                              placeholder="Full name *"
                              value={familyName}
                              onBlur={onFamilyNameBlur}
                              onChange={(e) => onFamilyNameChange(e.target.value)}
                              className={`h-9 text-xs bg-white dark:bg-slate-900 dark:text-white dark:border-white/10 ${
                                familyFormErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : ''
                              }`}
                            />
                            {familyFormErrors.fullName && (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">
                                {familyFormErrors.fullName}
                              </p>
                            )}
                          </div>
                          <div>
                            <select
                              className="w-full h-9 rounded-lg border border-slate-200 dark:border-white/10 px-2.5 text-xs bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              value={familyRelationship}
                              onChange={(e) => onFamilyRelationshipChange(e.target.value)}
                            >
                              {['Spouse', 'Parent', 'Child', 'Sibling', 'Other'].map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <Input
                              type="tel"
                              placeholder="Phone (10 digits) *"
                              value={familyPhone}
                              onBlur={onFamilyPhoneBlur}
                              onChange={(e) => onFamilyPhoneChange(e.target.value)}
                              className={`h-9 text-xs bg-white dark:bg-slate-900 dark:text-white dark:border-white/10 ${
                                familyFormErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : ''
                              }`}
                            />
                            {familyFormErrors.phone && (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">
                                {familyFormErrors.phone}
                              </p>
                            )}
                          </div>
                          <div>
                            <Input
                              type="email"
                              placeholder="Email (optional)"
                              value={familyEmail}
                              onBlur={onFamilyEmailBlur}
                              onChange={(e) => onFamilyEmailChange(e.target.value)}
                              className={`h-9 text-xs bg-white dark:bg-slate-900 dark:text-white dark:border-white/10 ${
                                familyFormErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : ''
                              }`}
                            />
                            {familyFormErrors.email && (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">
                                {familyFormErrors.email}
                              </p>
                            )}
                          </div>
                        </div>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={familySubmitting}
                          className="w-full h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          {familySubmitting ? (
                            <>
                              <Loader2 size={13} className="animate-spin mr-1.5" />
                              Adding...
                            </>
                          ) : (
                            <>
                              <Plus size={13} className="mr-1.5" />
                              Add Member
                            </>
                          )}
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VISITS & HISTORY */}
          {activeTab === 'visits' && (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Calendar size={16} className="text-blue-600" />
                  Visits & Clinical History ({sortedVisits.length})
                </h2>
              </div>

              {sortedVisits.length === 0 ? (
                <div className="py-14 text-center text-neutral-400">
                  <Calendar size={34} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">No visit history available for this patient.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedVisits.map((v: any, idx: number) => (
                    <div
                      key={v.id ?? idx}
                      className="rounded-xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-800/40 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/60 dark:border-white/10 pb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-lg border border-blue-200/70 dark:border-blue-800/60">
                            {displayOrDash(v.appointment_number || `Visit #${v.id ?? idx + 1}`)}
                          </span>
                          <span className="text-xs font-semibold text-neutral-800 dark:text-white">
                            {formatDisplayDate(v.appointment_date || v.visit_date || v.date)}
                          </span>
                          {cleanVal(v.appointment_time) && (
                            <span className="text-xs font-mono text-neutral-500">{v.appointment_time}</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cleanVal(v.appointment_status || v.status) && (
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusPillClass(v.appointment_status || v.status)}`}>
                              {v.appointment_status || v.status}
                            </span>
                          )}
                          {cleanVal(v.queue_status) && (
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusPillClass(v.queue_status)}`}>
                              Queue: {v.queue_status}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-neutral-500 block">Doctor</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">{resolveDoctorDisplay(v)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Department</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">{resolveDepartmentDisplay(v)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Appointment / Consultation Type</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {displayOrDash(v.appointment_type)} · {displayOrDash(v.consultation_type)}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Queue Token / Triage Level</span>
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {displayOrDash(v.queue_token)} · {displayOrDash(v.triage_level)}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Symptoms</span>
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">{displayOrDash(v.symptoms)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Notes</span>
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">{displayOrDash(v.notes)}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Admission Status / Number</span>
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">
                            {displayOrDash(v.admission_status)}
                            {cleanVal(v.admission_number) ? ` (${v.admission_number})` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Recommended Ward / Expected LOS</span>
                          <span className="font-medium text-neutral-800 dark:text-neutral-200">
                            {displayOrDash(v.recommended_ward)}
                            {v.expected_los != null ? ` · ${v.expected_los} days` : ''}
                          </span>
                        </div>
                        {cleanVal(v.admission_reason) && (
                          <div className="sm:col-span-2">
                            <span className="text-neutral-500 block">Admission Reason</span>
                            <span className="font-medium text-neutral-800 dark:text-neutral-200">{v.admission_reason}</span>
                          </div>
                        )}
                        {cleanVal(v.triage_notes) && (
                          <div className="sm:col-span-2">
                            <span className="text-neutral-500 block">Triage Notes</span>
                            <span className="font-medium text-neutral-800 dark:text-neutral-200">{v.triage_notes}</span>
                          </div>
                        )}
                      </div>

                      {/* Specific Visit Documents */}
                      {(() => {
                        const visitDocs = getVisitSpecificDocuments(v);
                        return (
                          <div className="pt-2.5 border-t border-neutral-200/60 dark:border-white/10 space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                              <FileText size={12} className="text-blue-600" />
                              Visit Documents {visitDocs.length > 0 ? `(${visitDocs.length})` : ''}
                            </span>
                            {visitDocs.length === 0 ? (
                              <p className="text-[11px] text-neutral-400 italic">No documents attached to this visit.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {visitDocs.map((vDoc) => {
                                  const isBusy =
                                    actingVisitDocKey === vDoc.key ||
                                    (vDoc.kind === 'patient_doc' && (viewingDocId === vDoc.id || downloadingDocId === vDoc.id)) ||
                                    (vDoc.kind === 'lab_report' && actingReportId === Number(vDoc.id));
                                  return (
                                    <div
                                      key={vDoc.key}
                                      className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <FileText size={14} className="text-blue-600 shrink-0" />
                                        <div className="min-w-0">
                                          <p className="font-semibold text-slate-900 dark:text-white truncate">{vDoc.name}</p>
                                          <p className="text-[10px] text-slate-500 dark:text-neutral-400">{vDoc.sourceLabel}</p>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleVisitDocumentAction(vDoc, 'view')}
                                          title="View Document"
                                          className="h-7 w-7 rounded-md border border-slate-200 dark:border-white/10 text-slate-600 hover:text-blue-600 hover:border-blue-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                                        >
                                          {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleVisitDocumentAction(vDoc, 'download')}
                                          title="Download Document"
                                          className="h-7 w-7 rounded-md border border-slate-200 dark:border-white/10 text-slate-600 hover:text-emerald-600 hover:border-emerald-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                                        >
                                          <Download size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ADMISSIONS & BED HISTORY */}
          {activeTab === 'admissions' && (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <BedDouble size={16} className="text-blue-600" />
                  Admissions & Bed History ({bedAndAdmissionRecords.length})
                </h2>
              </div>

              {bedAndAdmissionRecords.length === 0 ? (
                <div className="py-14 text-center text-neutral-400">
                  <BedDouble size={34} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">No admission or bed history available for this patient.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 bg-neutral-50/80 dark:bg-slate-800/50">
                        <th className="py-2.5 px-3 font-semibold">Admission No.</th>
                        <th className="py-2.5 px-3 font-semibold">Floor</th>
                        <th className="py-2.5 px-3 font-semibold">Room</th>
                        <th className="py-2.5 px-3 font-semibold">Bed</th>
                        <th className="py-2.5 px-3 font-semibold">Admission Date</th>
                        <th className="py-2.5 px-3 font-semibold">Discharge Date</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold">Ward / LOS</th>
                        <th className="py-2.5 px-3 font-semibold">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                      {bedAndAdmissionRecords.map((rec) => (
                        <tr key={rec.key} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-3 px-3 font-mono font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                            {displayOrDash(rec.admission_number)}
                          </td>
                          <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300">{displayOrDash(rec.floor_name)}</td>
                          <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300">{displayOrDash(rec.room_name)}</td>
                          <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-white">{displayOrDash(rec.bed_name)}</td>
                          <td className="py-3 px-3 font-mono text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                            {rec.admitted_date || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                            {rec.discharged_date || '—'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {rec.admission_status ? (
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusPillClass(rec.admission_status)}`}>
                                {rec.admission_status}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300">
                            {displayOrDash(rec.recommended_ward)}
                            {rec.expected_los != null ? ` (${rec.expected_los}d)` : ''}
                          </td>
                          <td className="py-3 px-3 text-neutral-600 dark:text-neutral-400 max-w-[220px]">
                            {displayOrDash(rec.admission_reason)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <FileText size={16} className="text-blue-600" />
                  Patient Documents ({documents.length})
                </h2>
                {!isNurseView && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors">
                    {uploadingDoc ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span>{uploadingDoc ? 'Uploading...' : 'Upload Document'}</span>
                    <input type="file" className="hidden" disabled={uploadingDoc} onChange={onUploadDocument} />
                  </label>
                )}
              </div>

              {documents.length === 0 ? (
                <div className="py-14 text-center text-neutral-400">
                  <FileText size={34} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">No documents available for this patient.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 bg-neutral-50/80 dark:bg-slate-800/50">
                        <th className="py-2.5 px-3 font-semibold">Document Name</th>
                        <th className="py-2.5 px-3 font-semibold">Document Type</th>
                        <th className="py-2.5 px-3 font-semibold">Uploaded Date</th>
                        <th className="py-2.5 px-3 font-semibold">File Size</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                      {documents.map((doc: any, idx: number) => {
                        const docId = doc.id ?? idx;
                        const name = cleanVal(doc.file_name || doc.document_name || doc.name) || `Document #${idx + 1}`;
                        return (
                          <tr key={docId} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                            <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-white">{name}</td>
                            <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300">
                              {displayOrDash(doc.document_type || doc.category || doc.mime_type)}
                            </td>
                            <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                              {formatDisplayDateTime(doc.uploaded_at || doc.created_at)}
                            </td>
                            <td className="py-3 px-3 font-mono text-neutral-500">
                              {formatFileSize(doc.file_size) || '—'}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onViewDocument(docId, name, doc.file_path)}
                                  disabled={viewingDocId === docId}
                                  className="h-7 px-2.5 rounded-lg text-[11px]"
                                >
                                  {viewingDocId === docId ? <Loader2 size={12} className="animate-spin mr-1" /> : <Eye size={12} className="mr-1" />}
                                  View
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onDownloadDocument(docId, name, doc.file_path)}
                                  disabled={downloadingDocId === docId}
                                  className="h-7 px-2.5 rounded-lg text-[11px]"
                                >
                                  {downloadingDocId === docId ? <Loader2 size={12} className="animate-spin mr-1" /> : <Download size={12} className="mr-1" />}
                                  Download
                                </Button>
                                {!isNurseView && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => onDeleteDocument(docId)}
                                    disabled={deletingDocId === docId}
                                    className="h-7 px-2 rounded-lg text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50"
                                  >
                                    {deletingDocId === docId ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: PRESCRIPTIONS */}
          {activeTab === 'prescriptions' && (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Pill size={16} className="text-blue-600" />
                  Prescriptions ({prescriptions.length})
                </h2>
              </div>

              {loadingPrescriptions ? (
                <div className="flex justify-center py-12 gap-2 text-neutral-400">
                  <Loader2 className="animate-spin text-blue-600" size={20} />
                  <span className="text-sm">Loading prescriptions...</span>
                </div>
              ) : prescriptionsError ? (
                <div className="py-10 text-center text-rose-600 text-sm">{prescriptionsError}</div>
              ) : prescriptions.length === 0 ? (
                <div className="py-14 text-center text-neutral-400">
                  <Pill size={34} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">No prescriptions available for this patient.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 bg-neutral-50/80 dark:bg-slate-800/50">
                        <th className="py-2.5 px-3 font-semibold">Patient Name</th>
                        <th className="py-2.5 px-3 font-semibold">Doctor Name</th>
                        <th className="py-2.5 px-3 font-semibold">Medicine</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                      {prescriptions.map((rx: any, idx: number) => {
                        const items: any[] = Array.isArray(rx.items) ? rx.items : [];
                        const medicineNames = items.map(resolveMedicineName).filter((n) => n && n !== '—');
                        const medicineSummary =
                          medicineNames.length === 0
                            ? '—'
                            : medicineNames.length === 1
                              ? medicineNames[0]
                              : `${medicineNames[0]} (+${medicineNames.length - 1} more)`;
                        return (
                          <tr key={rx.id ?? idx} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                            <td className="py-3 px-3">
                              <p className="font-semibold text-neutral-900 dark:text-white">{fullName}</p>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono mt-0.5">
                                {cleanVal(rx.prescription_number) || `RX-${rx.id}`} · {formatDisplayDate(rx.start_date || rx.created_at)}
                              </p>
                            </td>
                            <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300 font-medium">
                              {resolveDoctorDisplay(rx)}
                            </td>
                            <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-white" title={medicineNames.join(', ')}>
                              {medicineSummary}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${statusPillClass(rx.status)}`}>
                                {displayOrDash(rx.status)}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedPrescription(rx)}
                                  className="h-7 px-2.5 rounded-lg text-[11px] border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40"
                                >
                                  <Eye size={12} className="mr-1" /> View
                                </Button>
                                {rx.id != null && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleDownloadPrescriptionPdf(rx)}
                                    disabled={downloadingRxId === rx.id}
                                    className="h-7 px-2.5 rounded-lg text-[11px]"
                                  >
                                    {downloadingRxId === rx.id ? <Loader2 size={12} className="animate-spin mr-1" /> : <Download size={12} className="mr-1" />}
                                    PDF
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: LAB & REPORTS */}
          {activeTab === 'lab' && (
            <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <FlaskConical size={16} className="text-blue-600" />
                  Lab Tests & Reports ({combinedLabRows.length})
                </h2>
              </div>

              {loadingLab ? (
                <div className="flex justify-center py-12 gap-2 text-neutral-400">
                  <Loader2 className="animate-spin text-blue-600" size={20} />
                  <span className="text-sm">Loading lab tests and reports...</span>
                </div>
              ) : labError ? (
                <div className="py-10 text-center text-rose-600 text-sm">{labError}</div>
              ) : combinedLabRows.length === 0 ? (
                <div className="py-14 text-center text-neutral-400">
                  <FlaskConical size={34} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-semibold">No lab tests or reports available for this patient.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 bg-neutral-50/80 dark:bg-slate-800/50">
                        <th className="py-2.5 px-3 font-semibold">Lab Test ID</th>
                        <th className="py-2.5 px-3 font-semibold">Test Name</th>
                        <th className="py-2.5 px-3 font-semibold">Category</th>
                        <th className="py-2.5 px-3 font-semibold">Ordered Date</th>
                        <th className="py-2.5 px-3 font-semibold">Ordering Doctor</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold">Result / Summary</th>
                        <th className="py-2.5 px-3 font-semibold">Report Date</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Report</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                      {combinedLabRows.map((row) => (
                        <tr key={row.key} className="hover:bg-neutral-50/70 dark:hover:bg-white/[0.02]">
                          <td className="py-3 px-3 font-mono font-semibold text-neutral-900 dark:text-white whitespace-nowrap">
                            {row.testId}
                          </td>
                          <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-white">{row.testName}</td>
                          <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300">{displayOrDash(row.category)}</td>
                          <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                            {formatDisplayDate(row.orderedDate)}
                          </td>
                          <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300">{row.orderingDoctor}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${statusPillClass(row.status)}`}>
                              {displayOrDash(row.status)}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300 max-w-[200px]">
                            {displayOrDash(row.result)}
                          </td>
                          <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                            {formatDisplayDate(row.reportDate)}
                          </td>
                          <td className="py-3 px-3">
                            {row.reportId ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleLabReportAction(row.reportId!, 'view', row.reportNumber)}
                                  disabled={actingReportId === row.reportId}
                                  className="h-7 px-2.5 rounded-lg text-[11px]"
                                >
                                  <Eye size={12} className="mr-1" /> View
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleLabReportAction(row.reportId!, 'download', row.reportNumber)}
                                  disabled={actingReportId === row.reportId}
                                  className="h-7 px-2.5 rounded-lg text-[11px]"
                                >
                                  <Download size={12} className="mr-1" /> Download
                                </Button>
                              </div>
                            ) : (
                              <span className="text-neutral-400 block text-right">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Prescription View Modal */}
      {selectedPrescription && createPortal(
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                <span className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Pill size={16} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Prescription Details
                  </h3>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-neutral-400">
                    {cleanVal(selectedPrescription.prescription_number) || `RX-${selectedPrescription.id}`} · {formatDisplayDate(selectedPrescription.start_date || selectedPrescription.created_at)}
                  </p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${statusPillClass(selectedPrescription.status)}`}>
                  {displayOrDash(selectedPrescription.status)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPrescription(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-slate-800/40 p-3.5">
                <div>
                  <span className="text-slate-500 dark:text-neutral-400 block">Patient Name</span>
                  <span className="font-bold text-slate-900 dark:text-white">{fullName}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-neutral-400 block">Doctor Name</span>
                  <span className="font-bold text-slate-900 dark:text-white">{resolveDoctorDisplay(selectedPrescription)}</span>
                </div>
                {cleanVal(selectedPrescription.diagnosis) && (
                  <div>
                    <span className="text-slate-500 dark:text-neutral-400 block">Diagnosis</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{selectedPrescription.diagnosis}</span>
                  </div>
                )}
                {cleanVal(selectedPrescription.instructions) && (
                  <div>
                    <span className="text-slate-500 dark:text-neutral-400 block">General Instructions</span>
                    <span className="font-medium text-slate-800 dark:text-neutral-200">{selectedPrescription.instructions}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                  Prescribed Medicines ({Array.isArray(selectedPrescription.items) ? selectedPrescription.items.length : 0})
                </h4>
                {Array.isArray(selectedPrescription.items) && selectedPrescription.items.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-neutral-400 bg-slate-50/80 dark:bg-slate-800/50">
                          <th className="py-2.5 px-3 font-semibold">Medicine</th>
                          <th className="py-2.5 px-3 font-semibold">Dosage</th>
                          <th className="py-2.5 px-3 font-semibold">Frequency</th>
                          <th className="py-2.5 px-3 font-semibold">Duration</th>
                          <th className="py-2.5 px-3 font-semibold">Time of Day</th>
                          <th className="py-2.5 px-3 font-semibold">Meal Timing</th>
                          <th className="py-2.5 px-3 font-semibold">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {selectedPrescription.items.map((it: any, mIdx: number) => (
                          <tr key={it.id ?? mIdx}>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                              {resolveMedicineName(it)}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-neutral-300">{displayOrDash(it.dosage)}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-neutral-300">{displayOrDash(it.frequency)}</td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-neutral-300">
                              {it.duration_days != null ? `${it.duration_days} Days` : displayOrDash(it.duration)}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-neutral-300">{displayOrDash(it.time_of_day)}</td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-neutral-300">{displayOrDash(it.meal_timing)}</td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-neutral-400">{displayOrDash(it.instructions)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic py-4 text-center">No medicine items listed.</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-white/10 bg-slate-50/50 dark:bg-slate-800/30">
              {selectedPrescription.id != null && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleDownloadPrescriptionPdf(selectedPrescription)}
                  disabled={downloadingRxId === selectedPrescription.id}
                  className="rounded-xl text-xs font-semibold"
                >
                  {downloadingRxId === selectedPrescription.id ? (
                    <Loader2 size={13} className="animate-spin mr-1.5" />
                  ) : (
                    <Download size={13} className="mr-1.5" />
                  )}
                  Download PDF
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => setSelectedPrescription(null)}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Close
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
