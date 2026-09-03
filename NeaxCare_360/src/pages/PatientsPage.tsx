import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Activity, Phone, Mail, Clock,
  UserCheck, Users, Heart, ShieldAlert, Edit2, Trash2,
  MapPin, User, FileText, LayoutList, Grid, LayoutGrid,
  Loader2, RefreshCw, Upload, Download, UsersRound, Calendar, Eye,
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Pagination } from '@/components/ui/Pagination';
import { getUpdateSuccessMessage, SuccessPopup } from '@/utils/updateSuccess';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  listPatientsApi,
  searchPatientsApi,
  filterPatientsApi,
  getPatientByIdApi,
  createPatientApi,
  updatePatientApi,
  deletePatientApi,
  getPatientHistoryApi,
  getPatientAppointmentsApi,
  listPatientDocumentsApi,
  viewPatientDocumentApi,
  getPatientDocumentViewUrl,
  deletePatientDocumentApi,
  downloadPatientDocumentApi,
  getPatientDocumentDownloadUrl,
  uploadPatientDocumentApi,
  listFamilyMembersApi,
  addFamilyMemberApi,
  deleteFamilyMemberApi,
  listDoctorsApi,
  listAppointmentsApi,
  getApiErrorMessage,
  clearApiCache,
} from '@/api/api';
import type {
  Patient as PatientApi,
  PaginatedPatients,
  PatientHistoryItem,
  PatientAppointment,
  PatientDocument,
  FamilyMember,
  PatientStatus,
} from '@/api/api';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as const;
const GENDERS = ['Male', 'Female', 'Other'] as const;

function displayName(p: PatientApi) {
  const rawName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
  if (!rawName) return '';
  return rawName
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function ageFromDob(dob?: string): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return Math.max(0, age);
}

function formatDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function unwrapPaginated(res: any): PaginatedPatients {
  if (!res) {
    return { items: [], total: 0, page: 1, size: 20, pages: 1 };
  }
  const data = res?.data?.items ? res.data : res?.items ? res : res?.data ?? res;
  let items: any[] = [];
  if (Array.isArray(data?.items)) {
    items = data.items;
  } else if (Array.isArray(res?.items)) {
    items = res.items;
  } else if (Array.isArray(data)) {
    items = data;
  } else if (Array.isArray(res)) {
    items = res;
  } else if (data && typeof data === 'object' && (data.id || data.patient_code || data.first_name)) {
    items = [data];
  }

  return {
    items,
    total: data?.total ?? res?.total ?? items.length,
    page: data?.page ?? res?.page ?? 1,
    size: data?.size ?? res?.size ?? 20,
    pages: data?.pages ?? res?.pages ?? 1,
  };
}

function statusBadgeVariant(status: string): 'success' | 'secondary' | 'destructive' {
  if (status === 'active') return 'success';
  if (status === 'inactive') return 'secondary';
  return 'secondary';
}

function format10DigitPhone(phone?: string): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits || '—';
}

function isValidCity(city: string | null | undefined): boolean {
  if (!city) return false;
  const trimmed = city.trim();
  if (!trimmed) return false;
  const invalidPlaceholders = ['—', '-', '--', 'n/a', 'na', 'null', 'undefined', 'none', 'unknown'];
  return !invalidPlaceholders.includes(trimmed.toLowerCase());
}

function mapPatientToTableRow(p: PatientApi) {
  return {
    id: p.patient_code ?? String(p.id),
    numericId: p.id,
    name: displayName(p),
    age: ageFromDob(p.dob),
    gender: p.gender,
    phone: format10DigitPhone(p.phone),
    status: p.status,
    room: p.city || '—',
    doctor: p.blood_group || '—',
    risk: '—',
    lastVisit: formatDate(p.created_at),
    critical: false,
  };
}

function getPhoneError(number: string): string | undefined {
  if (!number.trim()) return 'Mobile number is required.';
  if (!/^\d{10}$/.test(number)) return 'Enter exactly 10 digits.';
  if (!/^[6-9]/.test(number)) return 'Number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getEmergencyPhoneError(number: string): string | undefined {
  const trimmed = number.trim();
  if (!trimmed) return undefined;
  if (!/^\d{10}$/.test(trimmed)) return 'Enter exactly 10 digits.';
  if (!/^[6-9]/.test(trimmed)) return 'Number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getEmailError(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 254) return 'Email cannot exceed 254 characters.';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(trimmed)) return 'Enter a valid email address (e.g. name@example.com).';
  const parts = trimmed.split('@');
  if (parts.length === 2) {
    const [local, domain] = parts;
    if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
      return 'Enter a valid email address.';
    }
    if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
      return 'Enter a valid email domain.';
    }
    const domainParts = domain.split('.');
    const tld = domainParts[domainParts.length - 1];
    if (/^\d+$/.test(tld)) return 'Invalid top-level domain extension.';
  }
  return undefined;
}

function getFamilyNameError(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 100) return 'Full name cannot exceed 100 characters.';
  if (!/^[a-zA-Z\s.'-]+$/.test(trimmed)) return 'Name can only contain letters, spaces, dots, and hyphens.';
  const lettersOnly = trimmed.replace(/[\s.'-]/g, '');
  if (lettersOnly.length < 2) return 'Full name must contain at least 2 letters.';
  const uniqueChars = new Set(lettersOnly.toLowerCase());
  if (uniqueChars.size === 1 && lettersOnly.length > 3) return 'Please enter a valid full name.';
  return undefined;
}

function getPincodeError(pincode: string): string | undefined {
  const trimmed = pincode.trim();
  if (!trimmed) return undefined;
  if (!/^\d{6}$/.test(trimmed)) return 'Pincode must be 6 digits.';
  return undefined;
}

function getAddressError(addr: string): string | undefined {
  const trimmed = addr.trim();
  if (!trimmed) {
    return 'Address is required.';
  }
  if (trimmed.length < 10) {
    return 'Address must be at least 10 characters long.';
  }
  if (trimmed.length > 255) {
    return 'Address cannot exceed 255 characters.';
  }
  const allowedRegex = /^[A-Za-z0-9\s,./#-]+$/;
  if (!allowedRegex.test(trimmed)) {
    return 'Address contains invalid characters.';
  }
  const uniqueChars = new Set(trimmed.replace(/[\s,./#-]/g, ''));
  if (uniqueChars.size <= 1) {
    return 'Please enter a valid address.';
  }
  return undefined;
}

function hasActiveFilters(
  filters: {
    gender: string;
    blood_group: string;
    city: string;
    state: string;
    status: string;
  },
  fromDate = '',
  toDate = ''
) {
  return (
    filters.gender !== 'All' ||
    filters.blood_group !== 'All' ||
    filters.city.trim() !== '' ||
    filters.state.trim() !== '' ||
    filters.status !== 'All' ||
    fromDate !== '' ||
    toDate !== ''
  );
}

function isPatientInDateRange(patient: PatientApi, fromDateStr: string, toDateStr: string): boolean {
  if (!fromDateStr && !toDateStr) return true;

  const rawDate = patient.created_at || (patient as any).registered_at || (patient as any).created_date || (patient as any).date;
  if (!rawDate) return true;

  let pDateStr = '';
  try {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      pDateStr = d.toISOString().split('T')[0];
    } else {
      pDateStr = String(rawDate).split('T')[0];
    }
  } catch {
    pDateStr = String(rawDate).split('T')[0];
  }

  if (!pDateStr) return true;

  if (fromDateStr && pDateStr < fromDateStr) return false;
  if (toDateStr && pDateStr > toDateStr) return false;

  return true;
}

function isPatientAccessibleByDoctor(
  patient: PatientApi,
  currentUser: any,
  doctorList: any[],
  doctorAppointments: any[]
): boolean {
  if (!currentUser || (currentUser.role !== 'doctor' && currentUser.role_name !== 'doctor')) {
    return true;
  }

  const curEmail = (currentUser.email || '').toLowerCase();
  const curName = (currentUser.name || currentUser.full_name || '').toLowerCase().replace(/^dr\.\s*/, '');
  const curUserId = String(currentUser.id || '');

  const matchedDoc = doctorList.find(
    (d: any) =>
      String(d.id) === curUserId ||
      String(d.user_id) === curUserId ||
      (d.email || '').toLowerCase() === curEmail ||
      `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().trim() === curName
  );
  const docIdStr = matchedDoc ? String(matchedDoc.id) : curUserId;

  const pDocId = String((patient as any).doctor_id || (patient as any).assigned_doctor_id || '');
  if (pDocId && pDocId === docIdStr) return true;

  const pDocName = String((patient as any).doctor_name || (patient as any).doctor || (patient as any).primaryDoctor || '').toLowerCase();
  if (pDocName && curName && (pDocName.includes(curName) || curName.includes(pDocName.replace(/^dr\.\s*/, '')))) {
    return true;
  }

  const pIdStr = String(patient.id);
  const hasApptWithDoc = doctorAppointments.some((appt: any) => {
    const apptPId = String(appt.patient_id || appt.patientId || appt.patient?.id || '');
    const apptDId = String(appt.doctor_id || appt.doctorId || appt.doctor?.id || '');
    const apptDName = String(appt.doctor_name || appt.doctorName || '').toLowerCase();

    const matchesPatient = apptPId === pIdStr || (patient.patient_code && apptPId === patient.patient_code);
    const matchesDoc =
      (docIdStr && apptDId === docIdStr) ||
      (curEmail && (appt.doctor_email || '').toLowerCase() === curEmail) ||
      (curName && apptDName && (apptDName.includes(curName) || curName.includes(apptDName.replace(/^dr\.\s*/, ''))));

    return matchesPatient && matchesDoc;
  });

  if (hasApptWithDoc) return true;

  if (pDocId && pDocId !== docIdStr) return false;

  const hasApptWithOtherDocOnly = doctorAppointments.some((appt: any) => {
    const apptPId = String(appt.patient_id || appt.patientId || '');
    return apptPId === pIdStr;
  });
  if (!hasApptWithOtherDocOnly && (patient as any).doctor_id === undefined) {
    return true;
  }

  return false;
}

export function PatientsPage() {
  const { activeRole, currentUser } = useApp();
  const [patients, setPatients] = useState<PatientApi[]>([]);
  const [allPatients, setAllPatients] = useState<PatientApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Summary Card API State Metrics
  const [totalPatientsCount, setTotalPatientsCount] = useState<number | null>(null);
  const [apiActiveCount, setApiActiveCount] = useState<number | null>(null);
  const [apiInactiveCount, setApiInactiveCount] = useState<number | null>(null);
  const [apiCityCount, setApiCityCount] = useState<number | null>(null);

  const applyPatientApiCounts = useCallback((res: any, isUnfiltered: boolean = false) => {
    if (!res) return;
    const data = res?.data ?? res;
    if (isUnfiltered && typeof data.total === 'number') {
      setTotalPatientsCount(data.total);
    }
    if (typeof data.active_count === 'number') {
      setApiActiveCount(data.active_count);
    }
    if (typeof data.inactive_count === 'number') {
      setApiInactiveCount(data.inactive_count);
    }
    if (typeof data.cities_count === 'number') {
      setApiCityCount(data.cities_count);
    }
  }, []);

  // Date Range Filter States
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedFromDate, setAppliedFromDate] = useState('');
  const [appliedToDate, setAppliedToDate] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  // Doctor-specific filtering data states
  const [dbDoctors, setDbDoctors] = useState<any[]>([]);
  const [dbAppointments, setDbAppointments] = useState<any[]>([]);
  const dbDoctorsRef = useRef<any[]>([]);
  const dbAppointmentsRef = useRef<any[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });
  const [sortBy] = useState('created_at');
  const [sortOrder] = useState<'asc' | 'desc'>('desc');

  const [activeView, setActiveView] = useState<'table' | 'card' | 'grid'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState({
    gender: 'All',
    blood_group: 'All',
    city: '',
    state: '',
    status: 'All',
  });

  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientDetail, setPatientDetail] = useState<PatientApi | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [history, setHistory] = useState<PatientHistoryItem[]>([]);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [documentUploading, setDocumentUploading] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<string | number | null>(null);
  const [viewingDocId, setViewingDocId] = useState<string | number | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | number | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<PatientAppointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [showAppointmentsView, setShowAppointmentsView] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingPatientId, setEditingPatientId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);
  const [isDeletingPatient, setIsDeletingPatient] = useState(false);
  const { toast } = useToast();

  const [successPopupOpen, setSuccessPopupOpen] = useState(false);
  const [successPopupConfig, setSuccessPopupConfig] = useState<{
    title: string;
    type: 'create' | 'update' | 'delete';
    patientInfo: PatientApi | null;
  } | null>(null);

  const documentInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [chronicDisease, setChronicDisease] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [insuranceNumber, setInsuranceNumber] = useState('');
  const [patientStatus, setPatientStatus] = useState<PatientStatus>('active');

  const [familyName, setFamilyName] = useState('');
  const [familyRelationship, setFamilyRelationship] = useState('Spouse');
  const [familyPhone, setFamilyPhone] = useState('');
  const [familyEmail, setFamilyEmail] = useState('');
  const [familySubmitting, setFamilySubmitting] = useState(false);
  const [deletingFamilyMemberId, setDeletingFamilyMemberId] = useState<number | null>(null);
  const [familyFormErrors, setFamilyFormErrors] = useState<Record<string, string | undefined>>({});

  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  const handleDownloadDocument = async (docId: string | number, fileName: string, fallbackFileUrl?: string) => {
    if (!selectedPatientId) return;
    setDownloadingDocId(docId);
    try {
      const res: any = await downloadPatientDocumentApi(selectedPatientId, docId);
      let blob: Blob;
      if (res instanceof Blob) {
        blob = res;
      } else if (res?.data instanceof Blob) {
        blob = res.data;
      } else if (typeof res === 'string' && res.startsWith('http')) {
        window.open(res, '_blank');
        showToast('Document download started', 'success');
        return;
      } else {
        blob = new Blob([typeof res === 'string' ? res : JSON.stringify(res, null, 2)], {
          type: 'application/octet-stream',
        });
      }
      const url = window.URL.createObjectURL(blob);
      const element = document.createElement('a');
      element.href = url;
      element.download = fileName || 'patient_document';
      document.body.appendChild(element);
      element.click();
      element.remove();
      window.URL.revokeObjectURL(url);
      showToast('Document downloaded successfully', 'success');
    } catch (err) {
      console.error('Download document error:', err);
      const directUrl = fallbackFileUrl || (selectedPatientId ? getPatientDocumentDownloadUrl(selectedPatientId, docId) : '');
      if (directUrl) {
        window.open(directUrl, '_blank');
        showToast('Document download initiated via direct link', 'success');
      } else {
        const msg = getApiErrorMessage(err);
        showToast(msg || 'Failed to download document', 'error');
      }
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleViewDocument = async (docId: string | number, fileName: string, fallbackFileUrl?: string) => {
    if (!selectedPatientId) return;
    setViewingDocId(docId);
    try {
      const res: any = await viewPatientDocumentApi(selectedPatientId, docId);
      if (res instanceof Blob) {
        const url = window.URL.createObjectURL(res);
        window.open(url, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (res?.data instanceof Blob) {
        const url = window.URL.createObjectURL(res.data);
        window.open(url, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (typeof res === 'string' && (res.startsWith('http') || res.startsWith('data:'))) {
        window.open(res, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (res?.url || res?.data?.url) {
        window.open(res?.url || res?.data?.url, '_blank');
        showToast('Document viewer opened', 'success');
      } else {
        const directUrl = fallbackFileUrl || (selectedPatientId ? getPatientDocumentViewUrl(selectedPatientId, docId) : '');
        if (directUrl) {
          window.open(directUrl, '_blank');
          showToast('Document viewer opened', 'success');
        } else {
          showToast('Document content unavailable to view', 'error');
        }
      }
    } catch (err) {
      console.error('View document error:', err);
      const directUrl = fallbackFileUrl || (selectedPatientId ? getPatientDocumentViewUrl(selectedPatientId, docId) : '');
      if (directUrl) {
        window.open(directUrl, '_blank');
        showToast('Document opened in new tab', 'success');
      } else {
        const msg = getApiErrorMessage(err);
        showToast(msg || 'Failed to view document', 'error');
      }
    } finally {
      setViewingDocId(null);
    }
  };

  const handleDeleteDocument = async (docId: string | number) => {
    if (!selectedPatientId) return;
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    setDeletingDocId(docId);
    try {
      const res: any = await deletePatientDocumentApi(selectedPatientId, docId);
      if (res?.success || res?.data?.success || res?.status === 200 || res?.message?.toLowerCase().includes('success')) {
        showToast(res?.message || 'Document deleted successfully', 'success');
        setDocuments((prev) => prev.filter((d, idx) => String(d.id ?? idx) !== String(docId)));
      } else {
        setDocuments((prev) => prev.filter((d, idx) => String(d.id ?? idx) !== String(docId)));
        showToast('Document deleted successfully', 'success');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      showToast(msg || 'Failed to delete document', 'error');
    } finally {
      setDeletingDocId(null);
    }
  };


  useEffect(() => {
    if (activeRole === 'doctor' || currentUser?.role === 'doctor') {
      listDoctorsApi({ page: 1, size: 200 })
        .then((res) => {
          const items = unwrapPaginated(res).items || [];
          dbDoctorsRef.current = items;
          setDbDoctors(items);
        })
        .catch(() => { });
      listAppointmentsApi({ page: 1, size: 20 })
        .then((res) => {
          const items = res?.data?.items || (Array.isArray(res?.data) ? res.data : []);
          dbAppointmentsRef.current = items;
          setDbAppointments(items);
        })
        .catch(() => { });
    }
  }, [activeRole, currentUser?.role, currentUser?.id]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [debouncedSearch, filters, appliedFromDate, appliedToDate]);

  const tableData = useMemo(() => {
    return patients.map((p, idx) => {
      const baseRow = mapPatientToTableRow(p);
      return {
        ...baseRow,
        srNo: (pagination.page - 1) * pagination.size + idx + 1
      };
    });
  }, [patients, pagination.page, pagination.size]);

  const uniqueCities = useMemo(() => {
    const listToUse = allPatients.length > 0 ? allPatients : patients;
    const set = new Set(
      listToUse
        .map((p) => p.city)
        .filter((c) => isValidCity(c))
        .map((c) => c!.trim())
    );
    return Array.from(set).sort();
  }, [allPatients, patients]);

  const fetchPatients = useCallback(async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      if (isManualRefresh) {
        clearApiCache('/patients');
        clearApiCache('/doctors');
        clearApiCache('/appointments');
      }

      const isDoctor = activeRole === 'doctor' || currentUser?.role === 'doctor' || (currentUser as any)?.role_name === 'doctor';
      if (isManualRefresh && isDoctor) {
        try {
          const [docRes, apptRes] = await Promise.all([
            listDoctorsApi({ page: 1, size: 200 }),
            listAppointmentsApi({ page: 1, size: 20 }),
          ]);
          const docItems = unwrapPaginated(docRes).items || [];
          const apptItems = apptRes?.data?.items || (Array.isArray(apptRes?.data) ? apptRes.data : []);
          dbDoctorsRef.current = docItems;
          setDbDoctors(docItems);
          dbAppointmentsRef.current = apptItems;
          setDbAppointments(apptItems);
        } catch { }
      }

      const activeFiltersExist = hasActiveFilters(filters, appliedFromDate, appliedToDate);
      const searchActive = Boolean(debouncedSearch.trim());

      let res;
      let usedFilterApi = false;

      const dateParams: Record<string, string> = {};
      if (appliedFromDate) dateParams.from_date = appliedFromDate;
      if (appliedToDate) dateParams.to_date = appliedToDate;

      if (searchActive) {
        try {
          res = await searchPatientsApi({
            q: debouncedSearch.trim(),
            page: pagination.page,
            size: pagination.size,
            ...dateParams,
          });
        } catch (searchErr) {
          console.warn('searchPatientsApi error, falling back to listPatientsApi:', searchErr);
          res = await listPatientsApi({
            page: pagination.page,
            size: pagination.size,
            sort_by: sortBy,
            sort_order: sortOrder,
            ...dateParams,
          });
        }
      } else if (activeFiltersExist) {
        const filterParams: Record<string, any> = {
          page: pagination.page,
          size: pagination.size,
          ...dateParams,
        };
        if (filters.gender !== 'All') filterParams.gender = filters.gender;
        if (filters.blood_group !== 'All') filterParams.blood_group = filters.blood_group;
        if (filters.city.trim()) filterParams.city = filters.city.trim();
        if (filters.state.trim()) filterParams.state = filters.state.trim();
        if (filters.status !== 'All') filterParams.status = filters.status;

        try {
          res = await filterPatientsApi(filterParams);
          usedFilterApi = true;
        } catch (err) {
          console.warn('filterPatientsApi error, falling back to listPatientsApi:', err);
          res = await listPatientsApi({
            page: pagination.page,
            size: pagination.size,
            sort_by: sortBy,
            sort_order: sortOrder,
            ...dateParams,
          });
        }
      } else {
        // Primary API call: GET /patients (List Patients API)
        res = await listPatientsApi({
          page: pagination.page,
          size: pagination.size,
          sort_by: sortBy,
          sort_order: sortOrder,
          ...dateParams,
        });
      }

      const paginated = unwrapPaginated(res);
      let items = (paginated.items || []).filter((p) => !p.is_deleted);

      // Doctor role scoping: only patients assigned to or accessible by doctor
      const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
      const apptsList = dbAppointmentsRef.current.length ? dbAppointmentsRef.current : dbAppointments;
      if (isDoctor) {
        items = items.filter((p) => isPatientAccessibleByDoctor(p, currentUser, doctorsList, apptsList));
      }

      // Date Range filter fallback on client side
      if (appliedFromDate || appliedToDate) {
        items = items.filter((p) => isPatientInDateRange(p, appliedFromDate, appliedToDate));
      }

      if (!usedFilterApi && !searchActive) {
        if (debouncedSearch.trim()) {
          const query = debouncedSearch.toLowerCase().trim();
          items = items.filter(
            (p) =>
              `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().includes(query) ||
              (p.phone || '').includes(query) ||
              (p.email || '').toLowerCase().includes(query) ||
              (p.patient_code || '').toLowerCase().includes(query)
          );
        }
        if (filters.status !== 'All') {
          items = items.filter((p) => p.status?.toLowerCase() === filters.status.toLowerCase());
        }
        if (filters.gender !== 'All') {
          items = items.filter((p) => p.gender?.toLowerCase() === filters.gender.toLowerCase());
        }
        if (filters.blood_group !== 'All') {
          items = items.filter((p) => p.blood_group === filters.blood_group);
        }
        if (filters.city.trim()) {
          const cityQuery = filters.city.toLowerCase().trim();
          items = items.filter((p) => (p.city || '').toLowerCase().includes(cityQuery));
        }
        if (filters.state.trim()) {
          const stateQuery = filters.state.toLowerCase().trim();
          items = items.filter((p) => (p.state || '').toLowerCase().includes(stateQuery));
        }
      }

      setPatients(items);
      setAllPatients(items);
      applyPatientApiCounts(res, !searchActive && !activeFiltersExist);
      setPagination((p) => ({
        ...p,
        total: paginated.total ?? items.length,
        pages: (paginated.pages ?? Math.ceil((paginated.total ?? items.length) / pagination.size)) || 1,
      }));

      if (selectedPatientId) {
        refreshDrawerData(selectedPatientId).catch(() => {});
      }

      if (isManualRefresh) {
        showToast('Patient data refreshed successfully', 'success');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setPatients([]);
      if (isManualRefresh) {
        showToast(msg || 'Failed to refresh patient data', 'error');
      } else if (msg.toLowerCase().includes('authenticated')) {
        showToast('Please log in to view patients.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.size,
    debouncedSearch,
    filters,
    appliedFromDate,
    appliedToDate,
    activeRole,
    currentUser?.role,
    currentUser?.id,
    sortBy,
    sortOrder,
    showToast,
    dbDoctors,
    dbAppointments,
    applyPatientApiCounts,
  ]);

  useEffect(() => {
    fetchPatients(false);
  }, [fetchPatients]);

  const handleApplyDateFilter = () => {
    if (fromDate && toDate && fromDate > toDate) {
      const msg = 'From Date cannot be greater than To Date.';
      setDateError(msg);
      showToast(msg, 'error');
      return;
    }
    setDateError(null);
    setAppliedFromDate(fromDate);
    setAppliedToDate(toDate);
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setAppliedFromDate('');
    setAppliedToDate('');
    setDateError(null);
    setFilters({
      gender: 'All',
      blood_group: 'All',
      city: '',
      state: '',
      status: 'All',
    });
    setSearchQuery('');
    setDebouncedSearch('');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setGender('');
    setDob('');
    setBloodGroup('');
    setMaritalStatus('');
    setPhone('');
    setEmail('');
    setAddress('');
    setCity('');
    setState('');
    setPincode('');
    setEmergencyName('');
    setEmergencyPhone('');
    setAllergies('');
    setMedicalHistory('');
    setChronicDisease('');
    setDiagnosis('');
    setPreferredLanguage('English');
    setInsuranceProvider('');
    setInsuranceNumber('');
    setPatientStatus('active');
    setPreferredLanguage('');
    setFormErrors({});
  };

  const buildPatientFields = () => ({
    first_name: firstName.trim(),
    last_name: lastName.trim(),
    gender,
    dob,
    blood_group: bloodGroup ? bloodGroup : undefined,
    marital_status: maritalStatus.trim() || undefined,
    phone,
    email: email.trim() || undefined,
    address: address.trim() || undefined,
    city: city.trim() || undefined,
    state: state.trim() || undefined,
    pincode: pincode.trim() || undefined,
    emergency_contact_name: emergencyName.trim() || undefined,
    emergency_contact_number: emergencyPhone.trim() || undefined,
    allergies: allergies.trim() || undefined,
    medical_history: medicalHistory.trim() || undefined,
    chronic_disease: chronicDisease.trim() || undefined,
    diagnosis: diagnosis.trim() || undefined,
    preferred_language: preferredLanguage.trim() || undefined,
    insurance_provider: insuranceProvider.trim() || undefined,
    insurance_number: insuranceNumber.trim() || undefined,
    status: patientStatus,
  });

  const openAddModal = () => {
    setModalMode('add');
    setEditingPatientId(null);
    resetForm();
    setShowModal(true);
  };

  const populateFormFields = (patient: PatientApi) => {
    let fName = patient.first_name || '';
    let lName = patient.last_name || '';
    if (!fName && patient.name) {
      const parts = patient.name.split(' ');
      fName = parts[0] || '';
      lName = parts.slice(1).join(' ') || '';
    }
    setFirstName(fName);
    setLastName(lName);
    setGender(patient.gender || '');
    setDob(patient.dob?.split('T')[0] ?? patient.dob ?? '');
    const validBloodGroup =
      patient.blood_group && (BLOOD_GROUPS as readonly string[]).includes(patient.blood_group)
        ? patient.blood_group
        : BLOOD_GROUPS[0];
    setBloodGroup(validBloodGroup);
    setMaritalStatus(patient.marital_status ?? '');
    let cleanPhone = (patient.phone || '').replace(/\D/g, '');
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);
    setPhone(cleanPhone);
    setEmail(patient.email ?? '');
    setAddress(patient.address ?? '');
    setCity(patient.city ?? '');
    setState(patient.state ?? '');
    setPincode(patient.pincode ?? '');
    setEmergencyName(
      patient.emergency_contact_name ||
      (patient as any).emergencyContactName ||
      (patient as any).emergency_contact ||
      ''
    );
    let cleanEmergencyPhone = (
      patient.emergency_contact_number ||
      (patient as any).emergencyContactNumber ||
      (patient as any).emergency_contact_phone ||
      (patient as any).emergencyContactPhone ||
      ''
    ).replace(/\D/g, '');
    if (cleanEmergencyPhone.length > 10) cleanEmergencyPhone = cleanEmergencyPhone.slice(-10);
    setEmergencyPhone(cleanEmergencyPhone);
    setAllergies(patient.allergies ?? '');
    setMedicalHistory(patient.medical_history ?? '');
    setChronicDisease(patient.chronic_disease ?? '');
    setDiagnosis(patient.diagnosis ?? '');
    setPreferredLanguage(patient.preferred_language ?? 'English');
    setInsuranceProvider(patient.insurance_provider ?? '');
    setInsuranceNumber(patient.insurance_number ?? '');
    setPatientStatus((patient.status as PatientStatus) || 'active');
  };

  const openEditModal = async (patient: PatientApi) => {
    setModalMode('edit');
    setEditingPatientId(patient.id);
    populateFormFields(patient);
    setFormErrors({});
    setShowModal(true);

    try {
      const res = await getPatientByIdApi(patient.id);
      if (res?.data) {
        populateFormFields(res.data);
      }
    } catch {
      // Keep initial populated fields if fetch fails
    }
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {
      firstName: !firstName.trim() ? 'First name is required.' : undefined,
      lastName: !lastName.trim() ? 'Last name is required.' : undefined,
      phone: getPhoneError(phone),
      email: getEmailError(email),
      address: getAddressError(address),
      pincode: getPincodeError(pincode),
      dob: !dob ? 'Date of birth is required.' : undefined,
      emergencyPhone: getEmergencyPhoneError(emergencyPhone),
      gender: !gender ? 'Gender is required.' : undefined,
      bloodGroup: !bloodGroup ? 'Blood group is required.' : undefined,
      diagnosis: !diagnosis.trim() ? 'Diagnosis is required.' : undefined,
    };
    if (dob && new Date(dob) > new Date()) {
      errors.dob = 'Date of birth cannot be in the future.';
    }
    setFormErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = buildPatientFields();
      if (modalMode === 'add') {
        const res = await createPatientApi(payload);
        const patient = res?.data;
        if (patient) {
          setSuccessPopupConfig({
            title: 'Patient Registered Successfully!',
            type: 'create',
            patientInfo: patient,
          });
          setSuccessPopupOpen(true);
        } else {
          showToast(res?.message ?? 'Patient registered successfully', 'success');
        }
      } else if (editingPatientId != null) {
        const res = await updatePatientApi(editingPatientId, payload);
        const patient = res?.data;
        if (patient) {
          setSuccessPopupConfig({
            title: 'Patient Record Updated!',
            type: 'update',
            patientInfo: patient,
          });
          setSuccessPopupOpen(true);
        } else {
          showToast(res?.message ?? getUpdateSuccessMessage('Patient'), 'success');
        }
      }
      setShowModal(false);
      resetForm();
      await fetchPatients();
      if (selectedPatientId === editingPatientId && editingPatientId != null) {
        openPatientDrawer(editingPatientId);
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = (id: number) => {
    const patient = patients.find((p) => p.id === id) || (selectedPatientId === id ? patientDetail : null);
    setDeleteConfirm({
      id,
      label: patient ? displayName(patient) : String(id),
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const targetPatient = patients.find((p) => p.id === deleteConfirm.id) || (selectedPatientId === deleteConfirm.id ? patientDetail : null);
    setIsDeletingPatient(true);
    try {
      const res = await deletePatientApi(deleteConfirm.id);
      setPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      setAllPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      if (selectedPatientId === deleteConfirm.id) {
        setSelectedPatientId(null);
        setPatientDetail(null);
      }
      if (targetPatient) {
        setSuccessPopupConfig({
          title: 'Patient Removed Successfully!',
          type: 'delete',
          patientInfo: targetPatient,
        });
        setSuccessPopupOpen(true);
      } else {
        showToast(res?.message ?? 'Patient removed', 'success');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setIsDeletingPatient(false);
      setDeleteConfirm(null);
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    const newStatus: PatientStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      const patient = patients.find((p) => p.id === id);
      if (!patient) return;

      const payload = {
        first_name: patient.first_name,
        last_name: patient.last_name,
        gender: patient.gender,
        dob: patient.dob?.split('T')[0] ?? patient.dob,
        phone: patient.phone,
        email: patient.email || undefined,
        blood_group: patient.blood_group ? patient.blood_group : undefined,
        marital_status: patient.marital_status || undefined,
        address: patient.address || undefined,
        city: patient.city || undefined,
        state: patient.state || undefined,
        pincode: patient.pincode || undefined,
        emergency_contact_name: patient.emergency_contact_name || undefined,
        emergency_contact_number: patient.emergency_contact_number || undefined,
        allergies: patient.allergies || undefined,
        medical_history: patient.medical_history || undefined,
        chronic_disease: patient.chronic_disease || undefined,
        diagnosis: patient.diagnosis || undefined,
        insurance_provider: patient.insurance_provider || undefined,
        insurance_number: patient.insurance_number || undefined,
        status: newStatus,
        preferred_language: patient.preferred_language || undefined,
      };

      const res = await updatePatientApi(id, payload);
      showToast(res?.message ?? `Patient status updated to ${newStatus}`, 'success');

      setPatients((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p))
      );

      if (selectedPatientId === id) {
        setPatientDetail((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
    } catch (err) {
      showApiError(err);
    }
  };

  const openPatientDrawer = async (id: number) => {
    setSelectedPatientId(id);
    setDrawerLoading(true);
    setPatientDetail(null);
    setHistory([]);
    setDocuments([]);
    setFamilyMembers([]);
    setFamilyFormErrors({});
    setFamilyName('');
    setFamilyPhone('');
    setFamilyEmail('');
    setFamilyRelationship('Spouse');
    try {
      const [detailRes, historyRes, docsRes, familyRes] = await Promise.all([
        getPatientByIdApi(id).catch((err) => {
          console.error('Failed to load patient detail', err);
          return null;
        }),
        getPatientHistoryApi(id).catch((err) => {
          console.error('Failed to load patient history', err);
          return null;
        }),
        listPatientDocumentsApi(id).catch((err) => {
          console.error('Failed to load patient documents', err);
          return null;
        }),
        listFamilyMembersApi(id).catch((err) => {
          console.error('Failed to load family members', err);
          return null;
        }),
      ]);

      if (detailRes?.data) {
        setPatientDetail(detailRes.data);
      }
      const hist = historyRes?.data;
      setHistory(Array.isArray(hist) ? hist : []);
      const docsData: any = docsRes?.data ?? docsRes;
      const docsList = Array.isArray(docsData)
        ? docsData
        : Array.isArray(docsData?.data)
          ? docsData.data
          : Array.isArray(docsData?.items)
            ? docsData.items
            : [];
      setDocuments(docsList);
      const family = familyRes?.data;
      setFamilyMembers(Array.isArray(family) ? family : []);
    } catch (err) {
      showApiError(err);
      setSelectedPatientId(null);
    } finally {
      setDrawerLoading(false);
    }
  };

  const refreshDrawerData = async (id: number) => {
    const [detailRes, docsRes, familyRes, historyRes] = await Promise.all([
      getPatientByIdApi(id).catch((err) => {
        console.error('Failed to refresh patient detail', err);
        return null;
      }),
      listPatientDocumentsApi(id).catch((err) => {
        console.error('Failed to refresh patient documents', err);
        return null;
      }),
      listFamilyMembersApi(id).catch((err) => {
        console.error('Failed to refresh family members', err);
        return null;
      }),
      getPatientHistoryApi(id).catch((err) => {
        console.error('Failed to refresh patient history', err);
        return null;
      }),
    ]);
    if (detailRes?.data) setPatientDetail(detailRes.data);
    const docsData: any = docsRes?.data ?? docsRes;
    const docsList = Array.isArray(docsData)
      ? docsData
      : Array.isArray(docsData?.data)
        ? docsData.data
        : Array.isArray(docsData?.items)
          ? docsData.items
          : [];
    setDocuments(docsList);
    const family = familyRes?.data;
    setFamilyMembers(Array.isArray(family) ? family : []);
    const hist = historyRes?.data;
    setHistory(Array.isArray(hist) ? hist : []);
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || selectedPatientId == null) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast('File must be under 10MB.', 'error');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    setDocumentUploading(true);
    setUploadProgress(0);
    try {
      await uploadPatientDocumentApi(selectedPatientId, formData, (ev) => {
        if (ev.total) setUploadProgress(Math.round((ev.loaded * 100) / ev.total));
      });
      showToast('Document uploaded', 'success');
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err);
    } finally {
      setDocumentUploading(false);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return;

    const errors: Record<string, string | undefined> = {
      fullName: getFamilyNameError(familyName),
      phone: getPhoneError(familyPhone),
      email: getEmailError(familyEmail),
    };
    if (Object.values(errors).some(Boolean)) {
      setFamilyFormErrors(errors);
      return;
    }

    setFamilySubmitting(true);
    try {
      await addFamilyMemberApi(selectedPatientId, {
        full_name: familyName.trim(),
        relationship_type: familyRelationship,
        phone: familyPhone,
        email: familyEmail.trim() || undefined,
      });
      showToast('Family member added', 'success');
      setFamilyName('');
      setFamilyPhone('');
      setFamilyEmail('');
      setFamilyFormErrors({});
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err);
    } finally {
      setFamilySubmitting(false);
    }
  };

  const handleDeleteFamilyMember = async (memberId: number) => {
    if (!selectedPatientId) return;
    setDeletingFamilyMemberId(memberId);
    try {
      await deleteFamilyMemberApi(selectedPatientId, memberId);
      showToast('Family member removed successfully', 'success');
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err, 'Failed to delete family member.');
    } finally {
      setDeletingFamilyMemberId(null);
    }
  };

  const selectedPatient =
    patientDetail ?? patients.find((p) => p.id === selectedPatientId) ?? null;

  const totalPatients = useMemo(() => {
    if (typeof totalPatientsCount === 'number') return totalPatientsCount;
    return allPatients.length;
  }, [totalPatientsCount, allPatients]);

  const activeCount = useMemo(() => {
    if (typeof apiActiveCount === 'number') return apiActiveCount;
    return allPatients.filter((p) => p.status === 'active').length;
  }, [apiActiveCount, allPatients]);

  const inactiveCount = useMemo(() => {
    if (typeof apiInactiveCount === 'number') return apiInactiveCount;
    return allPatients.filter((p) => p.status !== 'active').length;
  }, [apiInactiveCount, allPatients]);

  const cityCount = useMemo(() => {
    if (typeof apiCityCount === 'number') {
      return apiCityCount;
    }
    const listToUse = allPatients.length > 0 ? allPatients : patients;
    const set = new Set(
      listToUse
        .map((p) => p.city)
        .filter((c) => isValidCity(c))
        .map((c) => c!.trim())
    );
    return set.size;
  }, [apiCityCount, allPatients, patients]);

  const todayStr = new Date().toISOString().split('T')[0];

  const prescriptionsFromHistory = history.filter((h) => h.prescription);

  return (
    <ResponsiveLayout className="space-y-6 text-slate-800" fullWidth padding="none" noOverflow>
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Patient Registry Dashboard
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Manage, track and register patient clinical profiles
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton
            onRefresh={() => fetchPatients(true)}
            loading={loading}
          />
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-xs">
            {[
              { id: 'table', label: 'List View', icon: LayoutList },
              { id: 'card', label: 'Card View', icon: Grid },
              { id: 'grid', label: 'Grid View', icon: LayoutGrid },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveView(tab.id as typeof activeView)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${active
                    ? 'bg-white text-cyan-600 shadow-xs border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                    }`}
                >
                  <Icon size={14} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <BentoGrid>
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'All' }))}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${filters.status === 'All'
              ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/30'
              : 'border-slate-200 hover:border-blue-300'
              }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, status: 'All' }));
              }
            }}
          >
            {filters.status === 'All' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${filters.status === 'All' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'
              }`}>
              <Users size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                Total Patients
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalPatients}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'active' }))}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${filters.status === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30'
              : 'border-slate-200 hover:border-emerald-300'
              }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, status: 'active' }));
              }
            }}
          >
            {filters.status === 'active' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${filters.status === 'active' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600'
              }`}>
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                Active
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{activeCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'inactive' }))}
            className={`relative bg-white border rounded-2xl p-5 shadow-xs flex items-center gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.02] hover:shadow-md select-none ${filters.status === 'inactive'
              ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30'
              : 'border-slate-200 hover:border-amber-300'
              }`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilters((f) => ({ ...f, status: 'inactive' }));
              }
            }}
          >
            {filters.status === 'inactive' && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 shadow-2xs">
                Selected
              </span>
            )}
            <div className={`p-3 rounded-xl transition-colors ${filters.status === 'inactive' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-600'
              }`}>
              <ShieldAlert size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                Inactive
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{inactiveCount}</h3>
            </div>
          </div>
        </BentoCell>
        {/* <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <Activity size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                Cities
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{cityCount}</h3>
            </div>
          </div>
        </BentoCell> */}
      </BentoGrid>


      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
            placeholder="Search by name, code, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>



        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="All">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
          value={filters.gender}
          onChange={(e) => setFilters((f) => ({ ...f, gender: e.target.value }))}
        >
          <option value="All">All Gender</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <select
          className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
          value={filters.blood_group}
          onChange={(e) => setFilters((f) => ({ ...f, blood_group: e.target.value }))}
        >
          <option value="All">All Blood</option>
          {BLOOD_GROUPS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:text-slate-900 text-slate-700 font-semibold text-xs px-3.5 py-2 shadow-2xs transition-all cursor-pointer active:scale-95 hover:border-slate-300"
          title="Reset Search and Filters"
        >
          <RefreshCw size={13} className="text-slate-500" />
          <span>Reset</span>
        </button>
        {activeRole !== 'nurse' && (
          <Button
            onClick={openAddModal}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto rounded-xl"
          >
            <Plus size={14} className="mr-1" /> Add Patient
          </Button>
        )}
      </div>



      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-rose-700">{error}</p>
          <Button size="sm" variant="outline" onClick={() => fetchPatients(true)} className="border-rose-200 shrink-0">
            <RefreshCw size={14} className="mr-1" /> Retry
          </Button>
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-2xl p-5 h-40 animate-pulse"
                />
              ))}
            </div>
          )}

          {!loading && activeView === 'table' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <AISmartTable
                title=""
                columns={[
                  { key: 'srNo', label: 'Sr. No.' },
                  { key: 'id', label: 'ID' },
                  { key: 'name', label: 'Name', render: (r) => <ExpandableText text={String(r.name)} maxLength={25} /> },
                  { key: 'age', label: 'Age' },
                  { key: 'gender', label: 'Gender' },
                  { key: 'phone', label: 'Phone' },
                  {
                    key: 'status',
                    label: 'Status',
                    render: (r) => {
                      const numericId = (r as { numericId: number }).numericId;
                      const currentStatus = String(r.status);
                      const isActive = currentStatus === 'active';
                      return (
                        <button
                          type="button"
                          disabled={activeRole === 'nurse'}
                          onClick={() => handleToggleStatus(numericId, currentStatus)}
                          className={`w-12 h-6 rounded-full transition-all duration-300 focus:outline-none relative flex items-center p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)] ${isActive ? 'bg-emerald-500' : 'bg-rose-500'
                            } ${activeRole === 'nurse' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                          title={activeRole !== 'nurse' ? 'Click to toggle status' : undefined}
                        >
                          <div
                            className={`w-4 h-4 bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-300 ease-in-out ${isActive ? 'transform translate-x-6' : 'transform translate-x-0'
                              }`}
                          />
                        </button>
                      );
                    },
                  },
                  { key: 'room', label: 'City', render: (r) => <ExpandableText text={String(r.room)} maxLength={20} /> },
                  { key: 'doctor', label: 'Blood' },
                  { key: 'lastVisit', label: 'Registered' },
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => {
                      const numericId = (r as { numericId: number }).numericId;
                      const currentStatus = String(r.status);
                      return (
                        <div className="flex items-center gap-2">
                          <ViewActionButton
                            onClick={() => openPatientDrawer(numericId)}
                            title="View Details"
                            size={14}
                          />
                          {activeRole !== 'nurse' && (
                            <>
                              <button
                                onClick={() => {
                                  const p = patients.find((x) => x.id === numericId);
                                  if (p) openEditModal(p);
                                }}
                                className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded-md"
                                title="Edit Record"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => requestDelete(numericId)}
                                className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded-md"
                                title="Delete Record"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    },
                  },
                ]}
                data={tableData}
                aiBadgeKey="critical"
                hidePagination
              />
              {patients.length === 0 && (
                <p className="text-center py-12 text-slate-400 italic">
                  {appliedFromDate || appliedToDate
                    ? 'No patients found for the selected date range.'
                    : debouncedSearch.trim()
                      ? 'No patients match your search.'
                      : 'No patients found.'}
                </p>
              )}
            </div>
          )}

          {!loading && activeView === 'card' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {patients.map((patient) => (
                <div
                  key={patient.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between hover:border-cyan-500/50 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName(patient))}&background=e0f2fe&color=0369a1`}
                        alt=""
                        className="h-11 w-11 rounded-xl border border-slate-100"
                      />
                      {(() => {
                        const isActive = patient.status === 'active';
                        return (
                          <button
                            type="button"
                            disabled={activeRole === 'nurse'}
                            onClick={() => handleToggleStatus(patient.id, patient.status)}
                            className={`w-12 h-6 rounded-full transition-all duration-300 focus:outline-none relative flex items-center p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)] ${isActive ? 'bg-emerald-500' : 'bg-rose-500'
                              } ${activeRole === 'nurse' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                            title={activeRole !== 'nurse' ? 'Click to toggle status' : undefined}
                          >
                            <div
                              className={`w-4 h-4 bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-300 ease-in-out ${isActive ? 'transform translate-x-6' : 'transform translate-x-0'
                                }`}
                            />
                          </button>
                        );
                      })()}
                    </div>
                    <div className="mt-3">
                      <h3 className="font-bold text-slate-800 text-sm">{displayName(patient)}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {patient.patient_code ?? patient.id} · {ageFromDob(patient.dob)} Yrs ·{' '}
                        {patient.gender}
                      </p>
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600 pt-3 mt-3 border-t border-slate-100">
                      <p className="flex items-center gap-1.5 font-mono">
                        <Phone size={12} className="text-slate-400" /> {format10DigitPhone(patient.phone)}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-slate-400" /> {patient.city || '—'}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Heart size={12} className="text-slate-400" />{' '}
                        {patient.blood_group || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end gap-1">
                    <ViewActionButton
                      onClick={() => openPatientDrawer(patient.id)}
                      title="View Details"
                      size={13}
                    />
                    {activeRole !== 'nurse' && (
                      <>
                        <button
                          onClick={() => openEditModal(patient)}
                          className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-slate-50 rounded-lg"
                          title="Edit Record"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={() => requestDelete(patient.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-50 rounded-lg"
                          title="Delete Record"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {patients.length === 0 && (
                <div className="col-span-full text-center py-12 text-slate-400 italic">
                  {appliedFromDate || appliedToDate
                    ? 'No patients found for the selected date range.'
                    : debouncedSearch.trim()
                      ? 'No patients match your search.'
                      : 'No patients found.'}
                </div>
              )}
            </div>
          )}

          {!loading && activeView === 'grid' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {patients.map((patient) => (
                <div
                  key={patient.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex gap-4 hover:shadow-xs transition"
                >
                  <div className="flex flex-col items-center">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName(patient))}&background=e0f2fe&color=0369a1`}
                      alt=""
                      className="h-12 w-12 rounded-xl border border-slate-100"
                    />
                    <span className="text-[10px] text-slate-400 font-bold mt-1.5">
                      {patient.patient_code ?? patient.id}
                    </span>
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-slate-800 text-sm">{displayName(patient)}</h4>
                        {(() => {
                          const isActive = patient.status === 'active';
                          return (
                            <button
                              type="button"
                              disabled={activeRole === 'nurse'}
                              onClick={() => handleToggleStatus(patient.id, patient.status)}
                              className={`w-12 h-6 rounded-full transition-all duration-300 focus:outline-none relative flex items-center p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)] ${isActive ? 'bg-emerald-500' : 'bg-rose-500'
                                } ${activeRole === 'nurse' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                              title={activeRole !== 'nurse' ? 'Click to toggle status' : undefined}
                            >
                              <div
                                className={`w-4 h-4 bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-300 ease-in-out ${isActive ? 'transform translate-x-6' : 'transform translate-x-0'
                                  }`}
                              />
                            </button>
                          );
                        })()}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {patient.gender} · {patient.blood_group || '—'}
                      </p>
                    </div>
                    <div className="flex justify-end gap-1 mt-2">
                      <ViewActionButton
                        onClick={() => openPatientDrawer(patient.id)}
                        title="View Details"
                        size={13}
                      />
                      {activeRole !== 'nurse' && (
                        <>
                          <button
                            onClick={() => openEditModal(patient)}
                            className="p-1 text-slate-500 hover:text-amber-600"
                            title="Edit Record"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => requestDelete(patient.id)}
                            className="p-1 text-slate-500 hover:text-rose-600"
                            title="Delete Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {patients.length === 0 && (
                <div className="col-span-full text-center py-12 text-slate-400 italic">
                  {appliedFromDate || appliedToDate
                    ? 'No patients found for the selected date range.'
                    : debouncedSearch.trim()
                      ? 'No patients match your search.'
                      : 'No patients found.'}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {!loading && pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.pages}
          totalItems={pagination.total}
          pageSize={pagination.size}
          onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
          onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
        />
      )}

      <Sheet open={selectedPatientId != null} onOpenChange={(open) => { if (!open) setSelectedPatientId(null); }}>
        <SheetContent side="right" className="w-full max-w-lg p-0 flex flex-col gap-0">
          <SheetHeader>
            <SheetTitle>Patient Details</SheetTitle>
            <div className="flex gap-2 items-center">
              {selectedPatient && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    if (showAppointmentsView) {
                      setShowAppointmentsView(false);
                      return;
                    }
                    setLoadingAppointments(true);
                    try {
                      const res = await getPatientAppointmentsApi(selectedPatient.id);
                      const items = res?.data ?? [];
                      setPatientAppointments(items);
                      setShowAppointmentsView(true);
                    } catch {
                      setPatientAppointments([]);
                      setShowAppointmentsView(true);
                    } finally {
                      setLoadingAppointments(false);
                    }
                  }}
                  className={`border-cyan-200 text-cyan-700 hover:bg-cyan-50 ${showAppointmentsView ? 'bg-cyan-100' : ''}`}
                >
                  <Calendar size={12} className="mr-1" /> {showAppointmentsView ? 'Back to Details' : 'View Appointments'}
                </Button>
              )}
              {selectedPatient && activeRole !== 'nurse' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditModal(selectedPatient)}
                  >
                    <Edit2 size={12} className="mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestDelete(selectedPatient.id)}
                    className="bg-rose-50 text-rose-600 border border-rose-200"
                  >
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>
          <SheetBody className="flex flex-col gap-5">

            {drawerLoading && (
              <div className="flex justify-center py-12 gap-2 text-slate-400">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-sm">Loading profile...</span>
              </div>
            )}

            {!drawerLoading && selectedPatient && !showAppointmentsView && (
              <DetailViewBody showClose={false}>
                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName(selectedPatient))}&background=e0f2fe&color=0369a1`}
                    alt=""
                    className="h-14 w-14 rounded-xl border border-slate-200"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{displayName(selectedPatient)}</h2>
                    <p className="text-xs text-slate-500">
                      {selectedPatient.patient_code ?? `#${selectedPatient.id}`} · Age{' '}
                      {ageFromDob(selectedPatient.dob)} · {selectedPatient.gender}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant={statusBadgeVariant(selectedPatient.status)}>
                        {selectedPatient.status}
                      </Badge>
                      {selectedPatient.blood_group && selectedPatient.blood_group !== 'null' && (
                        <Badge variant="secondary">{selectedPatient.blood_group}</Badge>
                      )}
                      {selectedPatient.condition_status && (
                        <Badge variant="warning" className="text-amber-600 border-amber-200 bg-amber-50">
                          {selectedPatient.condition_status}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Personal Info */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Personal Information</p>
                <DetailViewGrid>
                  <DetailViewField
                    label="Status"
                    value={selectedPatient.status}
                    variant="badge"
                    badgeActive={String(selectedPatient.status || '').toLowerCase() === 'active'}
                  />
                  <DetailViewField label="Blood Group" value={selectedPatient.blood_group && selectedPatient.blood_group !== 'null' ? selectedPatient.blood_group : null} />
                  <DetailViewField label="Marital Status" value={selectedPatient.marital_status} />
                  <DetailViewField label="Preferred Language" value={selectedPatient.preferred_language} />
                  <DetailViewField label="Date of Birth" value={selectedPatient.dob} variant="mono" />
                  <DetailViewField label="Gender" value={selectedPatient.gender} />
                </DetailViewGrid>

                {/* Contact Info */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Contact</p>
                <DetailViewGrid>
                  <DetailViewField label="Phone" value={format10DigitPhone(selectedPatient.phone)} variant="mono" />
                  <DetailViewField label="Email" value={selectedPatient.email} />
                  <DetailViewField
                    label="Address"
                    value={<ExpandableText text={[selectedPatient.address, selectedPatient.city, selectedPatient.state, selectedPatient.pincode].filter(Boolean).join(', ')} maxLength={120} />}
                    fullWidth
                  />
                </DetailViewGrid>

                {/* Emergency Contact */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Emergency Contact</p>
                <DetailViewGrid>
                  <DetailViewField
                    label="Name"
                    value={
                      selectedPatient.emergency_contact_name ||
                      (selectedPatient as any).emergencyContactName ||
                      undefined
                    }
                  />
                  <DetailViewField
                    label="Phone"
                    value={format10DigitPhone(
                      selectedPatient.emergency_contact_number ||
                      (selectedPatient as any).emergencyContactNumber ||
                      undefined
                    )}
                    variant="mono"
                  />
                </DetailViewGrid>

                {/* Clinical Info */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Clinical Information</p>
                <DetailViewGrid>
                  <DetailViewField label="Diagnosis" value={selectedPatient.diagnosis} fullWidth />
                  <DetailViewField label="Allergies" value={selectedPatient.allergies || 'None recorded'} fullWidth />
                  <DetailViewField label="Medical History" value={selectedPatient.medical_history} fullWidth />
                  <DetailViewField label="Chronic Disease" value={selectedPatient.chronic_disease} fullWidth />
                  <DetailViewField label="Condition Status" value={selectedPatient.condition_status} />
                  <DetailViewField label="Bed Allocation" value={selectedPatient.bed_allocation} />
                </DetailViewGrid>

                {/* Insurance */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Insurance</p>
                <DetailViewGrid>
                  <DetailViewField
                    label="Provider"
                    value={selectedPatient.insurance_provider}
                  />
                  <DetailViewField
                    label="Policy Number"
                    value={selectedPatient.insurance_number}
                    variant="mono"
                  />
                </DetailViewGrid>

                {/* Guardian Info */}
                {(selectedPatient.guardian_patient_id || selectedPatient.relationship_to_guardian) && (
                  <>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Guardian</p>
                    <DetailViewGrid>
                      <DetailViewField label="Guardian Patient ID" value={selectedPatient.guardian_patient_id ? String(selectedPatient.guardian_patient_id) : undefined} variant="mono" />
                      <DetailViewField label="Relationship" value={selectedPatient.relationship_to_guardian} />
                    </DetailViewGrid>
                  </>
                )}

                {/* Timestamps */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Record Info</p>
                <DetailViewGrid>
                  <DetailViewField label="Registered" value={formatDetailDate(selectedPatient.created_at)} variant="mono" />
                  <DetailViewField label="Last Updated" value={formatDetailDate(selectedPatient.updated_at || selectedPatient.created_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            )}

            {!drawerLoading && selectedPatient && !showAppointmentsView && (
              <>
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <Clock size={11} /> Visit History
                  </h4>
                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No visit history recorded.</p>
                  ) : (
                    <ul className="space-y-2 max-h-32 overflow-y-auto border-l border-slate-200 pl-3">
                      {history.map((h, i) => (
                        <li key={h.id ?? i} className="text-xs">
                          <p className="text-slate-400">
                            {formatDate(h.visit_date ?? h.date)}
                          </p>
                          <p className="font-semibold text-slate-800">{h.diagnosis || 'Visit'}</p>
                          {h.doctor_name || h.doctor ? (
                            <p className="text-slate-500">Dr. {h.doctor_name ?? h.doctor}</p>
                          ) : null}
                          {h.prescription && (
                            <p className="text-slate-600">Rx: {h.prescription}</p>
                          )}
                          {h.notes && <p className="text-slate-500"><ExpandableText text={h.notes} maxLength={100} /></p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {prescriptionsFromHistory.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                      <Activity size={11} /> Prescriptions (from history)
                    </h4>
                    <div className="space-y-1">
                      {prescriptionsFromHistory.map((h, i) => (
                        <div
                          key={i}
                          className="text-xs bg-slate-50 p-2 rounded-lg border border-slate-100"
                        >
                          {h.prescription}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText size={13} className="text-indigo-600" />
                      <span>Patient Documents</span>
                      {documents.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold border border-indigo-100">
                          {documents.length}
                        </span>
                      )}
                    </h4>

                    <input
                      ref={documentInputRef}
                      type="file"
                      accept=".pdf,image/*,.doc,.docx"
                      className="hidden"
                      onChange={handleDocumentUpload}
                    />
                    <button
                      type="button"
                      disabled={documentUploading}
                      onClick={() => documentInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-xs px-3.5 py-1.5 shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50"
                    >
                      {documentUploading ? (
                        <>
                          <Loader2 size={13} className="animate-spin text-white" />
                          <span>Uploading... {uploadProgress}%</span>
                        </>
                      ) : (
                        <>
                          <Upload size={13} className="text-white" />
                          <span>Upload Document</span>
                        </>
                      )}
                    </button>
                  </div>

                  {documents.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
                      <FileText size={24} className="mx-auto text-slate-300 mb-1" />
                      <p className="text-xs text-slate-500 font-medium">No documents uploaded for this patient yet.</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Upload medical reports, prescriptions, or ID proofs.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {documents.map((doc, i) => {
                        const anyDoc = doc as any;
                        const name = anyDoc.document_name ?? doc.file_name ?? doc.name ?? 'Patient Document';
                        const docType = anyDoc.document_type || 'General';
                        const filePath = anyDoc.file_path ?? anyDoc.filePath ?? doc.url ?? doc.file_url;

                        let url = '';
                        if (filePath) {
                          if (filePath.startsWith('http://') || filePath.startsWith('https://') || filePath.startsWith('blob:') || filePath.startsWith('data:')) {
                            url = filePath;
                          } else {
                            const envBase = import.meta.env.VITE_API_BASE_URL;
                            const envProxy = import.meta.env.VITE_API_PROXY_TARGET;
                            let backendRoot = 'https://api-testing.nexacare360.com';
                            if (import.meta.env.DEV) {
                              backendRoot = envProxy ?? 'https://api-testing.nexacare360.com';
                            } else if (envBase && envBase.startsWith('http')) {
                              backendRoot = envBase.replace(/\/v1\/?$/, '');
                            }
                            backendRoot = backendRoot.replace(/\/+$/, '');
                            const normalizedPath = filePath.replace(/^app\//, '');
                            const cleanPath = normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`;
                            url = `${backendRoot}${cleanPath}`;
                          }
                        }

                        const docId = doc.id ?? i;
                        const isDownloading = downloadingDocId === docId;
                        const isViewing = viewingDocId === docId;

                        return (
                          <div
                            key={docId}
                            className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:shadow-sm hover:border-indigo-200 transition-all gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[9px] uppercase tracking-wider">
                                  {docType}
                                </span>
                                <p className="font-bold text-slate-800 text-xs truncate" title={name}>{name}</p>
                              </div>
                              <p className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Clock size={10} />
                                <span>{formatDate(doc.created_at ?? doc.uploaded_at)}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isViewing}
                                onClick={() => handleViewDocument(docId, name, url)}
                                className="h-7 px-2.5 text-[11px] font-semibold border-cyan-200 text-cyan-700 bg-cyan-50/50 hover:bg-cyan-100 hover:border-cyan-300 transition-all cursor-pointer"
                                title="View Document"
                              >
                                {isViewing ? <Loader2 size={12} className="animate-spin mr-1 text-cyan-600" /> : <Eye size={12} className="mr-1 text-cyan-600" />}
                                View
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isDownloading}
                                onClick={() => handleDownloadDocument(docId, name, url)}
                                className="h-7 px-2.5 text-[11px] font-semibold border-indigo-200 text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100 hover:border-indigo-300 transition-all cursor-pointer"
                                title="Download Document"
                              >
                                {isDownloading ? <Loader2 size={12} className="animate-spin mr-1 text-indigo-600" /> : <Download size={12} className="mr-1 text-indigo-600" />}
                                Download
                              </Button>
                              {activeRole !== 'nurse' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={deletingDocId === docId}
                                  onClick={() => handleDeleteDocument(docId)}
                                  className="h-7 px-2 text-[11px] font-semibold border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition-all cursor-pointer"
                                  title="Delete Document"
                                >
                                  {deletingDocId === docId ? (
                                    <Loader2 size={12} className="animate-spin mr-1 text-rose-600" />
                                  ) : (
                                    <Trash2 size={12} className="mr-1 text-rose-600" />
                                  )}
                                  Delete
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                    <UsersRound size={11} /> Family Members
                    {familyMembers.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full bg-cyan-50 text-cyan-700 text-[9px] font-bold normal-case">
                        {familyMembers.length}
                      </span>
                    )}
                  </h4>
                  {familyMembers.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No family members listed.</p>
                  ) : (
                    <div className="space-y-2">
                      {familyMembers.map((fm, i) => (
                        <div
                          key={fm.id ?? i}
                          className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-100 shadow-sm"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="h-9 w-9 rounded-full bg-cyan-50 border border-cyan-100 flex items-center justify-center text-[10px] font-bold text-cyan-700 shrink-0">
                              {fm.full_name
                                .split(/\s+/)
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase() || 'FM'}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-slate-800 text-xs">{fm.full_name}</p>
                                <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                                  {fm.relationship_type}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-1">
                                <Phone size={10} className="shrink-0" />
                                {fm.phone}
                              </p>
                              {fm.email && (
                                <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                  <Mail size={10} className="shrink-0" />
                                  {fm.email}
                                </p>
                              )}
                            </div>
                          </div>
                          {activeRole !== 'nurse' && fm.id != null && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={deletingFamilyMemberId === fm.id}
                              onClick={() => handleDeleteFamilyMember(fm.id!)}
                              className="h-7 px-2 text-[10px] border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 shrink-0"
                              title="Delete Family Member"
                            >
                              {deletingFamilyMemberId === fm.id ? (
                                <Loader2 size={12} className="animate-spin mr-1" />
                              ) : (
                                <Trash2 size={12} className="mr-1 text-rose-600" />
                              )}
                              Delete
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <form
                    noValidate
                    onSubmit={handleAddFamilyMember}
                    className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100"
                  >
                    <p className="text-[9px] font-bold text-slate-400 uppercase">Add family member</p>
                    <div>
                      <Input
                        placeholder="Full name *"
                        value={familyName}
                        onBlur={() => {
                          const err = getFamilyNameError(familyName);
                          setFamilyFormErrors((prev) => ({ ...prev, fullName: err }));
                        }}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^a-zA-Z\s.'-]/g, '');
                          setFamilyName(val);
                          if (familyFormErrors.fullName) {
                            const err = getFamilyNameError(val);
                            setFamilyFormErrors((prev) => ({ ...prev, fullName: err }));
                          }
                        }}
                        className={`text-xs bg-white ${familyFormErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                      />
                      {familyFormErrors.fullName && (
                        <p className="text-[10px] text-rose-600 mt-0.5 font-medium">{familyFormErrors.fullName}</p>
                      )}
                    </div>
                    <select
                      className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
                      value={familyRelationship}
                      onChange={(e) => setFamilyRelationship(e.target.value)}
                    >
                      {['Spouse', 'Parent', 'Child', 'Sibling', 'Other'].map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <div>
                      <Input
                        type="tel"
                        placeholder="Phone (10 digits) *"
                        value={familyPhone}
                        onBlur={() => {
                          const err = getPhoneError(familyPhone);
                          setFamilyFormErrors((prev) => ({ ...prev, phone: err }));
                        }}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                          if (!d.length || ['6', '7', '8', '9'].includes(d[0])) {
                            setFamilyPhone(d);
                            if (familyFormErrors.phone) {
                              const err = getPhoneError(d);
                              setFamilyFormErrors((prev) => ({ ...prev, phone: err }));
                            }
                          }
                        }}
                        className={`text-xs bg-white ${familyFormErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                      />
                      {familyFormErrors.phone && (
                        <p className="text-[10px] text-rose-600 mt-0.5 font-medium">{familyFormErrors.phone}</p>
                      )}
                    </div>
                    <div>
                      <Input
                        type="email"
                        placeholder="Email (optional)"
                        value={familyEmail}
                        onBlur={() => {
                          const err = getEmailError(familyEmail);
                          setFamilyFormErrors((prev) => ({ ...prev, email: err }));
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFamilyEmail(val);
                          if (familyFormErrors.email) {
                            const err = getEmailError(val);
                            setFamilyFormErrors((prev) => ({ ...prev, email: err }));
                          }
                        }}
                        className={`text-xs bg-white ${familyFormErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                      />
                      {familyFormErrors.email && (
                        <p className="text-[10px] text-rose-600 mt-0.5 font-medium">{familyFormErrors.email}</p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={familySubmitting}
                      className="bg-slate-800 text-white text-xs w-full"
                    >
                      {familySubmitting ? 'Adding...' : 'Add member'}
                    </Button>
                  </form>
                </div>
              </>
            )}
            {!drawerLoading && selectedPatient && showAppointmentsView && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Calendar size={14} className="text-cyan-600" />
                    Appointment History — {displayName(selectedPatient)}
                  </h3>
                </div>
                {loadingAppointments ? (
                  <div className="flex justify-center py-8 gap-2 text-slate-400">
                    <Loader2 className="animate-spin" size={18} />
                    <span className="text-sm">Loading appointments...</span>
                  </div>
                ) : patientAppointments.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <Calendar size={32} className="mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">No appointments found</p>
                    <p className="text-xs mt-1">This patient has no appointment records.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                    {patientAppointments.map((appt, idx) => {
                      const dateStr = appt.appointment_date || '';
                      const timeStr = appt.appointment_time || '';
                      const status = appt.appointment_status || 'Scheduled';
                      const docName = '—';
                      const typeLabel = appt.appointment_type || 'Consultation';
                      const notes = appt.notes || '';
                      const statusColor =
                        status === 'Completed' || status === 'confirmed'
                          ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                          : status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-700 border-rose-200'
                            : 'bg-indigo-100 text-indigo-700 border-indigo-200';
                      return (
                        <div
                          key={appt.id ?? idx}
                          className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-slate-800">
                                  {dateStr ? formatDate(dateStr) : '—'}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500">
                                  {timeStr || '—'}
                                </span>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${statusColor}`}>
                                  {status}
                                </span>
                              </div>
                              <div className="mt-1.5 space-y-0.5">
                                <p className="text-xs text-slate-600">
                                  <span className="font-semibold text-slate-700">Doctor:</span> {docName}
                                </p>
                                <p className="text-xs text-slate-600">
                                  <span className="font-semibold text-slate-700">Type:</span> {typeLabel}
                                </p>
                                {notes && (
                                  <p className="text-xs text-slate-500 line-clamp-2">{notes}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Sheet open={showModal} onOpenChange={(open) => { if (!open) setShowModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <User className="text-cyan-600 inline mr-2" size={20} />
              {modalMode === 'add' ? 'Register New Patient' : 'Update Patient Record'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form noValidate onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    First Name <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.replace(/[^a-zA-Z]/g, ''))}
                    className={`bg-slate-50 ${formErrors.firstName ? 'border-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.firstName && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Last Name <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value.replace(/[^a-zA-Z]/g, ''))}
                    className={`bg-slate-50 ${formErrors.lastName ? 'border-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.lastName && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.lastName}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Phone <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (!d.length || ['6', '7', '8', '9'].includes(d[0])) setPhone(d);
                    }}
                    className={`bg-slate-50 ${formErrors.phone ? 'border-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.phone && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.phone}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Email</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`bg-slate-50 ${formErrors.email ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.email && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Date of Birth <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    type="date"
                    max={todayStr}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className={`bg-slate-50 ${formErrors.dob ? 'border-rose-400' : 'border-slate-200'}`}
                    required
                  />
                  {formErrors.dob && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.dob}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Gender <span className="text-rose-600">*</span>
                  </label>
                  <select
                    className={`w-full rounded-xl bg-slate-50 border ${formErrors.gender ? 'border-rose-400' : 'border-slate-200'
                      } px-3 py-2 text-slate-800`}
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  >
                    <option value="">Select Gender</option>
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  {formErrors.gender && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.gender}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Blood Group <span className="text-rose-600">*</span>
                  </label>
                  <select
                    className={`w-full rounded-xl bg-slate-50 border ${formErrors.bloodGroup ? 'border-rose-400' : 'border-slate-200'
                      } px-3 py-2 text-slate-800`}
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                  >
                    {modalMode !== 'edit' && <option value="">Select Blood Group</option>}
                    {BLOOD_GROUPS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  {formErrors.bloodGroup && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.bloodGroup}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Marital Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                    value={maritalStatus}
                    onChange={(e) => setMaritalStatus(e.target.value)}
                  >
                    <option value="">Select Marital Status</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">
                    Status <span className="text-rose-600">*</span>
                  </label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                    value={patientStatus}
                    onChange={(e) => setPatientStatus(e.target.value as PatientStatus)}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-500 block mb-1">
                    Address <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={`bg-slate-50 ${formErrors.address ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.address && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.address}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">City</label>
                  <Input
                    list="city-suggestions"
                    value={city}
                    onChange={(e) => setCity(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                    className="bg-slate-50 border-slate-200"
                  />
                  <datalist id="city-suggestions">
                    {uniqueCities.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">State</label>
                  <Input
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Pincode</label>
                  <Input
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`bg-slate-50 ${formErrors.pincode ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.pincode && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.pincode}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Emergency Contact Name</label>
                  <Input
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Emergency Contact Phone</label>
                  <Input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (!d.length || ['6', '7', '8', '9'].includes(d[0])) setEmergencyPhone(d);
                    }}
                    className={`bg-slate-50 ${formErrors.emergencyPhone ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.emergencyPhone && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.emergencyPhone}</p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-500 block mb-1">Allergies</label>
                  <Input
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-500 block mb-1">Medical History</label>
                  <textarea
                    rows={2}
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2 text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-500 block mb-1">Chronic Disease</label>
                  <Input
                    value={chronicDisease}
                    onChange={(e) => setChronicDisease(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-500 block mb-1">
                    Diagnosis <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Viral Fever, Hypertension"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className={`bg-slate-50 ${formErrors.diagnosis ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {formErrors.diagnosis && (
                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.diagnosis}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Preferred Language</label>
                  <Input
                    placeholder="e.g. English, Hindi, Marathi"
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Insurance Provider</label>
                  <Input
                    value={insuranceProvider}
                    onChange={(e) => setInsuranceProvider(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-500 block mb-1">Insurance Number</label>
                  <Input
                    value={insuranceNumber}
                    onChange={(e) => setInsuranceNumber(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowModal(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="mr-1 animate-spin" /> Saving...
                    </>
                  ) : modalMode === 'add' ? (
                    'Register Patient'
                  ) : (
                    'Save Changes'
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete patient record?"
        description="This will permanently remove the patient record. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete patient"
        isDeleting={isDeletingPatient}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      <SuccessPopup
        open={successPopupOpen}
        title={successPopupConfig?.title || 'Success'}
        type={successPopupConfig?.type}
        entityType="patient"
        patientInfo={successPopupConfig?.patientInfo as any}
        onClose={() => setSuccessPopupOpen(false)}
      />
    </ResponsiveLayout>
  );
}
