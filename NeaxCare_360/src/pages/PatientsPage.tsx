import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Activity, Phone, Mail, Clock,
  UserCheck, Users, Heart, ShieldAlert, Edit2, Trash2,
  MapPin, User, FileText, LayoutList, Grid, LayoutGrid,
  Loader2, RefreshCw, Upload, Download, UsersRound, Calendar, Eye,
  Bed, LogOut, Stethoscope, UserPlus,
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';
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
  deletePatientDocumentApi,
  downloadPatientDocumentApi,
  uploadPatientDocumentApi,
  listFamilyMembersApi,
  addFamilyMemberApi,
  deleteFamilyMemberApi,
  listDoctorsApi,
  listAppointmentsApi,
  getApiErrorMessage,
  clearApiCache,
  exportPatientsApi,
  uploadPatientsBulkApi,
  downloadPatientsBulkTemplateApi,
  extractPatientRecord,
} from '@/api/api';
import type {
  Patient as PatientApi,
  PaginatedPatients,
  PatientHistoryItem,
  PatientAppointment,
  PatientDocument,
  FamilyMember,
  PatientStatus,
  PatientBedAllocation,
} from '@/api/api';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';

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

function isBedAllocationObject(value: PatientApi['bed_allocation']): value is PatientBedAllocation {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function formatBedAllocationLabel(bed?: PatientApi['bed_allocation']): string {
  if (!bed) return '';
  if (typeof bed === 'string') return bed.trim();
  if (!isBedAllocationObject(bed)) return '';
  const parts = [
    bed.floor_name,
    bed.room_name || (bed.room_number != null && bed.room_number !== 0 ? `Room ${bed.room_number}` : ''),
    bed.bed_name,
  ].filter((part) => Boolean(part) && String(part).trim() && String(part) !== 'string');
  return parts.join(' · ');
}

function hasActiveBedAllocation(patient: PatientApi): boolean {
  const bed = patient.bed_allocation;
  if (!bed) return false;
  if (typeof bed === 'string') {
    const trimmed = bed.trim();
    return trimmed.length > 0 && trimmed !== '—';
  }
  if (!isBedAllocationObject(bed)) return false;
  return Boolean(bed.bed_id || bed.bed_name || bed.room_name || bed.room_number);
}

function wasDischargedToday(patient: PatientApi, todayStr: string): boolean {
  return (patient.bed_history || []).some((entry) => {
    const discharged = String(entry.discharged_date || '').split('T')[0];
    return discharged === todayStr;
  });
}

function getPatientsCountSource(
  allPatientsForCount: PatientApi[],
  allPatients: PatientApi[],
  patients: PatientApi[],
): PatientApi[] {
  if (allPatientsForCount.length > 0) return allPatientsForCount;
  if (allPatients.length > 0) return allPatients;
  return patients;
}

function normalizePatientRecord(raw: any): PatientApi | null {
  const patient = extractPatientRecord(raw) ?? (raw && typeof raw === 'object' && (raw.id != null || raw.first_name) ? raw : null);
  if (!patient) return null;
  const bedHistory = Array.isArray(patient.bed_history)
    ? patient.bed_history
    : Array.isArray(raw?.bed_history)
      ? raw.bed_history
      : [];
  return {
    ...patient,
    bed_history: bedHistory,
  };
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

  items = items
    .map((item) => normalizePatientRecord(item))
    .filter((item): item is PatientApi => Boolean(item));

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
    bed: formatBedAllocationLabel(p.bed_allocation) || '—',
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
  const [allPatientsForCount, setAllPatientsForCount] = useState<PatientApi[]>([]);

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
  const [patientStatus, setPatientStatus] = useState<PatientStatus>('active');

  const [familyName, setFamilyName] = useState('');
  const [familyRelationship, setFamilyRelationship] = useState('Spouse');
  const [familyPhone, setFamilyPhone] = useState('');
  const [familyEmail, setFamilyEmail] = useState('');
  const [familySubmitting, setFamilySubmitting] = useState(false);
  const [deletingFamilyMemberId, setDeletingFamilyMemberId] = useState<number | null>(null);
  const [familyFormErrors, setFamilyFormErrors] = useState<Record<string, string | undefined>>({});

  const [exportingPatients, setExportingPatients] = useState(false);
  const [uploadingBulkPatients, setUploadingBulkPatients] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const bulkUploadInputRef = useRef<HTMLInputElement>(null);

  const [showExportPopup, setShowExportPopup] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [exportStatus, setExportStatus] = useState('');

  const [consentFormFile, setConsentFormFile] = useState<File | null>(null);
  const consentFormInputRef = useRef<HTMLInputElement>(null);
  const editingPatientSnapshotRef = useRef<PatientApi | null>(null);

  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  const saveBlobAsFile = (blob: Blob, downloadName: string) => {
    const url = window.URL.createObjectURL(blob);
    const element = document.createElement('a');
    element.href = url;
    element.download = downloadName || 'patient_document';
    document.body.appendChild(element);
    element.click();
    element.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleExportPatients = async (format: 'excel' | 'pdf' = 'excel', status?: string) => {
    setExportingPatients(true);
    setShowExportPopup(false);
    try {
      const params: Record<string, string> = { format };
      if (status && status !== 'All') params.status = status;
      const res = await exportPatientsApi(params);
      if (res instanceof Blob) {
        const ext = format === 'pdf' ? 'pdf' : 'xlsx';
        saveBlobAsFile(res, `patients_export.${ext}`);
        showToast(`Patients exported as ${ext.toUpperCase()} successfully`, 'success');
      } else if (typeof res === 'string' && res.length > 0) {
        const byteString = atob(res);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
        const ext = format === 'pdf' ? 'pdf' : 'xlsx';
        const blob = new Blob([ab], { type: format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        saveBlobAsFile(blob, `patients_export.${ext}`);
        showToast(`Patients exported as ${ext.toUpperCase()} successfully`, 'success');
      } else {
        showToast('Export completed', 'success');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setExportingPatients(false);
    }
  };

  const handleBulkUploadPatients = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBulkPatients(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadPatientsBulkApi(formData);
      showToast(res?.message || 'Patients uploaded successfully', 'success');
      await fetchPatients();
    } catch (err) {
      showApiError(err);
    } finally {
      setUploadingBulkPatients(false);
      e.target.value = '';
    }
  };

  const handleDownloadBulkTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const res = await downloadPatientsBulkTemplateApi();
      if (res instanceof Blob) {
        saveBlobAsFile(res, 'patients_bulk_template.xlsx');
        showToast('Template downloaded successfully', 'success');
      } else if (typeof res === 'string' && res.length > 0) {
        const byteString = atob(res);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
        const blob = new Blob([ab], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        saveBlobAsFile(blob, 'patients_bulk_template.xlsx');
        showToast('Template downloaded successfully', 'success');
      } else {
        showToast('Template downloaded', 'success');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleDownloadDocument = async (docId: string | number, fileName: string, filePath?: string) => {
    if (!selectedPatientId) return;
    const numericDocId = typeof docId === 'number' ? docId : Number(docId);
    if (!Number.isFinite(numericDocId) || numericDocId <= 0) {
      showToast('Document ID is missing. Unable to download.', 'error');
      return;
    }

    setDownloadingDocId(docId);
    try {
      const { blob, filename } = await downloadPatientDocumentApi(selectedPatientId, numericDocId, filePath);
      if (!(blob instanceof Blob) || blob.size === 0) {
        throw { message: 'Empty document received from server' };
      }

      if (blob.type?.toLowerCase().includes('json')) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text);
          showApiError(parsed, 'Failed to download document');
          return;
        } catch {
          saveBlobAsFile(new Blob([text], { type: 'application/octet-stream' }), fileName || 'patient_document');
          showToast('Document downloaded successfully', 'success');
          return;
        }
      }

      saveBlobAsFile(blob, filename || fileName || 'patient_document');
      showToast('Document downloaded successfully', 'success');
    } catch (err) {
      console.error('Download document error:', err);
      try {
        const viewRes: any = await viewPatientDocumentApi(selectedPatientId, numericDocId, filePath);
        const viewBlob = viewRes instanceof Blob ? viewRes : viewRes?.blob || viewRes?.data;
        if (viewBlob instanceof Blob && viewBlob.size > 0 && !viewBlob.type?.toLowerCase().includes('json')) {
          saveBlobAsFile(viewBlob, fileName || 'patient_document');
          showToast('Document downloaded successfully', 'success');
          return;
        }
      } catch (viewErr) {
        console.error('Download fallback via view failed:', viewErr);
      }
      showToast(getApiErrorMessage(err) || 'Failed to download document', 'error');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleViewDocument = async (docId: string | number, _fileName: string, filePath?: string) => {
    if (!selectedPatientId) return;
    setViewingDocId(docId);
    try {
      const res: any = await viewPatientDocumentApi(selectedPatientId, docId, filePath);
      const blob = res instanceof Blob ? res : res?.blob || res?.data;
      if (blob instanceof Blob) {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (typeof res === 'string' && (res.startsWith('http') || res.startsWith('data:'))) {
        window.open(res, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (res?.url || res?.data?.url) {
        window.open(res?.url || res?.data?.url, '_blank');
        showToast('Document viewer opened', 'success');
      } else {
        showToast('Document content unavailable to view', 'error');
      }
    } catch (err) {
      console.error('View document error:', err);
      showToast(getApiErrorMessage(err) || 'Failed to view document', 'error');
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
        refreshDrawerData(selectedPatientId).catch(() => { });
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

  useEffect(() => {
    const fetchAllForCount = async () => {
      try {
        const res = await listPatientsApi({ page: 1, size: 10000, sort_by: 'created_at', sort_order: 'desc' });
        const paginated = unwrapPaginated(res);
        setAllPatientsForCount((paginated.items || []).filter((p) => !p.is_deleted));
      } catch {
        // silently fail, fallback to paginated counts
      }
    };
    fetchAllForCount();
  }, []);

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
    setPatientStatus('active');
    setPreferredLanguage('');
    setConsentFormFile(null);
    setFormErrors({});
    editingPatientSnapshotRef.current = null;
  };

  const appendOptionalField = (formData: FormData, key: string, value?: string | number | null) => {
    if (value === undefined || value === null) return;
    const asString = String(value).trim();
    if (!asString) return;
    formData.append(key, asString);
  };

  const fillPatientFormData = (formData: FormData, source: {
    first_name?: string | null;
    last_name?: string | null;
    gender?: string | null;
    dob?: string | null;
    status?: string | null;
    blood_group?: string | null;
    marital_status?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_number?: string | null;
    allergies?: string | null;
    medical_history?: string | null;
    chronic_disease?: string | null;
    diagnosis?: string | null;
    preferred_language?: string | null;
    insurance_provider?: string | null;
    insurance_number?: string | null;
    patient_code?: string | null;
    condition_status?: string | null;
    guardian_patient_id?: number | null;
    relationship_to_guardian?: string | null;
  }, consentFile?: File | null) => {
    formData.append('first_name', (source.first_name || '').trim());
    formData.append('last_name', (source.last_name || '').trim());
    formData.append('gender', source.gender || '');
    formData.append('dob', source.dob?.split('T')[0] ?? source.dob ?? '');
    formData.append('status', source.status || 'active');
    formData.append('diagnosis', (source.diagnosis || '').trim());
    appendOptionalField(formData, 'blood_group', source.blood_group);
    appendOptionalField(formData, 'marital_status', source.marital_status);
    appendOptionalField(formData, 'phone', source.phone);
    appendOptionalField(formData, 'email', source.email);
    appendOptionalField(formData, 'address', source.address);
    appendOptionalField(formData, 'city', source.city);
    appendOptionalField(formData, 'state', source.state);
    appendOptionalField(formData, 'pincode', source.pincode);
    appendOptionalField(formData, 'emergency_contact_name', source.emergency_contact_name);
    appendOptionalField(formData, 'emergency_contact_number', source.emergency_contact_number);
    appendOptionalField(formData, 'allergies', source.allergies);
    appendOptionalField(formData, 'medical_history', source.medical_history);
    appendOptionalField(formData, 'chronic_disease', source.chronic_disease);
    appendOptionalField(formData, 'preferred_language', source.preferred_language);
    appendOptionalField(formData, 'insurance_provider', source.insurance_provider);
    appendOptionalField(formData, 'insurance_number', source.insurance_number);
    appendOptionalField(formData, 'patient_code', source.patient_code);
    appendOptionalField(formData, 'condition_status', source.condition_status);
    if (source.guardian_patient_id) {
      appendOptionalField(formData, 'guardian_patient_id', source.guardian_patient_id);
    }
    appendOptionalField(formData, 'relationship_to_guardian', source.relationship_to_guardian);
    if (consentFile) formData.append('consent_form', consentFile);
    return formData;
  };

  const buildPatientFields = (existing?: PatientApi | null) => {
    return fillPatientFormData(new FormData(), {
      first_name: firstName,
      last_name: lastName,
      gender,
      dob,
      status: patientStatus,
      blood_group: bloodGroup,
      marital_status: maritalStatus,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      emergency_contact_name: emergencyName,
      emergency_contact_number: emergencyPhone,
      allergies,
      medical_history: medicalHistory,
      chronic_disease: chronicDisease,
      diagnosis,
      preferred_language: preferredLanguage,
      patient_code: existing?.patient_code,
      condition_status: existing?.condition_status,
      guardian_patient_id: existing?.guardian_patient_id,
      relationship_to_guardian: existing?.relationship_to_guardian,
    }, consentFormFile);
  };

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
    setPatientStatus((patient.status as PatientStatus) || 'active');
    editingPatientSnapshotRef.current = patient;
  };

  const openEditModal = async (patient: PatientApi) => {
    setModalMode('edit');
    setEditingPatientId(patient.id);
    populateFormFields(patient);
    setConsentFormFile(null);
    setFormErrors({});
    setShowModal(true);

    try {
      const res = await getPatientByIdApi(patient.id);
      const detail = normalizePatientRecord(res?.data ?? res);
      if (detail) {
        populateFormFields(detail);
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
      const payload = buildPatientFields(modalMode === 'edit' ? editingPatientSnapshotRef.current : null);
      if (modalMode === 'add') {
        const res = await createPatientApi(payload);
        const patient = normalizePatientRecord(res?.data ?? res);
        if (res?.success !== false && patient) {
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
        const patient = normalizePatientRecord(res?.data ?? res);
        if (patient) {
          setPatients((prev) => prev.map((p) => (p.id === patient.id ? { ...p, ...patient } : p)));
          setAllPatients((prev) => prev.map((p) => (p.id === patient.id ? { ...p, ...patient } : p)));
          if (selectedPatientId === patient.id) {
            setPatientDetail((prev) => (prev ? { ...prev, ...patient } : patient));
          }
        }
        if (res?.success !== false && patient) {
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
      clearApiCache('/patients');
      await fetchPatients(true);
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

      const formData = fillPatientFormData(new FormData(), { ...patient, status: newStatus });
      const res = await updatePatientApi(id, formData);
      const updated = normalizePatientRecord(res?.data ?? res);
      showToast(res?.message ?? `Patient status updated to ${newStatus}`, 'success');

      setPatients((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...(updated || {}), status: updated?.status || newStatus } : p))
      );
      setAllPatients((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...(updated || {}), status: updated?.status || newStatus } : p));
        setApiActiveCount(next.filter((p) => p.status === 'active').length);
        setApiInactiveCount(next.filter((p) => p.status !== 'active').length);
        return next;
      });

      if (selectedPatientId === id) {
        setPatientDetail((prev) => (prev ? { ...prev, ...(updated || {}), status: updated?.status || newStatus } : null));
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

      if (detailRes) {
        const detail = normalizePatientRecord(detailRes.data ?? detailRes);
        if (detail) setPatientDetail(detail);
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

  const thisMonthCount = useMemo(() => {
    const now = new Date();
    const listToUse = allPatientsForCount.length > 0 ? allPatientsForCount : (allPatients.length > 0 ? allPatients : patients);
    return listToUse.filter((p) => {
      if (!p.created_at) return false;
      const d = new Date(p.created_at);
      if (isNaN(d.getTime())) return false;
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
  }, [allPatientsForCount, allPatients, patients]);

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

  const countSourcePatients = useMemo(
    () => getPatientsCountSource(allPatientsForCount, allPatients, patients),
    [allPatientsForCount, allPatients, patients],
  );

  const todayDischargeCount = useMemo(() => {
    return countSourcePatients.filter((p) => wasDischargedToday(p, todayStr)).length;
  }, [countSourcePatients, todayStr]);

  const ipdCount = useMemo(() => {
    return countSourcePatients.filter(hasActiveBedAllocation).length;
  }, [countSourcePatients]);

  const opdCount = useMemo(() => {
    return countSourcePatients.filter((p) => p.status === 'active' && !hasActiveBedAllocation(p)).length;
  }, [countSourcePatients]);

  const newTodayCount = useMemo(() => {
    return countSourcePatients.filter((p) => String(p.created_at || '').split('T')[0] === todayStr).length;
  }, [countSourcePatients, todayStr]);

  const prescriptionsFromHistory = history.filter((h) => h.prescription);

  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-slate-800 px-3 sm:px-4 lg:px-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title="Patient Management"
            subtitle="Manage, track and register patient clinical profiles"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <RefreshButton
            onRefresh={() => fetchPatients(true)}
            loading={loading}
          />
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-xs overflow-x-auto max-w-full">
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
                  title={tab.label}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 whitespace-nowrap ${active
                    ? 'bg-white text-cyan-600 shadow-xs border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/40'
                    }`}
                >
                  <Icon size={14} className="shrink-0" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <BentoGrid className="grid-cols-2 md:grid-cols-4 gap-2.5 lg:gap-3">
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'All' }))}
            className={`relative bg-white border rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 cursor-pointer transition-all duration-200 hover:shadow-md select-none min-w-0 ${filters.status === 'All'
              ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/30 pr-20 sm:pr-5'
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
            <div className={`p-2.5 sm:p-3 rounded-xl transition-colors shrink-0 ${filters.status === 'All' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'
              }`}>
              <Users size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                Total Patients
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{totalPatients}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'active' }))}
            className={`relative bg-white border rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 cursor-pointer transition-all duration-200 hover:shadow-md select-none min-w-0 ${filters.status === 'active'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30 pr-20 sm:pr-5'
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
            <div className={`p-2.5 sm:p-3 rounded-xl transition-colors shrink-0 ${filters.status === 'active' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600'
              }`}>
              <UserCheck size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                Active
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{activeCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div
            onClick={() => setFilters((f) => ({ ...f, status: 'inactive' }))}
            className={`relative bg-white border rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 cursor-pointer transition-all duration-200 hover:shadow-md select-none min-w-0 ${filters.status === 'inactive'
              ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30 pr-20 sm:pr-5'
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
            <div className={`p-2.5 sm:p-3 rounded-xl transition-colors shrink-0 ${filters.status === 'inactive' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-600'
              }`}>
              <ShieldAlert size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                Inactive
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{inactiveCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="p-2.5 sm:p-3 bg-purple-50 text-purple-600 rounded-xl shrink-0">
              <Calendar size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                This Month
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{thisMonthCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="p-2.5 sm:p-3 bg-rose-50 text-rose-600 rounded-xl shrink-0">
              <LogOut size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                Today Discharge
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{todayDischargeCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="p-2.5 sm:p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
              <Bed size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                IPD
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{ipdCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="p-2.5 sm:p-3 bg-cyan-50 text-cyan-600 rounded-xl shrink-0">
              <Stethoscope size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                OPD
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{opdCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="p-2.5 sm:p-3 bg-teal-50 text-teal-600 rounded-xl shrink-0">
              <UserPlus size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wider break-words">
                New Today
              </p>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 break-words">{newTodayCount}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>


      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs min-w-0 overflow-x-auto">
        <div className="flex flex-nowrap items-center gap-2 p-3 sm:p-4 min-w-max xl:min-w-0 w-full">
          <div className="relative shrink-0 w-[12rem] sm:w-[14rem] md:w-[16rem] lg:flex-1 lg:min-w-[10rem] lg:max-w-[18rem]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <Input
            className="w-full h-9 pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 text-xs"
            placeholder="Search by name, code, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          </div>

          <select
          className="h-9 shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 sm:px-3 text-xs font-medium text-slate-700 min-w-[6.5rem]"
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="All">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
          <select
          className="h-9 shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 sm:px-3 text-xs font-medium text-slate-700 min-w-[6.5rem]"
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
          className="h-9 shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 sm:px-3 text-xs font-medium text-slate-700 min-w-[6.5rem]"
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
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:text-slate-900 text-slate-700 font-semibold text-xs px-3 py-2 shadow-2xs transition-all cursor-pointer active:scale-95 hover:border-slate-300 shrink-0 whitespace-nowrap"
          title="Reset Search and Filters"
        >
          <RefreshCw size={13} className="text-slate-500 shrink-0" />
          <span>Reset</span>
          </button>

          <input
          ref={bulkUploadInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={handleBulkUploadPatients}
          />

          <div className="flex flex-nowrap items-center gap-2 ml-auto shrink-0">
          {activeRole !== 'nurse' && (
            <Button
              onClick={openAddModal}
              className="h-9 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs px-3 sm:px-4 shadow-sm rounded-xl whitespace-nowrap"
            >
              <Plus size={14} className="mr-1 shrink-0" /> Add Patient
            </Button>
          )}
          <Button
            variant="outline"
            disabled={downloadingTemplate}
            onClick={handleDownloadBulkTemplate}
            className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
          >
            {downloadingTemplate ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Download size={14} className="mr-1 shrink-0" />}
            Template
          </Button>
          <Button
            variant="outline"
            disabled={uploadingBulkPatients}
            onClick={() => bulkUploadInputRef.current?.click()}
            className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
          >
            {uploadingBulkPatients ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Upload size={14} className="mr-1 shrink-0" />}
            Bulk Upload
          </Button>
          <Button
            variant="outline"
            disabled={exportingPatients}
            onClick={() => {
              setExportFormat('excel');
              setExportStatus(filters.status !== 'All' ? filters.status : '');
              setShowExportPopup(true);
            }}
            className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
          >
            {exportingPatients ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Download size={14} className="mr-1 shrink-0" />}
            Export
          </Button>
          </div>
        </div>
      </div>

      <Dialog open={showExportPopup} onOpenChange={setShowExportPopup}>
        <DialogContent className="w-[min(100%,28rem)] max-w-[calc(100vw-2rem)] sm:max-w-md p-0">
          <DialogHeader className="px-4 sm:px-6 pt-5 sm:pt-6 pb-0">
            <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 break-words">Export Patients</DialogTitle>
          </DialogHeader>
          <div className="px-4 sm:px-6 py-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Format</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'excel' | 'pdf')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
              >
                <option value="excel">Excel (.xlsx)</option>
                <option value="pdf">PDF (.pdf)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
              <select
                value={exportStatus}
                onChange={(e) => setExportStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
              >
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="px-4 sm:px-6 pb-5 sm:pb-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="border-slate-200 text-slate-600 text-xs font-semibold w-full sm:w-auto">
                Cancel
              </Button>
            </DialogClose>
            <Button
              disabled={exportingPatients}
              onClick={() => handleExportPatients(exportFormat, exportStatus)}
              className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold px-5 w-full sm:w-auto"
            >
              {exportingPatients ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Download size={14} className="mr-1.5" />}
              Export
            </Button>
          </div>
        </DialogContent>
      </Dialog>



      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
          <p className="text-sm text-rose-700 break-words min-w-0">{error}</p>
          <Button size="sm" variant="outline" onClick={() => fetchPatients(true)} className="border-rose-200 shrink-0 w-full sm:w-auto">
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
          className="min-w-0 w-full"
        >
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-2xl p-5 h-40 animate-pulse"
                />
              ))}
            </div>
          )}

          {!loading && activeView === 'table' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs min-w-0 w-full">
              <div className="min-w-0 w-full overflow-x-auto">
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
                  { key: 'bed', label: 'Bed', render: (r) => <ExpandableText text={String((r as { bed?: string }).bed || '—')} maxLength={24} /> },
                  { key: 'doctor', label: 'Blood' },
                  { key: 'lastVisit', label: 'Registered' },
                  {
                    key: 'actions',
                    label: 'Actions',
                    render: (r) => {
                      const numericId = (r as { numericId: number }).numericId;
                      const currentStatus = String(r.status);
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
                hidePagination
              />
              </div>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 min-w-0">
              {patients.map((patient) => (
                <div
                  key={patient.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between hover:border-cyan-500/50 hover:shadow-md transition-all min-w-0"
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
                    <div className="mt-3 min-w-0">
                      <h3 className="font-bold text-slate-800 text-sm break-words">{displayName(patient)}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                        {patient.patient_code ?? patient.id} · {ageFromDob(patient.dob)} Yrs ·{' '}
                        {patient.gender}
                      </p>
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600 pt-3 mt-3 border-t border-slate-100 min-w-0">
                      <p className="flex items-start gap-1.5 font-mono break-all">
                        <Phone size={12} className="text-slate-400 shrink-0 mt-0.5" /> {format10DigitPhone(patient.phone)}
                      </p>
                      <p className="flex items-start gap-1.5 break-words">
                        <MapPin size={12} className="text-slate-400 shrink-0 mt-0.5" /> {patient.city || '—'}
                      </p>
                      {formatBedAllocationLabel(patient.bed_allocation) && (
                        <p className="flex items-center gap-1.5">
                          <LayoutGrid size={12} className="text-slate-400" /> {formatBedAllocationLabel(patient.bed_allocation)}
                        </p>
                      )}
                      <p className="flex items-center gap-1.5">
                        <Heart size={12} className="text-slate-400" />{' '}
                        {patient.blood_group || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-1">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 min-w-0">
              {patients.map((patient) => (
                <div
                  key={patient.id}
                  className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 flex gap-3 sm:gap-4 hover:shadow-xs transition min-w-0"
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
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-bold text-slate-800 text-sm break-words min-w-0 flex-1">{displayName(patient)}</h4>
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
                      <p className="text-[10px] text-slate-400 break-words">
                        {patient.gender} · {patient.blood_group || '—'}
                        {formatBedAllocationLabel(patient.bed_allocation)
                          ? ` · ${formatBedAllocationLabel(patient.bed_allocation)}`
                          : ''}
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
        <div className="min-w-0 w-full overflow-x-auto">
          <Pagination
            page={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.size}
            onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
            onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
          />
        </div>
      )}

      <Sheet open={selectedPatientId != null} onOpenChange={(open) => { if (!open) setSelectedPatientId(null); }}>
        <SheetContent side="right" className="w-full max-w-lg sm:max-w-xl p-0 flex flex-col gap-0 min-w-0">
          <SheetHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center px-4 sm:px-6 py-3 sm:py-4">
            <SheetTitle className="min-w-0 break-words text-base sm:text-lg">Patient Details</SheetTitle>
            <div className="flex flex-wrap gap-2 items-center justify-end min-w-0">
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
                  className={`border-cyan-200 text-cyan-700 hover:bg-cyan-50 text-xs ${showAppointmentsView ? 'bg-cyan-100' : ''}`}
                >
                  <Calendar size={12} className="mr-1 shrink-0" />
                  <span className="hidden sm:inline">{showAppointmentsView ? 'Back to Details' : 'View Appointments'}</span>
                  <span className="sm:hidden">{showAppointmentsView ? 'Back' : 'Appts'}</span>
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
          <SheetBody className="flex flex-col gap-5 px-4 sm:px-6 min-w-0">

            {drawerLoading && (
              <div className="flex justify-center py-12 gap-2 text-slate-400">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-sm">Loading profile...</span>
              </div>
            )}

            {!drawerLoading && selectedPatient && !showAppointmentsView && (
              <DetailViewBody showClose={false}>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-100 min-w-0">
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName(selectedPatient))}&background=e0f2fe&color=0369a1`}
                    alt=""
                    className="h-14 w-14 rounded-xl border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 break-words">{displayName(selectedPatient)}</h2>
                    <p className="text-xs text-slate-500 break-words">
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
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <DetailViewField label="Diagnosis" value={selectedPatient.diagnosis} fullWidth />
                  <DetailViewField label="Allergies" value={selectedPatient.allergies || 'None recorded'} fullWidth />
                  <DetailViewField label="Medical History" value={selectedPatient.medical_history} fullWidth />
                  <DetailViewField label="Chronic Disease" value={selectedPatient.chronic_disease} fullWidth />
                  <DetailViewField label="Condition Status" value={selectedPatient.condition_status} />
                </DetailViewGrid>

                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Bed Allocation</p>
                {isBedAllocationObject(selectedPatient.bed_allocation) ? (
                  <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <DetailViewField label="Bed" value={selectedPatient.bed_allocation.bed_name} />
                    <DetailViewField label="Bed Type" value={selectedPatient.bed_allocation.bed_type} />
                    <DetailViewField
                      label="Room"
                      value={
                        selectedPatient.bed_allocation.room_name ||
                        (selectedPatient.bed_allocation.room_number
                          ? String(selectedPatient.bed_allocation.room_number)
                          : undefined)
                      }
                    />
                    <DetailViewField
                      label="Floor"
                      value={
                        selectedPatient.bed_allocation.floor_name ||
                        (selectedPatient.bed_allocation.floor_number
                          ? String(selectedPatient.bed_allocation.floor_number)
                          : undefined)
                      }
                    />
                    <DetailViewField
                      label="Allocated"
                      value={formatDateTime(selectedPatient.bed_allocation.allocation_time || undefined)}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Admission"
                      value={formatDateTime(selectedPatient.bed_allocation.admission_date || undefined)}
                      variant="mono"
                    />
                  </DetailViewGrid>
                ) : (
                  <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <DetailViewField
                      label="Bed Allocation"
                      value={formatBedAllocationLabel(selectedPatient.bed_allocation) || undefined}
                      fullWidth
                    />
                  </DetailViewGrid>
                )}

                {Array.isArray(selectedPatient.bed_history) && selectedPatient.bed_history.length > 0 && (
                  <>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Bed History</p>
                    <div className="space-y-2">
                      {selectedPatient.bed_history.map((entry, index) => (
                        <div
                          key={`${entry.bed_name || 'bed'}-${entry.admitted_date || index}`}
                          className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs"
                        >
                          <p className="font-semibold text-slate-800 break-words">
                            {[entry.floor_name, entry.room_name, entry.bed_name].filter(Boolean).join(' · ') || 'Bed stay'}
                          </p>
                          <p className="text-slate-500 mt-0.5">
                            Admitted {formatDate(entry.admitted_date || undefined)} · Discharged {formatDate(entry.discharged_date || undefined)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Insurance */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Insurance</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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
                    <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <DetailViewField label="Guardian Patient ID" value={selectedPatient.guardian_patient_id ? String(selectedPatient.guardian_patient_id) : undefined} variant="mono" />
                      <DetailViewField label="Relationship" value={selectedPatient.relationship_to_guardian} />
                    </DetailViewGrid>
                  </>
                )}

                {/* Timestamps */}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Record Info</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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

                <div className="space-y-3 pt-2 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
                    <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 flex-wrap min-w-0">
                      <FileText size={13} className="text-indigo-600 shrink-0" />
                      <span className="break-words">Patient Documents</span>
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
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-xs px-3.5 py-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto shrink-0"
                    >
                      {documentUploading ? (
                        <>
                          <Loader2 size={13} className="animate-spin text-white shrink-0" />
                          <span className="break-words">Uploading... {uploadProgress}%</span>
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

                        const docId = anyDoc.id ?? anyDoc.document_id ?? doc.id;
                        const isDownloading = downloadingDocId === docId;
                        const isViewing = viewingDocId === docId;

                        return (
                          <div
                            key={docId ?? `doc-${i}`}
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
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-stretch sm:self-center justify-end">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isViewing}
                                onClick={() => handleViewDocument(docId, name, filePath || url)}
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
                                disabled={isDownloading || docId == null}
                                onClick={() => handleDownloadDocument(docId, name, filePath || url)}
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
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-100 shadow-sm min-w-0"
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
                              className="h-7 px-2 text-[10px] border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 shrink-0 self-end sm:self-center"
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
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-800 flex items-start gap-2 break-words">
                    <Calendar size={14} className="text-cyan-600 shrink-0 mt-0.5" />
                    <span>Appointment History — {displayName(selectedPatient)}</span>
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
        <SheetContent className="w-full min-w-0">
          <SheetHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center px-4 sm:px-6 py-3 sm:py-4">
            <SheetTitle className="min-w-0 text-base sm:text-lg break-words">
              <User className="text-cyan-600 inline mr-2 shrink-0" size={20} />
              {modalMode === 'add' ? 'Register New Patient' : 'Update Patient Record'}
            </SheetTitle>
            <SheetCloseButton className="self-end sm:self-center shrink-0" />
          </SheetHeader>

          <SheetBody className="px-4 sm:px-6 min-w-0">
            <form noValidate onSubmit={handleSubmit} className="space-y-4 text-xs min-w-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 min-w-0">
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
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="English">English</option>
                    <option value="Marathi">Marathi</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="font-semibold text-slate-500 block mb-1">Consent Form (optional)</label>
                <input
                  ref={consentFormInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="hidden"
                  onChange={(e) => setConsentFormFile(e.target.files?.[0] ?? null)}
                />
                <div
                  onClick={() => consentFormInputRef.current?.click()}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 sm:px-4 py-3 cursor-pointer hover:border-cyan-400 hover:bg-cyan-50/30 transition-all min-w-0"
                >
                  <Upload size={16} className="text-slate-400 shrink-0" />
                  <span className="text-xs text-slate-600 min-w-0 flex-1 break-all">
                    {consentFormFile ? (
                      <span className="font-semibold text-cyan-700">{consentFormFile.name}</span>
                    ) : (
                      'Click to upload consent form (PDF, Image, DOC)'
                    )}
                  </span>
                  {consentFormFile && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setConsentFormFile(null); if (consentFormInputRef.current) consentFormInputRef.current.value = ''; }}
                      className="text-rose-500 hover:text-rose-700 text-xs font-semibold shrink-0"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 sm:justify-end pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowModal(false)}
                  disabled={submitting}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold w-full sm:w-auto"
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
