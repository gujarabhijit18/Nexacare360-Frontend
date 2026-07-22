import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ListOrdered, Loader2, PhoneCall, Plus, RefreshCw, Ticket, UserCheck, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, StatCard } from '@/modules/pharmacy/components';
import { useRoleNav } from '@/hooks/useRoleNav';
import { getTodayAppointmentsApi, getApiErrorMessage, listPatientsApi, getPatientByIdApi } from '@/api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import type { QueueToken, TokenStatus } from '../types';
import { TokenStatusBadge } from '../components';
import { callNextPatient, fetchTokens, generateToken, updateTokenStatus } from '../services/tokenService';

const STATUS_FILTERS = ['All', 'Waiting', 'Called', 'In Consultation', 'Completed', 'Cancelled'];

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function TokenQueuePage() {
  const { role } = useRoleNav();
  const [tokens, setTokens] = useState<QueueToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [appointments, setAppointments] = useState<{ id: string; patientName: string }[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState('');

  const loadTokens = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTokens();
      setTokens(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  const loadAppointmentsForGenerate = useCallback(async () => {
    try {
      const res = await getTodayAppointmentsApi();
      if (res?.success && res?.data) {
        const items = Array.isArray(res.data)
          ? res.data
          : ((res.data as Record<string, unknown>).items ?? []);
        
        if (Array.isArray(items)) {
          const patientIds = items
            .map(item => String(item.patient_id || item.patientId || ''))
            .filter(Boolean);

          const patientsLookup: Record<string, string> = {};
          try {
            const listRes = await listPatientsApi({ page: 1, size: 100 });
            const pItems = Array.isArray(listRes?.data) ? listRes.data : (listRes?.data?.items ?? []);
            if (Array.isArray(pItems)) {
              pItems.forEach((p: any) => {
                const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
                if (name) {
                  patientsLookup[String(p.id)] = name;
                }
              });
            }
          } catch (e) {
            console.warn('Failed to fetch patients batch:', e);
          }

          // Fetch missing individual patients
          const missingIds = patientIds.filter(id => id && !patientsLookup[id] && /^\d+$/.test(id));
          if (missingIds.length > 0) {
            await Promise.all(
              missingIds.map(async (id) => {
                try {
                  const pRes = await getPatientByIdApi(id);
                  if (pRes?.success && pRes?.data) {
                    const p = pRes.data;
                    const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || p.full_name || '';
                    if (name) {
                      patientsLookup[id] = name;
                    }
                  }
                } catch (e) {
                  console.warn(`Failed to fetch patient ${id}:`, e);
                }
              })
            );
          }

          setAppointments(
            items.map((item) => {
              const appt = mapApiAppointmentToFrontend(item);
              let patientName = appt.patientName;
              const pId = String(item.patient_id || item.patientId || '');
              if (pId && patientsLookup[pId]) {
                patientName = patientsLookup[pId];
              }
              if (pId) {
                patientName = `${patientName} (ID: ${pId})`;
              }
              return { id: appt.id, patientName };
            })
          );
        }
      }
    } catch (err) {
      console.error(err);
      setAppointments([
        { id: 'APT-301', patientName: 'Steve Rogers (ID: 301)' },
        { id: 'APT-302', patientName: 'Natasha Romanoff (ID: 302)' },
      ]);
    }
  }, []);

  const filtered = useMemo(() => {
    return tokens.filter((t) => {
      const matchesSearch =
        !search.trim() ||
        t.tokenNumber.toLowerCase().includes(search.toLowerCase()) ||
        t.patientName.toLowerCase().includes(search.toLowerCase()) ||
        t.appointmentId.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tokens, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: tokens.length,
      waiting: tokens.filter((t) => t.status === 'Waiting').length,
      called: tokens.filter((t) => t.status === 'Called').length,
      completed: tokens.filter((t) => t.status === 'Completed').length,
    }),
    [tokens]
  );

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleGenerate = async () => {
    if (!selectedAppointment) return;
    const appt = appointments.find((a) => a.id === selectedAppointment);
    if (!appt) return;

    // Check if the patient already has an active token in the queue
    const hasActiveToken = tokens.some(
      (t) =>
        (t.patientName ?? '').trim().toLowerCase() === (appt.patientName ?? '').trim().toLowerCase() &&
        (t.status === 'Waiting' || t.status === 'Called' || t.status === 'In Consultation')
    );

    if (hasActiveToken) {
      setError('This patient already has an active token in the queue.');
      return;
    }

    setActionLoading(true);
    try {
      await generateToken(appt.id, appt.patientName);
      showSuccess(`Token generated for ${appt.patientName}`);
      setGenerateOpen(false);
      setSelectedAppointment('');
      await loadTokens();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCallNext = async () => {
    setActionLoading(true);
    try {
      const result = await callNextPatient();
      if (result) {
        showSuccess(`Called patient ${result.patientName} (Token ${result.tokenNumber})`);
      } else {
        setError('No waiting patients in queue.');
      }
      await loadTokens();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusUpdate = async (tokenId: string, status: TokenStatus) => {
    setActionLoading(true);
    try {
      await updateTokenStatus(tokenId, status);
      showSuccess(`Token status updated to ${status}`);
      await loadTokens();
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
        title="Token / Queue Management"
        subtitle="Manage patient queue and token flow for today's consultations"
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
        <StatCard title="Total Tokens" value={`${stats.total}`} hint="All tokens today" icon={Ticket} />
        <StatCard title="Waiting" value={`${stats.waiting}`} hint="Patients in queue" icon={ListOrdered} />
        <StatCard title="Called" value={`${stats.called}`} hint="Awaiting consultation" icon={PhoneCall} />
        <StatCard title="Completed" value={`${stats.completed}`} hint="Finished consultations" icon={CheckCircle2} />
      </div>

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Search tokens, patients, appointments..."
            filterLabel="Status"
            filterValue={statusFilter}
            filterOptions={STATUS_FILTERS}
            onFilterChange={setStatusFilter}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadTokens}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setGenerateOpen(true);
                loadAppointmentsForGenerate();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_0_22px_rgba(99,102,241,0.65)] border border-indigo-500/20 active:scale-95 transition-all duration-150"
            >
              <Plus size={14} className="stroke-[2.5]" />
              Generate Token
            </button>
            <button
              type="button"
              onClick={handleCallNext}
              disabled={actionLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-400 hover:to-sky-500 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(14,165,233,0.3)] hover:shadow-[0_0_22px_rgba(14,165,233,0.65)] border border-sky-400/20 active:scale-95 transition-all duration-150 disabled:opacity-50"
            >
              <PhoneCall size={14} className="stroke-[2.5]" />
              Call Next Patient
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        ) : (
          <DataTable
            rows={filtered}
            emptyText="No tokens found. Generate a token to start the queue."
            columns={[
              { key: 'token', header: 'Token Number', render: (row) => <span className="font-bold text-white">{row.tokenNumber}</span> },
              { key: 'appt', header: 'Appointment ID', render: (row) => row.appointmentId },
              { key: 'patient', header: 'Patient Name', render: (row) => row.patientName },
              { key: 'status', header: 'Status', render: (row) => <TokenStatusBadge status={row.status} /> },
              { key: 'time', header: 'Created Time', render: (row) => formatTime(row.createdAt) },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => (
                  <div className="flex flex-wrap gap-2 py-1">
                    {row.status === 'Waiting' && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleStatusUpdate(row.tokenId, 'Called')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-400 hover:to-sky-500 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(14,165,233,0.3)] hover:shadow-[0_0_22px_rgba(14,165,233,0.65)] border border-sky-400/20 active:scale-95 transition-all duration-150"
                      >
                        <PhoneCall size={12} className="stroke-[2.5]" />
                        Call Patient
                      </button>
                    )}
                    {row.status === 'Called' && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleStatusUpdate(row.tokenId, 'In Consultation')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_0_22px_rgba(99,102,241,0.65)] border border-indigo-400/20 active:scale-95 transition-all duration-150"
                      >
                        <UserCheck size={12} className="stroke-[2.5]" />
                        In Consultation
                      </button>
                    )}
                    {(row.status === 'Called' || row.status === 'In Consultation') && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleStatusUpdate(row.tokenId, 'Completed')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_22px_rgba(16,185,129,0.65)] border border-emerald-400/20 active:scale-95 transition-all duration-150"
                      >
                        <CheckCircle2 size={12} className="stroke-[2.5]" />
                        Completed
                      </button>
                    )}
                    {row.status !== 'Completed' && row.status !== 'Cancelled' && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleStatusUpdate(row.tokenId, 'Cancelled')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(244,63,94,0.3)] hover:shadow-[0_0_22px_rgba(244,63,94,0.65)] border border-rose-400/20 active:scale-95 transition-all duration-150"
                      >
                        <XCircle size={12} className="stroke-[2.5]" />
                        Cancel
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>

      {generateOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setGenerateOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Generate Token</h3>
            <div className="space-y-3 text-xs text-slate-300">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Select Appointment</label>
                <select
                  value={selectedAppointment}
                  onChange={(e) => setSelectedAppointment(e.target.value)}
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Choose appointment</option>
                  {appointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id} — {a.patientName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGenerateOpen(false)}
                  className="flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedAppointment || actionLoading}
                  onClick={handleGenerate}
                  className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {actionLoading ? 'Generating...' : 'Generate'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
