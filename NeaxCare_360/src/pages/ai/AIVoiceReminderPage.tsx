import { useState, useEffect, useCallback } from 'react';
import {
  Phone,
  Calendar,
  Clock,
  RotateCcw,
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  RefreshCw,
  Plus,
  Eye,
  User,
  Hash,
  Globe,
  TrendingUp,
  FileText,
  X,
  Check,
  PhoneCall
} from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { Pagination } from '@/components/ui/Pagination';
import { toast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import {
  voiceReminderService,
  VoiceCallItem,
  CallAnalyticsResponse,
} from '@/services/voiceReminderService';

import { listPatientsApi, listAppointmentsApi } from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIVoiceReminderPage() {
  // State for APIs
  const [analytics, setAnalytics] = useState<CallAnalyticsResponse>({});
  const [pendingCalls, setPendingCalls] = useState<VoiceCallItem[]>([]);
  const [historyItems, setHistoryItems] = useState<VoiceCallItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Patients & Appointments lists for modal dropdown
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [filteredAppointments, setFilteredAppointments] = useState<any[]>([]);
  const [loadingModalData, setLoadingModalData] = useState(false);
  
  // Loading states
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [loadingPending, setLoadingPending] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Pagination & Filters State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [patientIdFilter, setPatientIdFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected Call Drawer & Modals State
  const [selectedCall, setSelectedCall] = useState<VoiceCallItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);

  useOverlayScrollLockAny(
    isScheduleModalOpen,
    isDrawerOpen,
    isConfirmModalOpen,
    isCancelModalOpen,
    isRescheduleModalOpen,
  );
  const [actionCallItem, setActionCallItem] = useState<VoiceCallItem | null>(null);

  // Form states & Action loading
  const [submittingAction, setSubmittingAction] = useState(false);

  // Schedule Call Form
  const [schedPatientId, setSchedPatientId] = useState('');
  const [schedAptId, setSchedAptId] = useState('');
  const [schedPhone, setSchedPhone] = useState('');
  const [schedCallType, setSchedCallType] = useState('reminder');
  const [schedLanguage, setSchedLanguage] = useState('en');
  const [schedDateTime, setSchedDateTime] = useState('');

  // Confirm/Cancel/Reschedule Form State
  const [confirmResponseVal, setConfirmResponseVal] = useState('yes');
  const [cancelResponseVal, setCancelResponseVal] = useState('no');
  const [reschedDateTime, setReschedDateTime] = useState('');

  // API Call Loaders
  const loadAnalyticsData = useCallback(async () => {
    try {
      setLoadingAnalytics(true);
      const data = await voiceReminderService.getAnalytics();
      setAnalytics(data);
    } catch (err: any) {
      console.error('Analytics load error:', err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  const loadPendingData = useCallback(async () => {
    try {
      setLoadingPending(true);
      const data = await voiceReminderService.getPendingCalls();
      setPendingCalls(data);
    } catch (err: any) {
      console.error('Pending calls load error:', err);
    } finally {
      setLoadingPending(false);
    }
  }, []);

  const loadHistoryData = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const pid = patientIdFilter ? parseInt(patientIdFilter, 10) : undefined;
      const res = await voiceReminderService.getCallHistory({
        page: currentPage,
        size: pageSize,
        patient_id: pid,
        call_status: statusFilter,
      });
      setHistoryItems(res.items);
      setTotalItems(res.total);
      setTotalPages(res.pages);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load call history');
      setHistoryItems([]);
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      setLoadingHistory(false);
    }
  }, [currentPage, pageSize, patientIdFilter, statusFilter]);

  // Master refresh
  const handleMasterRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([loadAnalyticsData(), loadPendingData(), loadHistoryData()]);
    setIsRefreshing(false);
    toast.success('Voice Reminder data refreshed');
  };

  // Fetch Patients & Appointments when Schedule Modal opens
  useEffect(() => {
    if (isScheduleModalOpen) {
      const fetchModalLists = async () => {
        setLoadingModalData(true);
        try {
          const [pRes, aRes] = await Promise.all([
            listPatientsApi({ page: 1, size: 500 }),
            listAppointmentsApi({ page: 1, size: 500 }),
          ]);

          const rawPatients = pRes?.data;
          const patients = Array.isArray(rawPatients)
            ? rawPatients
            : Array.isArray((rawPatients as any)?.items)
            ? (rawPatients as any).items
            : [];

          const rawAppts = aRes?.data;
          const appointments = Array.isArray(rawAppts)
            ? rawAppts
            : Array.isArray((rawAppts as any)?.items)
            ? (rawAppts as any).items
            : [];

          setPatientsList(patients);
          setAppointmentsList(appointments);
        } catch (err) {
          console.error('Failed to load patients/appointments:', err);
        } finally {
          setLoadingModalData(false);
        }
      };
      fetchModalLists();
    }
  }, [isScheduleModalOpen]);

  // Handle Patient selection change in modal
  const handlePatientSelect = (patientIdStr: string) => {
    setSchedPatientId(patientIdStr);
    setSchedAptId('');

    if (!patientIdStr) {
      setFilteredAppointments([]);
      setSchedPhone('');
      return;
    }

    const pid = parseInt(patientIdStr, 10);
    const foundPatient = patientsList.find((p: any) => String(p.id) === String(patientIdStr) || p.id === pid);
    if (foundPatient && (foundPatient.phone || foundPatient.mobile || foundPatient.phone_number)) {
      setSchedPhone(foundPatient.phone || foundPatient.mobile || foundPatient.phone_number);
    }

    // Filter appointments belonging to selected patient
    const matchingAppts = appointmentsList.filter((a: any) => {
      const aPid = a.patient_id || a.patient?.id;
      return String(aPid) === String(patientIdStr) || aPid === pid;
    });

    setFilteredAppointments(matchingAppts);

    // If matching appointment found, pre-select the first one
    if (matchingAppts.length > 0) {
      const firstAppt = matchingAppts[0];
      const apptId = firstAppt.id || firstAppt.appointment_id;
      if (apptId) setSchedAptId(String(apptId));
      if (firstAppt.date || firstAppt.scheduled_time || firstAppt.appointment_date) {
        const rawTime = firstAppt.scheduled_time || `${firstAppt.date}T${firstAppt.time || '09:00'}`;
        try {
          const d = new Date(rawTime);
          if (!isNaN(d.getTime())) {
            setSchedDateTime(d.toISOString().slice(0, 16));
          }
        } catch (e) {
          // ignore date parse fallback
        }
      }
    }
  };

  // Handle Appointment selection change
  const handleAppointmentSelect = (apptIdStr: string) => {
    setSchedAptId(apptIdStr);
    if (!apptIdStr) return;

    const foundAppt = appointmentsList.find((a: any) => String(a.id || a.appointment_id) === String(apptIdStr));
    if (foundAppt && (foundAppt.date || foundAppt.scheduled_time || foundAppt.appointment_date)) {
      const rawTime = foundAppt.scheduled_time || `${foundAppt.date}T${foundAppt.time || '09:00'}`;
      try {
        const d = new Date(rawTime);
        if (!isNaN(d.getTime())) {
          setSchedDateTime(d.toISOString().slice(0, 16));
        }
      } catch (e) {
        // ignore date parse fallback
      }
    }
  };

  useEffect(() => {
    loadAnalyticsData();
    loadPendingData();
  }, [loadAnalyticsData, loadPendingData]);

  useEffect(() => {
    loadHistoryData();
  }, [loadHistoryData]);

  // Handle Start Call
  const handleStartCall = async (callId: number) => {
    try {
      setSubmittingAction(true);
      await voiceReminderService.startCall({ call_id: callId });
      toast.success('Call started successfully');
      loadPendingData();
      loadAnalyticsData();
      loadHistoryData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to start call');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Retry Call
  const handleRetryCall = async (callId: number) => {
    try {
      setSubmittingAction(true);
      await voiceReminderService.retryCall({ call_id: callId });
      toast.success('Call retry initiated successfully');
      loadPendingData();
      loadAnalyticsData();
      loadHistoryData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to retry call');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Schedule Submit
  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedPatientId || !schedAptId || !schedPhone || !schedDateTime) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      setSubmittingAction(true);
      const isoTime = new Date(schedDateTime).toISOString();
      await voiceReminderService.scheduleCall({
        patient_id: parseInt(schedPatientId, 10),
        appointment_id: parseInt(schedAptId, 10),
        phone_number: schedPhone,
        call_type: schedCallType,
        language: schedLanguage,
        scheduled_time: isoTime,
      });

      toast.success('Voice reminder scheduled successfully.');
      setIsScheduleModalOpen(false);
      setSchedPatientId('');
      setSchedAptId('');
      setSchedPhone('');
      setSchedDateTime('');
      loadPendingData();
      loadHistoryData();
      loadAnalyticsData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to schedule voice reminder.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Confirm Appointment Submit
  const handleConfirmSubmit = async () => {
    if (!actionCallItem) return;
    const callId = actionCallItem.id || actionCallItem.call_id;
    if (!callId) return;

    try {
      setSubmittingAction(true);
      await voiceReminderService.confirmAppointment({
        call_id: callId,
        response_value: confirmResponseVal,
      });
      toast.success('Appointment confirmed successfully.');
      setIsConfirmModalOpen(false);
      setActionCallItem(null);
      loadHistoryData();
      loadAnalyticsData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to confirm appointment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Cancel Appointment Submit
  const handleCancelSubmit = async () => {
    if (!actionCallItem) return;
    const callId = actionCallItem.id || actionCallItem.call_id;
    if (!callId) return;

    try {
      setSubmittingAction(true);
      await voiceReminderService.cancelAppointment({
        call_id: callId,
        response_value: cancelResponseVal,
      });
      toast.success('Appointment cancelled successfully.');
      setIsCancelModalOpen(false);
      setActionCallItem(null);
      loadHistoryData();
      loadPendingData();
      loadAnalyticsData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to cancel appointment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Handle Reschedule Appointment Submit
  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionCallItem || !reschedDateTime) {
      toast.error('Please select a valid new date and time');
      return;
    }
    const callId = actionCallItem.id || actionCallItem.call_id;
    if (!callId) return;

    try {
      setSubmittingAction(true);
      const isoTime = new Date(reschedDateTime).toISOString();
      await voiceReminderService.rescheduleAppointment({
        call_id: callId,
        new_scheduled_time: isoTime,
      });
      toast.success('Appointment rescheduled successfully.');
      setIsRescheduleModalOpen(false);
      setActionCallItem(null);
      setReschedDateTime('');
      loadHistoryData();
      loadPendingData();
      loadAnalyticsData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to reschedule appointment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Status Badge Mapper
  const getStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    let style = 'bg-neutral-100 text-neutral-700 border-neutral-200';
    if (s === 'completed') style = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    else if (s === 'pending') style = 'bg-amber-50 text-amber-700 border-amber-200';
    else if (s === 'scheduled' || s === 'ringing' || s === 'in_progress') style = 'bg-indigo-50 text-indigo-700 border-indigo-200';
    else if (s === 'failed' || s === 'cancelled') style = 'bg-rose-50 text-rose-700 border-rose-200';
    else if (s === 'busy' || s === 'no_answer') style = 'bg-orange-50 text-orange-700 border-orange-200';

    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize whitespace-nowrap ${style}`}>
        {status || 'Unknown'}
      </span>
    );
  };

  // Format confirmation rate
  const formatConfirmationRate = (rate?: number) => {
    if (rate === undefined || rate === null) return '0%';
    if (rate <= 1) return `${(rate * 100).toFixed(1)}%`;
    return `${rate.toFixed(1)}%`;
  };

  return (
    <>
      <AIModulePageShell
        title="Voice AI Reminders"
        subtitle="Manage automated patient appointment reminder calls and voice interactions."
        icon={Phone}
        lastUpdated={new Date().toLocaleString()}
        quickActionLabel="Schedule Call"
        onQuickAction={() => setIsScheduleModalOpen(true)}
        onRefresh={handleMasterRefresh}
        isRefreshing={isRefreshing}
        kpis={[
          { title: 'Total Calls', value: loadingAnalytics ? '...' : (analytics.total_calls ?? 0), trend: 'Real-time', icon: Phone, color: 'blue' },
          { title: 'Completed', value: loadingAnalytics ? '...' : (analytics.completed_calls ?? 0), trend: 'Resolved', icon: CheckCircle2, color: 'emerald' },
          { title: 'Failed', value: loadingAnalytics ? '...' : (analytics.failed_calls ?? 0), trend: 'Errors', icon: XCircle, color: 'rose' },
          { title: 'Pending', value: loadingAnalytics ? '...' : (analytics.pending_calls ?? 0), trend: 'Queued', icon: Clock, color: 'amber' },
        ]}
        main={
          <div className="space-y-6 text-left">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="rounded-xl border border-neutral-200 bg-white p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">Total Calls</span>
                <p className="text-xl font-black text-neutral-900 mt-1">{loadingAnalytics ? '...' : (analytics.total_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">Completed</span>
                <p className="text-xl font-black text-emerald-700 mt-1">{loadingAnalytics ? '...' : (analytics.completed_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">Failed</span>
                <p className="text-xl font-black text-rose-700 mt-1">{loadingAnalytics ? '...' : (analytics.failed_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">Pending</span>
                <p className="text-xl font-black text-amber-700 mt-1">{loadingAnalytics ? '...' : (analytics.pending_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-orange-100 bg-orange-50/50 p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">Busy</span>
                <p className="text-xl font-black text-orange-700 mt-1">{loadingAnalytics ? '...' : (analytics.busy_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 shadow-sm">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">No Answer</span>
                <p className="text-xl font-black text-indigo-700 mt-1">{loadingAnalytics ? '...' : (analytics.no_answer_calls ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-purple-100 bg-purple-50/50 p-3.5 shadow-sm col-span-2 sm:col-span-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600">Confirm Rate</span>
                <p className="text-xl font-black text-purple-700 mt-1">{loadingAnalytics ? '...' : formatConfirmationRate(analytics.confirmation_rate)}</p>
              </div>
            </div>

            {/* Analytics Section */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                <TrendingUp size={15} className="text-indigo-600" />
                Call Analytics & Breakdown
              </h3>

              {loadingAnalytics ? (
                <div className="py-8 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
                  <RefreshCw size={14} className="animate-spin text-indigo-600" />
                  Loading voice reminder analytics...
                </div>
              ) : !analytics.status_breakdown && !analytics.language_breakdown ? (
                <div className="py-8 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl">
                  No analytics data available
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Status Breakdown */}
                  <div className="bg-neutral-50/70 border border-neutral-100 rounded-xl p-4 space-y-3">
                    <span className="text-xs font-extrabold text-neutral-700 uppercase tracking-wider block">Status Breakdown</span>
                    {(() => {
                      const sb = analytics.status_breakdown;
                      let entries: [string, any][] = [];
                      if (Array.isArray(sb)) {
                        entries = sb.map((item: any) => [item.status || item.name || 'Unknown', item.count ?? item.value ?? 0]);
                      } else if (sb && typeof sb === 'object') {
                        entries = Object.entries(sb);
                      }
                      if (entries.length === 0) {
                        return <p className="text-xs text-neutral-400 italic">No status data available</p>;
                      }
                      return (
                        <div className="space-y-2">
                          {entries.map(([st, cnt]) => (
                            <div key={st} className="flex items-center justify-between text-xs">
                              <span className="capitalize text-neutral-600 font-medium">{String(st).replace('_', ' ')}</span>
                              <span className="font-bold text-neutral-900 bg-white px-2.5 py-0.5 rounded border border-neutral-200">
                                {typeof cnt === 'object' ? (cnt?.count ?? cnt?.value ?? JSON.stringify(cnt)) : String(cnt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Language Breakdown */}
                  <div className="bg-neutral-50/70 border border-neutral-100 rounded-xl p-4 space-y-3">
                    <span className="text-xs font-extrabold text-neutral-700 uppercase tracking-wider block">Language Breakdown</span>
                    {(() => {
                      const lb = analytics.language_breakdown;
                      let entries: [string, any][] = [];
                      if (Array.isArray(lb)) {
                        entries = lb.map((item: any) => [item.language || item.name || 'Unknown', item.count ?? item.value ?? 0]);
                      } else if (lb && typeof lb === 'object') {
                        entries = Object.entries(lb);
                      }
                      if (entries.length === 0) {
                        return <p className="text-xs text-neutral-400 italic">No language data available</p>;
                      }
                      return (
                        <div className="space-y-2">
                          {entries.map(([lang, cnt]) => (
                            <div key={lang} className="flex items-center justify-between text-xs">
                              <span className="uppercase text-neutral-600 font-medium">{String(lang)}</span>
                              <span className="font-bold text-neutral-900 bg-white px-2.5 py-0.5 rounded border border-neutral-200">
                                {typeof cnt === 'object' ? (cnt?.count ?? cnt?.value ?? JSON.stringify(cnt)) : String(cnt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Pending Calls Section */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <Clock size={15} className="text-amber-500" />
                    Pending Reminder Calls ({pendingCalls.length})
                  </h3>
                  <p className="text-[11px] text-neutral-400 mt-0.5">Calls currently queued or scheduled for dispatch</p>
                </div>
                <button
                  type="button"
                  onClick={loadPendingData}
                  className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 transition-colors"
                  title="Refresh Pending Calls"
                >
                  <RefreshCw size={14} className={loadingPending ? 'animate-spin' : ''} />
                </button>
              </div>

              <div className="overflow-x-auto no-scrollbar">
                {loadingPending ? (
                  <div className="py-10 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
                    <RefreshCw size={14} className="animate-spin text-indigo-600" />
                    Loading pending calls...
                  </div>
                ) : pendingCalls.length === 0 ? (
                  <div className="py-10 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl space-y-1">
                    <CheckCircle2 size={24} className="mx-auto text-emerald-500 opacity-60 mb-1" />
                    <p className="font-extrabold text-neutral-700">No pending voice calls</p>
                    <p className="text-[11px] text-neutral-400">There are currently no calls waiting to be processed.</p>
                  </div>
                ) : (
                  <table className="w-full min-w-[720px] table-auto text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-100 text-[10px] uppercase tracking-wider font-extrabold text-neutral-400">
                        <th className="py-2.5 pr-2">Patient / Phone</th>
                        <th className="py-2.5 pr-2">IDs (Patient / Apt)</th>
                        <th className="py-2.5 pr-2">Type / Lang</th>
                        <th className="py-2.5 pr-2">Scheduled Time</th>
                        <th className="py-2.5 pr-2">Status</th>
                        <th className="py-2.5 pr-2">Provider</th>
                        <th className="py-2.5 pr-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {pendingCalls.map((call, idx) => {
                        const callId = call.id || call.call_id;
                        return (
                          <tr key={callId || idx} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="py-3 pr-2">
                              <div className="font-bold text-neutral-900">{call.phone_number}</div>
                              <div className="text-[10px] text-neutral-400">ID: {callId || 'N/A'}</div>
                            </td>
                            <td className="py-3 pr-2 text-neutral-600 font-mono text-[11px]">
                              Pt: #{call.patient_id} • Apt: #{call.appointment_id}
                            </td>
                            <td className="py-3 pr-2">
                              <span className="font-semibold text-neutral-700 capitalize">{call.call_type || 'reminder'}</span>
                              <span className="ml-1.5 text-[10px] uppercase px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500 font-bold">
                                {call.language || 'en'}
                              </span>
                            </td>
                            <td className="py-3 pr-2 text-neutral-600 whitespace-nowrap">
                              {call.scheduled_time ? new Date(call.scheduled_time).toLocaleString() : 'Immediate'}
                            </td>
                            <td className="py-3 pr-2">{getStatusBadge(call.call_status)}</td>
                            <td className="py-3 pr-2 text-neutral-500 font-mono text-[11px]">{call.provider || 'Twilio'}</td>
                            <td className="py-3 pr-2 text-right space-x-1.5 whitespace-nowrap">
                              {callId && (
                                <>
                                  <button
                                    type="button"
                                    disabled={submittingAction}
                                    onClick={() => handleStartCall(callId)}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                  >
                                    <Play size={10} />
                                    Start
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submittingAction}
                                    onClick={() => handleRetryCall(callId)}
                                    className="px-2.5 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-[10px] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                  >
                                    <RotateCcw size={10} />
                                    Retry
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Call History Section & Toolbar */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-neutral-100 pb-4">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-800 flex items-center gap-2">
                    <FileText size={15} className="text-indigo-600" />
                    Call History Logs ({totalItems})
                  </h3>
                  <p className="text-[11px] text-neutral-400 mt-0.5">Filterable history of all automated voice interaction records</p>
                </div>

                {/* Filters Toolbar */}
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-36">
                    <input
                      type="number"
                      placeholder="Patient ID"
                      value={patientIdFilter}
                      onChange={(e) => setPatientIdFilter(e.target.value)}
                      className="w-full pl-7 pr-2 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                    <Search size={12} className="absolute left-2.5 top-2.5 text-neutral-400" />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white text-neutral-700 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                    <option value="busy">Busy</option>
                    <option value="no_answer">No Answer</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  {(patientIdFilter || statusFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setPatientIdFilter('');
                        setStatusFilter('all');
                        setCurrentPage(1);
                      }}
                      className="px-2 py-1.5 text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto no-scrollbar">
                {loadingHistory ? (
                  <div className="py-12 text-center text-xs text-neutral-400 flex items-center justify-center gap-2">
                    <RefreshCw size={14} className="animate-spin text-indigo-600" />
                    Loading call history...
                  </div>
                ) : historyItems.length === 0 ? (
                  <div className="py-12 text-center text-xs text-neutral-400 border border-dashed border-neutral-200 rounded-xl space-y-1">
                    <AlertCircle size={24} className="mx-auto text-neutral-300 mb-1" />
                    <p className="font-extrabold text-neutral-700">No call history found</p>
                    <p className="text-[11px] text-neutral-400">Try changing your filters or schedule a new reminder.</p>
                  </div>
                ) : (
                  <table className="w-full min-w-[720px] table-auto text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-100 text-[10px] uppercase tracking-wider font-extrabold text-neutral-400">
                        <th className="py-2.5 pr-2">Call ID</th>
                        <th className="py-2.5 pr-2">Phone / Patient</th>
                        <th className="py-2.5 pr-2">Apt ID</th>
                        <th className="py-2.5 pr-2">Status</th>
                        <th className="py-2.5 pr-2">Scheduled / Created</th>
                        <th className="py-2.5 pr-2">Provider</th>
                        <th className="py-2.5 pr-2">AI Details</th>
                        <th className="py-2.5 pr-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {historyItems.map((item, idx) => {
                        const callId = item.id || item.call_id;
                        return (
                          <tr key={callId || idx} className="hover:bg-neutral-50/60 transition-colors">
                            <td className="py-3 pr-2 font-mono font-bold text-indigo-600">#{callId || 'N/A'}</td>
                            <td className="py-3 pr-2">
                              <div className="font-bold text-neutral-900">{item.phone_number}</div>
                              <div className="text-[10px] text-neutral-400">Pt ID: #{item.patient_id}</div>
                            </td>
                            <td className="py-3 pr-2 font-mono text-neutral-600">#{item.appointment_id}</td>
                            <td className="py-3 pr-2">{getStatusBadge(item.call_status)}</td>
                            <td className="py-3 pr-2 text-neutral-500 whitespace-nowrap">
                              <div className="font-medium text-neutral-700">{item.scheduled_time ? new Date(item.scheduled_time).toLocaleString() : 'N/A'}</div>
                              <div className="text-[10px] text-neutral-400">{item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</div>
                            </td>
                            <td className="py-3 pr-2 text-neutral-500 font-mono text-[11px]">{item.provider || 'Twilio'}</td>
                            <td className="py-3 pr-2">
                              <div className="flex items-center gap-1.5">
                                {item.booking_success && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                                    Booked
                                  </span>
                                )}
                                {item.transferred_to_reception && (
                                  <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-bold">
                                    Transferred
                                  </span>
                                )}
                                {item.faq_hit && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                                    FAQ
                                  </span>
                                )}
                                {!item.booking_success && !item.transferred_to_reception && !item.faq_hit && (
                                  <span className="text-[10px] text-neutral-400">-</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 pr-2 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCall(item);
                                  setIsDrawerOpen(true);
                                }}
                                className="px-2.5 py-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye size={11} />
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Controls */}
              {!loadingHistory && historyItems.length > 0 && (
                <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-neutral-100">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <span>Show</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(parseInt(e.target.value, 10));
                        setCurrentPage(1);
                      }}
                      className="px-2 py-1 border border-neutral-200 rounded bg-white text-xs text-neutral-700 font-medium"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                    <span>records per page</span>
                  </div>

                  <Pagination
                    page={currentPage}
                    totalPages={totalPages}
                    totalItems={totalItems}
                    pageSize={pageSize}
                    onPageChange={(p) => setCurrentPage(p)}
                  />
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Schedule Call Modal */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-md w-full p-6 space-y-4 text-left">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h3 className="font-extrabold text-sm text-neutral-900 flex items-center gap-2">
                <Plus size={16} className="text-indigo-600" />
                Schedule Voice Reminder
              </h3>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-600 rounded-lg hover:bg-neutral-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3 text-xs">
              {/* Select Patient Dropdown */}
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Select Patient *</label>
                <select
                  required
                  value={schedPatientId}
                  onChange={(e) => handlePatientSelect(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-xl bg-white focus:outline-none focus:border-indigo-500 font-medium"
                >
                  <option value="">-- Choose Patient --</option>
                  {loadingModalData ? (
                    <option value="" disabled>Loading patients list...</option>
                  ) : (
                    patientsList.map((p: any) => {
                      const pid = p.id;
                      const constructedName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
                      const name = constructedName || p.full_name || p.name || p.patient_name || `Patient #${pid}`;
                      const phone = p.phone || p.mobile || p.phone_number;
                      return (
                        <option key={pid} value={pid}>
                          {name} (ID: #{pid}){phone ? ` - ${phone}` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              {/* Select Appointment Dropdown */}
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Select Appointment *</label>
                <select
                  required
                  value={schedAptId}
                  onChange={(e) => handleAppointmentSelect(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-xl bg-white focus:outline-none focus:border-indigo-500 font-medium"
                >
                  <option value="">-- Choose Appointment --</option>
                  {!schedPatientId ? (
                    <option value="" disabled>Please select a patient first</option>
                  ) : filteredAppointments.length === 0 ? (
                    <option value="" disabled>No appointments found for this patient</option>
                  ) : (
                    filteredAppointments.map((a: any) => {
                      const apptId = a.id || a.appointment_id;
                      const dateStr = a.date || a.scheduled_time || a.appointment_date || 'Date N/A';
                      const doctorStr = a.doctor_name || a.doctor ? ` - Dr. ${a.doctor_name || a.doctor}` : '';
                      return (
                        <option key={apptId} value={apptId}>
                          Apt #{apptId} ({dateStr}){doctorStr}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="+919876543210"
                  value={schedPhone}
                  onChange={(e) => setSchedPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Call Type</label>
                  <select
                    value={schedCallType}
                    onChange={(e) => setSchedCallType(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="reminder">Reminder</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Language</label>
                  <select
                    value={schedLanguage}
                    onChange={(e) => setSchedLanguage(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="en">English (en)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="mr">Marathi (mr)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Scheduled Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={schedDateTime}
                  onChange={(e) => setSchedDateTime(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-600 font-bold hover:bg-neutral-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submittingAction ? 'Scheduling...' : 'Schedule Call'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Call Details Drawer */}
      {isDrawerOpen && selectedCall && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col p-6 space-y-6 text-left overflow-y-auto no-scrollbar">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-4">
              <div>
                <h3 className="font-black text-base text-neutral-900 flex items-center gap-2">
                  <PhoneCall size={18} className="text-indigo-600" />
                  Call Log #{selectedCall.id || selectedCall.call_id || 'N/A'}
                </h3>
                <span className="text-[11px] text-neutral-400">Detailed voice reminder telemetry</span>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-600 rounded-lg hover:bg-neutral-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Status Banner */}
            <div className="p-3.5 rounded-xl border bg-neutral-50 border-neutral-200 flex justify-between items-center">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400 block">Status</span>
                <span className="font-extrabold text-neutral-800 text-xs">{selectedCall.call_status}</span>
              </div>
              <div>{getStatusBadge(selectedCall.call_status)}</div>
            </div>

            {/* Basic Info */}
            <div className="space-y-3 text-xs">
              <h4 className="font-extrabold text-neutral-800 uppercase tracking-wider text-[10px] text-indigo-600">Basic Information</h4>
              <div className="grid grid-cols-2 gap-3 bg-neutral-50/70 p-3.5 rounded-xl border border-neutral-100">
                <div>
                  <span className="text-neutral-400 text-[10px] block">Phone Number</span>
                  <span className="font-bold text-neutral-800">{selectedCall.phone_number}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Patient ID</span>
                  <span className="font-bold text-neutral-800">#{selectedCall.patient_id}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Appointment ID</span>
                  <span className="font-bold text-neutral-800">#{selectedCall.appointment_id}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Hospital ID</span>
                  <span className="font-bold text-neutral-800">#{selectedCall.hospital_id ?? 'N/A'}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Call Type</span>
                  <span className="font-semibold text-neutral-700 capitalize">{selectedCall.call_type}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Language</span>
                  <span className="font-semibold text-neutral-700 uppercase">{selectedCall.language}</span>
                </div>
              </div>
            </div>

            {/* AI & Provider Telemetry */}
            <div className="space-y-3 text-xs">
              <h4 className="font-extrabold text-neutral-800 uppercase tracking-wider text-[10px] text-indigo-600">AI & Provider Telemetry</h4>
              <div className="grid grid-cols-2 gap-3 bg-neutral-50/70 p-3.5 rounded-xl border border-neutral-100">
                <div>
                  <span className="text-neutral-400 text-[10px] block">Provider</span>
                  <span className="font-mono font-bold text-neutral-800">{selectedCall.provider || 'Twilio'}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Retry Count</span>
                  <span className="font-bold text-neutral-800">{selectedCall.retry_count}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">FAQ Hit</span>
                  <span className="font-bold text-neutral-800">{selectedCall.faq_hit ? 'Yes' : 'No'}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">AI Fallback</span>
                  <span className="font-bold text-neutral-800">{selectedCall.ai_fallback ? 'Yes' : 'No'}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Transferred to Reception</span>
                  <span className="font-bold text-neutral-800">{selectedCall.transferred_to_reception ? 'Yes' : 'No'}</span>
                </div>
                <div>
                  <span className="text-neutral-400 text-[10px] block">Booking Outcome</span>
                  <span className="font-bold text-neutral-800">{selectedCall.booking_success ? 'Successful' : 'Pending / None'}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions for this appointment call */}
            <div className="space-y-2 pt-2 border-t border-neutral-100 text-xs">
              <h4 className="font-extrabold text-neutral-800 uppercase tracking-wider text-[10px] text-neutral-400">Appointment Actions</h4>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActionCallItem(selectedCall);
                    setIsConfirmModalOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 transition-colors flex items-center justify-between"
                >
                  <span>Confirm Appointment</span>
                  <Check size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionCallItem(selectedCall);
                    setIsRescheduleModalOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 transition-colors flex items-center justify-between"
                >
                  <span>Reschedule Appointment</span>
                  <Calendar size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionCallItem(selectedCall);
                    setIsCancelModalOpen(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 transition-colors flex items-center justify-between"
                >
                  <span>Cancel Appointment</span>
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Appointment Modal */}
      {isConfirmModalOpen && actionCallItem && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 text-left">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="font-extrabold text-sm text-neutral-900 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
              Confirm Appointment
            </h3>
            <p className="text-neutral-600">
              Confirm appointment for call <strong>#{actionCallItem.id || actionCallItem.call_id}</strong> (Patient #{actionCallItem.patient_id}).
            </p>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Response Value</label>
              <input
                type="text"
                value={confirmResponseVal}
                onChange={(e) => setConfirmResponseVal(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-600 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={handleConfirmSubmit}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
              >
                {submittingAction ? 'Confirming...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Appointment Modal */}
      {isCancelModalOpen && actionCallItem && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 text-left">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="font-extrabold text-sm text-rose-600 flex items-center gap-2">
              <XCircle size={16} />
              Cancel Appointment?
            </h3>
            <p className="text-neutral-600">
              Are you sure you want to cancel the appointment linked to call <strong>#{actionCallItem.id || actionCallItem.call_id}</strong>?
            </p>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Response Value</label>
              <input
                type="text"
                value={cancelResponseVal}
                onChange={(e) => setCancelResponseVal(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-600 hover:bg-neutral-50"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={handleCancelSubmit}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
              >
                {submittingAction ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Appointment Modal */}
      {isRescheduleModalOpen && actionCallItem && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center p-4 text-left">
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="font-extrabold text-sm text-neutral-900 flex items-center gap-2">
              <Calendar size={16} className="text-indigo-600" />
              Reschedule Appointment
            </h3>
            <p className="text-neutral-600">
              Select new date and time for call <strong>#{actionCallItem.id || actionCallItem.call_id}</strong>.
            </p>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">New Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={reschedDateTime}
                  onChange={(e) => setReschedDateTime(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRescheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 font-bold text-neutral-600 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
                >
                  {submittingAction ? 'Rescheduling...' : 'Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
