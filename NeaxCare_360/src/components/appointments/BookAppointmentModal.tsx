import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, RefreshCw, Search } from 'lucide-react';
import type { User } from '@/data/users';
import type { Appointment } from '@/data/appointments';
import {
  listPublicDoctorsApi,
  listPatientsApi,
  createPatientApi,
  createAppointmentApi,
  updateAppointmentApi,
} from '@/api/api';

type SlotStatus = 'idle' | 'available' | 'no_slots' | 'on_leave' | 'fully_booked' | 'not_available';
type Gender = 'Male' | 'Female' | 'Other';

interface BookAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: User | null;
  loggedInDoctorId: string | null;
  dbDoctors: any[];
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
  if (hours < 0 || hours > 12) return '';
  if (modifier && modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
  if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;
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

function getMobileError(mobile: string): string | undefined {
  if (!mobile.trim()) return 'Mobile number is required.';
  if (!/^\d{10}$/.test(mobile)) return 'Mobile number must be exactly 10 digits.';
  if (!/^[6-9]/.test(mobile)) return 'Number must start with 6, 7, 8, or 9.';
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
  doctorId: '',
  date: '',
  slot: '',
  type: 'Consultation' as Appointment['type'],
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

  if (!values.patientName.trim()) errors.patientName = 'Patient name is required.';

  const mobileErr = getMobileError(values.mobile);
  if (mobileErr) errors.mobile = mobileErr;

  if (!values.gender) errors.gender = 'Gender is required.';
  if (values.age === '' || values.age < 0 || values.age > 120)
    errors.age = 'Age must be between 0 and 120.';
  if (values.symptoms.trim().length < 5)
    errors.symptoms = 'Symptoms must be at least 5 characters.';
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

  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotStatus, setSlotStatus] = useState<SlotStatus>('idle');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [isBooking, setIsBooking] = useState(false);
  const appointmentsListRef = useRef(appointmentsList);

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
      setForm((prev) => ({ ...prev, doctorId: loggedInDoctorId }));
    }
  }, [open, isDoctorRole, loggedInDoctorId]);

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

  const activeDoctors = useMemo(
    () =>
      dbDoctors.filter(
        (d) => d.availability_status === 'available' && !d.is_deleted
      ),
    [dbDoctors]
  );

  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return activeDoctors;
    return activeDoctors.filter((d) => {
      const label = formatDoctorLabel(d).toLowerCase();
      return label.includes(q);
    });
  }, [activeDoctors, doctorSearch]);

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
      const res = await listPublicDoctorsApi({ date: form.date });
      const doctors = Array.isArray(res?.data) ? res.data : [];
      const matched = doctors.find((d: any) => String(d.id) === form.doctorId);

      if (!matched) {
        setSlotStatus('not_available');
        setAvailableSlots([]);
        return;
      }

      let rawSlots: string[] = [];
      if (Array.isArray(matched.availability_slots)) {
        rawSlots = Array.from(
          new Set<string>(matched.availability_slots.map(convert24hTo12h))
        ).filter(Boolean);
      }

      if (rawSlots.length === 0) {
        setSlotStatus('no_slots');
        setAvailableSlots([]);
        return;
      }

      const doctorName = selectedDoctor
        ? `Dr. ${selectedDoctor.first_name || ''} ${selectedDoctor.last_name || ''}`.trim()
        : '';

      const freeSlots = rawSlots.filter((slot) => {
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
        return !isBooked;
      });

      if (freeSlots.length === 0) {
        setSlotStatus('fully_booked');
        setAvailableSlots([]);
      } else {
        setSlotStatus('available');
        setAvailableSlots(freeSlots);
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
    const next = { ...form, doctorId, date: '', slot: '' };
    setForm(next);
    setSlotStatus('idle');
    setAvailableSlots([]);
    if (submitAttempted || touchedFields.doctor) {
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
        });
        if (!createRes?.data?.id) {
          throw new Error(createRes?.message || 'Failed to create patient.');
        }
        patientId = createRes.data.id;
      }

      const appointmentTime = convertTimeTo24h(form.slot);
      const createApptRes = await createAppointmentApi({
        patient_id: patientId,
        doctor_id: parseInt(form.doctorId, 10),
        appointment_date: form.date,
        appointment_time: appointmentTime,
      });

      if (!createApptRes?.success) {
        throw new Error(createApptRes?.message || 'Failed to book appointment.');
      }

      const appointmentId = createApptRes?.data?.id;
      const notes = buildNotes();
      if (appointmentId && notes) {
        await updateAppointmentApi(appointmentId, {
          appointment_date: form.date,
          appointment_time: appointmentTime,
          notes,
        });
      }

      const newId = appointmentId ? String(appointmentId) : undefined;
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
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-slate-900/40 z-60 backdrop-blur-sm overscroll-none"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 m-auto w-[90%] sm:w-[520px] h-fit max-h-[90vh] overflow-y-auto overscroll-contain border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-70 shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="font-heading font-extrabold text-sm text-slate-900">
                  Book Appointment
                </h3>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Fill in the patient details to schedule a new appointment.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={disabled}
                className="p-1 rounded cursor-pointer hover:bg-slate-100 text-slate-400"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 text-left">
              {/* Patient Information */}
              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                  Patient Information
                </span>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    value={form.patientName}
                    disabled={disabled}
                    onChange={(e) => setField('patientName', e.target.value)}
                    onBlur={() => handleFieldBlur('patientName')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('patientName')}`}
                    placeholder="Enter patient full name"
                  />
                  {shouldShowError('patientName') && formErrors.patientName && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.patientName}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={form.mobile}
                      disabled={disabled}
                      onChange={(e) =>
                        setField('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                      onBlur={() => handleFieldBlur('mobile')}
                      className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 font-mono disabled:opacity-50 ${fieldBorder('mobile')}`}
                      placeholder="10-digit number"
                    />
                    {shouldShowError('mobile') && formErrors.mobile && (
                      <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.mobile}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Age *</label>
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
                  <label className="text-[9px] uppercase font-bold text-slate-400">Gender *</label>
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
                    Symptoms *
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
                  <label className="text-[9px] uppercase font-bold text-slate-400">Doctor *</label>
                  {isDoctorRole ? (
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={selectedDoctor ? formatDoctorLabel(selectedDoctor) : currentUser?.name || ''}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs bg-slate-100 text-slate-600 cursor-not-allowed"
                    />
                  ) : activeDoctors.length === 0 ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      Loading doctors...
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search
                          size={12}
                          className="absolute left-3 top-3 text-slate-400"
                        />
                        <input
                          type="text"
                          value={doctorSearch}
                          disabled={disabled}
                          onChange={(e) => setDoctorSearch(e.target.value)}
                          placeholder="Search doctors..."
                          className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50"
                        />
                      </div>
                      <select
                        value={form.doctorId}
                        disabled={disabled}
                        onChange={(e) => handleDoctorChange(e.target.value)}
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
                    </>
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
                    Appointment Date *
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={form.date}
                    disabled={disabled || !form.doctorId}
                    onChange={(e) => handleDateChange(e.target.value)}
                    onBlur={() => handleFieldBlur('date')}
                    className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none bg-slate-50 text-slate-900 disabled:opacity-50 ${fieldBorder('date')}`}
                  />
                  {shouldShowError('date') && formErrors.date && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{formErrors.date}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Time Slot *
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
                      Priority
                    </label>
                    <select
                      value={form.priority}
                      disabled={disabled}
                      onChange={(e) =>
                        setField('priority', e.target.value as 'Normal' | 'Urgent')
                      }
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent</option>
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
              <div className="flex gap-2 pt-2 border-t border-slate-100">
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
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
