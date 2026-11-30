import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import type { User } from '@/data/users';
import type { Appointment } from '@/data/appointments';
import {
  listDoctorsApi,
  listPatientsApi,
  createPatientApi,
  createAppointmentApi,
  updateAppointmentApi,
  getDoctorScheduleApi,
  clearApiCache,
} from '@/api/api';
import { clearQueueLookupCache } from '@/modules/reception/services/tokenService';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import {
  createTempAppointmentId,
  enqueueOfflineMutation,
  readOfflineDoctorSchedule,
  readOfflinePatients,
  saveOfflineAppointments,
  saveOfflineDoctorSchedule,
  saveOfflinePatients,
} from '@/offline';
import {
  DEFAULT_OFFLINE_SLOTS,
  expandDoctorScheduleToSlots,
  filterFreeAppointmentSlots,
  isAppointmentSlotTaken,
} from '@/components/appointments/appointmentSlotUtils';

type SlotStatus = 'idle' | 'available' | 'no_slots' | 'on_leave' | 'fully_booked' | 'not_available';
type ConsultationType = 'In-Person' | 'Video' | 'Phone';

const CONSULTATION_TYPES: ConsultationType[] = ['In-Person', 'Video', 'Phone'];
type Gender = 'Male' | 'Female' | 'Other';
const GENDERS: Gender[] = ['Male', 'Female', 'Other'];

function consultationTypeKey(type: ConsultationType): 'inPerson' | 'video' | 'phone' {
  if (type === 'In-Person') return 'inPerson';
  if (type === 'Video') return 'video';
  return 'phone';
}

function genderKey(gender: Gender): 'male' | 'female' | 'other' {
  if (gender === 'Male') return 'male';
  if (gender === 'Female') return 'female';
  return 'other';
}

interface BookAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: User | null;
  loggedInDoctorId: string | null;
  dbDoctors: any[];
  departments?: Array<{ department_id: number; department_name: string }>;
  appointmentsList: Appointment[];
  onBooked: (appointmentId?: string, appointment?: Record<string, unknown>) => void;
  onError: (message: string) => void;
}

function normalizeTime(timeStr: string): string {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return '';
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const modifier = match[4];
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
  if (modifier) {
    if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
    if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function convert24hTo12h(timeStr: string): string {
  if (!timeStr || typeof timeStr !== 'string') return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return '';
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1] ? parseInt(parts[1], 10) : 0;
  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
  const modifier = hours >= 12 ? 'PM' : 'AM';
  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)} ${modifier}`;
}

function convertTimeTo24h(timeStr: string): string {
  const match = timeStr.match(/^(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?$/i);
  if (!match) return timeStr;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = match[3] ? parseInt(match[3], 10) : 0;
  const modifier = match[4];
  if (modifier && modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function formatDateString(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function unwrapDoctorPage(res: any) {
  const data = res?.data ?? res;
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  return {
    items,
    pages: Number(data?.pages) || 1,
    size: Number(data?.size) || 1000,
  };
}

function enrichDoctorWithDepartment(
  doctor: any,
  departments: Array<{ department_id: number; department_name: string }>
) {
  const dept = departments.find(
    (d) => String(d.department_id) === String(doctor?.department_id ?? '')
  );
  return {
    ...doctor,
    department_id: doctor?.department_id ?? dept?.department_id,
    department: dept?.department_name || doctor?.department || doctor?.department_name || '',
  };
}

function doctorBelongsToDepartment(
  doctor: any,
  department: { department_id: number; department_name: string }
): boolean {
  if (doctor?.department_id != null && String(doctor.department_id) === String(department.department_id)) {
    return true;
  }

  const doctorDeptName = String(doctor?.department || doctor?.department_name || '')
    .trim()
    .toLowerCase();
  const deptName = department.department_name.trim().toLowerCase();
  return Boolean(doctorDeptName && deptName && doctorDeptName === deptName);
}

function mergeDoctorsById(...lists: any[][]): any[] {
  const byId = new Map<string, any>();
  lists.flat().forEach((doc) => {
    if (!doc || doc.id == null) return;
    byId.set(String(doc.id), doc);
  });
  return Array.from(byId.values());
}

async function fetchAllDoctorsFromApi(): Promise<any[]> {
  const firstPage = unwrapDoctorPage(await listDoctorsApi({ page: 1, size: 1000 }));
  let items = [...firstPage.items];

  if (firstPage.pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: firstPage.pages - 1 }, (_, index) =>
        listDoctorsApi({ page: index + 2, size: firstPage.size })
      )
    );
    items = [...items, ...rest.flatMap((res) => unwrapDoctorPage(res).items)];
  }

  const seen = new Set<string>();
  return items.filter((doc) => {
    const id = String(doc?.id ?? '');
    if (!id || seen.has(id) || doc.is_deleted) return false;
    seen.add(id);
    return true;
  });
}

function filterDoctorsForDepartment(
  doctors: any[],
  departmentId: string,
  departments: Array<{ department_id: number; department_name: string }>
): any[] {
  const department = departments.find((d) => String(d.department_id) === String(departmentId));
  if (!department) return [];

  return doctors
    .filter((doc) => doc && !doc.is_deleted && doc.availability_status !== 'on_leave')
    .map((doc) => enrichDoctorWithDepartment(doc, departments))
    .filter((doc) => doctorBelongsToDepartment(doc, department))
    .sort((a, b) => {
      const na = `${a.first_name || ''} ${a.last_name || ''}`.trim() || String(a.name || '');
      const nb = `${b.first_name || ''} ${b.last_name || ''}`.trim() || String(b.name || '');
      return na.localeCompare(nb);
    });
}

function resolveDoctorDepartmentId(
  doctor: any,
  departments: Array<{ department_id: number; department_name: string }>
): string {
  if (doctor?.department_id != null && doctor.department_id !== '') {
    return String(doctor.department_id);
  }
  const doctorDeptName = String(doctor?.department || doctor?.department_name || '')
    .trim()
    .toLowerCase();
  if (!doctorDeptName) return '';
  const match = departments.find(
    (d) => d.department_name.trim().toLowerCase() === doctorDeptName
  );
  return match ? String(match.department_id) : '';
}

function deriveDobFromAge(age: number): string {
  const year = new Date().getFullYear() - age;
  return `${year}-01-01`;
}

function splitPatientName(fullName: string): { first_name: string; last_name: string } {
  const trimmed = fullName.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { first_name: parts[0], last_name: 'Patient' };
  return { first_name: parts[0], last_name: parts.slice(1).join(' ') };
}

function mapBookingError(err: unknown, t: TFunction): string {
  const msg = String(
    (err as { message?: string })?.message ||
    (err as { detail?: string })?.detail ||
    ''
  ).toLowerCase();

  if (msg.includes('already booked') || msg.includes('duplicate'))
    return t('bookAppointment.errors.slotBooked');
  if (msg.includes('not available') || msg.includes('unavailable'))
    return t('bookAppointment.errors.doctorUnavailable');
  if (msg.includes('invalid date'))
    return t('bookAppointment.errors.invalidDate');
  if ((err as Error)?.name === 'TypeError' || !navigator.onLine)
    return t('bookAppointment.errors.network');
  return t('bookAppointment.errors.generic');
}

function getDoctorDisplayName(d: any, t: TFunction): string {
  if (d.first_name || d.last_name) {
    return `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim();
  }
  const name = String(d.name || '').trim();
  if (!name) return t('bookAppointment.unknownDoctor');
  return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
}

function formatDoctorLabel(d: any, t: TFunction): string {
  const name = getDoctorDisplayName(d, t);
  const spec = d.specialization || d.specialty || '';
  return spec ? `${name} (${spec})` : name;
}

function formatPatientLabel(p: any, t: TFunction): string {
  const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || t('bookAppointment.unnamedPatient');
  return p.phone ? `${name} (${p.phone})` : name;
}

function deriveAgeFromDob(dob?: string): number | '' {
  if (!dob) return '';
  const birthYear = new Date(dob).getFullYear();
  if (isNaN(birthYear)) return '';
  const age = new Date().getFullYear() - birthYear;
  return age >= 0 && age <= 120 ? age : '';
}

function getMobileError(mobile: string, t: TFunction): string | undefined {
  if (!mobile.trim()) return t('bookAppointment.validation.mobileRequired');
  if (!/^\d{10}$/.test(mobile)) return t('bookAppointment.validation.mobileTenDigits');
  if (!/^[6-9]/.test(mobile)) return t('bookAppointment.validation.mobileStartDigit');
  return undefined;
}

function getPatientNameError(name: string, t: TFunction): string | undefined {
  if (!name.trim()) return t('bookAppointment.validation.patientNameRequired');
  if (name.startsWith(' ')) return t('bookAppointment.validation.patientNameNoLeadingSpace');
  if (!/^[A-Za-z ]+$/.test(name)) return t('bookAppointment.validation.patientNameAlphaOnly');
  return undefined;
}

const initialForm = () => ({
  patientName: '',
  mobile: '',
  gender: 'Male' as Gender,
  age: '' as number | '',
  symptoms: '',
  departmentId: '',
  doctorId: '',
  date: '',
  slot: '',
  type: 'Consultation' as Appointment['type'],
  consultationType: 'In-Person' as ConsultationType,
  priority: 'Normal' as 'Normal' | 'Urgent',
  patientNotes: '',
});

type FormValues = ReturnType<typeof initialForm>;

function runValidation(
  t: TFunction,
  values: FormValues,
  todayStr: string,
  slotStatus: SlotStatus,
  loadingSlots: boolean
): Record<string, string> {
  const errors: Record<string, string> = {};

  const patientNameErr = getPatientNameError(values.patientName, t);
  if (patientNameErr) errors.patientName = patientNameErr;

  const mobileErr = getMobileError(values.mobile, t);
  if (mobileErr) errors.mobile = mobileErr;

  if (!values.gender) errors.gender = t('bookAppointment.validation.genderRequired');
  if (values.age === '' || values.age < 0 || values.age > 120)
    errors.age = t('bookAppointment.validation.ageRange');
  if (values.symptoms.trim().length < 5)
    errors.symptoms = t('bookAppointment.validation.symptomsMinLength');
  if (!values.departmentId) errors.department = t('bookAppointment.validation.departmentRequired');
  if (!values.doctorId) errors.doctor = t('bookAppointment.validation.doctorRequired');
  if (!values.date) errors.date = t('bookAppointment.validation.dateRequired');
  else if (values.date < todayStr) errors.date = t('bookAppointment.validation.dateInvalid');

  if (values.doctorId && values.date) {
    if (loadingSlots) errors.slot = t('bookAppointment.validation.slotLoading');
    else if (slotStatus !== 'available') errors.slot = t('bookAppointment.validation.slotInvalid');
    else if (!values.slot) errors.slot = t('bookAppointment.validation.slotRequired');
  }

  return errors;
}

export const BookAppointmentModal: React.FC<BookAppointmentModalProps> = ({
  open,
  onClose,
  currentUser,
  loggedInDoctorId,
  dbDoctors,
  departments = [],
  appointmentsList,
  onBooked,
  onError,
}) => {
  const { t } = useTranslation();
  const isDoctorRole = currentUser?.role === 'doctor';

  const slotMessages = useMemo(
    (): Record<Exclude<SlotStatus, 'idle' | 'available'>, string> => ({
      no_slots: t('bookAppointment.slotStatus.no_slots'),
      on_leave: t('bookAppointment.slotStatus.on_leave'),
      fully_booked: t('bookAppointment.slotStatus.fully_booked'),
      not_available: t('bookAppointment.slotStatus.not_available'),
    }),
    [t]
  );

  const [form, setForm] = useState(initialForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});

  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotStatus, setSlotStatus] = useState<SlotStatus>('idle');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [usingProvisionalSlots, setUsingProvisionalSlots] = useState(false);
  const [doctorListSource, setDoctorListSource] = useState<any[]>([]);
  const [loadingDepartmentDoctors, setLoadingDepartmentDoctors] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const appointmentsListRef = useRef(appointmentsList);

  // Patient Selection Dropdown States
  const [dbPatients, setDbPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientSearch, setPatientSearch] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [highlightedPatientIndex, setHighlightedPatientIndex] = useState<number>(0);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const patientSearchRef = useRef<HTMLDivElement>(null);
  const patientDropdownListRef = useRef<HTMLDivElement>(null);

  // Fetch ALL patients across all pages when modal opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    async function loadPatients() {
      setLoadingPatients(true);
      try {
        if (isBrowserOffline()) {
          const cached = await readOfflinePatients();
          if (active) setDbPatients(cached);
          return;
        }
        const res = await listPatientsApi({ page: 1, size: 100 });
        if (!active) return;

        const rawData = res?.data ?? res;
        let items: any[] = [];
        let totalPages = 1;

        if (Array.isArray(rawData?.items)) {
          items = [...rawData.items];
          totalPages = rawData.pages || 1;
        } else if (Array.isArray(rawData)) {
          items = [...rawData];
        }

        if (totalPages > 1) {
          const promises = [];
          for (let p = 2; p <= totalPages; p++) {
            promises.push(listPatientsApi({ page: p, size: 100 }));
          }
          const results = await Promise.allSettled(promises);
          results.forEach((r) => {
            if (r.status === 'fulfilled' && r.value) {
              const pData = r.value.data ?? r.value;
              const pItems = Array.isArray(pData?.items)
                ? pData.items
                : Array.isArray(pData)
                ? pData
                : [];
              items = items.concat(pItems);
            }
          });
        }

        // Deduplicate patients by ID
        const map = new Map<string | number, any>();
        items.forEach((pt) => {
          if (pt && (pt.id != null || pt.patient_id != null)) {
            const key = pt.id ?? pt.patient_id;
            map.set(key, pt);
          }
        });

        if (active) {
          const unique = Array.from(map.values());
          setDbPatients(unique);
          if (unique.length) void saveOfflinePatients(unique);
        }
      } catch (err) {
        console.error('Failed to load patient list:', err);
        if (isNetworkFailureError(err) || isBrowserOffline()) {
          const cached = await readOfflinePatients();
          if (active) setDbPatients(cached);
        }
      } finally {
        if (active) setLoadingPatients(false);
      }
    }
    loadPatients();
    return () => {
      active = false;
    };
  }, [open]);

  // Real-time backend search fallback when typing in patient search input
  useEffect(() => {
    if (!open || !patientSearch.trim()) return;
    const term = patientSearch.trim();
    if (term.length < 2) return;

    const timer = setTimeout(async () => {
      if (isBrowserOffline()) return;
      try {
        const res = await listPatientsApi({ search: term, page: 1, size: 50 });
        const rawData = res?.data ?? res;
        const searchItems = Array.isArray(rawData?.items)
          ? rawData.items
          : Array.isArray(rawData)
          ? rawData
          : [];

        if (searchItems.length > 0) {
          setDbPatients((prev) => {
            const map = new Map<string | number, any>();
            prev.forEach((pt) => {
              const k = pt.id ?? pt.patient_id;
              if (k != null) map.set(k, pt);
            });
            searchItems.forEach((pt: any) => {
              const k = pt.id ?? pt.patient_id;
              if (k != null) map.set(k, pt);
            });
            return Array.from(map.values());
          });
        }
      } catch (e) {
        // Silently ignore search error fallback
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [patientSearch, open]);

  useEffect(() => {
    appointmentsListRef.current = appointmentsList;
  }, [appointmentsList]);

  useEffect(() => {
    if (!open) {
      setSlotStatus('idle');
      setAvailableSlots([]);
      return;
    }
    if (isDoctorRole && loggedInDoctorId) {
      const loggedInDoctor = dbDoctors.find((d) => String(d.id) === String(loggedInDoctorId));
      const deptId = resolveDoctorDepartmentId(loggedInDoctor, departments);
      setForm((prev) => ({
        ...prev,
        doctorId: loggedInDoctorId,
        departmentId: deptId || prev.departmentId,
      }));
    }
  }, [open, isDoctorRole, loggedInDoctorId, dbDoctors, departments]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (patientSearchRef.current && !patientSearchRef.current.contains(e.target as Node)) {
        setShowPatientDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return dbPatients;
    return dbPatients.filter((p) => {
      const firstName = String(p.first_name || '').toLowerCase();
      const lastName = String(p.last_name || '').toLowerCase();
      const fullName = `${firstName} ${lastName}`.trim();
      const phone = String(p.phone || '').toLowerCase();
      const email = String(p.email || '').toLowerCase();
      const ptId = String(p.id || p.patient_id || '').toLowerCase();
      const formattedId = `pat-${ptId}`;
      const uhid = String(p.uhid || p.mrn || '').toLowerCase();

      return (
        fullName.includes(q) ||
        firstName.includes(q) ||
        lastName.includes(q) ||
        phone.includes(q) ||
        email.includes(q) ||
        ptId.includes(q) ||
        formattedId.includes(q) ||
        uhid.includes(q)
      );
    });
  }, [dbPatients, patientSearch]);

  const selectPatient = useCallback((p: any) => {
    const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
    const phoneDigits = String(p.phone || '').replace(/\D/g, '').slice(-10);
    const genderMap: Record<string, Gender> = {
      male: 'Male',
      female: 'Female',
      other: 'Other',
    };
    const mappedGender = genderMap[String(p.gender).toLowerCase()] || 'Male';
    const age = deriveAgeFromDob(p.dob);

    setSelectedPatientId(p.id);
    setPatientSearch(fullName);
    setForm((prev) => ({
      ...prev,
      patientName: fullName,
      mobile: phoneDigits,
      gender: mappedGender,
      age: age !== '' ? age : prev.age,
    }));
    setShowPatientDropdown(false);
    setHighlightedPatientIndex(0);
  }, []);

  // Load full doctor list from GET /doctors when modal opens
  useEffect(() => {
    if (!open) {
      setDoctorListSource([]);
      return;
    }

    let active = true;

    async function loadDoctorList() {
      setLoadingDepartmentDoctors(true);
      try {
        if (isBrowserOffline()) {
          if (active) setDoctorListSource(mergeDoctorsById(dbDoctors));
          return;
        }
        clearApiCache('/doctors');
        const fromApi = await fetchAllDoctorsFromApi();
        if (!active) return;
        setDoctorListSource(mergeDoctorsById(fromApi, dbDoctors));
      } catch {
        if (active) setDoctorListSource(mergeDoctorsById(dbDoctors));
      } finally {
        if (active) setLoadingDepartmentDoctors(false);
      }
    }

    loadDoctorList();
    return () => {
      active = false;
    };
  }, [open, dbDoctors]);

  const activeDoctors = useMemo(() => {
    if (!form.departmentId) return [];
    return filterDoctorsForDepartment(doctorListSource, form.departmentId, departments);
  }, [form.departmentId, doctorListSource, departments]);

  // If selected doctor is no longer in activeDoctors (e.g. date/department changed), reset selection
  useEffect(() => {
    if (form.doctorId && !loadingDepartmentDoctors) {
      const isStillAvailable = activeDoctors.some((d) => String(d.id) === String(form.doctorId));
      if (!isStillAvailable) {
        setForm((prev) => ({ ...prev, doctorId: '', slot: '' }));
        setSlotStatus('idle');
        setAvailableSlots([]);
      }
    }
  }, [form.departmentId, form.doctorId, activeDoctors, loadingDepartmentDoctors]);

  const selectedDoctor = useMemo(() => {
    const fromActive = activeDoctors.find((d) => String(d.id) === form.doctorId);
    if (fromActive) return fromActive;
    return dbDoctors.find((d) => String(d.id) === form.doctorId);
  }, [activeDoctors, dbDoctors, form.doctorId]);

  const todayStr = formatDateString(new Date());

  const markTouched = useCallback((field: string) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
  }, []);

  const shouldShowError = useCallback(
    (field: string) => submitAttempted || Boolean(touchedFields[field]),
    [submitAttempted, touchedFields]
  );

  const fieldBorder = useCallback(
    (field: string) =>
      shouldShowError(field) && formErrors[field]
        ? 'border-rose-400 focus:border-rose-500'
        : 'border-neutral-200 focus:border-indigo-500',
    [shouldShowError, formErrors]
  );

  const resetForm = useCallback(() => {
    setForm(initialForm());
    setSelectedPatientId(null);
    setPatientSearch('');
    setShowPatientDropdown(false);
    setFormErrors({});
    setSubmitAttempted(false);
    setTouchedFields({});
    setSlotStatus('idle');
    setAvailableSlots([]);
    setLoadingSlots(false);
    setIsBooking(false);
  }, []);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const validate = useCallback(
    (values: FormValues = form): Record<string, string> =>
      runValidation(t, values, todayStr, slotStatus, loadingSlots),
    [t, form, slotStatus, todayStr, loadingSlots]
  );

  useEffect(() => {
    if (!submitAttempted && !touchedFields.slot) return;
    setFormErrors(validate());
  }, [slotStatus, loadingSlots, submitAttempted, touchedFields.slot, validate]);

  const fetchSlots = useCallback(async () => {
    if (!form.doctorId || !form.date) {
      setSlotStatus('idle');
      setAvailableSlots([]);
      setUsingProvisionalSlots(false);
      return;
    }

    const doctor =
      activeDoctors.find((d) => String(d.id) === form.doctorId) ||
      doctorListSource.find((d) => String(d.id) === form.doctorId) ||
      dbDoctors.find((d) => String(d.id) === form.doctorId);
    if (doctor?.availability_status === 'on_leave') {
      setSlotStatus('on_leave');
      setAvailableSlots([]);
      setUsingProvisionalSlots(false);
      return;
    }

    setLoadingSlots(true);
    setSlotStatus('idle');
    setAvailableSlots([]);
    setUsingProvisionalSlots(false);

    const doctorName = selectedDoctor
      ? `Dr. ${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()
      : '';

    const applySlots = (rawSlots: string[], provisional: boolean) => {
      let storedTokens: any[] = [];
      try {
        const raw = localStorage.getItem('reception_queue_tokens_v8');
        if (raw) storedTokens = JSON.parse(raw);
      } catch { /* ignore */ }

      const tokenFiltered = rawSlots.filter((slot) => {
        const isBookedInTokens = storedTokens.some((token: any) => {
          if (token.status === 'Cancelled' || token.status === 'Completed') return false;
          const sameDoc = (token.doctorName || '')
            .toLowerCase()
            .includes(doctorName.toLowerCase().replace('dr.', '').trim());
          const sameTime = normalizeTime(token.appointmentTime) === normalizeTime(slot);
          const sameDate = !token.appointmentDate || token.appointmentDate === form.date;
          return sameDoc && sameTime && sameDate;
        });
        return !isBookedInTokens;
      });

      const filteredSlots = filterFreeAppointmentSlots(tokenFiltered, appointmentsListRef.current, {
        doctorId: form.doctorId,
        date: form.date,
        doctorName,
        todayStr,
      });

      setUsingProvisionalSlots(provisional && filteredSlots.length > 0);
      if (filteredSlots.length === 0) {
        setSlotStatus(form.date === todayStr ? 'no_slots' : 'fully_booked');
        setAvailableSlots([]);
      } else {
        setSlotStatus('available');
        setAvailableSlots(filteredSlots);
      }
    };

    try {
      if (!isBrowserOffline()) {
        const res = await getDoctorScheduleApi(form.doctorId);
        const slots = Array.isArray(res?.data) ? res.data : [];
        if (slots.length > 0) {
          void saveOfflineDoctorSchedule(form.doctorId, slots);
        }
        const rawSlots = expandDoctorScheduleToSlots(slots, form.date);
        if (rawSlots.length > 0) {
          applySlots(rawSlots, false);
          return;
        }
      }

      const cached = await readOfflineDoctorSchedule(form.doctorId);
      if (cached && cached.length > 0) {
        const rawSlots = expandDoctorScheduleToSlots(cached, form.date);
        if (rawSlots.length > 0) {
          applySlots(rawSlots, false);
          return;
        }
      }

      if (isBrowserOffline()) {
        applySlots([...DEFAULT_OFFLINE_SLOTS], true);
        return;
      }

      setSlotStatus('no_slots');
      setAvailableSlots([]);
    } catch (err) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        const cached = await readOfflineDoctorSchedule(form.doctorId);
        const rawSlots = cached?.length
          ? expandDoctorScheduleToSlots(cached, form.date)
          : [...DEFAULT_OFFLINE_SLOTS];
        applySlots(rawSlots, !cached?.length);
        return;
      }
      setSlotStatus('no_slots');
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [form.doctorId, form.date, activeDoctors, doctorListSource, dbDoctors, selectedDoctor, todayStr]);

  const fetchSlotsRef = useRef(fetchSlots);
  fetchSlotsRef.current = fetchSlots;

  useEffect(() => {
    if (!open) return;
    setForm((prev) => ({ ...prev, slot: '' }));
    fetchSlotsRef.current();
  }, [form.doctorId, form.date, open]);

  const handleDoctorChange = (doctorId: string) => {
    const next = { ...form, doctorId, slot: '' };
    setForm(next);
    setSlotStatus('idle');
    setAvailableSlots([]);
    setUsingProvisionalSlots(false);
    if (submitAttempted || touchedFields.doctor) {
      setFormErrors(validate(next));
    }
  };

  const handleDepartmentChange = (departmentId: string) => {
    const next = { ...form, departmentId, doctorId: '', slot: '' };
    setForm(next);
    setSlotStatus('idle');
    setAvailableSlots([]);
    setUsingProvisionalSlots(false);
    if (submitAttempted || touchedFields.department || touchedFields.doctor) {
      setFormErrors(validate(next));
    }
  };

  const handleDateChange = (date: string) => {
    const next = { ...form, date, slot: '' };
    setForm(next);
    if (submitAttempted || touchedFields.date) {
      setFormErrors(validate(next));
    }
  };

  const handleFieldBlur = (field: string) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    setFormErrors(validate());
  };

  const buildNotes = (): string => {
    const parts: string[] = [];
    if (form.symptoms.trim()) parts.push(`Symptoms: ${form.symptoms.trim()}`);
    if (form.type) parts.push(`Type: ${form.type}`);
    if (form.priority !== 'Normal') parts.push(`Priority: ${form.priority}`);
    if (form.patientNotes.trim()) parts.push(`Notes: ${form.patientNotes.trim()}`);
    return parts.join(' | ');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    const errors = validate();
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsBooking(true);
    try {
      const doctorName = selectedDoctor
        ? `Dr. ${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()
        : '';
      if (
        isAppointmentSlotTaken(appointmentsListRef.current, {
          doctorId: form.doctorId,
          date: form.date,
          slot: form.slot,
          doctorName,
        })
      ) {
        throw new Error(t('bookAppointment.errors.slotBooked'));
      }

      let patientId: number | null = selectedPatientId;
      if (!patientId) {
        const existing = dbPatients.find(
          (p: any) => String(p.phone || '').replace(/\D/g, '').slice(-10) === form.mobile
        );
        if (existing) {
          patientId = existing.id ?? existing.patient_id;
        }
      }

      const appointmentTime = convertTimeTo24h(form.slot);
      const notes = buildNotes();
      const bookOffline = async (resolvedPatientId: number) => {
        const localId = createTempAppointmentId();
        const localRecord = {
          id: localId,
          patient_id: resolvedPatientId,
          doctor_id: parseInt(form.doctorId, 10),
          department_id: parseInt(form.departmentId, 10),
          appointment_date: form.date,
          appointment_time: appointmentTime,
          appointment_type: form.type,
          booking_source: 'staff',
          symptoms: form.symptoms.trim(),
          notes: notes || undefined,
          consultation_type: form.consultationType,
          patient_name: form.patientName.trim(),
          status: 'scheduled',
        };
        await saveOfflineAppointments([
          {
            id: localId,
            patientId: String(resolvedPatientId),
            doctorId: form.doctorId,
            patientName: form.patientName.trim(),
            doctorName: doctorName || 'Doctor',
            specialty: '',
            date: form.date,
            time: form.slot,
            status: 'Scheduled',
            type: (form.type as Appointment['type']) || 'Consultation',
            room: '',
            notes: notes || '',
            symptoms: form.symptoms.trim(),
          },
        ]);
        await enqueueOfflineMutation({
          entity: 'appointments',
          action: 'create',
          apiKind: 'create',
          localId,
          payload: {
            patient_id: resolvedPatientId,
            doctor_id: parseInt(form.doctorId, 10),
            department_id: parseInt(form.departmentId, 10),
            appointment_date: form.date,
            appointment_time: appointmentTime,
            appointment_type: form.type,
            booking_source: 'staff',
            symptoms: form.symptoms.trim(),
            notes: notes || undefined,
            consultation_type: form.consultationType,
            patient_name: form.patientName.trim(),
          },
        });
        resetForm();
        onBooked(localId, localRecord);
      };

      if (isBrowserOffline()) {
        if (!patientId) {
          throw new Error(
            t(
              'bookAppointment.errors.offlinePatientRequired',
              'Select an existing patient from this device cache to book while offline.'
            )
          );
        }
        await bookOffline(Number(patientId));
        return;
      }

      if (!patientId) {
        const patientsRes = await listPatientsApi({ page: 1, size: 100 });
        const rawPData = patientsRes?.data ?? patientsRes;
        const fetchedItems = Array.isArray(rawPData?.items)
          ? rawPData.items
          : Array.isArray(rawPData)
          ? rawPData
          : [];
        const existing = fetchedItems.find(
          (p: any) => String(p.phone || '').replace(/\D/g, '').slice(-10) === form.mobile
        );

        if (existing) {
          patientId = existing.id ?? existing.patient_id;
        } else {
          const { first_name, last_name } = splitPatientName(form.patientName);
          const genderMap: Record<Gender, string> = {
            Male: 'male',
            Female: 'female',
            Other: 'other',
          };
          const createRes = await createPatientApi({
            first_name,
            last_name,
            gender: genderMap[form.gender],
            dob: deriveDobFromAge(form.age as number),
            phone: form.mobile,
            status: 'active',
            diagnosis: form.symptoms.trim() || '',
          });
          if (!createRes?.data?.id) {
            throw new Error(createRes?.message || t('bookAppointment.errors.createPatientFailed'));
          }
          patientId = createRes.data.id;
        }
      }

      const createApptRes = await createAppointmentApi({
        patient_id: patientId,
        doctor_id: parseInt(form.doctorId, 10),
        department_id: parseInt(form.departmentId, 10),
        appointment_date: form.date,
        appointment_time: appointmentTime,
        appointment_type: form.type,
        booking_source: 'staff',
        symptoms: form.symptoms.trim(),
        notes: notes || undefined,
        consultation_type: form.consultationType,
        patient_name: form.patientName.trim(),
        age: form.age === '' ? undefined : form.age,
        patient_mobile_number: form.mobile,
      } as any);

      if (!createApptRes?.success) {
        throw new Error(createApptRes?.message || t('bookAppointment.errors.bookFailed'));
      }

      const appointmentId = createApptRes?.data?.id;
      if (appointmentId && notes && !createApptRes?.data?.notes) {
        await updateAppointmentApi(appointmentId, {
          appointment_date: form.date,
          appointment_time: appointmentTime,
          notes,
        });
      }

      // Do NOT call generate-token on book.
      // Token is created later from Check-In / Token Queue when the patient arrives.

      const newId = appointmentId ? String(appointmentId) : undefined;
      clearApiCache('/appointments');
      clearQueueLookupCache();
      resetForm();
      onBooked(newId, createApptRes.data);
    } catch (err: unknown) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        const fallbackPatientId = selectedPatientId;
        if (fallbackPatientId) {
          try {
            const doctorName = selectedDoctor
              ? `Dr. ${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()
              : '';
            if (
              isAppointmentSlotTaken(appointmentsListRef.current, {
                doctorId: form.doctorId,
                date: form.date,
                slot: form.slot,
                doctorName,
              })
            ) {
              onError(t('bookAppointment.errors.slotBooked'));
              return;
            }
            const appointmentTime = convertTimeTo24h(form.slot);
            const notes = buildNotes();
            const localId = createTempAppointmentId();
            await saveOfflineAppointments([
              {
                id: localId,
                patientId: String(fallbackPatientId),
                doctorId: form.doctorId,
                patientName: form.patientName.trim(),
                doctorName: doctorName || 'Doctor',
                specialty: '',
                date: form.date,
                time: form.slot,
                status: 'Scheduled',
                type: (form.type as Appointment['type']) || 'Consultation',
                room: '',
                notes: notes || '',
                symptoms: form.symptoms.trim(),
              },
            ]);
            await enqueueOfflineMutation({
              entity: 'appointments',
              action: 'create',
              apiKind: 'create',
              localId,
              payload: {
                patient_id: Number(fallbackPatientId),
                doctor_id: parseInt(form.doctorId, 10),
                department_id: parseInt(form.departmentId, 10),
                appointment_date: form.date,
                appointment_time: appointmentTime,
                appointment_type: form.type,
                notes: notes || undefined,
              },
            });
            resetForm();
            onBooked(localId, { id: localId, patient_id: fallbackPatientId, appointment_date: form.date });
            return;
          } catch {
            onError(mapBookingError(err, t));
            return;
          }
        }
      }
      onError(mapBookingError(err, t));
    } finally {
      setIsBooking(false);
    }
  };

  const setField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (submitAttempted || touchedFields[key as string]) {
      setFormErrors(validate(next));
    }
  };

  const selectSlot = (slot: string) => {
    const next = { ...form, slot };
    setForm(next);
    setTouchedFields((prev) => ({ ...prev, slot: true }));
    setFormErrors(validate(next));
  };

  const disabled = isBooking;

  return (
    <Sheet open={open} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col">
        <SheetHeader>
          <SheetTitle>{t('bookAppointment.title')}</SheetTitle>
          <SheetCloseButton />
        </SheetHeader>
        <SheetBody className="flex flex-col gap-0">

          <form onSubmit={handleSubmit} className="space-y-5 text-left">
            {/* Patient Information */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                {t('bookAppointment.sections.patientInfo')}
              </span>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">
                    {t('bookAppointment.labels.patientName')} <span className="text-red-500">{t('common.required')}</span>
                  </label>
                  {selectedPatientId && (
                    <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {t('bookAppointment.registeredPatient')}
                    </span>
                  )}
                </div>
                <div ref={patientSearchRef} className="relative">
                  <div className="relative">
                    <Search size={12} className="absolute left-3 top-3 text-neutral-400" />
                    <input
                      type="text"
                      value={patientSearch}
                      disabled={disabled}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPatientSearch(val);
                        const sanitized = val.replace(/[^A-Za-z ]/g, '').replace(/^\s+/, '');
                        setField('patientName', sanitized);
                        setSelectedPatientId(null);
                        setShowPatientDropdown(true);
                      }}
                      onFocus={() => {
                        setShowPatientDropdown(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          if (!showPatientDropdown) {
                            setShowPatientDropdown(true);
                            setHighlightedPatientIndex(0);
                          } else if (filteredPatients.length > 0) {
                            setHighlightedPatientIndex((prev) =>
                              prev < filteredPatients.length - 1 ? prev + 1 : 0
                            );
                          }
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          if (showPatientDropdown && filteredPatients.length > 0) {
                            setHighlightedPatientIndex((prev) =>
                              prev > 0 ? prev - 1 : filteredPatients.length - 1
                            );
                          }
                        } else if (e.key === 'Enter') {
                          if (filteredPatients.length > 0 && showPatientDropdown) {
                            e.preventDefault();
                            const targetIdx =
                              highlightedPatientIndex >= 0 && highlightedPatientIndex < filteredPatients.length
                                ? highlightedPatientIndex
                                : 0;
                            const pToSelect = filteredPatients[targetIdx];
                            if (pToSelect) {
                              selectPatient(pToSelect);
                            }
                          }
                        } else if (e.key === 'Escape') {
                          setShowPatientDropdown(false);
                        }
                      }}
                      onBlur={() => handleFieldBlur('patientName')}
                      placeholder={t('bookAppointment.placeholders.patientSearch')}
                      className={`w-full pl-8 pr-3 py-2 border rounded-xl text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50 ${fieldBorder('patientName')}`}
                    />
                  </div>

                  {showPatientDropdown && (
                    <div
                      ref={patientDropdownListRef}
                      className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg max-h-52 overflow-y-auto"
                    >
                      {loadingPatients ? (
                        <div className="p-3 text-xs text-neutral-500 flex items-center gap-2">
                          <Loader2 size={14} className="animate-spin text-indigo-500" />
                          {t('bookAppointment.loadingPatients')}
                        </div>
                      ) : (
                        <>
                          {filteredPatients.length > 0 ? (
                            filteredPatients.map((p, index) => {
                              const isHighlighted = index === highlightedPatientIndex;
                              const isSelected = selectedPatientId === p.id;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  disabled={disabled}
                                  onMouseEnter={() => setHighlightedPatientIndex(index)}
                                  onClick={() => selectPatient(p)}
                                  className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors flex items-center justify-between ${isHighlighted || isSelected
                                    ? 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 font-semibold'
                                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-indigo-400'
                                    }`}
                                >
                                  <span>{formatPatientLabel(p, t)}</span>
                                  {p.gender && (
                                    <span className="text-[10px] text-neutral-400 capitalize">
                                      {p.gender}
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          ) : (
                            <div className="p-3 text-xs text-neutral-500 text-center">
                              {t('bookAppointment.noMatchingPatient')}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPatientId(null);
                              setShowPatientDropdown(false);
                            }}
                            className="w-full text-left px-3 py-2.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/10 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 border-t border-neutral-100 dark:border-white/10 flex items-center justify-center gap-1"
                          >
                            {t('bookAppointment.bookAsNewPatient')}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {shouldShowError('patientName') && formErrors.patientName && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.patientName}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">
                    {t('bookAppointment.labels.mobileNumber')} <span className="text-red-500">{t('common.required')}</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={form.mobile}
                    disabled={disabled}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (digits.length > 0 && !/^[6-9]/.test(digits[0])) return;
                      setField('mobile', digits);
                    }}
                    onBlur={() => handleFieldBlur('mobile')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 font-mono disabled:opacity-50 ${fieldBorder('mobile')}`}
                    placeholder={t('bookAppointment.placeholders.mobile')}
                  />
                  {shouldShowError('mobile') && formErrors.mobile && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.mobile}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('bookAppointment.labels.age')} <span className="text-red-500">{t('common.required')}</span></label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={form.age}
                    disabled={disabled}
                    onChange={(e) =>
                      setField('age', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    onBlur={() => handleFieldBlur('age')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50 ${fieldBorder('age')}`}
                    placeholder={t('bookAppointment.placeholders.age')}
                  />
                  {shouldShowError('age') && formErrors.age && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.age}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-400">{t('bookAppointment.labels.gender')} <span className="text-red-500">{t('common.required')}</span></label>
                <div className="flex gap-3">
                  {GENDERS.map((g) => (
                    <label
                      key={g}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${form.gender === g
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400'
                        : 'border-neutral-200 bg-neutral-50 dark:bg-[#0f172a] text-neutral-600 dark:text-neutral-300 dark:border-white/10 hover:border-indigo-300'
                        } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <input
                        type="radio"
                        name="gender"
                        value={g}
                        checked={form.gender === g}
                        disabled={disabled}
                        onChange={() => {
                          markTouched('gender');
                          setField('gender', g);
                        }}
                        className="sr-only"
                      />
                      {t(`bookAppointment.gender.${genderKey(g)}`)}
                    </label>
                  ))}
                </div>
                {shouldShowError('gender') && formErrors.gender && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.gender}</p>
                )}
              </div>
            </div>

            {/* Medical Information */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                {t('bookAppointment.sections.medicalInfo')}
              </span>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-400">
                  {t('bookAppointment.labels.symptoms')} <span className="text-red-500">{t('common.required')}</span>
                </label>
                <textarea
                  rows={3}
                  value={form.symptoms}
                  disabled={disabled}
                  onChange={(e) => setField('symptoms', e.target.value)}
                  onBlur={() => handleFieldBlur('symptoms')}
                  placeholder={t('bookAppointment.placeholders.symptoms')}
                  className={`w-full border rounded-xl p-3 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 resize-none disabled:opacity-50 ${fieldBorder('symptoms')}`}
                />
                {shouldShowError('symptoms') && formErrors.symptoms && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.symptoms}</p>
                )}
              </div>
            </div>

            {/* Doctor Selection */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                {t('bookAppointment.sections.doctorSelection')}
              </span>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-400">
                  {t('bookAppointment.labels.department')} <span className="text-red-500">{t('common.required')}</span>
                </label>
                {isDoctorRole ? (
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={
                      departments.find((d) => String(d.department_id) === form.departmentId)
                        ?.department_name ||
                      selectedDoctor?.department ||
                      '—'
                    }
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-500 dark:border-white/10 cursor-not-allowed"
                  />
                ) : (
                  <select
                    value={form.departmentId}
                    disabled={disabled}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    onBlur={() => handleFieldBlur('department')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50 ${fieldBorder('department')}`}
                  >
                    <option value="">{t('bookAppointment.selectDepartment')}</option>
                    {departments.map((d) => (
                      <option key={d.department_id} value={String(d.department_id)}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                )}
                {shouldShowError('department') && formErrors.department && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.department}</p>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">{t('bookAppointment.labels.doctor')} <span className="text-red-500">{t('common.required')}</span></label>
                  {form.departmentId && !loadingDepartmentDoctors && activeDoctors.length > 0 && (
                    <span className="text-[9px] font-medium text-neutral-400 whitespace-nowrap">
                      {activeDoctors.length === 1
                        ? t('bookAppointment.doctorsAvailable', { count: activeDoctors.length })
                        : t('bookAppointment.doctorsAvailablePlural', { count: activeDoctors.length })}
                    </span>
                  )}
                </div>
                {isDoctorRole ? (
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={selectedDoctor ? formatDoctorLabel(selectedDoctor, t) : currentUser?.name || ''}
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-500 dark:border-white/10 cursor-not-allowed"
                  />
                ) : !form.departmentId ? (
                  <p className="text-[10px] text-neutral-400 italic py-2">
                    {t('bookAppointment.selectDepartmentForDoctors')}
                  </p>
                ) : loadingDepartmentDoctors ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    {t('bookAppointment.loadingDoctors')}
                  </div>
                ) : activeDoctors.length === 0 ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-medium">
                    {t('bookAppointment.noDoctorsInDepartment')}
                  </div>
                ) : (
                  <select
                    value={form.doctorId}
                    disabled={disabled}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    onBlur={() => handleFieldBlur('doctor')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50 ${fieldBorder('doctor')}`}
                  >
                    <option value="">{t('bookAppointment.selectDoctor')}</option>
                    {activeDoctors.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        {formatDoctorLabel(d, t)}
                      </option>
                    ))}
                  </select>
                )}
                {shouldShowError('doctor') && formErrors.doctor && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.doctor}</p>
                )}
              </div>
            </div>

            {/* Appointment Date & Time Slot */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                {t('bookAppointment.sections.scheduling')}
              </span>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-400">
                  {t('bookAppointment.labels.appointmentDate')} <span className="text-red-500">{t('common.required')}</span>
                </label>
                <input
                  type="date"
                  min={todayStr}
                  max="9999-12-31"
                  value={form.date}
                  disabled={disabled}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (val) {
                      const parts = val.split('-');
                      if (parts.length === 3 && parts[0].length > 4) {
                        val = `${parts[0].slice(0, 4)}-${parts[1]}-${parts[2]}`;
                      }
                    }
                    handleDateChange(val);
                  }}
                  onBlur={() => handleFieldBlur('date')}
                  className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50 ${fieldBorder('date')}`}
                />
                {shouldShowError('date') && formErrors.date && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.date}</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[9px] uppercase font-bold text-neutral-400">
                  {t('bookAppointment.labels.timeSlot')} <span className="text-red-500">{t('common.required')}</span>
                </label>

                {!form.doctorId || !form.date ? (
                  <p className="text-[10px] text-neutral-400 italic">
                    {t('bookAppointment.selectDoctorDateForSlots')}
                  </p>
                ) : loadingSlots ? (
                  <div className="flex items-center gap-2 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                    <span className="text-xs text-neutral-500">{t('bookAppointment.loadingSlots')}</span>
                  </div>
                ) : slotStatus === 'available' ? (
                  <div className="space-y-2">
                    {usingProvisionalSlots && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 rounded-xl px-3 py-2">
                        {t(
                          'bookAppointment.slotStatus.provisional',
                          'Showing standard 9:00 AM–5:00 PM hours. This doctor’s saved schedule was not available offline.'
                        )}
                      </p>
                    )}
                  <div className="flex flex-wrap gap-2">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        disabled={disabled}
                        onClick={() => selectSlot(slot)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold font-mono transition-all disabled:opacity-50 ${form.slot === slot
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400 ring-2 ring-indigo-500/20'
                          : 'border-neutral-200 bg-neutral-50 dark:bg-[#0f172a] text-neutral-700 dark:text-neutral-300 dark:border-white/10 hover:dark:border-indigo-500/50 hover:border-indigo-300'
                          }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                  </div>
                ) : slotStatus !== 'idle' ? (
                  <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                    {slotMessages[slotStatus]}
                  </p>
                ) : null}

                {shouldShowError('slot') && formErrors.slot && (
                  <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.slot}</p>
                )}
              </div>
            </div>

            {/* Optional Fields */}
            <div className="space-y-3">
              <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider block">
                {t('bookAppointment.sections.optional')}
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">
                    {t('bookAppointment.labels.appointmentType')}
                  </label>
                  <select
                    value={form.type}
                    disabled={disabled}
                    onChange={(e) =>
                      setField('type', e.target.value as Appointment['type'])
                    }
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50"
                  >
                    <option value="OPD">{t('bookAppointment.appointmentType.opd')}</option>
                    <option value="IPD">{t('bookAppointment.appointmentType.ipd')}</option>
                    <option value="EMERGENCY">{t('bookAppointment.appointmentType.emergency')}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400">
                    {t('bookAppointment.labels.consultationType')}
                  </label>
                  <select
                    value={form.consultationType}
                    disabled={disabled}
                    onChange={(e) =>
                      setField('consultationType', e.target.value as ConsultationType)
                    }
                    className="w-full border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 disabled:opacity-50"
                  >
                    {CONSULTATION_TYPES.map((option) => (
                      <option key={option} value={option}>
                        {t(`bookAppointment.consultationType.${consultationTypeKey(option)}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-400">
                  {t('bookAppointment.labels.patientNotes')}
                </label>
                <textarea
                  rows={2}
                  value={form.patientNotes}
                  disabled={disabled}
                  onChange={(e) => setField('patientNotes', e.target.value)}
                  placeholder={t('bookAppointment.placeholders.patientNotes')}
                  className="w-full border border-neutral-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-neutral-50 dark:bg-[#0f172a] text-neutral-900 dark:text-white dark:border-white/10 resize-none disabled:opacity-50"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={isBooking}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
              >
                {isBooking ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    {t('bookAppointment.actions.booking')}
                  </>
                ) : (
                  t('bookAppointment.actions.book')
                )}
              </button>
              <button
                type="button"
                onClick={handleClose}
                disabled={disabled}
                className="px-4 py-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-500 dark:text-neutral-400 border border-neutral-200 dark:border-white/10 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {t('bookAppointment.actions.cancel')}
              </button>
            </div>
          </form>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
};
