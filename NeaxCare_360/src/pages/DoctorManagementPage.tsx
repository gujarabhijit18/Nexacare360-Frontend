import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, X, Phone, Mail, Clock, Edit2, Trash2,
  Building, Calendar, CheckCircle2,
  UserCheck, Shield, Bookmark, Check, Loader2, RefreshCw, User, Camera,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { useApp } from '@/context/AppContext';
import {
  listDoctorsApi,
  searchDoctorsApi,
  getAvailableDoctorsApi,
  getDoctorByIdApi,
  createDoctorApi,
  updateDoctorApi,
  deleteDoctorApi,
  getDoctorAppointmentsApi,
  getDoctorScheduleApi,
  addDoctorScheduleApi,
  getApiErrorMessage,
} from '@/api/api';
import type {
  Doctor,
  AvailabilityStatus,
  DoctorAppointment,
  DoctorScheduleSlot,
  PaginatedDoctors,
} from '@/api/api';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_TO_API: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

function displayName(d: Doctor) {
  return `${d.first_name} ${d.last_name}`.trim();
}

function getInitials(d: Doctor) {
  return `${d.first_name?.[0] ?? ''}${d.last_name?.[0] ?? ''}`.toUpperCase() || 'DR';
}

function availabilityBadgeVariant(
  status: AvailabilityStatus
): 'success' | 'warning' | 'secondary' {
  if (status === 'available') return 'success';
  if (status === 'on_leave') return 'warning';
  return 'secondary';
}

function formatAvailabilityLabel(status: AvailabilityStatus) {
  return status.replace('_', ' ');
}

function formatCurrency(n?: number) {
  if (n == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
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

function getShiftSummary(slots: DoctorScheduleSlot[]) {
  if (!slots.length) return '—';
  const first = slots[0];
  return `${formatTime(first.start_time)} – ${formatTime(first.end_time)}`;
}

function scheduleHasDay(slots: DoctorScheduleSlot[], dayLabel: string) {
  const apiDay = DAY_TO_API[dayLabel];
  return slots.some((s) => s.day_of_week === apiDay);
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

export function DoctorManagementPage() {
  const pageBg = 'bg-sky-50';
  const pageTitle = 'Doctor Management';
  const pageSubtitle = 'Admin Portal • Manage clinicians, shifts and availability';
  const totalCountLabel = 'Total Doctors';

  const { currentUser } = useApp();

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });

  const [activeTab, setActiveTab] = useState<'staff' | 'departments' | 'schedule'>('staff');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AvailabilityStatus>('All');

  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [doctorDetail, setDoctorDetail] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<DoctorAppointment[]>([]);
  const [drawerSchedule, setDrawerSchedule] = useState<DoctorScheduleSlot[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [schedulesByDoctorId, setSchedulesByDoctorId] = useState<
    Record<string, DoctorScheduleSlot[]>
  >({});
  const [schedulesLoading, setSchedulesLoading] = useState(false);

  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalMode, setStaffModalMode] = useState<'add' | 'edit'>('add');
  const [editingDoctorId, setEditingDoctorId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoCompressing, setPhotoCompressing] = useState(false);

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleDoctorId, setScheduleDoctorId] = useState<number | null>(null);
  const [scheduleDay, setScheduleDay] = useState(1);
  const [scheduleStart, setScheduleStart] = useState('09:00');
  const [scheduleEnd, setScheduleEnd] = useState('17:00');
  const [scheduleSlotMinutes, setScheduleSlotMinutes] = useState(30);
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);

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
  const [bio, setBio] = useState('');
  const [editDoctorCode, setEditDoctorCode] = useState('');

  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: number;
    label: string;
  } | null>(null);

  const [staffFormErrors, setStaffFormErrors] = useState<{
    phone?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    specialization?: string;
    department?: string;
  }>({});

  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedSearch, statusFilter, deptFilter]);

  const derivedDepartments = useMemo(() => {
    const names = new Set(doctors.map((d) => d.department).filter(Boolean));
    return Array.from(names).map((name) => ({
      department_id: name,
      department_name: name,
    }));
  }, [doctors]);

  const departmentOptions = useMemo(() => {
    const set = new Set(derivedDepartments.map((d) => d.department_name));
    if (department && !set.has(department)) set.add(department);
    return Array.from(set);
  }, [derivedDepartments, department]);

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page: pagination.page, size: pagination.size };
      let res;

      if (debouncedSearch.trim()) {
        res = await searchDoctorsApi({ ...params, q: debouncedSearch.trim() });
      } else if (statusFilter !== 'All') {
        res = await getAvailableDoctorsApi(params);
      } else {
        res = await listDoctorsApi(params);
      }

      let paginated = unwrapPaginated(res);
      let items = paginated.items.filter((d) => !d.is_deleted);

      if (statusFilter !== 'All' && !debouncedSearch.trim()) {
        items = items.filter((d) => d.availability_status === statusFilter);
      }
      if (deptFilter !== 'All') {
        items = items.filter((d) => d.department === deptFilter);
      }

      setDoctors(items);
      setPagination((p) => ({
        ...p,
        total: paginated.total,
        pages: paginated.pages,
        page: paginated.page,
      }));
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setError(msg);
      setDoctors([]);
      if (msg.toLowerCase().includes('authenticated')) {
        showToast('Please log in to view doctors.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.size,
    debouncedSearch,
    statusFilter,
    deptFilter,
    showToast,
  ]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const loadSchedulesForDoctors = useCallback(async (doctorList: Doctor[]) => {
    if (!doctorList.length) {
      setSchedulesByDoctorId({});
      return;
    }
    setSchedulesLoading(true);
    try {
      const results = await Promise.all(
        doctorList.map(async (d) => {
          try {
            const res = await getDoctorScheduleApi(d.id);
            const slots = Array.isArray(res?.data) ? res.data : [];
            return [String(d.id), slots] as const;
          } catch {
            return [String(d.id), []] as const;
          }
        })
      );
      setSchedulesByDoctorId(Object.fromEntries(results));
    } finally {
      setSchedulesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'schedule' && doctors.length > 0) {
      loadSchedulesForDoctors(doctors);
    }
  }, [activeTab, doctors, loadSchedulesForDoctors]);

  const getPhoneError = (number: string): string | undefined => {
    if (!number.trim()) return 'Mobile number is required.';
    if (!/^\d{10}$/.test(number)) {
      if (!/^\d+$/.test(number)) return 'Only digits allowed — no letters or symbols.';
      return 'Enter exactly 10 digits.';
    }
    if (!/^[6-9]/.test(number)) return 'Number must start with 6, 7, 8, or 9 (not 1–5).';
    return undefined;
  };

  const getEmailError = (email: string): string | undefined => {
    const trimmed = email.trim();
    if (!trimmed) return 'Email address is required.';
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmed)) return 'Enter a valid email (e.g. name@gmail.com).';
    return undefined;
  };

  const handlePhoneChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    if (digits.length > 0 && !['6', '7', '8', '9'].includes(digits[0])) return;
    setStaffPhone(digits);
    if (staffFormErrors.phone) {
      setStaffFormErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handleEmailChange = (value: string) => {
    setStaffEmail(value);
    if (staffFormErrors.email) {
      setStaffFormErrors((prev) => ({ ...prev, email: undefined }));
    }
  };

  const formPhotoInitials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || 'DR';

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a JPG, PNG, or WEBP image.', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > PROFILE_IMAGE_MAX_FILE) {
      showToast('Image must be under 2MB.', 'error');
      e.target.value = '';
      return;
    }
    setPhotoCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setProfileImage(compressed);
    } catch {
      showToast('Could not compress image. Try a smaller photo.', 'error');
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
    setDepartment(departmentOptions[0] ?? '');
    setConsultationFee('');
    setLicenseNumber('');
    setAvailabilityStatus('available');
    setProfileImage('');
    setBio('');
    setEditDoctorCode('');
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
    return {
      ...buildDoctorFields(),
      user_id: userId,
    };
  };

  const buildUpdatePayload = () => buildDoctorFields();

  const openAddStaffModal = () => {
    setStaffModalMode('add');
    setEditingDoctorId(null);
    resetStaffForm();
    setDepartment(departmentOptions[0] ?? '');
    setShowStaffModal(true);
  };

  const openEditStaffModal = (doctor: Doctor, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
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
    setDepartment(doctor.department);
    setConsultationFee(
      doctor.consultation_fee != null ? String(doctor.consultation_fee) : ''
    );
    setLicenseNumber(doctor.license_number ?? '');
    setAvailabilityStatus(doctor.availability_status);
    setProfileImage(doctor.profile_image ?? '');
    setBio(doctor.bio ?? '');
    setEditDoctorCode(doctor.doctor_code ?? String(doctor.id));
    setStaffFormErrors({});
    setShowStaffModal(true);
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneError = getPhoneError(staffPhone);
    const emailError = getEmailError(staffEmail);
    const errors: typeof staffFormErrors = {
      phone: phoneError,
      email: emailError,
      firstName: !firstName.trim() ? 'First name is required.' : undefined,
      lastName: !lastName.trim() ? 'Last name is required.' : undefined,
      specialization: !staffSpecialization.trim()
        ? 'Specialization is required.'
        : undefined,
      department: !department.trim() ? 'Department is required.' : undefined,
    };
    if (Object.values(errors).some(Boolean)) {
      setStaffFormErrors(errors);
      return;
    }

    if (profileImage.trim() && !profileImageForApi(profileImage)) {
      showToast(
        'Photo is too large to upload. Remove it or choose another image.',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (staffModalMode === 'add') {
        const res = await createDoctorApi(buildCreatePayload());
        showToast(res?.message ?? 'Doctor added successfully', 'success');
      } else if (editingDoctorId != null) {
        const res = await updateDoctorApi(editingDoctorId, buildUpdatePayload());
        showToast(res?.message ?? 'Doctor updated successfully', 'success');
      }
      setShowStaffModal(false);
      resetStaffForm();
      await fetchDoctors();
      if (selectedDoctorId === editingDoctorId && editingDoctorId != null) {
        openDoctorDrawer(editingDoctorId);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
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
    try {
      const res = await deleteDoctorApi(deleteConfirm.id);
      setDoctors((prev) => prev.filter((d) => d.id !== deleteConfirm.id));
      if (selectedDoctorId === deleteConfirm.id) {
        setSelectedDoctorId(null);
        setDoctorDetail(null);
      }
      showToast(res?.message ?? 'Doctor removed', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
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
      const [detailRes, apptRes, schedRes] = await Promise.all([
        getDoctorByIdApi(id),
        getDoctorAppointmentsApi(id),
        getDoctorScheduleApi(id),
      ]);
      if (detailRes?.data) setDoctorDetail(detailRes.data);
      const appts = apptRes?.data;
      setAppointments(Array.isArray(appts) ? appts : []);
      const slots = schedRes?.data;
      setDrawerSchedule(Array.isArray(slots) ? slots : []);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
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
    try {
      await updateDoctorApi(doctorId, { availability_status: newStatus });
      setDoctors((prev) =>
        prev.map((d) =>
          d.id === doctorId ? { ...d, availability_status: newStatus } : d
        )
      );
      showToast('Availability updated', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const openScheduleModal = (doctorId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setScheduleDoctorId(doctorId);
    setScheduleDay(1);
    setScheduleStart('09:00');
    setScheduleEnd('17:00');
    setScheduleSlotMinutes(30);
    setShowScheduleModal(true);
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (scheduleDoctorId == null) return;
    if (timeToMinutes(scheduleStart) >= timeToMinutes(scheduleEnd)) {
      showToast('End time must be after start time.', 'error');
      return;
    }
    setScheduleSubmitting(true);
    try {
      await addDoctorScheduleApi(scheduleDoctorId, {
        day_of_week: scheduleDay,
        start_time: formatScheduleTime(scheduleStart),
        end_time: formatScheduleTime(scheduleEnd),
        slot_duration_minutes: scheduleSlotMinutes,
      });
      showToast('Schedule slot added', 'success');
      setShowScheduleModal(false);
      await loadSchedulesForDoctors(doctors);
      if (selectedDoctorId === scheduleDoctorId) {
        const schedRes = await getDoctorScheduleApi(scheduleDoctorId);
        setDrawerSchedule(Array.isArray(schedRes?.data) ? schedRes.data : []);
      }
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setScheduleSubmitting(false);
    }
  };

  const availableCount = doctors.filter((d) => d.availability_status === 'available').length;
  const onLeaveCount = doctors.filter((d) => d.availability_status === 'on_leave').length;
  const departmentCount = derivedDepartments.length;

  const selectedDoctor =
    doctorDetail ?? doctors.find((d) => d.id === selectedDoctorId) ?? null;

  return (
    <div className={`min-h-full space-y-6 ${pageBg} p-4 md:p-6 text-slate-800`}>
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">{pageSubtitle}</p>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
          {[
            { id: 'staff', label: 'Doctor Directory', icon: UserCheck },
            { id: 'departments', label: 'Departments', icon: Building },
            { id: 'schedule', label: 'Duty Schedule', icon: Calendar },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-white text-cyan-600 shadow-sm border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI metrics row */}
      <BentoGrid>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                {totalCountLabel}
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{pagination.total}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Available Now
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{availableCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <Clock size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                On Leave
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{onLeaveCount}</h3>
            </div>
          </div>
        </BentoCell>
        <BentoCell>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:border-cyan-500/20 transition duration-200">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <Building size={20} />
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Active Departments
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{departmentCount}</h3>
            </div>
          </div>
        </BentoCell>
      </BentoGrid>

      {/* TAB 1: STAFF Doctor */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
                placeholder="Search doctors by name, specialty, department, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {derivedDepartments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.department_name}
                </option>
              ))}
            </select>

            <select
              className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-cyan-500"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | AvailabilityStatus)
              }
            >
              <option value="All">All Statuses</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
              <option value="on_leave">On Leave</option>
            </select>

            <Button
              onClick={openAddStaffModal}
              className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto"
            >
              <Plus size={14} className="mr-1" /> Add Doctor
            </Button>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3">
              <p className="text-sm text-rose-700">{error}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={fetchDoctors}
                className="border-rose-200 text-rose-700 shrink-0"
              >
                <RefreshCw size={14} className="mr-1" /> Retry
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading &&
              Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-2xl p-5 h-48 animate-pulse"
                >
                  <div className="h-12 w-12 rounded-xl bg-slate-100 mb-4" />
                  <div className="h-4 bg-slate-100 rounded w-3/4 mb-2" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              ))}

            {!loading &&
              doctors.map((doctor) => (
                <div
                  key={doctor.id}
                  onClick={() => openDoctorDrawer(doctor.id)}
                  className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-cyan-500/40 hover:shadow-md transition-all duration-300 group cursor-pointer relative"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      {doctor.profile_image ? (
                        <img
                          src={doctor.profile_image}
                          alt=""
                          className="h-12 w-12 rounded-xl object-cover border border-cyan-100 shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold text-sm shrink-0 border border-cyan-100">
                          {getInitials(doctor)}
                        </div>
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">
                          {displayName(doctor)}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {doctor.doctor_code ?? `#${doctor.id}`} • Doctor
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={availabilityBadgeVariant(doctor.availability_status)}
                      className="capitalize"
                    >
                      {formatAvailabilityLabel(doctor.availability_status)}
                    </Badge>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <Building size={12} className="text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-800">
                        {doctor.department || 'Unassigned'}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Bookmark size={12} className="text-slate-400 shrink-0" />
                      <span>{doctor.specialization || 'Clinical Generalist'}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone size={12} className="text-slate-400 shrink-0" />
                      <span>{doctor.phone}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail size={12} className="text-slate-400 shrink-0" />
                      <span className="truncate">{doctor.email}</span>
                    </p>
                    <p className="flex items-center gap-2 text-[10px] text-slate-500">
                      <span>{formatCurrency(doctor.consultation_fee)}</span>
                      <span>•</span>
                      <span>Joined {formatDate(doctor.created_at)}</span>
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end items-center text-xs">
                    <div className="flex gap-1">
                      <button
                        onClick={(e) => openEditStaffModal(doctor, e)}
                        className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-slate-50 rounded-lg transition"
                        title="Edit Details"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        onClick={(e) => requestStaffDelete(doctor.id, e)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition"
                        title="Delete Profile"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

            {!loading && doctors.length === 0 && (
              <div className="col-span-full text-center py-16 bg-white border border-dashed border-slate-200 rounded-2xl text-slate-400">
                <Search size={36} className="mx-auto text-slate-300 mb-2" />
                <p className="italic">
                  {debouncedSearch.trim()
                    ? 'No doctors match your search.'
                    : 'No doctors found. Add your first doctor to get started.'}
                </p>
              </div>
            )}
          </div>

          {!loading && pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() =>
                  setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))
                }
                className="border-slate-200 text-xs"
              >
                Previous
              </Button>
              <span className="text-xs text-slate-500 font-medium">
                Page {pagination.page} of {pagination.pages} ({pagination.total} total)
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() =>
                  setPagination((p) => ({
                    ...p,
                    page: Math.min(p.pages, p.page + 1),
                  }))
                }
                className="border-slate-200 text-xs"
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEPARTMENTS (read-only, derived) */}
      {activeTab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg text-slate-900">Active Departments</h3>
              <p className="text-[10px] text-slate-400">Derived from doctor records</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="p-4">Department</th>
                    <th className="p-4">Clinician Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {derivedDepartments.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="p-8 text-center text-slate-400 italic">
                        No departments yet. Add doctors with department assignments.
                      </td>
                    </tr>
                  ) : (
                    derivedDepartments.map((dept) => {
                      const staffCount = doctors.filter(
                        (s) => s.department === dept.department_id
                      ).length;
                      return (
                        <tr
                          key={dept.department_id}
                          className="hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="p-4 font-semibold text-slate-900">
                            {dept.department_name}
                          </td>
                          <td className="p-4">
                            <Badge variant="secondary" className="px-2 py-0.5">
                              {staffCount} Clinicians
                            </Badge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-gradient-to-br from-[#5B2D6E]/10 to-cyan-500/10 border border-[#5B2D6E]/20 p-5 rounded-2xl">
              <h4 className="font-bold text-sm text-[#5B2D6E] flex items-center gap-1.5">
                <Shield size={16} /> Department Overview
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Departments are automatically grouped from live doctor records. Manage
                department names when adding or editing doctors.
              </p>
            </div>

            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
              <h4 className="font-bold text-sm text-slate-900 mb-3">Doctor Distribution</h4>
              <div className="space-y-3">
                {derivedDepartments.map((d) => {
                  const count = doctors.filter((s) => s.department === d.department_id).length;
                  const percent = doctors.length
                    ? Math.round((count / doctors.length) * 100)
                    : 0;
                  return (
                    <div key={d.department_id} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700">{d.department_name}</span>
                        <span className="text-slate-400">
                          {count} ({percent}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-cyan-500 h-full rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Weekly Availability Matrix</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Schedule slots from the API. Use Add slot to create new availability.
              </p>
            </div>

            {schedulesLoading && (
              <div className="mt-5 flex items-center justify-center py-8 text-slate-400 text-sm gap-2">
                <Loader2 size={16} className="animate-spin" /> Loading schedules...
              </div>
            )}

            {!schedulesLoading && (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      <th className="p-4">Clinician</th>
                      <th className="p-4">Shift Hours</th>
                      {DAYS.map((d) => (
                        <th key={d} className="p-4 text-center">
                          {d}
                        </th>
                      ))}
                      <th className="p-4 text-center">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                    {doctors.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center text-slate-400 italic">
                          No doctors on this page. Go to Doctor Directory or adjust filters.
                        </td>
                      </tr>
                    ) : (
                      doctors.map((doctor) => {
                        const slots = schedulesByDoctorId[String(doctor.id)] ?? [];
                        return (
                          <tr
                            key={doctor.id}
                            className="hover:bg-slate-50/50 transition-colors"
                          >
                            <td className="p-4">
                              <div className="font-semibold text-slate-900">
                                {displayName(doctor)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Doctor • {doctor.specialization}
                              </div>
                            </td>
                            <td className="p-4 font-mono font-bold text-slate-500">
                              {getShiftSummary(slots)}
                            </td>
                            {DAYS.map((d) => {
                              const isAvailable = scheduleHasDay(slots, d);
                              return (
                                <td key={d} className="p-4 text-center">
                                  <span
                                    className={`h-7 w-7 rounded-full inline-flex items-center justify-center border ${
                                      isAvailable
                                        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-600 font-bold'
                                        : 'bg-slate-50 border-slate-200 text-slate-300'
                                    }`}
                                  >
                                    {isAvailable ? (
                                      <Check size={12} strokeWidth={3} />
                                    ) : (
                                      d[0]
                                    )}
                                  </span>
                                </td>
                              );
                            })}
                            <td className="p-4 text-center">
                              <select
                                value={doctor.availability_status}
                                onChange={(e) =>
                                  handleAvailabilityChange(
                                    doctor.id,
                                    e.target.value as AvailabilityStatus
                                  )
                                }
                                className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                <option value="available">Available</option>
                                <option value="unavailable">Unavailable</option>
                                <option value="on_leave">On Leave</option>
                              </select>
                            </td>
                            <td className="p-4 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-[10px] h-7 border-slate-200"
                                onClick={(e) => openScheduleModal(doctor.id, e)}
                              >
                                <Plus size={12} className="mr-0.5" /> Add slot
                              </Button>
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
        </div>
      )}

      {/* DRAWER */}
      <AnimatePresence>
        {selectedDoctorId != null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex justify-end"
          >
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={closeDrawer}
            />

            <motion.div
              initial={{ x: 450 }}
              animate={{ x: 0 }}
              exit={{ x: 450 }}
              className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-6 overflow-y-auto shadow-2xl flex flex-col gap-6 text-slate-800"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-900">Doctor Profile</h3>
                <div className="flex gap-2">
                  {selectedDoctor && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditStaffModal(selectedDoctor)}
                        className="border-slate-200 hover:bg-slate-50 text-slate-700"
                      >
                        <Edit2 size={12} className="mr-1" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => requestStaffDelete(selectedDoctor.id)}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200"
                      >
                        <Trash2 size={12} className="mr-1" /> Remove
                      </Button>
                    </>
                  )}
                  <button
                    onClick={closeDrawer}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {drawerLoading && (
                <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
                  <Loader2 size={20} className="animate-spin" />
                  <span className="text-sm">Loading profile...</span>
                </div>
              )}

              {!drawerLoading && selectedDoctor && (
                <>
                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    {selectedDoctor.profile_image ? (
                      <img
                        src={selectedDoctor.profile_image}
                        alt=""
                        className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#5B2D6E] to-cyan-500 text-white flex items-center justify-center font-bold text-lg border border-slate-200 shadow-sm">
                        {getInitials(selectedDoctor)}
                      </div>
                    )}
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 leading-tight">
                        {displayName(selectedDoctor)}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {selectedDoctor.doctor_code ?? `#${selectedDoctor.id}`} • Doctor
                      </p>
                      <div className="mt-2 flex gap-1.5 flex-wrap">
                        <Badge
                          variant={availabilityBadgeVariant(
                            selectedDoctor.availability_status
                          )}
                        >
                          {formatAvailabilityLabel(selectedDoctor.availability_status)}
                        </Badge>
                        <Badge variant="secondary">
                          {formatCurrency(selectedDoctor.consultation_fee)}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {selectedDoctor.bio && (
                    <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {selectedDoctor.bio}
                    </p>
                  )}

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Clinical Assignments
                    </h4>
                    <div className="space-y-3 bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500">Department:</span>
                        <span className="font-semibold text-slate-800">
                          {selectedDoctor.department || 'None'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500">Doctor Code:</span>
                        <span className="font-mono font-bold text-cyan-600">
                          {selectedDoctor.doctor_code ?? selectedDoctor.id}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500">Specialization:</span>
                        <span className="font-semibold text-slate-800">
                          {selectedDoctor.specialization}
                        </span>
                      </div>
                      {selectedDoctor.qualification && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Qualification:</span>
                          <span className="font-semibold text-slate-800">
                            {selectedDoctor.qualification}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500">Joined:</span>
                        <span className="font-semibold text-slate-800">
                          {formatDate(selectedDoctor.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar size={12} /> Weekly Schedule
                    </h4>
                    {drawerSchedule.length === 0 ? (
                      <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                        No schedule slots configured.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {drawerSchedule.map((slot, idx) => (
                          <div
                            key={slot.id ?? idx}
                            className="text-xs bg-slate-50 border border-slate-100 p-3 rounded-xl flex justify-between"
                          >
                            <span className="font-semibold text-slate-800">
                              {DAYS.find((d) => DAY_TO_API[d] === slot.day_of_week) ??
                                `Day ${slot.day_of_week}`}
                            </span>
                            <span className="text-slate-500">
                              {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                              {slot.slot_duration_minutes
                                ? ` (${slot.slot_duration_minutes}m slots)`
                                : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Appointments
                    </h4>
                    {appointments.length === 0 ? (
                      <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                        No appointments scheduled for this doctor.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {appointments.map((appt, idx) => (
                          <div
                            key={appt.id ?? idx}
                            className="text-xs bg-slate-50 border border-slate-100 p-3 rounded-xl"
                          >
                            <p className="font-semibold text-slate-800">
                              {getAppointmentPatientName(appt)}
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {formatDate(appt.appointment_date ?? appt.date)}{' '}
                              {appt.time ?? formatTime(appt.start_time)}
                            </p>
                            {appt.status && (
                              <Badge variant="secondary" className="mt-1 capitalize text-[10px]">
                                {appt.status}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Contact Records
                    </h4>
                    <div className="space-y-2 bg-slate-50 border border-slate-100 p-4 rounded-2xl text-xs">
                      <p className="flex items-center gap-2.5">
                        <Phone size={13} className="text-slate-400" />
                        <span className="font-semibold">{selectedDoctor.phone}</span>
                      </p>
                      <p className="flex items-center gap-2.5">
                        <Mail size={13} className="text-slate-400" />
                        <span className="font-semibold truncate">{selectedDoctor.email}</span>
                      </p>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: ADD & EDIT DOCTOR */}
      <AnimatePresence>
        {showStaffModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 overflow-y-auto max-h-[90vh]"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">
                  {staffModalMode === 'add' ? 'Add Doctor' : 'Edit Doctor'}
                </h3>
                <button
                  onClick={() => setShowStaffModal(false)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleStaffSubmit} className="space-y-4 pt-4 text-xs">
                <div className="flex flex-col items-center gap-3 pb-1 border-b border-slate-100">
                  <div className="relative group">
                    <button
                      type="button"
                      onClick={() => !photoCompressing && profilePhotoInputRef.current?.click()}
                      disabled={photoCompressing}
                      className="h-24 w-24 rounded-full overflow-hidden border-2 border-cyan-200 bg-gradient-to-br from-cyan-50 to-slate-50 flex items-center justify-center shadow-md hover:border-cyan-400 hover:shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:ring-offset-2 disabled:opacity-70"
                      aria-label="Upload profile photo"
                    >
                      {photoCompressing ? (
                        <Loader2 size={28} className="animate-spin text-cyan-600" />
                      ) : profileImage ? (
                        <img
                          src={profileImage}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl font-bold text-cyan-600">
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
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                    Profile Photo
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={photoCompressing}
                      onClick={() => profilePhotoInputRef.current?.click()}
                      className="border-slate-200 text-slate-700 text-[11px] h-8"
                    >
                      {photoCompressing ? (
                        <>
                          <Loader2 size={12} className="mr-1 animate-spin" />
                          Compressing...
                        </>
                      ) : (
                        <>
                          <Camera size={12} className="mr-1" />
                          {profileImage ? 'Change photo' : 'Upload photo'}
                        </>
                      )}
                    </Button>
                    {profileImage && !photoCompressing && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setProfileImage('')}
                        className="border-slate-200 text-slate-500 text-[11px] h-8"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400">JPG, PNG or WEBP · Max 2MB</p>
                </div>

                {staffModalMode === 'edit' && (
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Doctor Code / ID</label>
                    <Input
                      className="bg-slate-50 border-slate-200 font-mono"
                      value={editDoctorCode}
                      disabled
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">First Name</label>
                    <Input
                      placeholder="Amit"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className={`bg-slate-50 ${staffFormErrors.firstName ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.firstName && (
                      <p className="text-[10px] text-rose-600">{staffFormErrors.firstName}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Last Name</label>
                    <Input
                      placeholder="Patil"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className={`bg-slate-50 ${staffFormErrors.lastName ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.lastName && (
                      <p className="text-[10px] text-rose-600">{staffFormErrors.lastName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Specialization</label>
                    <Input
                      placeholder="Cardiologist"
                      value={staffSpecialization}
                      onChange={(e) => setStaffSpecialization(e.target.value)}
                      className={`bg-slate-50 ${staffFormErrors.specialization ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.specialization && (
                      <p className="text-[10px] text-rose-600">
                        {staffFormErrors.specialization}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Department</label>
                    <Input
                      list="dept-options"
                      placeholder="Cardiology"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className={`bg-slate-50 ${staffFormErrors.department ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    <datalist id="dept-options">
                      {departmentOptions.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                    {staffFormErrors.department && (
                      <p className="text-[10px] text-rose-600">{staffFormErrors.department}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Qualification</label>
                    <Input
                      placeholder="MBBS, MD"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Experience (years)</label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="8"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Phone (10 digits)</label>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      placeholder="9876543210"
                      value={staffPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      onBlur={() =>
                        setStaffFormErrors((prev) => ({
                          ...prev,
                          phone: getPhoneError(staffPhone),
                        }))
                      }
                      maxLength={10}
                      className={`bg-slate-50 ${staffFormErrors.phone ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.phone && (
                      <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                        {staffFormErrors.phone}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Email</label>
                    <Input
                      type="email"
                      placeholder="name@gmail.com"
                      value={staffEmail}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      onBlur={() =>
                        setStaffFormErrors((prev) => ({
                          ...prev,
                          email: getEmailError(staffEmail),
                        }))
                      }
                      className={`bg-slate-50 ${staffFormErrors.email ? 'border-rose-400' : 'border-slate-200'}`}
                      required
                    />
                    {staffFormErrors.email && (
                      <p className="text-[10px] text-rose-600 font-medium mt-0.5">
                        {staffFormErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Consultation Fee (₹)</label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="700"
                      value={consultationFee}
                      onChange={(e) => setConsultationFee(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">License Number</label>
                    <Input
                      placeholder="DOC12345"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Availability Status</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-800"
                    value={availabilityStatus}
                    onChange={(e) =>
                      setAvailabilityStatus(e.target.value as AvailabilityStatus)
                    }
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="on_leave">On Leave</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Bio</label>
                  <Input
                    placeholder="Experienced specialist..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="bg-slate-50 border-slate-200"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowStaffModal(false)}
                    className="border-slate-200 text-slate-700"
                    disabled={submitting || photoCompressing}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting || photoCompressing}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={14} className="mr-1 animate-spin" /> Saving...
                      </>
                    ) : staffModalMode === 'add' ? (
                      'Confirm Addition'
                    ) : (
                      'Save Changes'
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: ADD SCHEDULE SLOT */}
      <AnimatePresence>
        {showScheduleModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl p-6"
            >
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-bold text-base text-slate-950">Add Schedule Slot</h3>
                <button
                  onClick={() => setShowScheduleModal(false)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleScheduleSubmit} className="space-y-4 pt-4 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Day of Week</label>
                  <select
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2"
                    value={scheduleDay}
                    onChange={(e) => setScheduleDay(Number(e.target.value))}
                  >
                    <option value={0}>Sunday</option>
                    <option value={1}>Monday</option>
                    <option value={2}>Tuesday</option>
                    <option value={3}>Wednesday</option>
                    <option value={4}>Thursday</option>
                    <option value={5}>Friday</option>
                    <option value={6}>Saturday</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">Start Time</label>
                    <Input
                      type="time"
                      value={scheduleStart}
                      onChange={(e) => setScheduleStart(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-500">End Time</label>
                    <Input
                      type="time"
                      value={scheduleEnd}
                      onChange={(e) => setScheduleEnd(e.target.value)}
                      className="bg-slate-50 border-slate-200"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-500">Slot Duration (minutes)</label>
                  <Input
                    type="number"
                    min={5}
                    step={5}
                    value={scheduleSlotMinutes}
                    onChange={(e) => setScheduleSlotMinutes(Number(e.target.value))}
                    className="bg-slate-50 border-slate-200"
                    required
                  />
                </div>
                <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowScheduleModal(false)}
                    className="border-slate-200"
                    disabled={scheduleSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={scheduleSubmitting}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  >
                    {scheduleSubmitting ? 'Adding...' : 'Add Slot'}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Remove doctor?"
        description="This will permanently remove this doctor from the Doctor Directory. This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Remove doctor"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] pointer-events-none">
          <div
            className={`px-5 py-3 rounded-2xl shadow-lg border text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}
