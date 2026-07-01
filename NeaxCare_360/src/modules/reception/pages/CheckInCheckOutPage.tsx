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
  searchVisits,
} from '../services/checkInService';

const ACTION_LABELS: Partial<Record<VisitStatus, string>> = {
  Scheduled: 'Mark Arrival',
  Arrived: 'Check-In',
  'Checked In': 'Assign Doctor',
  Assigned: 'Start Consultation',
  'In Consultation': 'Complete Consultation',
  Completed: 'Check-Out',
};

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
    return visits.map((v) => {
      let pName = v.patientName;
      if (!pName || pName === 'Unknown Patient' || pName.includes('#') || /^\d+$/.test(pName.trim())) {
        const p = patients.find((p) => String(p.id) === String(v.patientId));
        if (p) {
          pName = p.name;
        }
      }

      let dName = v.doctorName;
      if (!dName || dName === 'Unknown Doctor' || dName === 'Dr. ' || dName.includes('#') || /^(Dr\.\s*)?\d+$/.test(dName.trim())) {
        if (v.doctorId) {
          const d = doctors.find((doc) => String(doc.id) === String(v.doctorId));
          if (d) dName = d.name;
        }
      }

      return {
        ...v,
        patientName: pName || 'Unknown Patient',
        doctorName: dName || 'Unknown Doctor',
      };
    });
  }, [visits, patients, doctors]);

  const stats = useMemo(
    () => ({
      today: enrichedVisits.length,
      checkedIn: enrichedVisits.filter((v) =>
        ['Checked In', 'Assigned', 'In Consultation', 'Completed', 'Checked Out'].includes(v.visitStatus)
      ).length,
      inConsultation: enrichedVisits.filter((v) => v.visitStatus === 'In Consultation').length,
      checkedOut: enrichedVisits.filter((v) => v.visitStatus === 'Checked Out').length,
    }),
    [enrichedVisits]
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
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Search patients, appointments, doctors..."
          />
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
            rows={enrichedVisits}
            emptyText="No appointments found for today."
            columns={[
              {
                key: 'id',
                header: 'Appointment Number',
                render: (row) => <span className="font-bold text-white">{row.appointmentNumber || row.appointmentId}</span>,
              },
              { key: 'patient', header: 'Patient Name', render: (row) => row.patientName },
              { key: 'doctor', header: 'Doctor Name', render: (row) => row.doctorName },
              { key: 'time', header: 'Appointment Time', render: (row) => row.appointmentTime },
              { key: 'status', header: 'Visit Status', render: (row) => <VisitStatusBadge status={row.visitStatus} /> },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => {
                  const next = getNextVisitStatus(row.visitStatus);
                  if (!next) return <span className="text-slate-500">—</span>;
                  const label = ACTION_LABELS[row.visitStatus] ?? next;
                  return (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleSimpleAdvance(row)}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[10px] font-semibold text-indigo-300 disabled:opacity-50"
                    >
                      <span className="inline-flex items-center gap-1">
                        <UserCheck size={10} />
                        {label}
                      </span>
                    </button>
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
