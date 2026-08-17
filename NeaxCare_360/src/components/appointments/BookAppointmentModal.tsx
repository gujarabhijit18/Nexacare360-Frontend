import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  listPublicDoctorsApi,
  listPatientsApi,
  createPatientApi,
  createAppointmentApi,
  updateAppointmentApi,
  getDoctorScheduleApi,
  clearApiCache,
} from '@/api/api';
import { clearQueueLookupCache, generateToken } from '@/modules/reception/services/tokenService';

type SlotStatus = 'idle' | 'available' | 'no_slots' | 'on_leave' | 'fully_booked' | 'not_available';
type ConsultationType = 'In-Person' | 'Video' | 'Phone';

const CONSULTATION_TYPES: ConsultationType[] = ['In-Person', 'Video', 'Phone'];
type Gender = 'Male' | 'Female' | 'Other';

interface BookAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: User | null;
  loggedInDoctorId: string | null;
  dbDoctors: any[];
  departments?: Array<{ department_id: number; department_name: string }>;
  appointmentsList: Appointment[];
  onBooked: (appointmentId?: string) => void;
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

function doctorMatchesDepartment(
  doctor: any,
  departmentId: string,
  departments: Array<{ department_id: number; department_name: string }>
): boolean {
  if (!departmentId) return true;
  const deptId = String(departmentId);
  if (doctor?.department_id != null && String(doctor.department_id) === deptId) {
    return true;
  }
  const dept = departments.find((d) => String(d.department_id) === deptId);
  if (!dept) return false;
  const doctorDeptName = String(doctor?.department || doctor?.department_name || '')
    .trim()
    .toLowerCase();
  return Boolean(doctorDeptName) && doctorDeptName === dept.department_name.trim().toLowerCase();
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

function mapBookingError(err: unknown): string {
  const msg = String(
    (err as { message?: string })?.message ||
      (err as { detail?: string })?.detail ||
      ''
  ).toLowerCase();

  if (msg.includes('already booked') || msg.includes('duplicate'))
    return 'This time slot has already been booked. Please select another slot.';
  if (msg.includes('not available') || msg.includes('unavailable'))
    return 'The selected doctor is not available.';
  if (msg.includes('invalid date'))
    return 'Please select a valid appointment date.';
  if ((err as Error)?.name === 'TypeError' || !navigator.onLine)
    return 'Unable to book appointment. Please try again.';
  return 'Something went wrong. Please try again later.';
}

function formatDoctorLabel(d: any): string {
  const name = `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim();
  return d.specialization ? `${name} (${d.specialization})` : name;
}

function formatPatientLabel(p: any): string {
  const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Unnamed Patient';
  return p.phone ? `${name} (${p.phone})` : name;
}

function deriveAgeFromDob(dob?: string): number | '' {
  if (!dob) return '';
  const birthYear = new Date(dob).getFullYear();
  if (isNaN(birthYear)) return '';
  const age = new Date().getFullYear() - birthYear;
  return age >= 0 && age <= 120 ? age : '';
}

function getMobileError(mobile: string): string | undefined {
  if (!mobile.trim()) return 'Mobile number is required.';
  if (!/^\d{10}$/.test(mobile)) return 'Mobile number must be exactly 10 digits.';
  if (!/^[6-9]/.test(mobile)) return 'Number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getPatientNameError(name: string): string | undefined {
  if (!name.trim()) return 'Patient name is required.';
  if (name.startsWith(' ')) return 'Patient name cannot start with space.';
  if (!/^[A-Za-z ]+$/.test(name)) return 'Patient name can contain alphabets only.';
  return undefined;
}

const SLOT_MESSAGES: Record<Exclude<SlotStatus, 'idle' | 'available'>, string> = {
  no_slots:
    'No appointment slots are available for the selected doctor on this date. Please choose another date or another doctor.',
  on_leave: 'Selected doctor is unavailable on this date because of leave.',
  fully_booked: 'All appointment slots for this date have already been booked.',
  not_available: 'The selected doctor is not available on this date. Please choose another date or doctor.',
};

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
  values: FormValues,
  todayStr: string,
  slotStatus: SlotStatus,
  loadingSlots: boolean
): Record<string, string> {
  const errors: Record<string, string> = {};

  const patientNameErr = getPatientNameError(values.patientName);
  if (patientNameErr) errors.patientName = patientNameErr;

  const mobileErr = getMobileError(values.mobile);
  if (mobileErr) errors.mobile = mobileErr;

  if (!values.gender) errors.gender = 'Gender is required.';
  if (values.age === '' || values.age < 0 || values.age > 120)
    errors.age = 'Age must be between 0 and 120.';
  if (values.symptoms.trim().length < 5)
    errors.symptoms = 'Symptoms must be at least 5 characters.';
  if (!values.departmentId) errors.department = 'Department is required.';
  if (!values.doctorId) errors.doctor = 'Doctor is required.';
  if (!values.date) errors.date = 'Appointment date is required.';
  else if (values.date < todayStr) errors.date = 'Please select a valid appointment date.';

  if (values.doctorId && values.date) {
    if (loadingSlots) errors.slot = 'Loading slots...';
    else if (slotStatus !== 'available') errors.slot = 'No valid time slot available.';
    else if (!values.slot) errors.slot = 'Time slot is required.';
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
  const isDoctorRole = currentUser?.role === 'doctor';

  const [form, setForm] = useState(initialForm);
  const [doctorSearch, setDoctorSearch] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});

  const [showDoctorDropdown, setShowDoctorDropdown] = useState(false);
  const [highlightedDoctorIndex, setHighlightedDoctorIndex] = useState<number>(0);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotStatus, setSlotStatus] = useState<SlotStatus>('idle');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [dateDoctorsMap, setDateDoctorsMap] = useState<Record<string, any>>({});
  const [loadingDateDoctors, setLoadingDateDoctors] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const appointmentsListRef = useRef(appointmentsList);
  const doctorSearchRef = useRef<HTMLDivElement>(null);
  const dropdownListRef = useRef<HTMLDivElement>(null);

  // Patient Selection Dropdown States
  const [dbPatients, setDbPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientSearch, setPatientSearch] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [highlightedPatientIndex, setHighlightedPatientIndex] = useState<number>(0);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const patientSearchRef = useRef<HTMLDivElement>(null);
  const patientDropdownListRef = useRef<HTMLDivElement>(null);

  // Fetch patient list when modal opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    async function loadPatients() {
      setLoadingPatients(true);
      try {
        const res = await listPatientsApi({ page: 1, size: 1000 });
        if (res?.data?.items && active) {
          setDbPatients(res.data.items);
        }
      } catch (err) {
        console.error('Failed to load patient list:', err);
      } finally {
        if (active) setLoadingPatients(false);
      }
    }
    loadPatients();
    return () => {
      active = false;
    };
  }, [open]);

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

  // Lock background scroll while modal is open
  useEffect(() => {
    if (!open) return;

    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    const prevPosition = document.body.style.position;
    const prevTop = document.body.style.top;
    const prevWidth = document.body.style.width;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.position = prevPosition;
      document.body.style.top = prevTop;
      document.body.style.width = prevWidth;
      document.body.style.paddingRight = prevPaddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (doctorSearchRef.current && !doctorSearchRef.current.contains(e.target as Node)) {
        setShowDoctorDropdown(false);
      }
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
      const name = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase();
      const phone = String(p.phone || '').toLowerCase();
      return name.includes(q) || phone.includes(q);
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

  // Fetch date-specific doctor availability when appointment date changes
  useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchDateDoctors() {
      if (!form.date) {
        setDateDoctorsMap({});
        return;
      }
      setLoadingDateDoctors(true);
      try {
        const params: Record<string, string | number> = { date: form.date };
        if (form.departmentId) {
          params.department_id = Number(form.departmentId);
        }
        const res = await listPublicDoctorsApi(params);
        if (res?.data && Array.isArray(res.data) && active) {
          const map: Record<string, any> = {};
          res.data.forEach((doc: any) => {
            map[String(doc.id)] = doc;
          });
          setDateDoctorsMap(map);
        }
      } catch {
        // Ignore
      } finally {
        if (active) setLoadingDateDoctors(false);
      }
    }

    fetchDateDoctors();
    return () => {
      active = false;
    };
  }, [form.date, form.departmentId, open]);

  const activeDoctors = useMemo(() => {
    return dbDoctors.filter((d) => {
      if (d.is_deleted || d.availability_status === 'on_leave') return false;

      if (form.departmentId && !doctorMatchesDepartment(d, form.departmentId, departments)) {
        return false;
      }

      // If a date is selected, filter out doctors with no available slots or on leave on that date
      if (form.date) {
        const dateDoc = dateDoctorsMap[String(d.id)];
        if (dateDoc) {
          if (dateDoc.availability_status === 'on_leave') return false;
          if (Array.isArray(dateDoc.availability_slots) && dateDoc.availability_slots.length === 0) return false;

          const doctorName = `Dr. ${d.first_name || ''} ${d.last_name || ''}`.trim();
          const freeSlots = (dateDoc.availability_slots || []).filter((rawSlot: string) => {
            const slot12h = convert24hTo12h(String(rawSlot).trim());
            if (!slot12h) return false;
            const isBooked = appointmentsListRef.current.some((appt) => {
              const sameDoctor =
                String(appt.doctorId) === String(d.id) ||
                (doctorName && appt.doctorName.toLowerCase().includes(doctorName.toLowerCase().replace('dr.', '').trim()));
              return (
                sameDoctor &&
                appt.date === form.date &&
                normalizeTime(appt.time) === normalizeTime(slot12h) &&
                appt.status !== 'Cancelled'
              );
            });
            return !isBooked;
          });

          if (freeSlots.length === 0) return false;
        }
      }

      return true;
    });
  }, [dbDoctors, form.date, form.departmentId, dateDoctorsMap, departments]);

  // If selected doctor is no longer in activeDoctors (e.g. date/department changed), reset selection
  useEffect(() => {
    if (form.doctorId && !loadingDateDoctors) {
      const isStillAvailable = activeDoctors.some((d) => String(d.id) === String(form.doctorId));
      if (!isStillAvailable) {
        setForm((prev) => ({ ...prev, doctorId: '', slot: '' }));
        setDoctorSearch('');
        setSlotStatus('idle');
        setAvailableSlots([]);
      }
    }
  }, [form.date, form.departmentId, form.doctorId, activeDoctors, loadingDateDoctors]);

  const filteredDoctors = useMemo(() => {
    if (!form.departmentId) return [];
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return activeDoctors;
    return activeDoctors.filter((d) => {
      const label = formatDoctorLabel(d).toLowerCase();
      return label.includes(q);
    });
  }, [activeDoctors, doctorSearch, form.departmentId]);

  const selectedDoctor = useMemo(
    () => dbDoctors.find((d) => String(d.id) === form.doctorId),
    [dbDoctors, form.doctorId]
  );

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
        : 'border-slate-200 focus:border-indigo-500',
    [shouldShowError, formErrors]
  );

  const resetForm = useCallback(() => {
    setForm(initialForm());
    setDoctorSearch('');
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
      runValidation(values, todayStr, slotStatus, loadingSlots),
    [form, slotStatus, todayStr, loadingSlots]
  );

  useEffect(() => {
    if (!submitAttempted && !touchedFields.slot) return;
    setFormErrors(validate());
  }, [slotStatus, loadingSlots, submitAttempted, touchedFields.slot, validate]);

  const fetchSlots = useCallback(async () => {
    if (!form.doctorId || !form.date) {
      setSlotStatus('idle');
      setAvailableSlots([]);
      return;
    }

    const doctor = dbDoctors.find((d) => String(d.id) === form.doctorId);
    if (doctor?.availability_status === 'on_leave') {
      setSlotStatus('on_leave');
      setAvailableSlots([]);
      return;
    }

    setLoadingSlots(true);
    setSlotStatus('idle');
    setAvailableSlots([]);

    try {
      const res = await getDoctorScheduleApi(form.doctorId);
      const slots = Array.isArray(res?.data) ? res.data : [];
      
      const dateObj = new Date(form.date);
      // JS getDay(): 0=Sun, 1=Mon, ..., 6=Sat
      // API expects: 1=Mon, ..., 7=Sun
      const dayOfWeek = dateObj.getDay() === 0 ? 7 : dateObj.getDay();
      
      const daySlots = slots.filter((s: any) => s.day_of_week === dayOfWeek);

      let rawSlots: string[] = [];
      const seen = new Set<string>();
      
      for (const slot of daySlots) {
        if (!slot.start_time || !slot.end_time) continue;
        const startParts = slot.start_time.split(':');
        const endParts = slot.end_time.split(':');
        const duration = slot.slot_duration_minutes || 30;
        
        let currentMin = parseInt(startParts[0], 10) * 60 + parseInt(startParts[1], 10);
        const endMin = parseInt(endParts[0], 10) * 60 + parseInt(endParts[1], 10);
        
        while (currentMin < endMin) {
          const h = Math.floor(currentMin / 60);
          const m = currentMin % 60;
          const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
          const display = convert24hTo12h(timeStr);
          if (display) {
            const key = normalizeTime(display);
            if (key && !seen.has(key)) {
              seen.add(key);
              rawSlots.push(display);
            }
          }
          currentMin += duration;
        }
      }
      rawSlots.sort((a, b) => normalizeTime(a).localeCompare(normalizeTime(b)));

      if (rawSlots.length === 0) {
        setSlotStatus('no_slots');
        setAvailableSlots([]);
        return;
      }

      const doctorName = selectedDoctor
        ? `Dr. ${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()
        : '';

      const freeSlots = rawSlots.filter((slot) => {
        let storedTokens: any[] = [];
        try {
          const raw = localStorage.getItem('reception_queue_tokens_v8');
          if (raw) storedTokens = JSON.parse(raw);
        } catch {}

        const isBooked = appointmentsListRef.current.some((appt) => {
          const sameDoctor =
            String(appt.doctorId) === form.doctorId ||
            (doctorName && appt.doctorName.toLowerCase().includes(doctorName.toLowerCase().replace('dr.', '').trim()));
          return (
            sameDoctor &&
            appt.date === form.date &&
            normalizeTime(appt.time) === normalizeTime(slot) &&
            appt.status !== 'Cancelled'
          );
        });

        const isBookedInTokens = storedTokens.some((t: any) => {
          if (t.status === 'Cancelled' || t.status === 'Completed') return false;
          const sameDoc = (t.doctorName || '').toLowerCase().includes(doctorName.toLowerCase().replace('dr.', '').trim());
          const sameTime = normalizeTime(t.appointmentTime) === normalizeTime(slot);
          const sameDate = !t.appointmentDate || t.appointmentDate === form.date;
          return sameDoc && sameTime && sameDate;
        });

        return !isBooked && !isBookedInTokens;
      });

      const isToday = form.date === todayStr;
      const now = new Date();
      const currentHH = String(now.getHours()).padStart(2, '0');
      const currentMM = String(now.getMinutes()).padStart(2, '0');
      const currentTime24h = `${currentHH}:${currentMM}`;
      const filteredSlots = isToday
        ? freeSlots.filter((slot) => normalizeTime(slot) > currentTime24h)
        : freeSlots;

      if (filteredSlots.length === 0) {
        setSlotStatus(isToday ? 'no_slots' : 'fully_booked');
        setAvailableSlots([]);
      } else {
        setSlotStatus('available');
        setAvailableSlots(filteredSlots);
      }
    } catch {
      setSlotStatus('no_slots');
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [form.doctorId, form.date, dbDoctors, selectedDoctor]);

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
    if (submitAttempted || touchedFields.doctor) {
      setFormErrors(validate(next));
    }
  };

  const handleDepartmentChange = (departmentId: string) => {
    const next = { ...form, departmentId, doctorId: '', slot: '' };
    setForm(next);
    setDoctorSearch('');
    setShowDoctorDropdown(false);
    setSlotStatus('idle');
    setAvailableSlots([]);
    if (submitAttempted || touchedFields.department || touchedFields.doctor) {
      setFormErrors(validate(next));
    }
  };

  const selectDoctor = useCallback(
    (d: any) => {
      handleDoctorChange(String(d.id));
      setDoctorSearch(formatDoctorLabel(d));
      setShowDoctorDropdown(false);
      setHighlightedDoctorIndex(0);
    },
    [handleDoctorChange]
  );

  useEffect(() => {
    setHighlightedDoctorIndex(0);
  }, [doctorSearch]);

  useEffect(() => {
    if (showDoctorDropdown && highlightedDoctorIndex >= 0 && dropdownListRef.current) {
      const container = dropdownListRef.current;
      const item = container.children[highlightedDoctorIndex] as HTMLElement;
      if (item) {
        const itemTop = item.offsetTop;
        const itemBottom = itemTop + item.offsetHeight;
        const containerTop = container.scrollTop;
        const containerBottom = containerTop + container.clientHeight;

        if (itemTop < containerTop) {
          container.scrollTop = itemTop;
        } else if (itemBottom > containerBottom) {
          container.scrollTop = itemBottom - container.clientHeight;
        }
      }
    }
  }, [highlightedDoctorIndex, showDoctorDropdown]);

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
      let patientId: number | null = null;
      const patientsRes = await listPatientsApi({ page: 1, size: 1000 });
      const patients = patientsRes?.data?.items || [];
      const existing = patients.find(
        (p: any) => String(p.phone).replace(/\D/g, '').slice(-10) === form.mobile
      );

      if (existing) {
        patientId = existing.id;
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
          throw new Error(createRes?.message || 'Failed to create patient.');
        }
        patientId = createRes.data.id;
      }

      const appointmentTime = convertTimeTo24h(form.slot);
      const notes = buildNotes();
      const createApptRes = await createAppointmentApi({
        patient_id: patientId,
        doctor_id: parseInt(form.doctorId, 10),
        department_id: parseInt(form.departmentId, 10),
        appointment_date: form.date,
        appointment_time: appointmentTime,
        appointment_type: form.type,
        symptoms: form.symptoms.trim(),
        notes: notes || undefined,
        consultation_type: form.consultationType,
      } as any);

      if (!createApptRes?.success) {
        throw new Error(createApptRes?.message || 'Failed to book appointment.');
      }

      const appointmentId = createApptRes?.data?.id;
      if (appointmentId && notes && !createApptRes?.data?.notes) {
        await updateAppointmentApi(appointmentId, {
          appointment_date: form.date,
          appointment_time: appointmentTime,
          notes,
        });
      }

      if (appointmentId) {
        try {
          const deptObj: any = departments.find((d: any) => String(d.id || d.department_id) === String(form.departmentId));
          await generateToken(
            String(appointmentId),
            form.patientName,
            selectedDoctor ? formatDoctorLabel(selectedDoctor) : undefined,
            deptObj?.name || deptObj?.department_name,
            form.slot
          );
        } catch (tokenErr) {
          console.warn('Auto token generation error:', tokenErr);
        }
      }

      const newId = appointmentId ? String(appointmentId) : undefined;
      clearApiCache('/appointments');
      clearQueueLookupCache();
      resetForm();
      onBooked(newId);
    } catch (err: unknown) {
      onError(mapBookingError(err));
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
          <SheetTitle>Book Appointment</SheetTitle>
          <SheetCloseButton />
        </SheetHeader>
        <SheetBody className="flex flex-col gap-0">

            <form onSubmit={handleSubmit} className="space-y-5 text-left">
              {/* Patient Information */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                  Patient Information
                </span>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Patient Name <span className="text-red-500">*</span>
                    </label>
                    {selectedPatientId && (
                      <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        ✓ Registered Patient
                      </span>
                    )}
                  </div>
                  <div ref={patientSearchRef} className="relative">
                    <div className="relative">
                      <Search size={12} className="absolute left-3 top-3 text-slate-400" />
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
                        placeholder="Search registered patient or type new patient name..."
                        className={`w-full pl-8 pr-3 py-2 border rounded-xl text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('patientName')}`}
                      />
                    </div>

                    {showPatientDropdown && (
                      <div
                        ref={patientDropdownListRef}
                        className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto"
                      >
                        {loadingPatients ? (
                          <div className="p-3 text-xs text-slate-500 flex items-center gap-2">
                            <Loader2 size={14} className="animate-spin text-indigo-500" />
                            Loading registered patients...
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
                                    className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors flex items-center justify-between ${
                                      isHighlighted || isSelected
                                        ? 'bg-indigo-50 text-indigo-700 font-semibold'
                                        : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                                    }`}
                                  >
                                    <span>{formatPatientLabel(p)}</span>
                                    {p.gender && (
                                      <span className="text-[10px] text-slate-400 capitalize">
                                        {p.gender}
                                      </span>
                                    )}
                                  </button>
                                );
                              })
                            ) : (
                              <div className="p-3 text-xs text-slate-500 text-center">
                                No matching registered patient found.
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPatientId(null);
                                setShowPatientDropdown(false);
                              }}
                              className="w-full text-left px-3 py-2.5 text-xs font-bold text-indigo-600 bg-indigo-50/50 hover:bg-indigo-50 border-t border-slate-100 flex items-center justify-center gap-1"
                            >
                              + Book as New Patient (Register)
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
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Mobile Number <span className="text-red-500">*</span>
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
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 font-mono disabled:opacity-50 ${fieldBorder('mobile')}`}
                      placeholder="10-digit number"
                    />
                    {shouldShowError('mobile') && formErrors.mobile && (
                      <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.mobile}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Age <span className="text-red-500">*</span></label>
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
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('age')}`}
                      placeholder="0–120"
                    />
                    {shouldShowError('age') && formErrors.age && (
                      <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.age}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Gender <span className="text-red-500">*</span></label>
                  <div className="flex gap-3">
                    {(['Male', 'Female', 'Other'] as Gender[]).map((g) => (
                      <label
                        key={g}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          form.gender === g
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300'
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
                        {g}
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
                  Medical Information
                </span>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Symptoms <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={form.symptoms}
                    disabled={disabled}
                    onChange={(e) => setField('symptoms', e.target.value)}
                    onBlur={() => handleFieldBlur('symptoms')}
                    placeholder="Describe patient's symptoms..."
                    className={`w-full border rounded-xl p-3 text-xs focus:outline-none bg-slate-50 text-slate-900 resize-none disabled:opacity-50 ${fieldBorder('symptoms')}`}
                  />
                  {shouldShowError('symptoms') && formErrors.symptoms && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.symptoms}</p>
                  )}
                </div>
              </div>

              {/* Doctor Selection */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                  Doctor Selection
                </span>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Department <span className="text-red-500">*</span>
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
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-100 text-slate-600 cursor-not-allowed"
                    />
                  ) : (
                    <select
                      value={form.departmentId}
                      disabled={disabled}
                      onChange={(e) => handleDepartmentChange(e.target.value)}
                      onBlur={() => handleFieldBlur('department')}
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('department')}`}
                    >
                      <option value="">Select a department</option>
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
                  <label className="text-[9px] uppercase font-bold text-slate-400">Doctor <span className="text-red-500">*</span></label>
                  {isDoctorRole ? (
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={selectedDoctor ? formatDoctorLabel(selectedDoctor) : currentUser?.name || ''}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-100 text-slate-600 cursor-not-allowed"
                    />
                  ) : !form.departmentId ? (
                    <p className="text-[10px] text-slate-400 italic py-2">
                      Select a department to view doctors.
                    </p>
                  ) : activeDoctors.length === 0 ? (
                    <div className="py-2 text-xs">
                      {loadingDateDoctors ? (
                        <div className="flex items-center gap-2 text-slate-500">
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                          Checking available doctors...
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-medium">
                          No doctors available for this department{form.date ? ` on ${form.date}` : ''}. Please choose another department{form.date ? ' or date' : ''}.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div ref={doctorSearchRef} className="relative">
                      <div className="relative">
                        <Search
                          size={12}
                          className="absolute left-3 top-3 text-slate-400"
                        />
                        <input
                          type="text"
                          value={doctorSearch}
                          disabled={disabled}
                          onChange={(e) => {
                            setDoctorSearch(e.target.value);
                            if (e.target.value.trim()) {
                              setShowDoctorDropdown(true);
                            } else {
                              setShowDoctorDropdown(false);
                            }
                          }}
                          onFocus={() => {
                            if (doctorSearch.trim() && filteredDoctors.length > 0) {
                              setShowDoctorDropdown(true);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              if (!showDoctorDropdown) {
                                setShowDoctorDropdown(true);
                                setHighlightedDoctorIndex(0);
                              } else if (filteredDoctors.length > 0) {
                                setHighlightedDoctorIndex((prev) =>
                                  prev < filteredDoctors.length - 1 ? prev + 1 : 0
                                );
                              }
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              if (showDoctorDropdown && filteredDoctors.length > 0) {
                                setHighlightedDoctorIndex((prev) =>
                                  prev > 0 ? prev - 1 : filteredDoctors.length - 1
                                );
                              }
                            } else if (e.key === 'Enter') {
                              if (filteredDoctors.length > 0) {
                                e.preventDefault();
                                const targetIdx =
                                  highlightedDoctorIndex >= 0 && highlightedDoctorIndex < filteredDoctors.length
                                    ? highlightedDoctorIndex
                                    : 0;
                                const docToSelect = filteredDoctors[targetIdx];
                                if (docToSelect) {
                                  selectDoctor(docToSelect);
                                }
                              }
                            } else if (e.key === 'Escape') {
                              setShowDoctorDropdown(false);
                            }
                          }}
                          placeholder="Search doctors..."
                          className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50"
                        />
                      </div>
                      {showDoctorDropdown && filteredDoctors.length > 0 && (
                        <div
                          ref={dropdownListRef}
                          className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto"
                        >
                          {filteredDoctors.map((d, index) => {
                            const isHighlighted = index === highlightedDoctorIndex;
                            const isSelected = String(d.id) === form.doctorId;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                disabled={disabled}
                                onMouseEnter={() => setHighlightedDoctorIndex(index)}
                                onClick={() => selectDoctor(d)}
                                className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors ${
                                  isHighlighted || isSelected
                                    ? 'bg-indigo-50 text-indigo-700 font-semibold'
                                    : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                                }`}
                              >
                                {formatDoctorLabel(d)}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <select
                        value={form.doctorId}
                        disabled={disabled}
                        onChange={(e) => {
                          handleDoctorChange(e.target.value);
                          const doc = dbDoctors.find((d) => String(d.id) === e.target.value);
                          if (doc) setDoctorSearch(formatDoctorLabel(doc));
                        }}
                        onBlur={() => handleFieldBlur('doctor')}
                        className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('doctor')}`}
                      >
                        <option value="">Select a doctor</option>
                        {filteredDoctors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {formatDoctorLabel(d)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {shouldShowError('doctor') && formErrors.doctor && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.doctor}</p>
                  )}
                </div>
              </div>

              {/* Appointment Date & Time Slot */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                  Scheduling
                </span>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Appointment Date <span className="text-red-500">*</span>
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
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('date')}`}
                  />
                  {shouldShowError('date') && formErrors.date && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.date}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Time Slot <span className="text-red-500">*</span>
                  </label>

                  {!form.doctorId || !form.date ? (
                    <p className="text-[10px] text-slate-400 italic">
                      Select a doctor and date to view available slots.
                    </p>
                  ) : loadingSlots ? (
                    <div className="flex items-center gap-2 py-3">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      <span className="text-xs text-slate-500">Loading available slots...</span>
                    </div>
                  ) : slotStatus === 'available' ? (
                    <div className="flex flex-wrap gap-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          disabled={disabled}
                          onClick={() => selectSlot(slot)}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold font-mono transition-all disabled:opacity-50 ${
                            form.slot === slot
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  ) : slotStatus !== 'idle' ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      {SLOT_MESSAGES[slotStatus]}
                    </p>
                  ) : null}

                  {shouldShowError('slot') && formErrors.slot && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.slot}</p>
                  )}
                </div>
              </div>

              {/* Optional Fields */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider block">
                  Optional
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Appointment Type
                    </label>
                    <select
                      value={form.type}
                      disabled={disabled}
                      onChange={(e) =>
                        setField('type', e.target.value as Appointment['type'])
                      }
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50"
                    >
                      <option value="Consultation">Consultation</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Emergency">Emergency</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Consultation Type
                    </label>
                    <select
                      value={form.consultationType}
                      disabled={disabled}
                      onChange={(e) =>
                        setField('consultationType', e.target.value as ConsultationType)
                      }
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50"
                    >
                      {CONSULTATION_TYPES.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Patient Notes
                  </label>
                  <textarea
                    rows={2}
                    value={form.patientNotes}
                    disabled={disabled}
                    onChange={(e) => setField('patientNotes', e.target.value)}
                    placeholder="Additional notes (optional)"
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 resize-none disabled:opacity-50"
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
                      Booking Appointment...
                    </>
                  ) : (
                    'Book Appointment'
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={disabled}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>
  );
};
