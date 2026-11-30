import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, X, Phone, Mail, Clock, Edit2, Trash2,
  Building, Calendar, CheckCircle2,
  UserCheck, Shield, Bookmark, Loader2, RefreshCw, User, Camera, Download, Upload,
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { Pagination } from '@/components/ui/Pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  listDoctorsApi,
  searchDoctorsApi,
  getDoctorByIdApi,
  createDoctorApi,
  updateDoctorApi,
  deleteDoctorApi,
  getDoctorAppointmentsApi,
  getDoctorScheduleApi,
  addDoctorScheduleApi,
  deleteDoctorScheduleApi,
  deleteDoctorScheduleSlotApi,
  updateDoctorScheduleSlotApi,
  listDepartmentsApi,
  getBulkDoctorTemplateApi,
  uploadBulkDoctorsApi,
  exportDoctorsApi,
  getApiErrorMessage,
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { getUpdateSuccessMessage, SuccessPopup } from '@/utils/updateSuccess';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { PageHeader } from '@/components/layout/PageHeader';
import type {
  Doctor,
  AvailabilityStatus,
  DoctorAppointment,
  DoctorScheduleSlot,
  PaginatedDoctors,
  Department,
  PaginatedDepartments,
} from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_TO_API: Record<string, number> = {
  Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6,
};

function displayName(d: Doctor) {
  return `${d.first_name} ${d.last_name}`.trim();
}

function getInitials(d: Doctor) {
  return `${d.first_name?.[0] ?? ''}${d.last_name?.[0] ?? ''}`.toUpperCase() || 'DR';
}

function availabilityBadgeVariant(
  status: AvailabilityStatus
): 'success' | 'warning' | 'destructive' | 'secondary' {
  if (status === 'available') return 'success';
  if (status === 'on_leave') return 'warning';
  if (status === 'unavailable') return 'destructive';
  return 'secondary';
}

function formatAvailabilityLabel(status: AvailabilityStatus, t?: any) {
  if (t) {
    if (status === 'available') return t('doctorManagementPage.status.available', 'Available');
    if (status === 'on_leave') return t('doctorManagementPage.status.onLeave', 'On Leave');
    if (status === 'unavailable') return t('doctorManagementPage.status.unavailable', 'Unavailable');
  }
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function availabilityStatusClasses(status: AvailabilityStatus): string {
  if (status === 'available') return 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400';
  if (status === 'on_leave') return 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400';
  if (status === 'unavailable') return 'bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400';
  return 'bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400';
}

function formatCurrency(n?: number) {
  if (n == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
}

function format10DigitPhone(phone?: string): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits || '—';
}

function formatDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function unwrapDepartmentsPaginated(res: { data?: PaginatedDepartments }): PaginatedDepartments {
  const data = res?.data;
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    size: data?.size ?? 20,
    pages: data?.pages ?? 1,
  };
}

function unwrapPaginated(res: { data?: PaginatedDoctors }): PaginatedDoctors {
  const data = res?.data;
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    size: data?.size ?? 20,
    pages: data?.pages ?? 1,
  };
}

function getAppointmentPatientName(a: DoctorAppointment) {
  return a.patient_name ?? a.patient?.full_name ?? a.patient?.name ?? 'Patient';
}

/** Format backend time-only strings like "09:00:00" → "09:00 AM" */
function formatShiftTime(timeValue?: string): string {
  if (!timeValue) return '—';
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return timeValue;
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

function formatShiftRange(slot: DoctorScheduleSlot): string {
  return `${formatShiftTime(slot.start_time)} – ${formatShiftTime(slot.end_time)}`;
}

function getSlotsForDay(slots: DoctorScheduleSlot[], dayLabel: string) {
  const apiDay = DAY_TO_API[dayLabel];
  return slots.filter((s) => s.day_of_week === apiDay);
}

function deduplicateSlots(slots: DoctorScheduleSlot[]): DoctorScheduleSlot[] {
  const seen = new Set<string>();
  return slots.filter((slot) => {
    const start = slot.start_time ? slot.start_time.trim().substring(0, 5) : '';
    const end = slot.end_time ? slot.end_time.trim().substring(0, 5) : '';
    const key = `${slot.day_of_week}-${start}-${end}-${slot.slot_duration_minutes}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function groupScheduleByDay(slots: DoctorScheduleSlot[]): [number, DoctorScheduleSlot[]][] {
  const byDay = new Map<number, DoctorScheduleSlot[]>();
  for (const slot of slots) {
    const list = byDay.get(slot.day_of_week) ?? [];
    list.push(slot);
    byDay.set(slot.day_of_week, list);
  }
  return Array.from(byDay.entries()).sort(([a], [b]) => a - b);
}

/** Backend expects time-only strings like "09:00:00.000Z", not full ISO datetimes */
function formatScheduleTime(timeValue: string): string {
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) {
    throw new Error(`Invalid time: ${timeValue}`);
  }
  const hours = match[1].padStart(2, '0');
  const minutes = match[2].padStart(2, '0');
  const seconds = (match[3] ?? '00').padStart(2, '0');
  return `${hours}:${minutes}:${seconds}.000Z`;
}

function timeToMinutes(timeValue: string): number {
  const match = timeValue.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Picker limit; files above this are rejected before compression */
const PROFILE_IMAGE_MAX_FILE = 2 * 1024 * 1024;
/** Max base64 payload sent to API (keeps JSON body small) */
const PROFILE_IMAGE_MAX_PAYLOAD = 80 * 1024;
const PROFILE_IMAGE_MAX_DIMENSION = 400;

function profileImageForApi(value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (v.startsWith('http://') || v.startsWith('https://')) return v;
  if (v.startsWith('data:image/') && v.length <= PROFILE_IMAGE_MAX_PAYLOAD) return v;
  return undefined;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function compressImageFile(
  file: File,
  maxBytes: number = PROFILE_IMAGE_MAX_PAYLOAD
): Promise<string> {
  return loadImageFromFile(file).then((img) => {
    const scale = Math.min(
      1,
      PROFILE_IMAGE_MAX_DIMENSION / img.width,
      PROFILE_IMAGE_MAX_DIMENSION / img.height
    );
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > maxBytes && quality > 0.4) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > maxBytes) {
      throw new Error('Image still too large after compression');
    }
    return dataUrl;
  });
}

const NAME_REGEX = /^[A-Za-z\s]+$/;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

type StaffFormErrors = {
  phone?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  specialization?: string;
  department?: string;
  password?: string;
  gender?: string;
  dateOfBirth?: string;
  qualification?: string;
  experience?: string;
  licenseNumber?: string;
  consultationFee?: string;
  availabilityStatus?: string;
  bio?: string;
  profileImage?: string;
};

type AddDoctorFormState = {
  firstName: string;
  lastName: string;
  staffGender: string;
  staffDateOfBirth: string;
  department: string;
  staffSpecialization: string;
  qualification: string;
  experience: string;
  licenseNumber: string;
  consultationFee: string;
  staffEmail: string;
  staffPhone: string;
  staffPassword: string;
  availabilityStatus: AvailabilityStatus;
  bio: string;
  profileImage: string;
};

function getPhoneError(number: string, t?: any): string | undefined {
  if (!number.trim()) return t ? t('doctorManagementPage.validation.phoneRequired', 'Phone number is required.') : 'Phone number is required.';
  if (!/^\d{10}$/.test(number)) return t ? t('doctorManagementPage.validation.phone10Digits', 'Phone number must be exactly 10 digits.') : 'Phone number must be exactly 10 digits.';
  if (!/^[6-9]/.test(number)) return t ? t('doctorManagementPage.validation.phoneStartDigit', 'Phone number must start with 6, 7, 8, or 9.') : 'Phone number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getEmailError(email: string, t?: any): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return t ? t('doctorManagementPage.validation.emailRequired', 'Email address is required.') : 'Email address is required.';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(trimmed)) return t ? t('doctorManagementPage.validation.emailInvalid', 'Please enter a valid email address.') : 'Please enter a valid email address.';
  return undefined;
}

function getFirstNameError(value: string, t?: any): string | undefined {
  const v = value.trim();
  if (!v) return t ? t('doctorManagementPage.validation.firstNameRequired', 'First name is required.') : 'First name is required.';
  if (!NAME_REGEX.test(v)) return t ? t('doctorManagementPage.validation.firstNameLetters', 'First name must contain only letters.') : 'First name must contain only letters.';
  if (v.length < 2 || v.length > 50) return t ? t('doctorManagementPage.validation.firstNameLength', 'First name must be between 2 and 50 characters.') : 'First name must be between 2 and 50 characters.';
  return undefined;
}

function getLastNameError(value: string, t?: any): string | undefined {
  const v = value.trim();
  if (!v) return t ? t('doctorManagementPage.validation.lastNameRequired', 'Last name is required.') : 'Last name is required.';
  if (!NAME_REGEX.test(v)) return t ? t('doctorManagementPage.validation.lastNameLetters', 'Last name must contain only letters.') : 'Last name must contain only letters.';
  return undefined;
}

function getGenderError(value: string, t?: any): string | undefined {
  if (!value || !['MALE', 'FEMALE', 'OTHER'].includes(value)) return t ? t('doctorManagementPage.validation.genderSelect', 'Please select gender.') : 'Please select gender.';
  return undefined;
}

function getDateOfBirthError(value: string, t?: any): string | undefined {
  if (!value) return t ? t('doctorManagementPage.validation.dobRequired', 'Date of birth is required.') : 'Date of birth is required.';
  const dob = new Date(value);
  if (Number.isNaN(dob.getTime())) return t ? t('doctorManagementPage.validation.dobInvalid', 'Please select a valid date of birth.') : 'Please select a valid date of birth.';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dob > today) return t ? t('doctorManagementPage.validation.dobInvalid', 'Please select a valid date of birth.') : 'Please select a valid date of birth.';
  const age =
    today.getFullYear() -
    dob.getFullYear() -
    (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  if (age < 21) return t ? t('doctorManagementPage.validation.age21', 'Doctor must be at least 21 years old.') : 'Doctor must be at least 21 years old.';
  return undefined;
}

function getDepartmentError(value: string, t?: any): string | undefined {
  if (!value.trim()) return t ? t('doctorManagementPage.validation.departmentSelect', 'Please select a department.') : 'Please select a department.';
  return undefined;
}

function getSpecializationError(value: string, t?: any): string | undefined {
  const v = value.trim();
  if (!v) return t ? t('doctorManagementPage.validation.specializationRequired', 'Specialization is required.') : 'Specialization is required.';
  if (v.length > 100) return t ? t('doctorManagementPage.validation.specializationRequired', 'Specialization is required.') : 'Specialization is required.';
  return undefined;
}

function getQualificationError(value: string, t?: any): string | undefined {
  const v = value.trim();
  if (!v) return t ? t('doctorManagementPage.validation.qualificationRequired', 'Qualification is required.') : 'Qualification is required.';
  if (v.length > 150) return t ? t('doctorManagementPage.validation.qualificationRequired', 'Qualification is required.') : 'Qualification is required.';
  return undefined;
}

function getExperienceError(value: string, t?: any): string | undefined {
  if (!value.trim()) return t ? t('doctorManagementPage.validation.experienceRequired', 'Experience is required.') : 'Experience is required.';
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 60) {
    return t ? t('doctorManagementPage.validation.experienceRange', 'Experience must be between 0 and 60 years.') : 'Experience must be between 0 and 60 years.';
  }
  return undefined;
}

function getLicenseError(value: string, t?: any): string | undefined {
  const v = value.trim();
  if (!v) return t ? t('doctorManagementPage.validation.licenseRequired', 'License number is required.') : 'License number is required.';
  if (v.length > 50) return t ? t('doctorManagementPage.validation.licenseRequired', 'License number is required.') : 'License number is required.';
  return undefined;
}

function getConsultationFeeError(value: string, t?: any): string | undefined {
  if (!value.trim()) return t ? t('doctorManagementPage.validation.feeRequired', 'Consultation fee is required.') : 'Consultation fee is required.';
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return t ? t('doctorManagementPage.validation.feeValid', 'Consultation fee must be a valid amount.') : 'Consultation fee must be a valid amount.';
  return undefined;
}

function getPasswordError(value: string, t?: any): string | undefined {
  if (!value.trim()) return t ? t('doctorManagementPage.validation.passwordRequired', 'Password is required.') : 'Password is required.';
  if (value.length < 8) return t ? t('doctorManagementPage.validation.passwordMin8', 'Password must be at least 8 characters long.') : 'Password must be at least 8 characters long.';
  return undefined;
}

function getAvailabilityError(value: string, t?: any): string | undefined {
  if (!value || !['available', 'unavailable', 'on_leave'].includes(value)) {
    return t ? t('doctorManagementPage.validation.availabilitySelect', 'Please select availability status.') : 'Please select availability status.';
  }
  return undefined;
}

function getBioError(value: string, t?: any): string | undefined {
  if (value.trim().length > 500) return t ? t('doctorManagementPage.validation.bioMax500', 'Bio cannot exceed 500 characters.') : 'Bio cannot exceed 500 characters.';
  return undefined;
}

/** Onboard API expects URL or empty string — not base64 data URLs. */
function profileImageForOnboard(value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (v.startsWith('http://') || v.startsWith('https://')) return v;
  return '';
}

function validateProfileImageFile(file: File, t?: any): string | undefined {
  const normalizedType = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase();
  const allowedByExt = ext && ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  if (!ALLOWED_IMAGE_TYPES.has(normalizedType) && !allowedByExt) {
    return t ? t('doctorManagementPage.validation.imageTypes', 'Only JPG, PNG, or WEBP images are allowed.') : 'Only JPG, PNG, or WEBP images are allowed.';
  }
  if (file.size > PROFILE_IMAGE_MAX_FILE) return t ? t('doctorManagementPage.validation.imageSize2MB', 'Image size must be less than 2 MB.') : 'Image size must be less than 2 MB.';
  return undefined;
}

function validateAddDoctorForm(state: AddDoctorFormState, t?: any): StaffFormErrors {
  return {
    firstName: getFirstNameError(state.firstName, t),
    lastName: getLastNameError(state.lastName, t),
    gender: getGenderError(state.staffGender, t),
    dateOfBirth: getDateOfBirthError(state.staffDateOfBirth, t),
    department: getDepartmentError(state.department, t),
    specialization: getSpecializationError(state.staffSpecialization, t),
    qualification: getQualificationError(state.qualification, t),
    experience: getExperienceError(state.experience, t),
    licenseNumber: getLicenseError(state.licenseNumber, t),
    consultationFee: getConsultationFeeError(state.consultationFee, t),
    email: getEmailError(state.staffEmail, t),
    phone: getPhoneError(state.staffPhone, t),
    password: getPasswordError(state.staffPassword, t),
    availabilityStatus: getAvailabilityError(state.availabilityStatus, t),
    bio: getBioError(state.bio, t),
    // Profile photo is optional — never block create submit
    profileImage: undefined,
  };
}

function mapDoctorOnboardError(err: unknown): string {
  const status = (err as { status?: number })?.status;
  const msg = getApiErrorMessage(err).toLowerCase();

  if (msg.includes('email')) return 'This email address is already registered.';
  if (msg.includes('phone')) return 'This phone number is already registered.';
  if (msg.includes('license')) return 'This license number already exists.';
  if (msg.includes('department')) return 'Selected department does not exist.';
  if (
    msg.includes('network') ||
    msg.includes('connect') ||
    msg.includes('reach') ||
    msg.includes('internet')
  ) {
    return 'Unable to connect. Please check your internet connection.';
  }
  if (status && status >= 500) return 'Something went wrong. Please try again later.';

  const backendMsg = getApiErrorMessage(err);
  return backendMsg && backendMsg !== 'Something went wrong'
    ? backendMsg
    : 'Unable to register doctor. Please try again.';
}

function matchesStatusFilter(doctor: Doctor, filter: 'All' | AvailabilityStatus): boolean {
  if (filter === 'All') return true;
  const rawStatus = (doctor.availability_status || '').toLowerCase().trim();
  const normalized = rawStatus.replace(/[-_]/g, ' ');

  if (filter === 'available') {
    return normalized === 'available';
  }
  if (filter === 'on_leave') {
    return (
      normalized === 'on leave' ||
      normalized === 'leave' ||
      normalized === 'unavailable' ||
      (normalized !== 'available' && normalized !== '')
    );
  }
  return normalized === filter.toLowerCase().replace(/[-_]/g, ' ');
}

export function DoctorManagementPage() {
  const { t } = useTranslation();
  const pageBg = 'bg-sky-50 dark:bg-neutral-950';
  const pageTitle = t('doctorManagementPage.header.title', 'Doctor Management');
  const pageSubtitle = t('doctorManagementPage.header.subtitle', 'Admin Portal • Manage clinicians, shifts and availability');
  const totalCountLabel = t('doctorManagementPage.kpi.totalDoctors', 'Total Doctors');

  const { currentUser, theme } = useApp();

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [scheduleDoctors, setScheduleDoctors] = useState<Doctor[]>([]);
  const [scheduleDoctorsLoading, setScheduleDoctorsLoading] = useState(false);
  const [schedulePagination, setSchedulePagination] = useState({ page: 1, size: 20, total: 0, pages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bulk / Export States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('excel');
  const [exportDeptFilter, setExportDeptFilter] = useState('All');
  const [exportStatusFilter, setExportStatusFilter] = useState<'All' | AvailabilityStatus>('All');

  // API Summary Card Metrics
  const [apiTotalDoctors, setApiTotalDoctors] = useState<number | null>(null);
  const [apiAvailableDoctors, setApiAvailableDoctors] = useState<number | null>(null);
  const [apiOnLeaveDoctors, setApiOnLeaveDoctors] = useState<number | null>(null);

  const applyDoctorApiCounts = useCallback((res: any) => {
    const d = res?.data ?? res;
    if (!d) return;
    if (typeof d.total_doctors === 'number') setApiTotalDoctors(d.total_doctors);
    else if (typeof d.total === 'number') setApiTotalDoctors(d.total);
    if (typeof d.available_doctors === 'number') setApiAvailableDoctors(d.available_doctors);
    if (typeof d.on_leave_doctors === 'number') setApiOnLeaveDoctors(d.on_leave_doctors);
  }, []);
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  const [activeTab, setActiveTab] = useState<'staff' | 'schedule'>('staff');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AvailabilityStatus>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');

  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [doctorDetail, setDoctorDetail] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [drawerSchedule, setDrawerSchedule] = useState<DoctorScheduleSlot[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [schedulesByDoctorId, setSchedulesByDoctorId] = useState<
    Record<string, DoctorScheduleSlot[]>
  >({});
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [schedulesError, setSchedulesError] = useState<string | null>(null);

  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'add' | 'edit'>('add');
  const [editingDoctorId, setEditingDoctorId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoCompressing, setPhotoCompressing] = useState(false);

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDoctorId, setScheduleDoctorId] = useState<number | null>(null);
  const [scheduleDay, setScheduleDay] = useState(0);
  const [selectedScheduleDays, setSelectedScheduleDays] = useState<number[]>([0]);
  const [scheduleStart, setScheduleStart] = useState('09:00');
  const [scheduleEnd, setScheduleEnd] = useState('17:00');
  const [scheduleSlotMinutes, setScheduleSlotMinutes] = useState(30);
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [scheduleDeleteConfirm, setScheduleDeleteConfirm] = useState<{
    doctorId: number;
    dayLabel: string;
    slotId: number;
    slotLabel: string;
  } | null>(null);

  // Edit slot state
  const [showEditSlotModal, setShowEditSlotModal] = useState(false);
  const [editSlotDoctorId, setEditSlotDoctorId] = useState<number | null>(null);
  const [editSlotId, setEditSlotId] = useState<number | null>(null);
  const [editSlotDay, setEditSlotDay] = useState(1);
  const [editSlotStart, setEditSlotStart] = useState('09:00');
  const [editSlotEnd, setEditSlotEnd] = useState('17:00');
  const [editSlotMinutes, setEditSlotMinutes] = useState(30);
  const [editSlotIsActive, setEditSlotIsActive] = useState(true);
  const [editSlotSubmitting, setEditSlotSubmitting] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [staffSpecialization, setStaffSpecialization] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [consultationFee, setConsultationFee] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('available');
  const [profileImage, setProfileImage] = useState('');
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [bio, setBio] = useState('');
  const [editDoctorCode, setEditDoctorCode] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffGender, setStaffGender] = useState('MALE');
  const [staffDateOfBirth, setStaffDateOfBirth] = useState('');

  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: number;
    label: string;
  } | null>(null);

  const [statusUpdating, setStatusUpdating] = useState<number | null>(null);

  const [staffFormErrors, setStaffFormErrors] = useState<StaffFormErrors>({});

  const { toast } = useToast();

  const [successPopupOpen, setSuccessPopupOpen] = useState(false);
  const [successPopupConfig, setSuccessPopupConfig] = useState<{
    title: string;
    type: 'create' | 'update' | 'delete';
    doctorInfo: {
      first_name: string;
      last_name: string;
      doctor_code?: string;
      specialization: string;
      department?: string;
      profile_image?: string | null;
    } | null;
  } | null>(null);

  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch, statusFilter, deptFilter]);

  const filterDepartments = useMemo(() => {
    const names = new Set<string>();
    departments.forEach((d) => {
      if (d.department_name) names.add(d.department_name);
    });
    doctors.forEach((d) => {
      if (d.department) names.add(d.department);
    });
    return Array.from(names).sort();
  }, [doctors, departments]);

  const departmentOptions = useMemo(() => {
    const names = departments.map((d) => d.department_name);
    if (department && !names.includes(department)) return [...names, department];
    return names;
  }, [departments, department]);

  const fetchDepartments = useCallback(async (): Promise<Department[]> => {
    try {
      const res = await listDepartmentsApi({ page: 1, size: 100 });
      const paginated = unwrapDepartmentsPaginated(res);
      setDepartments((previous) => {
        const unchanged =
          previous.length === paginated.items.length &&
          previous.every(
            (department, index) =>
              department.department_id === paginated.items[index].department_id &&
              department.department_name === paginated.items[index].department_name
          );
        return unchanged ? previous : paginated.items;
      });
      return paginated.items;
    } catch {
      return [];
    }
  }, []);
  const handleGetBulkTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const blob = await getBulkDoctorTemplateApi();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'doctors_bulk_template.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(t('doctorManagementPage.toasts.templateDownloaded', 'Template downloaded successfully'));
    } catch (err: any) {
      showApiError(err, t('doctorManagementPage.toasts.templateDownloadFailed', 'Failed to download template'));
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleBulkUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      await uploadBulkDoctorsApi(file);
      toast.success(t('doctorManagementPage.toasts.doctorsUploaded', 'Doctors uploaded successfully'));
      fetchDoctors();
    } catch (err: any) {
      showApiError(err, t('doctorManagementPage.toasts.uploadFailed', 'Failed to upload doctors'));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const openExportModal = () => {
    const dept = departments.find(d => d.department_name === deptFilter);
    setExportDeptFilter(dept ? String(dept.department_id) : 'All');
    setExportStatusFilter(statusFilter);
    setExportFormat('excel');
    setShowExportModal(true);
  };

  const handleExportDoctors = async () => {
    setIsExporting(true);
    try {
      const blob = await exportDoctorsApi({
        department_id: exportDeptFilter !== 'All' ? Number(exportDeptFilter) : undefined,
        availability_status: exportStatusFilter !== 'All' ? exportStatusFilter : undefined,
        format: exportFormat
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `doctors_export.${exportFormat === 'pdf' ? 'pdf' : 'xlsx'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(t('doctorManagementPage.toasts.doctorsExported', 'Doctors exported successfully'));
      setShowExportModal(false);
    } catch (err: any) {
      showApiError(err, t('doctorManagementPage.toasts.exportFailed', 'Failed to export doctors'));
    } finally {
      setIsExporting(false);
    }
  };

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let depts = departments;
      if (depts.length === 0) {
        depts = await fetchDepartments();
      }

      // Always fetch doctor list from Doctor API
      const allRes = await listDoctorsApi({ page: 1, size: 1000 });
      const firstPage = unwrapPaginated(allRes);
      const remainingPages = firstPage.pages > 1
        ? await Promise.all(
            Array.from({ length: firstPage.pages - 1 }, (_, index) =>
              listDoctorsApi({ page: index + 2, size: firstPage.size })
            )
          )
        : [];
      const allItems: Doctor[] = [
        ...firstPage.items,
        ...remainingPages.flatMap((res) => unwrapPaginated(res).items),
      ]
        .filter((d) => !d.is_deleted)
        .filter((doctor, index, items) => items.findIndex((item) => item.id === doctor.id) === index)
        .map((doctor) => {
          const dept = depts.find((d) => d.department_id === (doctor as { department_id?: number }).department_id);
          return { ...doctor, department: dept ? dept.department_name : (doctor.department || '') };
        });
      setAllDoctors(allItems);
      applyDoctorApiCounts(allRes);

      // Perform local search and filters
      let filtered = [...allItems];

      // Search filter
      if (debouncedSearch.trim()) {
        const query = debouncedSearch.toLowerCase().trim();
        filtered = filtered.filter(d =>
          `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().includes(query) ||
          (d.specialization || '').toLowerCase().includes(query) ||
          (d.department || '').toLowerCase().includes(query) ||
          (d.phone || '').includes(query) ||
          (d.email || '').toLowerCase().includes(query) ||
          (d.doctor_code || '').toLowerCase().includes(query)
        );
      }

      // Apply status and department filters client-side
      if (statusFilter !== 'All') {
        filtered = filtered.filter((d) => matchesStatusFilter(d, statusFilter));
      }
      if (deptFilter !== 'All') {
        filtered = filtered.filter((d) => d.department === deptFilter);
      }

      // Paginate locally
      const total = filtered.length;
      const pages = Math.ceil(total / pagination.size) || 1;
      const currentPage = Math.min(pagination.page, pages);
      const startIdx = (currentPage - 1) * pagination.size;
      const paginatedItems = filtered.slice(startIdx, startIdx + pagination.size);

      setDoctors(paginatedItems);
      setPagination((p) => ({
        ...p,
        total,
        pages,
        page: currentPage,
      }));
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setDoctors([]);
      setAllDoctors([]);
      if (msg.toLowerCase().includes('authenticated')) {
        showToast(t('doctorManagementPage.toasts.loginRequired', 'Please log in to view doctors.'), 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [
    departments,
    fetchDepartments,
    pagination.page,
    pagination.size,
    debouncedSearch,
    statusFilter,
    deptFilter,
    showToast,
    t,
  ]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const loadSchedulesForDoctors = useCallback(async (doctorList: Doctor[]) => {
    if (!doctorList.length) {
      setSchedulesByDoctorId({});
      setSchedulesError(null);
      return;
    }
    setSchedulesLoading(true);
    setSchedulesError(null);
    try {
      const results = await Promise.all(
        doctorList.map(async (d) => {
          try {
            const res = await getDoctorScheduleApi(d.id);
            const slots = Array.isArray(res?.data) ? res.data : [];
            return { id: String(d.id), slots: deduplicateSlots(slots), ok: true as const };
          } catch {
            return { id: String(d.id), slots: [] as DoctorScheduleSlot[], ok: false as const };
          }
        })
      );
      setSchedulesByDoctorId(
        Object.fromEntries(results.map((r) => [r.id, r.slots]))
      );
      if (results.length > 0 && results.every((r) => !r.ok)) {
        setSchedulesError(t('doctorManagementPage.toasts.schedulesLoadFailed', 'Failed to load schedules. Please try again.'));
      }
    } catch {
      setSchedulesError(t('doctorManagementPage.toasts.schedulesLoadFailed', 'Failed to load schedules. Please try again.'));
    } finally {
      setSchedulesLoading(false);
    }
  }, [t]);

  const fetchAllDoctorsForSchedule = useCallback(async () => {
    setScheduleDoctorsLoading(true);
    try {
      const firstRes = await listDoctorsApi({ page: 1, size: 1000 });
      const firstPage = unwrapPaginated(firstRes);
      const remainingPages = firstPage.pages > 1
        ? await Promise.all(
            Array.from({ length: firstPage.pages - 1 }, (_, index) =>
              listDoctorsApi({ page: index + 2, size: firstPage.size })
            )
          )
        : [];
      const allItems = [
        ...firstPage.items,
        ...remainingPages.flatMap((res) => unwrapPaginated(res).items),
      ];
      const all = allItems
        .filter((d) => !d.is_deleted)
        .filter((doctor, index, items) => items.findIndex((item) => item.id === doctor.id) === index)
        .map((doctor) => {
          const dept = departments.find((dp) => dp.department_id === (doctor as { department_id?: number }).department_id);
          return { ...doctor, department: dept ? dept.department_name : '' };
        });
      setScheduleDoctors(all);
      const total = all.length;
      const pages = Math.ceil(total / 20) || 1;
      setSchedulePagination({ page: 1, size: 20, total, pages });
    } catch {
      setScheduleDoctors([]);
      setSchedulePagination({ page: 1, size: 20, total: 0, pages: 1 });
    } finally {
      setScheduleDoctorsLoading(false);
    }
  }, [departments]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (activeTab === 'schedule') {
      fetchAllDoctorsForSchedule();
    }
  }, [activeTab, fetchAllDoctorsForSchedule]);

  const [scheduleSearchQuery, setScheduleSearchQuery] = useState('');
  const [debouncedScheduleSearch, setDebouncedScheduleSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedScheduleSearch(scheduleSearchQuery), 350);
    return () => clearTimeout(t);
  }, [scheduleSearchQuery]);

  const filteredScheduleDoctors = useMemo(() => {
    if (!debouncedScheduleSearch.trim()) return scheduleDoctors;
    const q = debouncedScheduleSearch.toLowerCase().trim();
    return scheduleDoctors.filter((d) =>
      `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().includes(q) ||
      (d.specialization || '').toLowerCase().includes(q) ||
      (d.department || '').toLowerCase().includes(q) ||
      (d.doctor_code || '').toLowerCase().includes(q) ||
      (d.phone || '').includes(q) ||
      (d.email || '').toLowerCase().includes(q)
    );
  }, [scheduleDoctors, debouncedScheduleSearch]);

  const scheduleTotalPages = useMemo(() => {
    return Math.ceil(filteredScheduleDoctors.length / schedulePagination.size) || 1;
  }, [filteredScheduleDoctors.length, schedulePagination.size]);

  useEffect(() => {
    setSchedulePagination((prev) => ({
      ...prev,
      page: 1,
      total: filteredScheduleDoctors.length,
      pages: scheduleTotalPages,
    }));
  }, [debouncedScheduleSearch, filteredScheduleDoctors.length, scheduleTotalPages]);

  const paginatedScheduleDoctors = useMemo(() => {
    const start = (schedulePagination.page - 1) * schedulePagination.size;
    return filteredScheduleDoctors.slice(start, start + schedulePagination.size);
  }, [filteredScheduleDoctors, schedulePagination.page, schedulePagination.size]);

  useEffect(() => {
    if (activeTab === 'schedule' && paginatedScheduleDoctors.length > 0) {
      loadSchedulesForDoctors(paginatedScheduleDoctors);
    }
  }, [activeTab, paginatedScheduleDoctors, loadSchedulesForDoctors]);

  const addDoctorFormState = useMemo<AddDoctorFormState>(
    () => ({
      firstName,
      lastName,
      staffGender,
      staffDateOfBirth,
      department,
      staffSpecialization,
      qualification,
      experience,
      licenseNumber,
      consultationFee,
      staffEmail,
      staffPhone,
      staffPassword,
      availabilityStatus,
      bio,
      profileImage,
    }),
    [
      firstName,
      lastName,
      staffGender,
      staffDateOfBirth,
      department,
      staffSpecialization,
      qualification,
      experience,
      licenseNumber,
      consultationFee,
      staffEmail,
      staffPhone,
      staffPassword,
      availabilityStatus,
      bio,
      profileImage,
    ]
  );

  const isAddFormValid = useMemo(() => {
    if (staffModalMode !== 'add') return true;
    const errors = validateAddDoctorForm(addDoctorFormState, t);
    return !Object.values(errors).some(Boolean);
  }, [staffModalMode, addDoctorFormState, t]);

  const setFieldError = useCallback(
    <K extends keyof StaffFormErrors>(field: K, error: StaffFormErrors[K]) => {
      setStaffFormErrors((prev) => ({ ...prev, [field]: error }));
    },
    []
  );

  const clearFieldError = useCallback((field: keyof StaffFormErrors) => {
    setStaffFormErrors((prev) => {
      if (!prev[field]) return prev;
      return { ...prev, [field]: undefined };
    });
  }, []);

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    if (digits.length > 0 && !['6', '7', '8', '9'].includes(digits[0])) return;
    setStaffPhone(digits);
    if (!getPhoneError(digits, t)) clearFieldError('phone');
  };

  const handleEmailChange = (value: string) => {
    setStaffEmail(value);
    if (!getEmailError(value, t)) clearFieldError('email');
  };

  const formPhotoInitials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || 'DR';

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileError = validateProfileImageFile(file, t);
    if (fileError) {
      setFieldError('profileImage', fileError);
      e.target.value = '';
      return;
    }
    setProfileImageFile(file);
    setPhotoCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setProfileImage(compressed);
      clearFieldError('profileImage');
    } catch {
      setFieldError('profileImage', t('doctorManagementPage.validation.imageSize2MB', 'Image size must be less than 2 MB.'));
    } finally {
      setPhotoCompressing(false);
      e.target.value = '';
    }
  };

  const resetStaffForm = () => {
    setFirstName('');
    setLastName('');
    setStaffSpecialization('');
    setQualification('');
    setExperience('');
    setStaffPhone('');
    setStaffEmail('');
    setDepartment('');
    setConsultationFee('');
    setLicenseNumber('');
    setAvailabilityStatus('available');
    setProfileImage('');
    setProfileImageFile(null);
    setBio('');
    setEditDoctorCode('');
    setStaffPassword('');
    setStaffGender('MALE');
    setStaffDateOfBirth('');
    setStaffFormErrors({});
  };

  const buildDoctorFields = () => ({
    first_name: firstName.trim(),
    last_name: lastName.trim(),
    specialization: staffSpecialization.trim(),
    qualification: qualification.trim() || undefined,
    experience: experience ? Number(experience) : undefined,
    phone: staffPhone,
    email: staffEmail.trim(),
    department: department.trim(),
    consultation_fee: consultationFee ? Number(consultationFee) : undefined,
    license_number: licenseNumber.trim() || undefined,
    availability_status: availabilityStatus,
    profile_image: profileImageForApi(profileImage),
    bio: bio.trim() || undefined,
  });

  const buildCreatePayload = () => {
    const userId = currentUser?.id
      ? Number.parseInt(String(currentUser.id).replace(/\D/g, ''), 10) || 1
      : 1;
    const matchedDept = departments.find(
      (d) =>
        d.department_name.trim().toLowerCase() === department.trim().toLowerCase()
    );
    return {
      ...buildDoctorFields(),
      email: staffEmail.trim().toLowerCase(),
      qualification: qualification.trim(),
      experience: Number(experience),
      consultation_fee: Number(consultationFee),
      license_number: licenseNumber.trim(),
      password: staffPassword,
      gender: staffGender,
      date_of_birth: staffDateOfBirth,
      department_id: matchedDept?.department_id,
      // Optional: URL only — omit base64 so onboard API matches Swagger
      profile_image: profileImageForOnboard(profileImage),
      user_id: userId,
    };
  };

  const buildUpdatePayload = () => buildDoctorFields();

  const openAddStaffModal = async () => {
    await fetchDepartments();
    setStaffModalMode('add');
    setEditingDoctorId(null);
    resetStaffForm();
    setDepartment('');
    setShowStaffModal(true);
  };

  useEffect(() => {
    if (showStaffModal && staffModalMode === 'add') {
      setDepartment('');
      setStaffEmail('');
      setStaffPassword('');
    }
  }, [showStaffModal, staffModalMode]);

  const openEditStaffModal = async (doctor: Doctor, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const depts = await fetchDepartments();
    setStaffModalMode('edit');
    setEditingDoctorId(doctor.id);
    setFirstName(doctor.first_name);
    setLastName(doctor.last_name);
    setStaffSpecialization(doctor.specialization);
    setQualification(doctor.qualification ?? '');
    setExperience(doctor.experience != null ? String(doctor.experience) : '');
    let cleanPhone = doctor.phone.replace(/\D/g, '');
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);
    setStaffPhone(cleanPhone);
    setStaffEmail(doctor.email);
    const doctorDept = depts.find((d) => d.department_id === (doctor as { department_id?: number }).department_id);
    setDepartment(doctor.department || (doctorDept ? doctorDept.department_name : ''));
    setConsultationFee(
      doctor.consultation_fee != null ? String(doctor.consultation_fee) : ''
    );
    setLicenseNumber(doctor.license_number ?? '');
    setAvailabilityStatus(doctor.availability_status);
    setProfileImage(doctor.profile_image ?? '');
    setBio(doctor.bio ?? '');
    setStaffGender(doctor.gender ?? 'MALE');
    setStaffDateOfBirth(doctor.date_of_birth ?? '');
    setStaffPassword('');
    setEditDoctorCode(doctor.doctor_code ?? String(doctor.id));
    setStaffFormErrors({});
    setShowStaffModal(true);
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (staffModalMode === 'add') {
      const errors = validateAddDoctorForm(addDoctorFormState, t);
      if (Object.values(errors).some(Boolean)) {
        setStaffFormErrors(errors);
        return;
      }
    } else {
      const phoneError = getPhoneError(staffPhone, t);
      const emailError = getEmailError(staffEmail, t);
      const errors: StaffFormErrors = {
        phone: phoneError,
        email: emailError,
        firstName: !firstName.trim() ? t('doctorManagementPage.validation.firstNameRequired', 'First name is required.') : undefined,
        lastName: !lastName.trim() ? t('doctorManagementPage.validation.lastNameRequired', 'Last name is required.') : undefined,
        specialization: !staffSpecialization.trim()
          ? t('doctorManagementPage.validation.specializationRequired', 'Specialization is required.')
          : undefined,
        department: !department.trim() ? t('doctorManagementPage.validation.departmentSelect', 'Please select a department.') : undefined,
      };
      if (Object.values(errors).some(Boolean)) {
        setStaffFormErrors(errors);
        return;
      }
      if (profileImage.trim() && !profileImageForApi(profileImage)) {
        showToast(
          t('doctorManagementPage.toasts.photoTooLarge', 'Photo is too large to upload. Remove it or choose another image.'),
          'error'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      if (staffModalMode === 'add') {
        const matchedDept = departments.find(
          (d) => d.department_name.trim().toLowerCase() === department.trim().toLowerCase()
        );

        const formData = new FormData();
        formData.append('first_name', firstName.trim());
        formData.append('last_name', lastName.trim());
        formData.append('specialization', staffSpecialization.trim());
        formData.append('license_number', licenseNumber.trim());
        formData.append('experience', experience);
        formData.append('phone', staffPhone);
        formData.append('email', staffEmail.trim().toLowerCase());
        formData.append('password', staffPassword);

        if (qualification.trim()) formData.append('qualification', qualification.trim());
        if (matchedDept?.department_id) formData.append('department_id', matchedDept.department_id.toString());
        if (consultationFee) formData.append('consultation_fee', consultationFee);
        if (availabilityStatus) formData.append('availability_status', availabilityStatus);
        if (bio.trim()) formData.append('bio', bio.trim());
        if (staffGender) formData.append('gender', staffGender);
        if (staffDateOfBirth) formData.append('date_of_birth', staffDateOfBirth);

        if (profileImageFile) {
          formData.append('profile_image', profileImageFile);
        }

        const res = await createDoctorApi(formData);

        const doctor = res?.data;
        showToast(
          res?.message ?? t('doctorManagementPage.toasts.doctorRegistered', 'Doctor registered successfully.'),
          'success'
        );
        if (doctor) {
          setSuccessPopupConfig({
            title: t('doctorManagementPage.successPopups.createTitle', 'Doctor Onboarded Successfully!'),
            type: 'create',
            doctorInfo: doctor,
          });
          setSuccessPopupOpen(true);
        }
      } else if (editingDoctorId != null) {
        const matchedDept = departments.find(
          (d) => d.department_name.trim().toLowerCase() === department.trim().toLowerCase()
        );

        const formData = new FormData();
        formData.append('first_name', firstName.trim());
        formData.append('last_name', lastName.trim());
        formData.append('specialization', staffSpecialization.trim());
        if (licenseNumber.trim()) formData.append('license_number', licenseNumber.trim());
        if (experience) formData.append('experience', experience);
        formData.append('phone', staffPhone);
        formData.append('email', staffEmail.trim().toLowerCase());

        if (staffPassword.trim()) {
          formData.append('password', staffPassword);
        }

        if (qualification.trim()) formData.append('qualification', qualification.trim());
        if (matchedDept?.department_id) formData.append('department_id', matchedDept.department_id.toString());
        if (consultationFee) formData.append('consultation_fee', consultationFee);
        if (availabilityStatus) formData.append('availability_status', availabilityStatus);
        if (bio.trim()) formData.append('bio', bio.trim());
        if (staffGender) formData.append('gender', staffGender);
        if (staffDateOfBirth) formData.append('date_of_birth', staffDateOfBirth);

        if (profileImageFile) {
          formData.append('profile_image', profileImageFile);
        }

        const res = await updateDoctorApi(editingDoctorId, formData);

        // Ensure we always have doctor info for the success popup
        const updatedDoctorData = (res?.data && res.data.first_name) ? res.data : {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          specialization: staffSpecialization.trim(),
          department: matchedDept ? matchedDept.department_name : department.trim(),
          profile_image: profileImage,
          doctor_code: editDoctorCode
        };

        setSuccessPopupConfig({
          title: t('doctorManagementPage.successPopups.updateTitle', 'Doctor Profile Updated!'),
          type: 'update',
          doctorInfo: updatedDoctorData,
        });
        setSuccessPopupOpen(true);
      }
      setShowStaffModal(false);
      resetStaffForm();
      await fetchDoctors();
      if (selectedDoctorId === editingDoctorId && editingDoctorId != null) {
        openDoctorDrawer(editingDoctorId);
      }
    } catch (err) {
      showToast(
        staffModalMode === 'add'
          ? mapDoctorOnboardError(err)
          : getApiErrorMessage(err),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestStaffDelete = (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const doctor = doctors.find((d) => d.id === id);
    setDeleteConfirm({
      id,
      label: doctor ? displayName(doctor) : String(id),
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const targetDoctor = doctors.find((d) => d.id === deleteConfirm.id);
    try {
      const res = await deleteDoctorApi(deleteConfirm.id);
      setDoctors((prev) => prev.filter((d) => d.id !== deleteConfirm.id));
      if (selectedDoctorId === deleteConfirm.id) {
        setSelectedDoctorId(null);
        setDoctorDetail(null);
      }
      if (targetDoctor) {
        setSuccessPopupConfig({
          title: t('doctorManagementPage.successPopups.deleteTitle', 'Doctor Removed Successfully!'),
          type: 'delete',
          doctorInfo: targetDoctor,
        });
        setSuccessPopupOpen(true);
      } else {
        showToast(res?.message ?? t('doctorManagementPage.toasts.doctorRemoved', 'Doctor removed'), 'success');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const openDoctorDrawer = async (id: number) => {
    setSelectedDoctorId(id);
    setDrawerLoading(true);
    setDoctorDetail(null);
    setAppointments([]);
    setDrawerSchedule([]);
    try {
      const [detailRes, apptRes, schedRes, depts] = await Promise.all([
        getDoctorByIdApi(id),
        getDoctorAppointmentsApi(id),
        getDoctorScheduleApi(id),
        fetchDepartments(),
      ]);
      if (detailRes?.data) {
        const doctor = detailRes.data;
        const dept = depts.find((d) => d.department_id === (doctor as { department_id?: number }).department_id);
        doctor.department = dept ? dept.department_name : '';
        setDoctorDetail(doctor);
      }
      const appts = apptRes?.data;
      setAppointments(Array.isArray(appts) ? appts : []);
      const slots = schedRes?.data;
      setDrawerSchedule(deduplicateSlots(Array.isArray(slots) ? slots : []));
    } catch (err) {
      showApiError(err);
      setSelectedDoctorId(null);
    } finally {
      setDrawerLoading(false);
    }
  };

  const closeDrawer = () => {
    setSelectedDoctorId(null);
    setDoctorDetail(null);
  };

  const handleAvailabilityChange = async (
    doctorId: number,
    newStatus: AvailabilityStatus
  ) => {
    // Capture previous state for rollback
    const prevDoctors = doctors;
    const prevAllDoctors = allDoctors;
    const prevDoctorDetail = doctorDetail;

    setStatusUpdating(doctorId);

    // Optimistically update UI immediately
    const updater = (d: typeof doctors[0]) =>
      d.id === doctorId ? { ...d, availability_status: newStatus } : d;

    setDoctors((prev) => prev.map(updater));
    setAllDoctors((prev) => prev.map(updater));
    if (doctorDetail && doctorDetail.id === doctorId) {
      setDoctorDetail({ ...doctorDetail, availability_status: newStatus });
    }

    try {
      const fullDoctor =
        (doctorDetail?.id === doctorId ? doctorDetail : null) ??
        allDoctors.find((d) => d.id === doctorId) ??
        doctors.find((d) => d.id === doctorId);

      let payloadToSubmit: any;
      if (fullDoctor) {
        const fd = new FormData();
        fd.append('first_name', fullDoctor.first_name);
        fd.append('last_name', fullDoctor.last_name);
        fd.append('specialization', fullDoctor.specialization);
        if (fullDoctor.license_number) fd.append('license_number', fullDoctor.license_number);
        if (fullDoctor.experience != null) fd.append('experience', String(fullDoctor.experience));
        fd.append('phone', fullDoctor.phone);
        fd.append('email', fullDoctor.email);

        if (fullDoctor.qualification) fd.append('qualification', fullDoctor.qualification);
        if ((fullDoctor as any).department_id) fd.append('department_id', String((fullDoctor as any).department_id));
        if (fullDoctor.consultation_fee != null) fd.append('consultation_fee', String(fullDoctor.consultation_fee));
        fd.append('availability_status', newStatus);
        if (fullDoctor.bio) fd.append('bio', fullDoctor.bio);
        if (fullDoctor.gender) fd.append('gender', fullDoctor.gender);
        if (fullDoctor.date_of_birth) fd.append('date_of_birth', fullDoctor.date_of_birth);

        payloadToSubmit = fd;
      } else {
        payloadToSubmit = { availability_status: newStatus };
      }

      await updateDoctorApi(doctorId, payloadToSubmit);
      await fetchDoctors();
      toast.success(getUpdateSuccessMessage('Availability'));
    } catch (err) {
      // Revert optimistic update on failure
      setDoctors(prevDoctors);
      setAllDoctors(prevAllDoctors);
      setDoctorDetail(prevDoctorDetail);
      showApiError(err);
    } finally {
      setStatusUpdating(null);
    }
  };

  const openScheduleModal = (doctorId: number, e?: React.MouseEvent, dayName?: string) => {
    if (e) e.stopPropagation();
    setScheduleDoctorId(doctorId);
    // Pre-select the clicked day; fall back to Monday if none provided
    const initialDay = dayName ? (DAY_TO_API[dayName] ?? 0) : 0;
    setScheduleDay(initialDay);
    setSelectedScheduleDays([initialDay]);
    setScheduleStart('09:00');
    setScheduleEnd('17:00');
    setScheduleSlotMinutes(30);
    setShowScheduleModal(true);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleDoctorId == null) return;
    if (selectedScheduleDays.length === 0) {
      showToast(t('doctorManagementPage.toasts.selectAtLeastOneDay', 'Select at least one day.'), 'error');
      return;
    }
    if (timeToMinutes(scheduleStart) >= timeToMinutes(scheduleEnd)) {
      showToast(t('doctorManagementPage.toasts.endTimeAfterStart', 'End time must be after start time.'), 'error');
      return;
    }
    setScheduleSubmitting(true);
    try {
      await Promise.all(
        selectedScheduleDays.map((day) => addDoctorScheduleApi(scheduleDoctorId, {
          day_of_week: day,
          start_time: formatScheduleTime(scheduleStart),
          end_time: formatScheduleTime(scheduleEnd),
          slot_duration_minutes: scheduleSlotMinutes,
        }))
      );
      showToast(t('doctorManagementPage.toasts.slotAdded', 'Schedule slot added'), 'success');
      setShowScheduleModal(false);

      // Only reload this one doctor's slots — no full page reload
      const schedRes = await getDoctorScheduleApi(scheduleDoctorId);
      const updatedSlots = Array.isArray(schedRes?.data) ? schedRes.data : [];
      const deduplicated = deduplicateSlots(updatedSlots);
      setSchedulesByDoctorId((prev) => ({ ...prev, [String(scheduleDoctorId)]: deduplicated }));

      // Also update drawer schedule if this doctor is open in drawer
      if (selectedDoctorId === scheduleDoctorId) {
        setDrawerSchedule(deduplicated);
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setScheduleSubmitting(false);
    }
  };

  const openEditSlotModal = (doctorId: number, slot: DoctorScheduleSlot, dayName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (slot.id == null) return;
    setEditSlotDoctorId(doctorId);
    setEditSlotId(slot.id);
    setEditSlotDay(DAY_TO_API[dayName] ?? 0);
    // Parse stored time (e.g. "09:00:00" or "09:00") to "HH:MM"
    const parseTime = (t?: string) => {
      if (!t) return '09:00';
      return t.slice(0, 5);
    };
    setEditSlotStart(parseTime(slot.start_time));
    setEditSlotEnd(parseTime(slot.end_time));
    setEditSlotMinutes(slot.slot_duration_minutes ?? 30);
    setEditSlotIsActive(slot.is_active !== false);
    setShowEditSlotModal(true);
  };

  const handleEditSlotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editSlotDoctorId == null || editSlotId == null) return;
    if (timeToMinutes(editSlotStart) >= timeToMinutes(editSlotEnd)) {
      showToast(t('doctorManagementPage.toasts.endTimeAfterStart', 'End time must be after start time.'), 'error');
      return;
    }
    setEditSlotSubmitting(true);
    try {
      await updateDoctorScheduleSlotApi(editSlotDoctorId, editSlotId, {
        day_of_week: editSlotDay,
        start_time: formatScheduleTime(editSlotStart),
        end_time: formatScheduleTime(editSlotEnd),
        slot_duration_minutes: editSlotMinutes,
        is_active: editSlotIsActive,
      });
      showToast(t('doctorManagementPage.toasts.slotUpdated', 'Schedule slot updated'), 'success');
      setShowEditSlotModal(false);

      const schedRes = await getDoctorScheduleApi(editSlotDoctorId);
      const updatedSlots = deduplicateSlots(Array.isArray(schedRes?.data) ? schedRes.data : []);
      setSchedulesByDoctorId((prev) => ({ ...prev, [String(editSlotDoctorId)]: updatedSlots }));
      if (selectedDoctorId === editSlotDoctorId) setDrawerSchedule(updatedSlots);
    } catch (err) {
      showApiError(err);
    } finally {
      setEditSlotSubmitting(false);
    }
  };

  const handleRemoveAllSlots = async (doctorId: number) => {
    try {
      await deleteDoctorScheduleApi(doctorId);
      setSchedulesByDoctorId((prev) => ({ ...prev, [String(doctorId)]: [] }));
      if (selectedDoctorId === doctorId) setDrawerSchedule([]);
      showToast(t('doctorManagementPage.toasts.allSlotsRemoved', 'All schedule slots removed'), 'success');
    } catch (err) {
      showApiError(err);
    }
  };

  const requestRemoveSlot = (doctorId: number, dayLabel: string, slot: DoctorScheduleSlot) => {
    if (slot.id == null) {
      showToast(t('doctorManagementPage.toasts.noRemovableSlot', 'No removable slot found.'), 'error');
      return;
    }
    setScheduleDeleteConfirm({
      doctorId,
      dayLabel,
      slotId: slot.id,
      slotLabel: formatShiftRange(slot),
    });
  };

  const handleRemoveScheduleSlot = async () => {
    if (!scheduleDeleteConfirm) return;
    const { doctorId, dayLabel, slotId } = scheduleDeleteConfirm;
    try {
      await deleteDoctorScheduleSlotApi(doctorId, slotId);
      const schedRes = await getDoctorScheduleApi(doctorId);
      const updatedSlots = deduplicateSlots(
        Array.isArray(schedRes?.data) ? schedRes.data : []
      );
      setSchedulesByDoctorId((prev) => ({ ...prev, [String(doctorId)]: updatedSlots }));
      if (selectedDoctorId === doctorId) {
        setDrawerSchedule(updatedSlots);
      }
      showToast(t('doctorManagementPage.toasts.daySlotRemoved', { day: dayLabel, defaultValue: `${dayLabel} slot removed` }), 'success');
    } catch (err) {
      showApiError(err);
    } finally {
      setScheduleDeleteConfirm(null);
    }
  };

  // Stats — API response values take priority, fallback to local computation
  const totalDoctorsCount = typeof apiTotalDoctors === 'number' ? apiTotalDoctors : allDoctors.length;
  const availableCount = typeof apiAvailableDoctors === 'number' ? apiAvailableDoctors : allDoctors.filter((d) => matchesStatusFilter(d, 'available')).length;
  const onLeaveCount = typeof apiOnLeaveDoctors === 'number' ? apiOnLeaveDoctors : allDoctors.filter((d) => matchesStatusFilter(d, 'on_leave')).length;
  const selectedDoctor =
    doctorDetail ?? doctors.find((d) => d.id === selectedDoctorId) ?? null;

  const handleGlobalRefresh = useCallback(async () => {
    try {
      if (activeTab === 'staff') {
        await fetchDoctors();
      } else {
        await fetchAllDoctorsForSchedule();
        if (paginatedScheduleDoctors.length > 0) {
          await loadSchedulesForDoctors(paginatedScheduleDoctors);
        }
      }
      toast.success(t('doctorManagementPage.toasts.dataRefreshed', 'Doctor management data refreshed'));
    } catch {
      toast.error(t('doctorManagementPage.toasts.refreshFailed', 'Failed to refresh doctor data'));
    }
  }, [
    activeTab,
    fetchDoctors,
    fetchAllDoctorsForSchedule,
    paginatedScheduleDoctors,
    loadSchedulesForDoctors,
    toast,
    t,
  ]);

  return (
    <ResponsiveLayout className={`min-h-full space-y-6 ${pageBg} text-neutral-800 dark:text-neutral-200 p-4 md:p-6`} fullWidth padding="none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <Building className="text-blue-600" size={24} />
            {pageTitle}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">{pageSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <RefreshButton
            onRefresh={handleGlobalRefresh}
            loading={loading || scheduleDoctorsLoading || schedulesLoading}
          />
          <div className="flex flex-wrap w-full sm:w-auto bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm">
            {[
              { id: 'staff', label: t('doctorManagementPage.tabs.directory', 'Doctor Directory'), icon: UserCheck },
              { id: 'schedule', label: t('doctorManagementPage.tabs.schedule', 'Duty Schedule'), icon: Calendar },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex flex-1 sm:flex-none items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-neutral-900 text-cyan-600 dark:text-cyan-400 shadow-sm border border-neutral-200/50'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-white/60'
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

      {/* KPI metrics row */}
      <BentoGrid className="!grid !grid-cols-2 sm:!grid-cols-3 !gap-2 sm:!gap-2.5 w-fit max-w-full">
        <BentoCell className="min-w-0 w-[9.75rem] sm:w-[10.75rem] md:w-[13.5rem]">
          <StatCard
            title={totalCountLabel}
            value={totalDoctorsCount}
            icon={UserCheck}
            color="blue"
            className={`!p-2.5 sm:!p-3 [&_.h-10]:!h-8 [&_.w-10]:!w-8 [&_.text-xl]:!text-lg cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${
              statusFilter === 'All'
                ? 'ring-2 ring-blue-500/20 bg-blue-50/30 dark:bg-blue-900/30'
                : 'hover:border-blue-300 dark:hover:border-blue-700'
            }`}
            onClick={() => setStatusFilter('All')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('All');
              }
            }}
          />
        </BentoCell>
        <BentoCell className="min-w-0 w-[9.75rem] sm:w-[10.75rem] md:w-[13.5rem]">
          <StatCard
            title={t('doctorManagementPage.kpi.availableNow', 'Available Now')}
            value={availableCount}
            icon={CheckCircle2}
            color="emerald"
            className={`!p-2.5 sm:!p-3 [&_.h-10]:!h-8 [&_.w-10]:!w-8 [&_.text-xl]:!text-lg cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${
              statusFilter === 'available'
                ? 'ring-2 ring-emerald-500/20 bg-emerald-50/30 dark:bg-emerald-900/30'
                : 'hover:border-emerald-300 dark:hover:border-emerald-700'
            }`}
            onClick={() => setStatusFilter('available')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('available');
              }
            }}
          />
        </BentoCell>
        <BentoCell className="min-w-0 w-[9.75rem] sm:w-[10.75rem] md:w-[13.5rem]">
          <StatCard
            title={t('doctorManagementPage.kpi.onLeave', 'On Leave')}
            value={onLeaveCount}
            icon={Clock}
            color="amber"
            className={`!p-2.5 sm:!p-3 [&_.h-10]:!h-8 [&_.w-10]:!w-8 [&_.text-xl]:!text-lg cursor-pointer transition-all duration-200 hover:scale-[1.02] select-none ${
              statusFilter === 'on_leave'
                ? 'ring-2 ring-amber-500/20 bg-amber-50/30 dark:bg-amber-900/30'
                : 'hover:border-amber-300 dark:hover:border-amber-700'
            }`}
            onClick={() => setStatusFilter('on_leave')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setStatusFilter('on_leave');
              }
            }}
          />
        </BentoCell>
      </BentoGrid>

      {/* TAB 1: STAFF Doctor */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
              <Input
                className="pl-10 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                placeholder={t('doctorManagementPage.directory.searchPlaceholder', 'Search doctors by name, specialty, department, phone...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all focus:outline-none ${deptFilter !== 'All'
                ? 'bg-indigo-50/80 border-indigo-500 text-indigo-700 font-bold shadow-xs'
                : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 focus:border-cyan-500'
                }`}
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="All">{t('doctorManagementPage.filters.allDepartments', 'All Departments')}</option>
              {filterDepartments.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              className="rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-cyan-500"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | AvailabilityStatus)
              }
            >
              <option value="All">{t('doctorManagementPage.filters.allStatuses', 'All Statuses')}</option>
              <option value="available">{t('doctorManagementPage.status.available', 'Available')}</option>
              <option value="on_leave">{t('doctorManagementPage.status.onLeave', 'On Leave')}</option>
            </select>

            <div className="flex items-center gap-2 ml-auto">
              <input 
                type="file" 
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept=".xlsx,.xls,.csv"
                onChange={handleBulkUpload}
              />
              <Button
                variant="outline"
                onClick={handleGetBulkTemplate}
                disabled={isDownloadingTemplate}
                className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs py-2 px-3 shadow-sm"
              >
                {isDownloadingTemplate ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Download size={14} className="mr-1" />}
                {t('doctorManagementPage.actions.template', 'Template')}
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs py-2 px-3 shadow-sm"
              >
                {isUploading ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Upload size={14} className="mr-1" />}
                {t('doctorManagementPage.actions.upload', 'Upload')}
              </Button>
              <Button
                variant="outline"
                onClick={openExportModal}
                disabled={isExporting}
                className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs py-2 px-3 shadow-sm"
              >
                {isExporting ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Download size={14} className="mr-1" />}
                {t('doctorManagementPage.actions.export', 'Export')}
              </Button>
              <Button
                onClick={openAddStaffModal}
                className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm"
              >
                <Plus size={14} className="mr-1" /> {t('doctorManagementPage.actions.addDoctor', 'Add Doctor')}
              </Button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 rounded-2xl p-4 flex items-center justify-between gap-3">
              <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={fetchDoctors}
                className="border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 shrink-0"
              >
                <RefreshCw size={14} className="mr-1" /> {t('doctorManagementPage.actions.retry', 'Retry')}
              </Button>
            </div>
          )}

          {loading ? (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 overflow-hidden shadow-xs">
              <TableLoadingSkeleton columns={11} rows={8} />
            </div>
          ) : doctors.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-neutral-900 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-2xl text-neutral-400 dark:text-neutral-500">
              {statusFilter !== 'All' ? (
                <>
                  <div className={`mx-auto mb-3 w-14 h-14 rounded-2xl flex items-center justify-center ${statusFilter === 'available' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-400' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-400'}`}>
                    {statusFilter === 'available' ? (
                      <CheckCircle2 size={28} />
                    ) : (
                      <Clock size={28} />
                    )}
                  </div>
                  <p className="font-semibold text-neutral-600 dark:text-neutral-400 text-sm">
                    {statusFilter === 'available' ? t('doctorManagementPage.directory.noAvailableTitle', 'No Available Doctors') : t('doctorManagementPage.directory.noOnLeaveTitle', 'No On Leave Doctors')}
                  </p>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1 italic">
                    {statusFilter === 'available'
                      ? t('doctorManagementPage.directory.noAvailableDesc', 'All doctors are currently on leave or unavailable.')
                      : t('doctorManagementPage.directory.noOnLeaveDesc', 'No doctors are currently on leave.')}
                  </p>
                  <button
                    onClick={() => setStatusFilter('All')}
                    className="mt-4 px-4 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 transition"
                  >
                    {t('doctorManagementPage.directory.showAll', 'Show All Doctors')}
                  </button>
                </>
              ) : (
                <>
                  <Search size={36} className="mx-auto text-neutral-300 mb-2" />
                  <p className="italic">
                    {debouncedSearch.trim()
                      ? t('doctorManagementPage.directory.noMatchSearch', { query: debouncedSearch, defaultValue: `No doctors match "${debouncedSearch}".` })
                      : deptFilter !== 'All'
                        ? t('doctorManagementPage.directory.noMatchDept', { department: deptFilter, defaultValue: `No doctors found in the "${deptFilter}" department.` })
                        : t('doctorManagementPage.directory.noDoctors', 'No doctors found. Add your first doctor to get started.')}
                  </p>
                  {(debouncedSearch.trim() || deptFilter !== 'All') && (
                    <button
                      onClick={() => { setSearchQuery(''); setDeptFilter('All'); }}
                      className="mt-4 px-4 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 transition"
                    >
                      {t('doctorManagementPage.directory.clearFilters', 'Clear Filters')}
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto min-w-0 table-scroll-safe">
                <table className="w-full min-w-[1100px] table-auto text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider sticky top-0">
                      <th className="p-4">{t('doctorManagementPage.directory.table.srNo', 'Sr. No.')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.doctorId', 'Doctor ID')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.profile', 'Doctor Profile')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.specialization', 'Specialization')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.department', 'Department')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.qualification', 'Qualification')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.experience', 'Experience')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.fee', 'Fee')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.availability', 'Availability')}</th>
                      <th className="p-4">{t('doctorManagementPage.directory.table.phone', 'Phone')}</th>
                      <th className="p-4 text-right">{t('doctorManagementPage.directory.table.actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700 dark:text-neutral-300">
                    {doctors.map((doctor, idx) => {
                      const srNo = (pagination.page - 1) * pagination.size + idx + 1;
                      return (
                        <tr
                          key={doctor.id}
                          onClick={() => openDoctorDrawer(doctor.id)}
                          className="hover:bg-neutral-50/50 transition-colors cursor-pointer group"
                        >
                          <td className="p-4 font-bold text-neutral-500 dark:text-neutral-400">{srNo}</td>
                          <td className="p-4 font-mono font-bold text-neutral-500 dark:text-neutral-400">{doctor.doctor_code || `#${doctor.id}`}</td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              {doctor.profile_image ? (
                                <img
                                  src={doctor.profile_image}
                                  alt=""
                                  className="h-9 w-9 rounded-full object-cover border border-cyan-100 dark:border-cyan-800 shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-full bg-cyan-50 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold text-xs shrink-0 border border-cyan-100 dark:border-cyan-800">
                                  {getInitials(doctor)}
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-cyan-600 dark:text-cyan-400 transition-colors">
                                  <ExpandableText text={displayName(doctor)} maxLength={22} />
                                </div>
                                <div className="text-[10px] text-neutral-400 dark:text-neutral-500"><ExpandableText text={doctor.email} maxLength={25} /></div>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <Badge variant="secondary" className="bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400 border-0 rounded-full text-[10px] font-medium">
                              <ExpandableText text={doctor.specialization || t('doctorManagementPage.drawer.general', 'General')} maxLength={20} />
                            </Badge>
                          </td>
                          <td className="p-4">
                            <span className="font-medium text-neutral-800 dark:text-neutral-200"><ExpandableText text={doctor.department || '—'} maxLength={20} /></span>
                          </td>
                          <td className="p-4 text-neutral-600 dark:text-neutral-400"><ExpandableText text={doctor.qualification || '—'} maxLength={20} /></td>
                          <td className="p-4">
                            <span className="font-semibold text-neutral-700 dark:text-neutral-300">{doctor.experience ? `${doctor.experience} ${t('doctorManagementPage.common.years', 'Years')}` : '—'}</span>
                          </td>
                          <td className="p-4">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(doctor.consultation_fee)}</span>
                          </td>
                          <td className="p-4">
                            <Badge
                              variant={availabilityBadgeVariant(doctor.availability_status)}
                              className="capitalize text-[10px] px-2.5 py-0.5 rounded-full"
                            >
                              {formatAvailabilityLabel(doctor.availability_status, t)}
                            </Badge>
                          </td>
                          <td className="p-4 font-mono">
                            <a
                              href={`tel:${format10DigitPhone(doctor.phone)}`}
                              className="text-neutral-600 dark:text-neutral-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {format10DigitPhone(doctor.phone)}
                            </a>
                          </td>
                          <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1">
                              <ViewActionButton
                                onClick={() => openDoctorDrawer(doctor.id)}
                                title={t('doctorManagementPage.directory.actions.viewProfile', 'View Profile')}
                                size={13}
                              />
                              <button
                                onClick={(e) => openEditStaffModal(doctor, e)}
                                className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                                title={t('doctorManagementPage.directory.actions.editDetails', 'Edit Details')}
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                onClick={(e) => requestStaffDelete(doctor.id, e)}
                                className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-lg transition"
                                title={t('doctorManagementPage.directory.actions.deleteProfile', 'Delete Profile')}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && pagination.total > 0 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              pageSize={pagination.size}
              alwaysShow
              onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
              onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
              className="rounded-2xl border border-neutral-200 dark:border-neutral-800"
            />
          )}
        </div>
      )}

      {/* TAB 2: SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-lg text-neutral-900 dark:text-neutral-100">{t('doctorManagementPage.schedule.title', 'Weekly Availability Matrix')}</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('doctorManagementPage.schedule.subtitle', 'Schedule slots from the API. Use day cells to add or update availability.')}
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
                <Input
                  className="pl-10 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-xs"
                  placeholder={t('doctorManagementPage.schedule.searchPlaceholder', 'Search doctors, specialization, department...')}
                  value={scheduleSearchQuery}
                  onChange={(e) => setScheduleSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {schedulesError && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/30 px-4 py-3">
                <p className="text-sm text-rose-700 dark:text-rose-400">{schedulesError}</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-100"
                  onClick={() => loadSchedulesForDoctors(paginatedScheduleDoctors)}
                  disabled={schedulesLoading}
                >
                  <RefreshCw size={12} className="mr-1" /> {t('doctorManagementPage.actions.retry', 'Retry')}
                </Button>
              </div>
            )}

            {schedulesLoading && (
              <div className="mt-5 overflow-x-auto min-w-0 table-scroll-safe">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                      <th className="p-4 w-12">{t('doctorManagementPage.schedule.table.srNo', '#')}</th>
                      <th className="p-4">{t('doctorManagementPage.schedule.table.clinician', 'Clinician')}</th>
                      {DAYS.map((d) => (
                        <th key={d} className="p-4 text-center">{t(`doctorManagementPage.days.${d}`, d)}</th>
                      ))}
                      <th className="p-4 text-center">{t('doctorManagementPage.schedule.table.doctorStatus', 'Doctor Status')}</th>
                      <th className="p-4 text-right">{t('doctorManagementPage.schedule.table.actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {Array.from({ length: Math.min(schedulePagination.size || 5, 10) }).map((_, i) => (
                      <tr key={i}>
                        <td className="p-4">
                          <div className="h-4 w-6 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                        </td>
                        <td className="p-4">
                          <div className="h-4 w-28 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                          <div className="mt-1.5 h-3 w-20 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                        </td>
                        {DAYS.map((d) => (
                          <td key={d} className="p-4">
                            <div className="mx-auto h-8 w-20 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                          </td>
                        ))}
                        <td className="p-4">
                          <div className="mx-auto h-6 w-16 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                        </td>
                        <td className="p-4">
                          <div className="ml-auto h-7 w-20 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!schedulesLoading &&
              !schedulesError &&
              paginatedScheduleDoctors.length > 0 &&
              paginatedScheduleDoctors.every((d) => (schedulesByDoctorId[String(d.id)] ?? []).length === 0) && (
                <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 py-12 px-6 text-center">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500">
                    <Calendar size={28} />
                  </div>
                  <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                    {t('doctorManagementPage.schedule.noScheduleDoctor', 'No schedule has been added for this doctor.')}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 max-w-sm">
                    {t('doctorManagementPage.schedule.noScheduleHint', 'Click a day cell below to add shift timings, or open a clinician row to configure availability.')}
                  </p>
                </div>
              )}

            {!schedulesLoading && (
              <div className="mt-5 overflow-x-auto min-w-0 table-scroll-safe">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                      <th className="p-4 w-12">{t('doctorManagementPage.schedule.table.srNo', 'Sr.No')}</th>
                      <th className="p-4">{t('doctorManagementPage.schedule.table.doctor', 'Doctors')}</th>
                      {DAYS.map((d) => (
                        <th key={d} className="p-4 text-center">
                          {t(`doctorManagementPage.days.${d}`, d)}
                        </th>
                      ))}
                      <th className="p-4 text-center">{t('doctorManagementPage.schedule.table.doctorStatus', 'Doctor Status')}</th>
                      <th className="p-4 text-right">{t('doctorManagementPage.schedule.table.actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-xs text-neutral-700 dark:text-neutral-300">
                    {paginatedScheduleDoctors.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-neutral-400 dark:text-neutral-500 italic">
                          {scheduleDoctorsLoading ? t('doctorManagementPage.schedule.loadingDoctors', 'Loading doctors...') : t('doctorManagementPage.schedule.noDoctorsFound', 'No doctors found.')}
                        </td>
                      </tr>
                    ) : (
                      paginatedScheduleDoctors.map((doctor, idx) => {
                        const slots = schedulesByDoctorId[String(doctor.id)] ?? [];
                        const srNo = (schedulePagination.page - 1) * schedulePagination.size + idx + 1;
                        return (
                          <tr
                            key={doctor.id}
                            className="hover:bg-neutral-50/50 transition-colors"
                          >
                            <td className="p-4 text-neutral-500 dark:text-neutral-400 font-medium">{srNo}</td>
                            <td className="p-4">
                              <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                                {displayName(doctor)}
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                {t('doctorManagementPage.schedule.doctorSubtitle', { specialization: doctor.specialization, defaultValue: `Doctor • ${doctor.specialization}` })}
                              </div>
                            </td>
                            {DAYS.map((d) => {
                              const daySlots = getSlotsForDay(slots, d);
                              return (
                                <td key={d} className="p-3 text-center align-top min-w-[110px] relative group/cell">
                                  {daySlots.length === 0 ? (
                                    <button
                                      type="button"
                                      title={t('doctorManagementPage.schedule.addSlotTooltip', { day: d, defaultValue: `Add slot for ${d}` })}
                                      disabled={schedulesLoading}
                                      onClick={(e) => openScheduleModal(doctor.id, e, d)}
                                      className="inline-flex items-center justify-center rounded-lg border border-transparent px-2 py-1.5 text-[11px] font-medium text-neutral-400 dark:text-neutral-500 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-50 disabled:pointer-events-none"
                                    >
                                      {t('doctorManagementPage.schedule.off', 'Off')}
                                    </button>
                                  ) : (
                                    <div className="flex flex-col gap-1 items-stretch">
                                      {daySlots.map((slot) => (
                                        <div
                                          key={slot.id ?? `${slot.start_time}-${slot.end_time}`}
                                          className="group/slot flex items-center gap-1"
                                        >
                                          <button
                                            type="button"
                                            title={t('doctorManagementPage.schedule.addAnotherSlotTooltip', { day: d, defaultValue: `Add another slot for ${d}` })}
                                            disabled={schedulesLoading}
                                            onClick={(e) => openScheduleModal(doctor.id, e, d)}
                                            className="min-w-0 flex-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-1 text-[10px] font-semibold text-cyan-700 dark:text-cyan-400 leading-tight whitespace-normal break-words hover:bg-cyan-500/20 hover:border-cyan-500/50 disabled:opacity-50 disabled:pointer-events-none"
                                          >
                                            ✓ {formatShiftRange(slot)}
                                          </button>
                                          <button
                                            type="button"
                                            title={t('doctorManagementPage.schedule.editSlotTooltip', { slot: formatShiftRange(slot), defaultValue: `Edit ${formatShiftRange(slot)}` })}
                                            disabled={schedulesLoading || slot.id == null}
                                            onClick={(e) => openEditSlotModal(doctor.id, slot, d, e)}
                                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-cyan-200 bg-white dark:bg-neutral-900 text-cyan-500 shadow-sm transition-colors hover:bg-cyan-50 dark:hover:bg-cyan-900/30 hover:border-cyan-400 disabled:opacity-50"
                                          >
                                            <Edit2 size={10} />
                                          </button>
                                          <button
                                            type="button"
                                            title={t('doctorManagementPage.schedule.removeSlotTooltip', { slot: formatShiftRange(slot), defaultValue: `Remove ${formatShiftRange(slot)}` })}
                                            disabled={schedulesLoading}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              requestRemoveSlot(doctor.id, d, slot);
                                            }}
                                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-rose-200 dark:border-rose-800 bg-white dark:bg-neutral-900 text-rose-500 shadow-sm transition-colors hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:border-rose-300 disabled:opacity-50"
                                          >
                                            <Trash2 size={10} />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                            <td className="p-4 text-center">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${availabilityStatusClasses(doctor.availability_status)}`}
                              >
                                {formatAvailabilityLabel(doctor.availability_status, t)}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              {slots.length > 0 ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={schedulesLoading}
                                  className="text-[10px] h-7 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 hover:border-rose-300"
                                  onClick={() => handleRemoveAllSlots(doctor.id)}
                                >
                                  <Trash2 size={11} className="mr-0.5" /> {t('doctorManagementPage.schedule.removeAll', 'Remove All')}
                                </Button>
                              ) : (
                                <span className="text-[10px] text-neutral-400 dark:text-neutral-500 italic max-w-[140px] inline-block leading-snug">
                                  {t('doctorManagementPage.schedule.noScheduleDoctor', 'No schedule has been added for this doctor.')}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {!scheduleDoctorsLoading && schedulePagination.pages > 1 && (
            <Pagination
              page={schedulePagination.page}
              totalPages={schedulePagination.pages}
              totalItems={schedulePagination.total}
              pageSize={schedulePagination.size}
              pageSizeOptions={[10, 20, 50, 100]}
              onPageChange={(nextPage) => setSchedulePagination((p) => ({ ...p, page: nextPage }))}
              onPageSizeChange={(size) => setSchedulePagination(p => ({ ...p, size, page: 1 }))}
              className="rounded-2xl border border-neutral-200 dark:border-neutral-800"
            />
          )}
        </div>
      )}

      {/* DRAWER */}
      <Sheet open={selectedDoctorId != null} onOpenChange={(open) => { if (!open) closeDrawer(); }}>
        <SheetContent className="max-w-lg">
          <SheetHeader>
            <SheetTitle>{t('doctorManagementPage.drawer.title', 'Doctor Profile')}</SheetTitle>
            <div className="flex items-center gap-2">
              {selectedDoctor && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEditStaffModal(selectedDoctor)}
                    className="border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                  >
                    <Edit2 size={12} className="mr-1" /> {t('doctorManagementPage.actions.edit', 'Edit')}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => requestStaffDelete(selectedDoctor.id)}
                    className="bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                  >
                    <Trash2 size={12} className="mr-1" /> {t('doctorManagementPage.actions.remove', 'Remove')}
                  </Button>
                </>
              )}
              <SheetCloseButton />
            </div>
          </SheetHeader>

          <SheetBody>
            {drawerLoading && (
              <div className="flex items-center justify-center py-12 text-neutral-400 dark:text-neutral-500 gap-2">
                <Loader2 size={20} className="animate-spin" />
                <span className="text-sm">{t('doctorManagementPage.drawer.loading', 'Loading profile...')}</span>
              </div>
            )}

            {!drawerLoading && selectedDoctor && (
              <DetailViewBody showClose={false}>
                {/* Profile Header Card */}
                <div className="flex items-center gap-4 bg-neutral-50 dark:bg-neutral-800 p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800">
                  {selectedDoctor.profile_image ? (
                    <img
                      src={selectedDoctor.profile_image}
                      alt=""
                      className="h-16 w-16 rounded-2xl object-cover border border-neutral-200 dark:border-neutral-800"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center font-bold text-lg border border-neutral-200 dark:border-neutral-800 shadow-sm">
                      {getInitials(selectedDoctor)}
                    </div>
                  )}
                  <div className="flex-1">
                    <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight">
                      {displayName(selectedDoctor)}
                    </h2>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
                      {selectedDoctor.doctor_code ?? `#${selectedDoctor.id}`} • {selectedDoctor.specialization || t('doctorManagementPage.drawer.general', 'General')}
                    </p>
                    <div className="mt-2 flex gap-1.5 flex-wrap">
                      <Badge
                        variant={availabilityBadgeVariant(
                          selectedDoctor.availability_status
                        )}
                      >
                        {formatAvailabilityLabel(selectedDoctor.availability_status, t)}
                      </Badge>
                      <Badge variant="secondary" className="bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400 border-0">
                        {selectedDoctor.department || t('doctorManagementPage.drawer.unassigned', 'Unassigned')}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Status Toggle */}
                <div className="flex items-center gap-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-3">
                  <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider pl-1 shrink-0 flex items-center gap-2">
                    {t('doctorManagementPage.drawer.availability', 'Availability')}
                  </span>
                  <div className="flex gap-1.5 ml-auto">
                    <button
                      type="button"
                      disabled={statusUpdating === selectedDoctor.id}
                      onClick={() =>
                        selectedDoctor.availability_status !== 'available' &&
                        handleAvailabilityChange(selectedDoctor.id, 'available')
                      }
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1 ${selectedDoctor.availability_status === 'available'
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                        : 'bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 disabled:opacity-50'
                        }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${selectedDoctor.availability_status === 'available' ? 'bg-white dark:bg-neutral-900' : 'bg-emerald-500'}`} />
                      {t('doctorManagementPage.status.available', 'Available')}
                    </button>
                    <button
                      type="button"
                      disabled={statusUpdating === selectedDoctor.id}
                      onClick={() =>
                        selectedDoctor.availability_status !== 'on_leave' &&
                        handleAvailabilityChange(selectedDoctor.id, 'on_leave')
                      }
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1 ${selectedDoctor.availability_status === 'on_leave'
                        ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                        : 'bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-600 hover:bg-amber-100 disabled:opacity-50'
                        }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${selectedDoctor.availability_status === 'on_leave' ? 'bg-white dark:bg-neutral-900' : 'bg-amber-500'}`} />
                      {t('doctorManagementPage.status.onLeave', 'On Leave')}
                    </button>
                  </div>
                </div>

                {/* Card 1: Personal Information */}
                <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
                  <div className="bg-neutral-50 dark:bg-neutral-800 px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
                    <h3 className="text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('doctorManagementPage.drawer.personalInfo', 'Personal Information')}</h3>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-4">
                    <DetailViewField label={t('doctorManagementPage.form.firstName', 'First Name')} value={selectedDoctor.first_name || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.lastName', 'Last Name')} value={selectedDoctor.last_name || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.phone', 'Phone Number')} value={format10DigitPhone(selectedDoctor.phone)} />
                    <DetailViewField label={t('doctorManagementPage.form.email', 'Email Address')} value={selectedDoctor.email || '—'} fullWidth />
                  </div>
                </div>

                {/* Card 2: Professional Information */}
                <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
                  <div className="bg-neutral-50 dark:bg-neutral-800 px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
                    <h3 className="text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('doctorManagementPage.drawer.professionalInfo', 'Professional Information')}</h3>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-4">
                    <DetailViewField label={t('doctorManagementPage.form.doctorCode', 'Doctor Code')} value={selectedDoctor.doctor_code ?? String(selectedDoctor.id)} variant="highlight" />
                    <DetailViewField label={t('doctorManagementPage.form.specialization', 'Specialization')} value={selectedDoctor.specialization || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.qualification', 'Qualification')} value={selectedDoctor.qualification || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.experience', 'Experience')} value={selectedDoctor.experience ? `${selectedDoctor.experience} ${t('doctorManagementPage.common.years', 'Years')}` : '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.department', 'Department')} value={selectedDoctor.department || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.licenseNumber', 'License Number')} value={selectedDoctor.license_number || '—'} />
                    <DetailViewField label={t('doctorManagementPage.form.consultationFee', 'Consultation Fee')} value={formatCurrency(selectedDoctor.consultation_fee)} variant="highlight" />
                  </div>
                </div>

                {/* Card 3: Biography */}
                <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
                  <div className="bg-neutral-50 dark:bg-neutral-800 px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
                    <h3 className="text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('doctorManagementPage.drawer.bio', 'Biography')}</h3>
                  </div>
                  <div className="p-4 text-xs text-neutral-600 dark:text-neutral-400">
                    {selectedDoctor.bio ? (
                      <ExpandableText text={selectedDoctor.bio} maxLength={200} />
                    ) : (
                      <span className="italic text-neutral-400 dark:text-neutral-500">{t('doctorManagementPage.drawer.noBio', 'No biography available.')}</span>
                    )}
                  </div>
                </div>

                {/* Card 4: System Information */}
                <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
                  <div className="bg-neutral-50 dark:bg-neutral-800 px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
                    <h3 className="text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">{t('doctorManagementPage.drawer.systemInfo', 'System Information')}</h3>
                  </div>
                  <div className="p-4 grid grid-cols-2 gap-4">
                    <DetailViewField label={t('doctorManagementPage.drawer.doctorId', 'Doctor ID')} value={selectedDoctor.id} variant="mono" />
                    <DetailViewField label={t('doctorManagementPage.drawer.createdDate', 'Created Date')} value={formatDate(selectedDoctor.created_at)} />
                    <DetailViewField label={t('doctorManagementPage.drawer.lastUpdated', 'Last Updated')} value={formatDate(selectedDoctor.updated_at || selectedDoctor.created_at)} />
                  </div>
                </div>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* MODAL: ADD & EDIT DOCTOR */}
      <Sheet open={showStaffModal} onOpenChange={(open) => { if (!open) setShowStaffModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <User className="text-cyan-600 dark:text-cyan-400 inline mr-2" size={18} />
              {staffModalMode === 'add' ? t('doctorManagementPage.form.addTitle', 'Add Doctor') : t('doctorManagementPage.form.editTitle', 'Edit Doctor')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form noValidate onSubmit={handleStaffSubmit} autoComplete="off" className="space-y-4 text-xs">
              <div className="flex flex-col items-center gap-3 pb-1 border-b border-neutral-100 dark:border-neutral-800">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => !photoCompressing && profilePhotoInputRef.current?.click()}
                    disabled={photoCompressing}
                    className="h-24 w-24 rounded-full overflow-hidden border-2 border-cyan-200 bg-gradient-to-br from-cyan-50 to-neutral-50 flex items-center justify-center shadow-md hover:border-cyan-400 hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 disabled:opacity-70"
                    aria-label={t('doctorManagementPage.form.uploadPhoto', 'Upload profile photo')}
                  >
                    {photoCompressing ? (
                      <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                    ) : profileImage ? (
                      <img
                        src={profileImage}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-bold text-cyan-600 dark:text-cyan-400">
                        {formPhotoInitials !== 'DR' ? (
                          formPhotoInitials
                        ) : (
                          <User size={32} className="text-cyan-500" />
                        )}
                      </span>
                    )}
                  </button>
                  <span
                    className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-cyan-600 text-white flex items-center justify-center border-2 border-white shadow-sm pointer-events-none"
                    aria-hidden
                  >
                    <Camera size={14} />
                  </span>
                </div>
                <input
                  ref={profilePhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  className="hidden"
                  onChange={handleProfilePhotoChange}
                />
                <p className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  {t('doctorManagementPage.form.profilePhoto', 'Profile Photo')}{' '}
                  <span className="font-normal normal-case text-neutral-400 dark:text-neutral-500">
                    {t('doctorManagementPage.form.optional', '(Optional)')}
                  </span>
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={photoCompressing}
                    onClick={() => profilePhotoInputRef.current?.click()}
                    className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] h-8"
                  >
                    {photoCompressing ? (
                      <>
                        <Loader2 size={12} className="mr-1 animate-spin" />
                        {t('doctorManagementPage.form.compressing', 'Compressing...')}
                      </>
                    ) : (
                      <>
                        <Camera size={12} className="mr-1" />
                        {profileImage ? t('doctorManagementPage.form.changePhoto', 'Change photo') : t('doctorManagementPage.form.uploadPhoto', 'Upload photo')}
                      </>
                    )}
                  </Button>
                  {profileImage && !photoCompressing && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setProfileImage('');
                        clearFieldError('profileImage');
                      }}
                      className="border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 text-[11px] h-8"
                    >
                      {t('doctorManagementPage.form.removePhoto', 'Remove')}
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-neutral-400 dark:text-neutral-500">{t('doctorManagementPage.form.photoHint', 'Optional · JPG, PNG or WEBP · Max 2MB')}</p>
                {staffFormErrors.profileImage && (
                  <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.profileImage}</p>
                )}
              </div>

              {staffModalMode === 'edit' && (
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.doctorCode', 'Doctor Code / ID')}</label>
                  <Input
                    className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 font-mono"
                    value={editDoctorCode}
                    disabled
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.firstName', 'First Name')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('doctorManagementPage.form.firstNamePlaceholder', 'Amit')}
                    value={firstName}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      if (!getFirstNameError(e.target.value, t)) clearFieldError('firstName');
                    }}
                    onBlur={() => setFieldError('firstName', getFirstNameError(firstName, t))}
                    maxLength={50}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.firstName ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.firstName && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.firstName}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.lastName', 'Last Name')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('doctorManagementPage.form.lastNamePlaceholder', 'Patil')}
                    value={lastName}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      if (!getLastNameError(e.target.value, t)) clearFieldError('lastName');
                    }}
                    onBlur={() => setFieldError('lastName', getLastNameError(lastName, t))}
                    maxLength={50}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.lastName ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.lastName && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.lastName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.gender', 'Gender')} <span className="text-rose-500">*</span></label>
                  <select
                    value={staffGender}
                    onChange={(e) => {
                      setStaffGender(e.target.value);
                      if (!getGenderError(e.target.value, t)) clearFieldError('gender');
                    }}
                    onBlur={() => setFieldError('gender', getGenderError(staffGender, t))}
                    className={`w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border px-3 py-2 text-neutral-800 dark:text-neutral-200 ${staffFormErrors.gender ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  >
                    <option value="MALE">{t('doctorManagementPage.drawer.male', 'Male')}</option>
                    <option value="FEMALE">{t('doctorManagementPage.drawer.female', 'Female')}</option>
                    <option value="OTHER">{t('doctorManagementPage.drawer.other', 'Other')}</option>
                  </select>
                  {staffFormErrors.gender && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.gender}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.dob', 'Date of Birth')}</label>
                  <Input
                    type="date"
                    value={staffDateOfBirth}
                    onChange={(e) => {
                      setStaffDateOfBirth(e.target.value);
                      if (!getDateOfBirthError(e.target.value, t)) clearFieldError('dateOfBirth');
                    }}
                    onBlur={() =>
                      setFieldError('dateOfBirth', getDateOfBirthError(staffDateOfBirth, t))
                    }
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.dateOfBirth ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.dateOfBirth && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.dateOfBirth}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.department', 'Department')} <span className="text-rose-500">*</span></label>
                  <select
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      if (!getDepartmentError(e.target.value, t)) clearFieldError('department');
                    }}
                    onBlur={() => setFieldError('department', getDepartmentError(department, t))}
                    className={`w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border px-3 py-2 text-neutral-800 dark:text-neutral-200 ${staffFormErrors.department ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    required
                  >
                    <option value="">{t('doctorManagementPage.form.selectDepartment', 'Select department')}</option>
                    {departmentOptions.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  {staffFormErrors.department && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.department}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.specialization', 'Specialization')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('doctorManagementPage.form.specializationPlaceholder', 'Cardiologist')}
                    value={staffSpecialization}
                    onChange={(e) => {
                      setStaffSpecialization(e.target.value);
                      if (!getSpecializationError(e.target.value, t)) clearFieldError('specialization');
                    }}
                    onBlur={() =>
                      setFieldError('specialization', getSpecializationError(staffSpecialization, t))
                    }
                    maxLength={100}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.specialization ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.specialization && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">
                      {staffFormErrors.specialization}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.qualification', 'Qualification')}</label>
                  <Input
                    placeholder={t('doctorManagementPage.form.qualificationPlaceholder', 'MBBS, MD')}
                    value={qualification}
                    onChange={(e) => {
                      setQualification(e.target.value);
                      if (!getQualificationError(e.target.value, t)) clearFieldError('qualification');
                    }}
                    onBlur={() =>
                      setFieldError('qualification', getQualificationError(qualification, t))
                    }
                    maxLength={150}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.qualification ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required={staffModalMode === 'add'}
                  />
                  {staffFormErrors.qualification && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.qualification}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.experience', 'Experience (Years)')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    placeholder={t('doctorManagementPage.form.experiencePlaceholder', '8')}
                    value={experience}
                    onChange={(e) => {
                      setExperience(e.target.value);
                      if (!getExperienceError(e.target.value, t)) clearFieldError('experience');
                    }}
                    onBlur={() => setFieldError('experience', getExperienceError(experience, t))}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.experience ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required={staffModalMode === 'add'}
                  />
                  {staffFormErrors.experience && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.experience}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.licenseNumber', 'License Number')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('doctorManagementPage.form.licenseNumberPlaceholder', 'DOC12345')}
                    value={licenseNumber}
                    onChange={(e) => {
                      setLicenseNumber(e.target.value);
                      if (!getLicenseError(e.target.value, t)) clearFieldError('licenseNumber');
                    }}
                    onBlur={() => setFieldError('licenseNumber', getLicenseError(licenseNumber, t))}
                    maxLength={50}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.licenseNumber ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required={staffModalMode === 'add'}
                  />
                  {staffFormErrors.licenseNumber && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.licenseNumber}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.consultationFee', 'Consultation Fee (₹)')} <span className="text-rose-500">*</span></label>
                  <Input
                    placeholder={t('doctorManagementPage.form.consultationFeePlaceholder', '700')}
                    value={consultationFee}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '');
                      setConsultationFee(next);
                      if (!getConsultationFeeError(next, t)) clearFieldError('consultationFee');
                    }}
                    onBlur={() =>
                      setFieldError('consultationFee', getConsultationFeeError(consultationFee, t))
                    }
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.consultationFee ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required={staffModalMode === 'add'}
                  />
                  {staffFormErrors.consultationFee && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.consultationFee}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.email', 'Email')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="email"
                    autoComplete="off"
                    placeholder={t('doctorManagementPage.form.emailPlaceholder', 'name@gmail.com')}
                    value={staffEmail}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    onBlur={() =>
                      setStaffFormErrors((prev) => ({
                        ...prev,
                        email: getEmailError(staffEmail, t),
                      }))
                    }
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.email ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.email && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                      {staffFormErrors.email}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.phone', 'Phone Number')} <span className="text-rose-500">*</span></label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder={t('doctorManagementPage.form.phonePlaceholder', '9876543210')}
                    value={staffPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={() =>
                      setStaffFormErrors((prev) => ({
                        ...prev,
                        phone: getPhoneError(staffPhone, t),
                      }))
                    }
                    maxLength={10}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.phone ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required
                  />
                  {staffFormErrors.phone && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                      {staffFormErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 grid-cols-2">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">
                    {t('doctorManagementPage.form.password', 'Password')}
                    {staffModalMode === 'add' && <span className="text-rose-500"> *</span>}
                    {staffModalMode === 'edit' && <span className="font-normal text-xs">{t('doctorManagementPage.form.passwordOptional', '(Optional - send only if changed)')}</span>}
                  </label>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder={t('doctorManagementPage.form.passwordPlaceholder', 'Min. 8 characters')}
                    value={staffPassword}
                    onChange={(e) => {
                      setStaffPassword(e.target.value);
                      if (staffModalMode === 'add') {
                        if (e.target.value.length >= 8) clearFieldError('password');
                      } else {
                        if (!e.target.value || e.target.value.length >= 8) clearFieldError('password');
                      }
                    }}
                    onBlur={() => {
                      if (staffModalMode === 'add' && staffPassword.length < 8) {
                        setFieldError('password', t('doctorManagementPage.validation.passwordMin8', 'Password must be at least 8 characters long.'));
                      } else if (staffModalMode === 'edit' && staffPassword.length > 0 && staffPassword.length < 8) {
                        setFieldError('password', t('doctorManagementPage.validation.passwordMin8', 'Password must be at least 8 characters long.'));
                      }
                    }}
                    className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.password ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    required={staffModalMode === 'add'}
                  />
                  {staffFormErrors.password && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                      {staffFormErrors.password}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.availabilityStatus', 'Availability Status')} <span className="text-rose-500">*</span></label>
                  <select
                    className={`w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border px-3 py-2 text-neutral-800 dark:text-neutral-200 ${staffFormErrors.availabilityStatus ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                    value={availabilityStatus}
                    onChange={(e) => {
                      const next = e.target.value as AvailabilityStatus;
                      setAvailabilityStatus(next);
                      if (!getAvailabilityError(next, t)) clearFieldError('availabilityStatus');
                    }}
                    onBlur={() =>
                      setFieldError('availabilityStatus', getAvailabilityError(availabilityStatus, t))
                    }
                    required={staffModalMode === 'add'}
                  >
                    <option value="available">{t('doctorManagementPage.directory.available', 'Available')}</option>
                    <option value="on_leave">{t('doctorManagementPage.directory.onLeave', 'On Leave')}</option>
                  </select>
                  {staffFormErrors.availabilityStatus && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.availabilityStatus}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.form.bio', 'Bio')}</label>
                <Input
                  placeholder={t('doctorManagementPage.form.bioPlaceholder', 'Experienced specialist...')}
                  value={bio}
                  onChange={(e) => {
                    setBio(e.target.value);
                    if (!getBioError(e.target.value, t)) clearFieldError('bio');
                  }}
                  onBlur={() => setFieldError('bio', getBioError(bio, t))}
                  maxLength={500}
                  className={`bg-neutral-50 dark:bg-neutral-800 ${staffFormErrors.bio ? 'border-rose-400' : 'border-neutral-200 dark:border-neutral-800'}`}
                />
                {staffFormErrors.bio && (
                  <p className="text-[10px] text-rose-600 dark:text-rose-400">{staffFormErrors.bio}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowStaffModal(false)}
                  className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300"
                  disabled={submitting || photoCompressing}
                >
                  {t('doctorManagementPage.actions.cancel', 'Cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || photoCompressing}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="mr-1 animate-spin" />{' '}
                      {staffModalMode === 'add' ? t('doctorManagementPage.actions.creatingDoctor', 'Creating Doctor...') : t('doctorManagementPage.actions.saving', 'Saving...')}
                    </>
                  ) : staffModalMode === 'add' ? (
                    t('doctorManagementPage.actions.saveDoctor', 'Save Doctor')
                  ) : (
                    t('doctorManagementPage.actions.saveChanges', 'Save Changes')
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* MODAL: ADD SCHEDULE SLOT */}
      <Sheet open={showScheduleModal} onOpenChange={(open) => { if (!open) setShowScheduleModal(false); }}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              <Calendar className="text-cyan-600 dark:text-cyan-400 inline mr-2" size={18} />
              {t('doctorManagementPage.scheduleModal.addTitle', 'Add Schedule Slot')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form onSubmit={handleScheduleSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.dayOfWeek', 'Day of Week')}</label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-left"
                    >
                      {selectedScheduleDays.length > 0
                        ? selectedScheduleDays
                            .map((day) => Object.entries(DAY_TO_API).find(([, value]) => value === day)?.[0])
                            .map((day) => {
                              if (!day) return '';
                              const dayKey = day === 'Mon' ? 'Monday' : day === 'Tue' ? 'Tuesday' : day === 'Wed' ? 'Wednesday' : day === 'Thu' ? 'Thursday' : day === 'Fri' ? 'Friday' : day === 'Sat' ? 'Saturday' : 'Sunday';
                              return t(`doctorManagementPage.days.${dayKey}`, dayKey);
                            })
                            .filter(Boolean)
                            .join(', ')
                        : t('doctorManagementPage.scheduleModal.selectDays', 'Select days')}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-[--radix-dropdown-menu-trigger-width] !bg-white dark:bg-neutral-900 !text-neutral-700 dark:text-neutral-300 p-1 shadow-md">
                    {(() => {
                      const daysList = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
                      const existingDays = scheduleDoctorId && schedulesByDoctorId[scheduleDoctorId] 
                        ? schedulesByDoctorId[scheduleDoctorId].map(s => s.day_of_week) 
                        : [];
                      const availableDays = daysList.map(d => DAY_TO_API[d]).filter(d => !existingDays.includes(d));
                      const allAvailableSelected = availableDays.length > 0 && availableDays.every(d => selectedScheduleDays.includes(d));

                      return (
                        <>
                          {availableDays.length > 1 && (
                            <DropdownMenuItem
                              onSelect={(event) => {
                                event.preventDefault();
                                if (allAvailableSelected) {
                                  setSelectedScheduleDays(selectedScheduleDays.filter(d => !availableDays.includes(d)));
                                } else {
                                  setSelectedScheduleDays(Array.from(new Set([...selectedScheduleDays, ...availableDays])).sort((a, b) => a - b));
                                }
                              }}
                              className="flex items-center gap-2 px-2 py-2 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 focus:bg-neutral-50 dark:bg-neutral-800 focus:outline-none cursor-pointer border-b border-neutral-100 dark:border-neutral-800 mb-1"
                            >
                              <input type="checkbox" checked={allAvailableSelected} readOnly className="h-3.5 w-3.5 accent-cyan-600" />
                              <span>{t('doctorManagementPage.scheduleModal.selectAllAvailable', 'Select All Available')}</span>
                            </DropdownMenuItem>
                          )}
                          {daysList.map((day) => {
                            const dayValue = DAY_TO_API[day];
                            const checked = selectedScheduleDays.includes(dayValue);
                            const isDisabled = existingDays.includes(dayValue);
                            const dayName = day === 'Mon' ? t('doctorManagementPage.days.Monday', 'Monday') : day === 'Tue' ? t('doctorManagementPage.days.Tuesday', 'Tuesday') : day === 'Wed' ? t('doctorManagementPage.days.Wednesday', 'Wednesday') : day === 'Thu' ? t('doctorManagementPage.days.Thursday', 'Thursday') : day === 'Fri' ? t('doctorManagementPage.days.Friday', 'Friday') : day === 'Sat' ? t('doctorManagementPage.days.Saturday', 'Saturday') : t('doctorManagementPage.days.Sunday', 'Sunday');

                            return (
                              <DropdownMenuItem
                                key={day}
                                disabled={isDisabled}
                                onSelect={(event) => {
                                  event.preventDefault();
                                  if (isDisabled) return;
                                  setSelectedScheduleDays((previous) => checked
                                    ? previous.filter((value) => value !== dayValue)
                                    : [...previous, dayValue].sort((a, b) => a - b));
                                }}
                                className={`flex items-center gap-2 px-2 py-1.5 text-xs focus:outline-none ${isDisabled ? 'opacity-50 cursor-not-allowed text-neutral-400 dark:text-neutral-500' : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 focus:bg-neutral-50 dark:bg-neutral-800 cursor-pointer'}`}
                              >
                                <input type="checkbox" checked={checked} disabled={isDisabled} readOnly className={`h-3.5 w-3.5 ${isDisabled ? 'accent-neutral-400' : 'accent-cyan-600'}`} />
                                <span>{dayName} {isDisabled && t('doctorManagementPage.scheduleModal.scheduled', '(Scheduled)')}</span>
                              </DropdownMenuItem>
                            );
                          })}
                        </>
                      );
                    })()}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.startTime', 'Start Time')}</label>
                  <Input
                    type="time"
                    value={scheduleStart}
                    onChange={(e) => setScheduleStart(e.target.value)}
                    className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.endTime', 'End Time')}</label>
                  <Input
                    type="time"
                    value={scheduleEnd}
                    onChange={(e) => setScheduleEnd(e.target.value)}
                    className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.slotDuration', 'Slot Duration (minutes)')}</label>
                <Input
                  type="number"
                  min={5}
                  step={5}
                  value={scheduleSlotMinutes}
                  onChange={(e) => setScheduleSlotMinutes(Number(e.target.value))}
                  className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowScheduleModal(false)}
                  className="border-neutral-200 dark:border-neutral-800"
                  disabled={scheduleSubmitting}
                >
                  {t('doctorManagementPage.actions.cancel', 'Cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={scheduleSubmitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                >
                  {scheduleSubmitting ? t('doctorManagementPage.scheduleModal.addingSlot', 'Adding...') : t('doctorManagementPage.scheduleModal.addSlot', 'Add Slot')}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* MODAL: EDIT SCHEDULE SLOT */}
      <Sheet open={showEditSlotModal} onOpenChange={(open) => { if (!open) setShowEditSlotModal(false); }}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              <Edit2 className="text-cyan-600 dark:text-cyan-400 inline mr-2" size={18} />
              {t('doctorManagementPage.scheduleModal.editTitle', 'Edit Schedule Slot')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            <form onSubmit={handleEditSlotSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.dayOfWeek', 'Day of Week')}</label>
                <select
                  className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2"
                  value={editSlotDay}
                  onChange={(e) => setEditSlotDay(Number(e.target.value))}
                >
                  <option value={7}>{t('doctorManagementPage.days.Sunday', 'Sunday')}</option>
                  <option value={1}>{t('doctorManagementPage.days.Monday', 'Monday')}</option>
                  <option value={2}>{t('doctorManagementPage.days.Tuesday', 'Tuesday')}</option>
                  <option value={3}>{t('doctorManagementPage.days.Wednesday', 'Wednesday')}</option>
                  <option value={4}>{t('doctorManagementPage.days.Thursday', 'Thursday')}</option>
                  <option value={5}>{t('doctorManagementPage.days.Friday', 'Friday')}</option>
                  <option value={6}>{t('doctorManagementPage.days.Saturday', 'Saturday')}</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.startTime', 'Start Time')}</label>
                  <Input
                    type="time"
                    value={editSlotStart}
                    onChange={(e) => setEditSlotStart(e.target.value)}
                    className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.endTime', 'End Time')}</label>
                  <Input
                    type="time"
                    value={editSlotEnd}
                    onChange={(e) => setEditSlotEnd(e.target.value)}
                    className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.slotDuration', 'Slot Duration (minutes)')}</label>
                <Input
                  type="number"
                  min={5}
                  step={5}
                  value={editSlotMinutes}
                  onChange={(e) => setEditSlotMinutes(Number(e.target.value))}
                  className="bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800"
                  required
                />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400">{t('doctorManagementPage.scheduleModal.active', 'Active')}</label>
                <button
                  type="button"
                  onClick={() => setEditSlotIsActive((v) => !v)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${editSlotIsActive ? 'bg-emerald-500' : 'bg-neutral-300'
                    }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-neutral-900 shadow transition-transform ${editSlotIsActive ? 'translate-x-4' : 'translate-x-1'
                      }`}
                  />
                </button>
                <span className={`text-xs font-semibold ${editSlotIsActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-400 dark:text-neutral-500'}`}>
                  {editSlotIsActive ? t('doctorManagementPage.scheduleModal.active', 'Active') : t('doctorManagementPage.scheduleModal.inactive', 'Inactive')}
                </span>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowEditSlotModal(false)}
                  className="border-neutral-200 dark:border-neutral-800"
                  disabled={editSlotSubmitting}
                >
                  {t('doctorManagementPage.actions.cancel', 'Cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={editSlotSubmitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                >
                  {editSlotSubmitting ? t('doctorManagementPage.actions.saving', 'Saving...') : t('doctorManagementPage.actions.saveChanges', 'Save Changes')}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title={t('doctorManagementPage.deleteDoctor.title', 'Remove doctor?')}
        description={t('doctorManagementPage.deleteDoctor.description', 'This will permanently remove this doctor from the Doctor Directory. This action cannot be undone.')}
        itemLabel={deleteConfirm?.label}
        confirmLabel={t('doctorManagementPage.deleteDoctor.confirmLabel', 'Remove doctor')}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      <ConfirmDeleteDialog
        open={scheduleDeleteConfirm !== null}
        title={t('doctorManagementPage.deleteSlot.title', 'Remove schedule slot?')}
        description={t('doctorManagementPage.deleteSlot.description', "This will remove this doctor's time slot for the selected day.")}
        itemLabel={
          scheduleDeleteConfirm
            ? `${displayName(
              doctors.find((d) => d.id === scheduleDeleteConfirm.doctorId) ?? {
                first_name: 'Doctor',
                last_name: '',
              } as Doctor
            )} · ${scheduleDeleteConfirm.dayLabel} · ${scheduleDeleteConfirm.slotLabel}`
            : undefined
        }
        confirmLabel={t('doctorManagementPage.deleteSlot.confirmLabel', 'Remove slot')}
        onConfirm={handleRemoveScheduleSlot}
        onCancel={() => setScheduleDeleteConfirm(null)}
      />

      <SuccessPopup
        open={successPopupOpen}
        title={successPopupConfig?.title || 'Success'}
        type={successPopupConfig?.type}
        doctorInfo={successPopupConfig?.doctorInfo}
        onClose={() => setSuccessPopupOpen(false)}
      />
      <Dialog open={showExportModal} onOpenChange={setShowExportModal}>
        <DialogContent className="max-w-md bg-white dark:bg-neutral-900 rounded-2xl shadow-xl border-0 p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl text-neutral-800 dark:text-neutral-200">{t('doctorManagementPage.exportModal.title', 'Export Doctors')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
                {t('doctorManagementPage.exportModal.department', 'Department')}
              </label>
              <select
                className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                value={exportDeptFilter}
                onChange={(e) => setExportDeptFilter(e.target.value)}
              >
                <option value="All">{t('doctorManagementPage.directory.allDepartments', 'All Departments')}</option>
                {departments.map((dept) => (
                  <option key={dept.department_id} value={dept.department_id}>
                    {dept.department_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
                {t('doctorManagementPage.exportModal.availabilityStatus', 'Availability Status')}
              </label>
              <select
                className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                value={exportStatusFilter}
                onChange={(e) => setExportStatusFilter(e.target.value as 'All' | AvailabilityStatus)}
              >
                <option value="All">{t('doctorManagementPage.directory.allStatuses', 'All Statuses')}</option>
                <option value="available">{t('doctorManagementPage.directory.available', 'Available')}</option>
                <option value="on_leave">{t('doctorManagementPage.directory.onLeave', 'On Leave')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
                {t('doctorManagementPage.exportModal.format', 'Format')}
              </label>
              <select
                className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500"
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value)}
              >
                <option value="excel">{t('doctorManagementPage.exportModal.excel', 'Excel (.xlsx)')}</option>
                <option value="pdf">{t('doctorManagementPage.exportModal.pdf', 'PDF (.pdf)')}</option>
              </select>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowExportModal(false)}
              className="rounded-xl px-5 text-sm"
            >
              {t('doctorManagementPage.actions.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={handleExportDoctors}
              disabled={isExporting}
              className="rounded-xl px-5 text-sm bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm"
            >
              {isExporting ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Download size={16} className="mr-2" />}
              {t('doctorManagementPage.actions.export', 'Export')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
}
