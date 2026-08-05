import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, StatCard } from '@/modules/pharmacy/components';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { getApiErrorMessage } from '@/api/api';
import type { DoctorOption, VisitAppointment, VisitStatus } from '../types';
import {
  AssignDoctorModal,
  CheckInModal,
  CheckOutConfirmModal,
  VisitStatusBadge,
} from '../components';
import {
  advanceVisitStatus,
  fetchDoctors,
  fetchTodayVisits,
  getNextVisitStatus,
  isTodayDate,
  searchVisits,
} from '../services/checkInService';

const ACTION_LABELS: Partial<Record<VisitStatus, string>> = {
  Scheduled: 'Check-In',
  'Checked In': 'Start Consultation',
  'In Consultation': 'Check-Out',
};

function getDateTimeParts(dateStr?: string, timeStr?: string): { formattedDate: string; formattedTime: string } {
  let formattedDate = '—';
  let formattedTime = '';

  if (dateStr && dateStr.trim()) {
    const cleanStr = dateStr.trim();
    const ymdMatch = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
      const year = parseInt(ymdMatch[1], 10);
      const month = parseInt(ymdMatch[2], 10) - 1;
      const day = parseInt(ymdMatch[3], 10);
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) {
        formattedDate = new Intl.DateTimeFormat('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(date);
      }
    } else {
      try {
        const d = new Date(cleanStr);
        if (!isNaN(d.getTime())) {
          formattedDate = new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }).format(d);
        }
      } catch {
        formattedDate = cleanStr;
      }
    }
  }

  if (timeStr && timeStr.trim()) {
    formattedTime = timeStr.trim().toLowerCase();
  } else if (dateStr && dateStr.includes('T')) {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        formattedTime = new Intl.DateTimeFormat('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(d).toLowerCase();
      }
    } catch {
      // fallback
    }
  }

  return { formattedDate, formattedTime };
}

function isFutureDate(dateStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const cleanDate = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(cleanDate)) {
    return cleanDate.substring(0, 10) > todayStr;
  }

  const parsed = new Date(cleanDate);
  if (isNaN(parsed.getTime())) return false;
  
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parsedStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return parsedStart.getTime() > todayStart.getTime();
}

export function CheckInCheckOutPage() {
  const { role } = useRoleNav();
  const { patients } = useApp();
  const [visits, setVisits] = useState<VisitAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInVisit, setCheckInVisit] = useState<VisitAppointment | null>(null);
  const [checkInNotes, setCheckInNotes] = useState('');

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignVisit, setAssignVisit] = useState<VisitAppointment | null>(null);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [checkOutVisit, setCheckOutVisit] = useState<VisitAppointment | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | VisitStatus>('ALL');

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = search.trim() ? await searchVisits(search) : await fetchTodayVisits();
      setVisits(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  // Pre-load doctors list on mount for name lookup/resolution
  useEffect(() => {
    fetchDoctors().then(setDoctors).catch(() => {});
  }, []);

  const enrichedVisits = useMemo(() => {
    return visits
      .filter((v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled')
      .map((v) => {
        let pName = v.patientName;
      const p = patients.find(
        (pat) =>
          String(pat.id).toLowerCase() === String(v.patientId).toLowerCase() ||
          (pat.dbId && String(pat.dbId) === String(v.patientId)) ||
          String(pat.id).toLowerCase() === String(v.patientName).toLowerCase()
      );
      if (p) {
        pName = p.name;
      } else if (!pName || pName === 'Unknown Patient' || pName.includes('#') || /^\d+$/.test(pName.trim())) {
        pName = `Patient #${v.patientId || v.appointmentId}`;
      }

      let dName = v.doctorName;
      const d = doctors.find(
        (doc) =>
          String(doc.id).toLowerCase() === String(v.doctorId).toLowerCase() ||
          String(doc.id).toLowerCase() === String(v.doctorName).toLowerCase()
      );
      if (d) {
        dName = d.name;
      } else if (!dName || dName === 'Unknown Doctor' || dName === 'Dr. ' || dName.includes('#') || /^(Dr\.\s*)?\d+$/.test(dName.trim())) {
        dName = 'Unknown Doctor';
      }

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const todayStr = `${yyyy}-${mm}-${dd}`;

      return {
        ...v,
        patientName: pName || 'Unknown Patient',
        doctorName: dName || 'Unknown Doctor',
        appointmentDate: v.appointmentDate || todayStr,
      };
    });
  }, [visits, patients, doctors]);

  const filteredVisits = useMemo(() => {
    return enrichedVisits.filter((v) => {
      if (v.visitStatus === 'Cancelled' || String(v.visitStatus).toLowerCase() === 'cancelled') {
        return false;
      }

      if (statusFilter !== 'ALL' && v.visitStatus !== statusFilter) {
        return false;
      }

      const q = search.trim().toLowerCase();
      if (!q) return true;

      const terms = q.split(/\s+/).filter(Boolean);

      const p = patients.find(
        (pat) =>
          String(pat.id).toLowerCase() === String(v.patientId).toLowerCase() ||
          (pat.dbId && String(pat.dbId) === String(v.patientId))
      );

      const searchableText = [
        v.appointmentNumber,
        v.appointmentId,
        v.patientName,
        v.patientId,
        p?.phone,
        p?.email,
        v.doctorName,
        v.doctorId,
        v.appointmentDate,
        v.appointmentTime,
        v.visitStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return terms.every((term) => searchableText.includes(term));
    });
  }, [enrichedVisits, patients, search, statusFilter]);

  const activeVisits = useMemo(
    () => enrichedVisits.filter((v) => v.visitStatus !== 'Cancelled' && String(v.visitStatus).toLowerCase() !== 'cancelled'),
    [enrichedVisits]
  );

  const todayVisitsOnly = useMemo(
    () => activeVisits.filter((v) => isTodayDate(v.appointmentDate)),
    [activeVisits]
  );

  const targetVisits = useMemo(() => {
    if (todayVisitsOnly.length > 0) return todayVisitsOnly;
    return activeVisits;
  }, [todayVisitsOnly, activeVisits]);

  const stats = useMemo(
    () => ({
      today: targetVisits.length,
      checkedIn: targetVisits.filter((v) => {
        const s = String(v.visitStatus || '').toLowerCase();
        return (
          ['checked in', 'assigned', 'in consultation', 'completed', 'checked out', 'checked-in', 'checked_in', 'checked-out', 'checked_out'].includes(s) ||
          s.includes('check') ||
          s === 'completed'
        );
      }).length,
      inConsultation: targetVisits.filter((v) => {
        const s = String(v.visitStatus || '').toLowerCase();
        return s === 'in consultation' || s.includes('consultation') || s === 'in-progress' || s === 'in_progress';
      }).length,
      checkedOut: targetVisits.filter((v) => {
        const s = String(v.visitStatus || '').toLowerCase();
        return (
          s === 'checked out' ||
          s === 'checked-out' ||
          s === 'checked_out' ||
          s === 'completed' ||
          s.includes('out') ||
          s === 'done' ||
          s === 'finished'
        );
      }).length,
    }),
    [targetVisits]
  );

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const updateVisitInList = (updated: VisitAppointment) => {
    setVisits((prev) => prev.map((v) => (v.appointmentId === updated.appointmentId ? updated : v)));
  };

  const handleSimpleAdvance = async (visit: VisitAppointment) => {
    const next = getNextVisitStatus(visit.visitStatus);
    if (!next) return;

    if ((next === 'Checked In' || visit.visitStatus === 'Scheduled') && isFutureDate(visit.appointmentDate)) {
      setError("Check-In is only active for current day's appointments.");
      return;
    }

    if (next === 'Checked In') {
      setCheckInVisit(visit);
      setCheckInNotes('');
      setCheckInOpen(true);
      return;
    }
    if (next === 'Assigned') {
      setAssignVisit(visit);
      setSelectedDoctorId(visit.doctorId ?? '');
      setAssignOpen(true);
      setLoadingDoctors(true);
      fetchDoctors()
        .then(setDoctors)
        .finally(() => setLoadingDoctors(false));
      return;
    }
    if (next === 'Checked Out') {
      setCheckOutVisit(visit);
      setCheckOutOpen(true);
      return;
    }

    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(visit, next);
      updateVisitInList(updated);
      showSuccess(`${visit.patientName} — ${next}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (visit: VisitAppointment, targetStatus: VisitStatus) => {
    if (targetStatus === visit.visitStatus) return;

    const currentLower = String(visit.visitStatus || '').toLowerCase();
    if (currentLower === 'completed' || currentLower === 'checked out' || currentLower === 'checked-out' || currentLower === 'cancelled' || currentLower === 'canceled') {
      setError('Completed appointment status cannot be changed.');
      return;
    }

    if (targetStatus === 'Checked In' && isFutureDate(visit.appointmentDate)) {
      setError("Check-In is only active for current day's appointments.");
      return;
    }

    if (targetStatus === 'Checked In') {
      setCheckInVisit(visit);
      setCheckInNotes('');
      setCheckInOpen(true);
      return;
    }
    if (targetStatus === 'Assigned') {
      setAssignVisit(visit);
      setSelectedDoctorId(visit.doctorId ?? '');
      setAssignOpen(true);
      setLoadingDoctors(true);
      fetchDoctors()
        .then(setDoctors)
        .finally(() => setLoadingDoctors(false));
      return;
    }
    if (targetStatus === 'Checked Out') {
      setCheckOutVisit(visit);
      setCheckOutOpen(true);
      return;
    }

    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(visit, targetStatus);
      updateVisitInList(updated);
      showSuccess(`${visit.patientName} — Status set to ${targetStatus}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckInConfirm = async () => {
    if (!checkInVisit) return;
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(checkInVisit, 'Checked In', { notes: checkInNotes });
      updateVisitInList(updated);
      showSuccess(`${checkInVisit.patientName} checked in`);
      setCheckInOpen(false);
      setCheckInVisit(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleAssignConfirm = async () => {
    if (!assignVisit || !selectedDoctorId) return;
    const doctor = doctors.find((d) => d.id === selectedDoctorId);
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(assignVisit, 'Assigned', {
        doctorId: selectedDoctorId,
        doctorName: doctor?.name ?? assignVisit.doctorName,
      });
      updateVisitInList(updated);
      showSuccess(`Doctor assigned to ${assignVisit.patientName}`);
      setAssignOpen(false);
      setAssignVisit(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOutConfirm = async () => {
    if (!checkOutVisit) return;
    setActionLoading(true);
    try {
      const updated = await advanceVisitStatus(checkOutVisit, 'Checked Out');
      updateVisitInList(updated);
      showSuccess(`${checkOutVisit.patientName} checked out`);
      setCheckOutOpen(false);
      setCheckOutVisit(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (role !== 'reception') {
    return <Navigate to={`/${role}/dashboard`} replace />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Check-In / Check-Out Management"
        subtitle="Manage patient arrivals, doctor assignment, and consultation flow"
      />

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 size={14} />
          {successMsg}
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            {error}
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-200 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Today's Appointments" value={`${stats.today}`} hint="Scheduled for today" icon={Calendar} />
        <StatCard title="Checked In" value={`${stats.checkedIn}`} hint="Arrived and beyond" icon={LogIn} />
        <StatCard title="In Consultation" value={`${stats.inConsultation}`} hint="Currently with doctor" icon={Stethoscope} />
        <StatCard title="Checked Out" value={`${stats.checkedOut}`} hint="Visit completed" icon={LogOut} />
      </div>

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="flex-1">
              <SearchFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                placeholder="Search patients, appointments, doctors..."
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="text-xs text-slate-400 font-medium">Status:</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | VisitStatus)}
                className="rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Status</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Checked In">Checked In</option>
                <option value="In Consultation">In Consultation</option>
                <option value="Completed">Completed</option>
                <option value="Checked Out">Checked Out</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={loadVisits}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        ) : (
          <DataTable
            rows={filteredVisits}
            emptyText={search.trim() || statusFilter !== 'ALL' ? 'No matching appointments found.' : 'No appointments found for today.'}
            columns={[
              {
                key: 'srNo',
                header: 'Sr. No.',
                className: 'w-16 whitespace-nowrap text-slate-500 font-bold',
                render: (_, __, rowIndex) => <span className="font-semibold text-slate-700">{rowIndex}</span>,
              },
              {
                key: 'id',
                header: 'Appointment Number',
                className: 'whitespace-nowrap',
                render: (row) => <span className="font-bold text-slate-900 font-mono">{row.appointmentNumber || row.appointmentId}</span>,
              },
              { key: 'patient', header: 'Patient Name', className: 'whitespace-nowrap font-medium text-slate-900', render: (row) => row.patientName },
              { key: 'doctor', header: 'Doctor Name', className: 'whitespace-nowrap text-slate-700', render: (row) => row.doctorName },
              {
                key: 'dateTime',
                header: (
                  <div className="flex flex-col items-start leading-tight">
                    <span>APPOINTMENT</span>
                    <span className="text-[10px] tracking-wider text-slate-500 font-bold">DATE & TIME</span>
                  </div>
                ),
                className: 'whitespace-nowrap',
                render: (row) => {
                  const { formattedDate, formattedTime } = getDateTimeParts(row.appointmentDate, row.appointmentTime);
                  return (
                    <div className="flex flex-col items-start leading-snug text-slate-500 font-medium text-xs">
                      <span>{formattedDate}</span>
                      {formattedTime && <span className="text-[11px] text-slate-400">{formattedTime}</span>}
                    </div>
                  );
                },
              },
              { key: 'status', header: 'Visit Status', className: 'whitespace-nowrap', render: (row) => <VisitStatusBadge status={row.visitStatus} /> },
              {
                key: 'actions',
                header: 'Actions',
                className: 'whitespace-nowrap min-w-[310px]',
                render: (row) => {
                  const next = getNextVisitStatus(row.visitStatus);
                  const label = ACTION_LABELS[row.visitStatus] ?? next;
                  const isFuture = isFutureDate(row.appointmentDate);
                  const isCheckInDisabled = (row.visitStatus === 'Scheduled' || label === 'Check-In') && isFuture;

                  const sLower = String(row.visitStatus || '').toLowerCase();
                  const isCompletedOrFinal = sLower === 'completed' || sLower === 'checked out' || sLower === 'checked-out' || sLower === 'cancelled' || sLower === 'canceled';

                  const allStatuses: VisitStatus[] = [
                    'Scheduled',
                    'Checked In',
                    'In Consultation',
                    'Completed',
                    'Checked Out',
                  ];

                  return (
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      {next ? (
                        <button
                          type="button"
                          disabled={actionLoading || isCheckInDisabled}
                          title={isCheckInDisabled ? "Check-In is only active for current day's appointments" : undefined}
                          onClick={() => handleSimpleAdvance(row)}
                          className="w-[155px] shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold px-2.5 py-1.5 text-xs transition-colors shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-indigo-50"
                        >
                          <UserCheck size={13} className="shrink-0 text-indigo-600" />
                          <span className="truncate">{label}</span>
                        </button>
                      ) : (
                        <div className="w-[155px] shrink-0" />
                      )}
                      <select
                        value={row.visitStatus}
                        disabled={actionLoading || isCompletedOrFinal}
                        title={isCompletedOrFinal ? "Completed appointment status cannot be changed" : undefined}
                        onChange={(e) => handleStatusChange(row, e.target.value as VisitStatus)}
                        className="w-[135px] shrink-0 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-2xs"
                      >
                        {allStatuses.map((st) => {
                          const stLower = st.toLowerCase();
                          const isPriorStatus = isCompletedOrFinal && stLower !== sLower;
                          return (
                            <option
                              key={st}
                              value={st}
                              disabled={isPriorStatus || (isFuture && (st === 'Checked In' || st === 'In Consultation' || st === 'Completed' || st === 'Checked Out'))}
                            >
                              {st}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </div>

      <CheckInModal
        open={checkInOpen}
        visit={checkInVisit}
        notes={checkInNotes}
        onNotesChange={setCheckInNotes}
        onConfirm={handleCheckInConfirm}
        onClose={() => {
          setCheckInOpen(false);
          setCheckInVisit(null);
        }}
        submitting={actionLoading}
      />

      <AssignDoctorModal
        open={assignOpen}
        visit={assignVisit}
        doctors={doctors}
        loadingDoctors={loadingDoctors}
        selectedDoctorId={selectedDoctorId}
        onDoctorChange={setSelectedDoctorId}
        onConfirm={handleAssignConfirm}
        onClose={() => {
          setAssignOpen(false);
          setAssignVisit(null);
        }}
        submitting={actionLoading}
      />

      <CheckOutConfirmModal
        open={checkOutOpen}
        visit={checkOutVisit}
        onConfirm={handleCheckOutConfirm}
        onClose={() => {
          setCheckOutOpen(false);
          setCheckOutVisit(null);
        }}
        submitting={actionLoading}
      />
    </div>
  );
}
