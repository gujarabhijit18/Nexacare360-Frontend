import { useState, useMemo, useRef, useEffect } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  CalendarPlus,
  Search,
  Eye,
  RefreshCw,
  X,
  Download,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  XCircle,
  MapPin,
  Clock,
  Stethoscope,
} from 'lucide-react';
import type { Appointment, ConsultationType } from '../types';
import { usePatientPortal } from '../context/PatientPortalContext';
import {
  PatientPageHeader,
  EmptyState,
  SkeletonList,
  SuccessDialog,
  StatusBadge,
} from '../components';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { patientCard, patientInput, patientSelect } from '../styles';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const CONSULTATION_TYPES: ConsultationType[] = ['In-Person', 'Video', 'Follow-up'];

const FILTERS = [
  'All',
  'Upcoming',
  'Completed',
  'Cancelled',
  'Today',
  'This Month',
  'Last 3 Months',
  'Last 6 Months',
  'Custom Range',
];

const inputClass =
  'w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 disabled:opacity-50';
const labelClass = 'text-[9px] uppercase font-bold text-slate-400';
const sectionClass = 'text-[9px] uppercase font-bold text-indigo-500 tracking-wider block';

function toDateOnly(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function monthsAgo(months: number): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return startOfDay(d);
}

export function PatientAppointmentsPage() {
  const {
    patient,
    hospitals,
    departments,
    doctors,
    appointments,
    isLoading,
    bookAppointment,
    cancelAppointment,
    rescheduleAppointment,
    showToast,
  } = usePatientPortal();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [viewAppt, setViewAppt] = useState<Appointment | null>(null);
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [cancelAppt, setCancelAppt] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  // Book form state
  const [hospitalId, setHospitalId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [showDoctorDropdown, setShowDoctorDropdown] = useState(false);
  const [highlightedDoctorIndex, setHighlightedDoctorIndex] = useState(-1);
  const [appointmentType, setAppointmentType] = useState<ConsultationType>('In-Person');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [reason, setReason] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [bookedAppt, setBookedAppt] = useState<Appointment | null>(null);

  // History filter state
  const [filter, setFilter] = useState('All');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [filter, customFrom, customTo]);

  const doctorSearchRef = useRef<HTMLDivElement>(null);
  const todayStr = new Date().toISOString().split('T')[0];

  const filteredDepts = useMemo(
    () => departments.filter((d) => !hospitalId || d.hospitalId === hospitalId),
    [departments, hospitalId]
  );

  const doctorsForDept = useMemo(
    () =>
      doctors.filter(
        (d) =>
          (!hospitalId || d.hospitalId === hospitalId) &&
          (!departmentId || d.departmentId === departmentId)
      ),
    [doctors, hospitalId, departmentId]
  );

  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return doctorsForDept;
    return doctorsForDept.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q)
    );
  }, [doctorsForDept, doctorSearch]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const selectedDept = departments.find((d) => d.id === departmentId);
  const selectedHospital = hospitals.find((h) => h.id === hospitalId);

  const formatDoctorLabel = (d: (typeof doctors)[0]) =>
    `${d.name} — ${d.specialization} (Rs. ${d.fee})`;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (doctorSearchRef.current && !doctorSearchRef.current.contains(e.target as Node)) {
        setShowDoctorDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!hospitalId) e.hospital = 'Please select a hospital';
    if (!departmentId) e.department = 'Please select a department';
    if (!doctorId) e.doctor = 'Please select a doctor';
    if (!date) e.date = 'Please select an appointment date';
    if (!time) e.slot = 'Please select a time slot';
    if (!symptoms.trim()) e.symptoms = 'Please describe your symptoms';
    return e;
  }, [hospitalId, departmentId, doctorId, date, time, symptoms]);

  const shouldShowError = (key: string) => (touched[key] || submitted) && Boolean(errors[key]);
  const markTouched = (key: string) => setTouched((prev) => ({ ...prev, [key]: true }));

  const selectDoctor = (d: (typeof doctors)[0]) => {
    setDoctorId(d.id);
    setDoctorSearch(formatDoctorLabel(d));
    setShowDoctorDropdown(false);
    setTime('');
    markTouched('doctor');
  };

  const resetForm = () => {
    setHospitalId('');
    setDepartmentId('');
    setDoctorId('');
    setDoctorSearch('');
    setAppointmentType('In-Person');
    setDate('');
    setTime('');
    setSymptoms('');
    setReason('');
    setDocumentName('');
    setTouched({});
    setSubmitted(false);
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    resetForm();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;

    const appt = bookAppointment({
      hospitalId,
      departmentId,
      doctorId,
      appointmentType,
      date,
      time,
      symptoms: symptoms.trim(),
      reason: reason.trim(),
      documentName: documentName || undefined,
    });
    setBookedAppt(appt);
    setDrawerOpen(false);
    resetForm();
    setFilter('All');
    setSuccessOpen(true);
  };

  const handleFilterChange = (tab: string) => {
    setFilter(tab);
    if (tab !== 'Custom Range') {
      setCustomFrom('');
      setCustomTo('');
    }
  };

  const filteredHistory = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = today.slice(0, 7);
    const now = startOfDay(new Date());
    const threeMonthsAgo = monthsAgo(3);
    const sixMonthsAgo = monthsAgo(6);
    const fromDate = toDateOnly(customFrom);
    const toDate = toDateOnly(customTo);
    if (toDate) toDate.setHours(23, 59, 59, 999);

    return appointments.filter((a) => {
      const apptDate = toDateOnly(a.date);
      if (!apptDate) return false;

      if (filter === 'All') return true;
      if (filter === 'Upcoming') return a.status === 'Upcoming' || a.status === 'Today';
      if (filter === 'Completed') return a.status === 'Completed';
      if (filter === 'Cancelled') return a.status === 'Cancelled';
      if (filter === 'Today') return a.date === today || a.status === 'Today';
      if (filter === 'This Month') return a.date.startsWith(thisMonth);
      if (filter === 'Last 3 Months') return apptDate >= threeMonthsAgo && apptDate <= now;
      if (filter === 'Last 6 Months') return apptDate >= sixMonthsAgo && apptDate <= now;
      if (filter === 'Custom Range') {
        if (!fromDate && !toDate) return true;
        if (fromDate && apptDate < startOfDay(fromDate)) return false;
        if (toDate && apptDate > toDate) return false;
        return true;
      }
      return true;
    });
  }, [appointments, filter, customFrom, customTo]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedHistory = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, safePage, pageSize]);

  const summary = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return {
      total: appointments.length,
      today: appointments.filter((a) => a.date === today || a.status === 'Today').length,
      upcoming: appointments.filter((a) => a.status === 'Upcoming' || a.status === 'Today').length,
      completed: appointments.filter((a) => a.status === 'Completed').length,
      cancelled: appointments.filter((a) => a.status === 'Cancelled').length,
    };
  }, [appointments]);

  const nextAppointment = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return (
      [...appointments]
        .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
        .sort((a, b) => {
          if (a.date === today && b.date !== today) return -1;
          if (b.date === today && a.date !== today) return 1;
          return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
        })[0] ?? null
    );
  }, [appointments]);

  if (isLoading) return <SkeletonList count={4} />;

  const summaryCards = [
    {
      key: 'All',
      label: 'Total',
      value: summary.total,
      hint: 'All appointments',
      icon: Calendar,
      accent: 'bg-slate-50 text-slate-600 border-slate-200',
    },
    {
      key: 'Today',
      label: 'Today',
      value: summary.today,
      hint: 'Scheduled today',
      icon: CalendarClock,
      accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      key: 'Upcoming',
      label: 'Upcoming',
      value: summary.upcoming,
      hint: 'Including today',
      icon: CalendarCheck,
      accent: 'bg-blue-50 text-blue-600 border-blue-100',
    },
    {
      key: 'Completed',
      label: 'Completed',
      value: summary.completed,
      hint: 'Past visits',
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      key: 'Cancelled',
      label: 'Cancelled',
      value: summary.cancelled,
      hint: 'Cancelled visits',
      icon: XCircle,
      accent: 'bg-rose-50 text-rose-600 border-rose-100',
    },
  ] as const;

  return (
    <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <PatientPageHeader
        title="My Appointments"
        subtitle="View history and book a new consultation"
        action={
          <>
            <RefreshButton />
            <Button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 gap-2"
            >
              <CalendarPlus size={16} />
              Book Appointment
            </Button>
          </>
        }
      />

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {summaryCards.map(({ key, label, value, hint, icon: Icon, accent }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleFilterChange(key)}
              className={`${patientCard} p-4 text-left transition-all hover:shadow-md ${
                active ? 'ring-2 ring-indigo-200 border-indigo-300' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
                </div>
                <div className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}>
                  <Icon size={16} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Next appointment highlight */}
      {nextAppointment && (
        <div className={`${patientCard} p-5`}>
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">
                  Next Appointment
                </span>
                <StatusBadge status={nextAppointment.status} />
                <span className="text-[10px] font-mono text-slate-400">{nextAppointment.id}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{nextAppointment.doctorName}</h3>
              <p className="text-xs text-indigo-600 font-medium mt-0.5 flex items-center gap-1">
                <Stethoscope size={12} />
                {nextAppointment.department}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-600">
                <span className="flex items-center gap-1">
                  <MapPin size={12} className="text-slate-400" />
                  {nextAppointment.hospital}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar size={12} className="text-slate-400" />
                  {nextAppointment.date}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={12} className="text-slate-400" />
                  {nextAppointment.time}
                </span>
                <span className="font-medium text-slate-700">{nextAppointment.consultationType}</span>
                {typeof nextAppointment.fee === 'number' && (
                  <span className="font-semibold text-slate-800">Fee: Rs. {nextAppointment.fee}</span>
                )}
              </div>
              {nextAppointment.symptoms && (
                <p className="text-xs text-slate-500 mt-2">
                  <strong className="text-slate-700">Symptoms:</strong> {nextAppointment.symptoms}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                className="border-slate-200 bg-white"
                onClick={() => setViewAppt(nextAppointment)}
              >
                <Eye size={12} /> View Details
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-slate-200 bg-white"
                onClick={() => {
                  setRescheduleAppt(nextAppointment);
                  setNewDate(nextAppointment.date);
                  setNewTime(nextAppointment.time);
                }}
              >
                <RefreshCw size={12} /> Reschedule
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Appointment list */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">
              {filteredHistory.length > 0 ? (
                <>
                  Showing {Math.min((safePage - 1) * pageSize + 1, filteredHistory.length)}–{Math.min(safePage * pageSize, filteredHistory.length)} of {filteredHistory.length} appointment
                  {filteredHistory.length === 1 ? '' : 's'}
                </>
              ) : (
                <>Showing 0 of {summary.total} appointment{summary.total === 1 ? '' : 's'}</>
              )}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter: <span className="font-semibold text-slate-700">{filter}</span>
              {filter === 'Custom Range' && (customFrom || customTo)
                ? ` · ${customFrom || '…'} to ${customTo || '…'}`
                : ''}
            </p>
          </div>
          <div className="w-full sm:w-56">
            <label htmlFor="appt-filter" className="sr-only">
              Filter appointments
            </label>
            <select
              id="appt-filter"
              value={filter}
              onChange={(e) => handleFilterChange(e.target.value)}
              className={patientSelect}
              aria-label="Filter appointments"
            >
              {FILTERS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filter === 'Custom Range' && (
          <div className={`${patientCard} p-4`}>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
              Custom date range
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="appt-from" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  From
                </label>
                <input
                  id="appt-from"
                  type="date"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className={patientInput}
                />
              </div>
              <div>
                <label htmlFor="appt-to" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  To
                </label>
                <input
                  id="appt-to"
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className={patientInput}
                />
              </div>
            </div>
            {(customFrom || customTo) && (
              <button
                type="button"
                onClick={() => {
                  setCustomFrom('');
                  setCustomTo('');
                }}
                className="mt-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Clear dates
              </button>
            )}
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <EmptyState
            title="No appointments found"
            message={
              filter === 'Custom Range' && (customFrom || customTo)
                ? 'No appointments found in the selected date range.'
                : 'No appointments match your current filter.'
            }
            actionLabel="Book Appointment"
            onAction={() => setDrawerOpen(true)}
          />
        ) : (
          <div className={`${patientCard} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500 w-14">
                      Sr No
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      ID
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Doctor
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Department
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Hospital
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Date & Time
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Type
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Fee
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Status
                    </th>
                    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                 <tbody>
                   {paginatedHistory.map((appt, index) => {
                     const canModify = appt.status === 'Upcoming' || appt.status === 'Today';
                     return (
                       <tr
                         key={appt.id}
                         className="border-b border-slate-100 last:border-0 hover:bg-slate-50/80 transition-colors"
                       >
                         <td className="px-4 py-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                           {(safePage - 1) * pageSize + index + 1}
                         </td>
                        <td className="px-4 py-3 text-[11px] font-mono text-slate-500 whitespace-nowrap">
                          {appt.id}
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold text-slate-900 whitespace-nowrap">
                          {appt.doctorName}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-indigo-600 whitespace-nowrap">
                          {appt.department}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 min-w-[160px]" title={appt.hospital}>
                          {appt.hospital}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{appt.date}</span>
                          <span className="text-slate-400 mx-1">·</span>
                          <span className="font-mono text-slate-600">{appt.time}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {appt.consultationType}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-800 whitespace-nowrap">
                          {typeof appt.fee === 'number' ? `Rs. ${appt.fee}` : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={appt.status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-slate-200 bg-white text-xs px-2"
                              onClick={() => setViewAppt(appt)}
                            >
                              <Eye size={12} /> View
                            </Button>
                            {canModify && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 border-slate-200 bg-white text-xs px-2"
                                  onClick={() => {
                                    setRescheduleAppt(appt);
                                    setNewDate(appt.date);
                                    setNewTime(appt.time);
                                  }}
                                >
                                  <RefreshCw size={12} /> Reschedule
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  className="h-8 text-xs px-2"
                                  onClick={() => setCancelAppt(appt)}
                                >
                                  <X size={12} /> Cancel
                                </Button>
                              </>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 border-slate-200 bg-white text-xs px-2"
                              onClick={() => showToast('Appointment slip downloaded (demo)')}
                            >
                              <Download size={12} /> Slip
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
               </table>
             </div>
             <Pagination
               page={safePage}
               totalPages={totalPages}
               totalItems={filteredHistory.length}
               pageSize={pageSize}
               onPageChange={setPage}
               onPageSizeChange={(size) => {
                 setPageSize(size);
                 setPage(1);
               }}
             />
           </div>
         )}
       </section>

      {/* View dialog */}
      <Dialog open={Boolean(viewAppt)} onOpenChange={(open) => !open && setViewAppt(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="text-slate-900">{viewAppt?.id}</DialogTitle>
          </DialogHeader>
          {viewAppt && (
            <div className="space-y-2 text-sm text-slate-700">
              <p>
                <strong>Doctor:</strong> {viewAppt.doctorName}
              </p>
              <p>
                <strong>Department:</strong> {viewAppt.department}
              </p>
              <p>
                <strong>Hospital:</strong> {viewAppt.hospital}
              </p>
              <p>
                <strong>Date:</strong> {viewAppt.date} at {viewAppt.time}
              </p>
              <p>
                <strong>Status:</strong> {viewAppt.status}
              </p>
              <p>
                <strong>Consultation:</strong> {viewAppt.consultationType}
              </p>
              <p>
                <strong>Fee:</strong>{' '}
                {typeof viewAppt.fee === 'number' ? `Rs. ${viewAppt.fee}` : '—'}
              </p>
              <p>
                <strong>Symptoms:</strong> {viewAppt.symptoms || '—'}
              </p>
              <p>
                <strong>Notes:</strong> <ExpandableText text={viewAppt.notes || '—'} maxLength={100} />
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reschedule dialog */}
      <Dialog
        open={Boolean(rescheduleAppt)}
        onOpenChange={(open) => !open && setRescheduleAppt(null)}
      >
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Reschedule Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">New Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className={patientInput}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600">New Time</label>
              <input
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="10:00 AM"
                className={patientInput}
              />
            </div>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700"
              onClick={() => {
                if (!rescheduleAppt) return;
                rescheduleAppointment(rescheduleAppt.id, newDate, newTime);
                setRescheduleAppt(null);
              }}
            >
              Confirm Reschedule
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel dialog */}
      <Dialog open={Boolean(cancelAppt)} onOpenChange={(open) => !open && setCancelAppt(null)}>
        <DialogContent className="bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Cancel Appointment?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">
            Are you sure you want to cancel this appointment
            {cancelAppt ? ` (${cancelAppt.id})` : ''}?
          </p>
          <div className="flex gap-2 mt-4">
            <Button
              variant="outline"
              className="border-slate-200"
              onClick={() => setCancelAppt(null)}
            >
              Keep
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!cancelAppt) return;
                cancelAppointment(cancelAppt.id);
                setCancelAppt(null);
              }}
            >
              Cancel Appointment
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Right-side book form drawer */}
      <Sheet
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) handleCloseDrawer();
          else setDrawerOpen(true);
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col">
          <SheetHeader>
            <SheetTitle>Book Appointment</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody className="flex flex-col gap-0">
            <form onSubmit={handleSubmit} className="space-y-5 text-left pb-4">
              <div className="space-y-3">
                <span className={sectionClass}>Patient Information</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Patient Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={patient.fullName}
                    disabled
                    className={`${inputClass} bg-slate-100 cursor-not-allowed`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass}>
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={patient.phone}
                      disabled
                      className={`${inputClass} bg-slate-100 cursor-not-allowed font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>
                      Age <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={patient.age}
                      disabled
                      className={`${inputClass} bg-slate-100 cursor-not-allowed`}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-3">
                    {(['Male', 'Female', 'Other'] as const).map((g) => (
                      <span
                        key={g}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                          patient.gender === g
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <span className={sectionClass}>Hospital & Department</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Hospital <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={hospitalId}
                    onChange={(e) => {
                      setHospitalId(e.target.value);
                      setDepartmentId('');
                      setDoctorId('');
                      setDoctorSearch('');
                      setTime('');
                      markTouched('hospital');
                    }}
                    onBlur={() => markTouched('hospital')}
                    className={`${inputClass} ${shouldShowError('hospital') ? 'border-rose-400' : ''}`}
                  >
                    <option value="">Select hospital</option>
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.city}
                      </option>
                    ))}
                  </select>
                  {shouldShowError('hospital') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.hospital}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={departmentId}
                    disabled={!hospitalId}
                    onChange={(e) => {
                      setDepartmentId(e.target.value);
                      setDoctorId('');
                      setDoctorSearch('');
                      setTime('');
                      markTouched('department');
                    }}
                    onBlur={() => markTouched('department')}
                    className={`${inputClass} ${shouldShowError('department') ? 'border-rose-400' : ''}`}
                  >
                    <option value="">Select department</option>
                    {filteredDepts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {shouldShowError('department') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.department}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <span className={sectionClass}>Medical Information</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Symptoms <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    onBlur={() => markTouched('symptoms')}
                    placeholder="Describe your symptoms..."
                    className={`w-full border rounded-xl p-3 text-xs focus:outline-none bg-slate-50 text-slate-900 resize-none ${
                      shouldShowError('symptoms')
                        ? 'border-rose-400'
                        : 'border-slate-200 focus:border-indigo-500'
                    }`}
                  />
                  {shouldShowError('symptoms') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.symptoms}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <span className={sectionClass}>Doctor Selection</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Doctor <span className="text-red-500">*</span>
                  </label>
                  {!departmentId ? (
                    <p className="text-[10px] text-slate-400 italic py-1">
                      Select hospital and department to view doctors.
                    </p>
                  ) : doctorsForDept.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100 text-amber-700 text-xs font-medium">
                      No doctors available for this department. Please choose another.
                    </div>
                  ) : (
                    <div ref={doctorSearchRef} className="relative space-y-2">
                      <div className="relative">
                        <Search size={12} className="absolute left-3 top-3 text-slate-400" />
                        <input
                          type="text"
                          value={doctorSearch}
                          onChange={(e) => {
                            setDoctorSearch(e.target.value);
                            setShowDoctorDropdown(true);
                            if (!e.target.value.trim()) {
                              setDoctorId('');
                              setTime('');
                            }
                          }}
                          onFocus={() => {
                            if (filteredDoctors.length > 0) setShowDoctorDropdown(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              setShowDoctorDropdown(true);
                              setHighlightedDoctorIndex((prev) =>
                                prev < filteredDoctors.length - 1 ? prev + 1 : 0
                              );
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              setHighlightedDoctorIndex((prev) =>
                                prev > 0 ? prev - 1 : filteredDoctors.length - 1
                              );
                            } else if (e.key === 'Enter' && filteredDoctors.length > 0) {
                              e.preventDefault();
                              const idx = highlightedDoctorIndex >= 0 ? highlightedDoctorIndex : 0;
                              selectDoctor(filteredDoctors[idx]);
                            } else if (e.key === 'Escape') {
                              setShowDoctorDropdown(false);
                            }
                          }}
                          placeholder="Search doctors..."
                          className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                        />
                      </div>
                      {showDoctorDropdown && filteredDoctors.length > 0 && (
                        <div className="absolute z-50 mt-0 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {filteredDoctors.map((d, index) => {
                            const isHighlighted = index === highlightedDoctorIndex;
                            const isSelected = d.id === doctorId;
                            return (
                              <button
                                key={d.id}
                                type="button"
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
                        value={doctorId}
                        onChange={(e) => {
                          const doc = doctorsForDept.find((d) => d.id === e.target.value);
                          if (doc) selectDoctor(doc);
                          else {
                            setDoctorId('');
                            setDoctorSearch('');
                            setTime('');
                          }
                        }}
                        onBlur={() => markTouched('doctor')}
                        className={`${inputClass} ${shouldShowError('doctor') ? 'border-rose-400' : ''}`}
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
                  {shouldShowError('doctor') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.doctor}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <span className={sectionClass}>Scheduling</span>
                <div className="space-y-1">
                  <label className={labelClass}>
                    Appointment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setTime('');
                      markTouched('date');
                    }}
                    onBlur={() => markTouched('date')}
                    className={`${inputClass} ${shouldShowError('date') ? 'border-rose-400' : ''}`}
                  />
                  {shouldShowError('date') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.date}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>
                    Time Slot <span className="text-red-500">*</span>
                  </label>
                  {!doctorId || !date ? (
                    <p className="text-[10px] text-slate-400 italic">
                      Select a doctor and date to view available slots.
                    </p>
                  ) : (selectedDoctor?.availableSlots?.length ?? 0) === 0 ? (
                    <p className="text-xs text-amber-600 font-medium bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                      No slots available for this doctor. Please choose another doctor.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedDoctor!.availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setTime(slot);
                            markTouched('slot');
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold font-mono transition-all ${
                            time === slot
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                  {shouldShowError('slot') && (
                    <p className="text-rose-500 text-[10px] font-medium mt-0.5">{errors.slot}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider block">
                  Optional
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className={labelClass}>Consultation Type</label>
                    <select
                      value={appointmentType}
                      onChange={(e) => setAppointmentType(e.target.value as ConsultationType)}
                      className={inputClass}
                    >
                      {CONSULTATION_TYPES.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass}>Upload Document</label>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => setDocumentName(e.target.files?.[0]?.name ?? '')}
                      className={inputClass}
                    />
                    {documentName && (
                      <p className="text-[10px] text-slate-500 mt-0.5">Selected: {documentName}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className={labelClass}>Patient Notes</label>
                  <textarea
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Additional notes (optional)"
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900 resize-none"
                  />
                </div>
              </div>

              {selectedDoctor && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs text-slate-700">
                  <p className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider">
                    Summary
                  </p>
                  <p>
                    <strong>Doctor:</strong> {selectedDoctor.name}
                  </p>
                  <p>
                    <strong>Hospital:</strong> {selectedHospital?.name ?? '—'}
                  </p>
                  <p>
                    <strong>Department:</strong> {selectedDept?.name ?? '—'}
                  </p>
                  <p>
                    <strong>Date / Time:</strong> {date || '—'} {time ? `· ${time}` : ''}
                  </p>
                  <p>
                    <strong>Fee:</strong> Rs. {selectedDoctor.fee}
                  </p>
                </div>
              )}

              <div className="flex gap-2 pt-2 sticky bottom-0 bg-white pb-1">
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer"
                >
                  Book Appointment
                </button>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 font-bold text-xs transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <SuccessDialog open={successOpen} onClose={() => setSuccessOpen(false)} appointment={bookedAppt} />
    </ResponsiveLayout>
  );
}
