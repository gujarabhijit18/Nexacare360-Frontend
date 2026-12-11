import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Users, Activity, Loader2, FileText, X, FlaskConical, AlertTriangle, TestTube, Pill, Clock, Check } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { GlassCard } from '@/components/cards/GlassCard';
import {
  getDoctorDashboardApi,
  listPatientsApi,
  listDoctorsApi,
  listDepartmentsApi,
  listLabTestsApi,
  getPatientByIdApi,
  getLabTestByIdApi,
} from '@/api/api';
import type { DoctorDashboardData, PendingLabReportItem } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';

export function DoctorDashboard() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [dashboardData, setDashboardData] = useState<DoctorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [labTests, setLabTests] = useState<any[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<any | null>(null);
  const [selectedPendingReport, setSelectedPendingReport] = useState<PendingLabReportItem | null>(null);
  const [patientNameMap, setPatientNameMap] = useState<Record<string, string>>({});
  const [labTestNameMap, setLabTestNameMap] = useState<Record<string, string>>({});
  const fetchingPatientIdsRef = useRef<Set<string>>(new Set());
  const fetchingLabTestIdsRef = useRef<Set<string>>(new Set());

  useOverlayScrollLockAny(!!selectedAppointment, !!selectedPendingReport);

  const translateStatus = (status?: string) => {
    if (!status) return status || '';
    const norm = status.toLowerCase().replace(/[\s-]+/g, '_');
    return t(`doctorDashboard.statuses.${norm}`, status);
  };

  const translatePriority = (priority?: string) => {
    if (!priority) return t('doctorDashboard.statuses.normal', 'Normal');
    const norm = priority.toLowerCase().replace(/[\s-]+/g, '_');
    return t(`doctorDashboard.statuses.${norm}`, priority);
  };

  const fetchDashboardData = useCallback(async (isManual = false) => {
    if (isManual) {
      setIsRefreshing(true);
      fetchingPatientIdsRef.current.clear();
      fetchingLabTestIdsRef.current.clear();
    } else {
      setLoading(true);
    }

    const applyCached = () => {
      const snapshot = readOfflinePageSnapshot<{
        dashboardData: DoctorDashboardData | null;
        patients: any[];
        doctors: any[];
        departments: any[];
        labTests: any[];
      }>(OFFLINE_PAGE_IDS.doctorDashboard);
      if (!snapshot?.data) return false;
      setDashboardData(snapshot.data.dashboardData);
      setPatients(snapshot.data.patients || []);
      setDoctors(snapshot.data.doctors || []);
      setDepartments(snapshot.data.departments || []);
      setLabTests(snapshot.data.labTests || []);
      return true;
    };

    if (isBrowserOffline()) {
      applyCached();
      if (isManual) setIsRefreshing(false);
      else setLoading(false);
      return;
    }

    try {
      const [dashRes, patientsRes, doctorsRes, deptsRes, labTestsRes] = await Promise.all([
        getDoctorDashboardApi(),
        listPatientsApi({ page: 1, size: 200 }),
        listDoctorsApi({ page: 1, size: 200 }),
        listDepartmentsApi({ page: 1, size: 100 }),
        listLabTestsApi({ page: 1, size: 200 }).catch(() => null),
      ]);

      if (dashRes?.success && dashRes?.data) {
        setDashboardData(dashRes.data);
      } else if (dashRes?.data) {
        setDashboardData(dashRes.data);
      }

      if (patientsRes?.success && patientsRes?.data) {
        const pData = patientsRes.data as any;
        setPatients(Array.isArray(pData) ? pData : (pData.items || pData.data || []));
      }

      if (doctorsRes?.success && doctorsRes?.data) {
        const dData = doctorsRes.data as any;
        setDoctors(Array.isArray(dData) ? dData : (dData.items || dData.data || []));
      }

      if (deptsRes?.success && deptsRes?.data) {
        const deptData = deptsRes.data as any;
        setDepartments(Array.isArray(deptData) ? deptData : (deptData.items || deptData.data || []));
      }

      const nextPatients = patientsRes?.success && patientsRes?.data
        ? (Array.isArray(patientsRes.data) ? patientsRes.data : ((patientsRes.data as any).items || (patientsRes.data as any).data || []))
        : [];
      const nextDoctors = doctorsRes?.success && doctorsRes?.data
        ? (Array.isArray(doctorsRes.data) ? doctorsRes.data : ((doctorsRes.data as any).items || (doctorsRes.data as any).data || []))
        : [];
      const nextDepts = deptsRes?.success && deptsRes?.data
        ? (Array.isArray(deptsRes.data) ? deptsRes.data : ((deptsRes.data as any).items || (deptsRes.data as any).data || []))
        : [];
      const nextLab = labTestsRes?.success && labTestsRes?.data
        ? (Array.isArray(labTestsRes.data) ? labTestsRes.data : ((labTestsRes.data as any).items || (labTestsRes.data as any).data || []))
        : [];
      const nextDash = (dashRes?.success && dashRes?.data) || dashRes?.data || null;

      if (nextDash) setDashboardData(nextDash);
      if (nextPatients.length) setPatients(nextPatients);
      if (nextDoctors.length) setDoctors(nextDoctors);
      if (nextDepts.length) setDepartments(nextDepts);
      if (nextLab.length) setLabTests(nextLab);

      if (nextDash || nextPatients.length) {
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.doctorDashboard, {
          dashboardData: nextDash,
          patients: nextPatients,
          doctors: nextDoctors,
          departments: nextDepts,
          labTests: nextLab,
        });
      }

      if (isManual) {
        toast.success(t('doctorDashboard.toasts.refreshSuccess', 'Dashboard data refreshed successfully'));
      }
    } catch (err) {
      console.error('Failed to fetch dashboard and list data:', err);
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        applyCached();
      } else if (isManual) {
        toast.error(t('doctorDashboard.toasts.refreshError', 'Failed to refresh dashboard data'));
      }
    } finally {
      if (isManual) {
        setIsRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, [toast, t]);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  const extractPatientName = (p: any): string => {
    if (!p) return '';
    if (typeof p === 'string' && p.trim()) return p.trim();
    const direct = p.patient_name || p.patientName || p.full_name || p.fullName || p.name;
    if (direct && typeof direct === 'string' && direct.trim()) return direct.trim();
    const composed = `${p.first_name || p.firstName || ''} ${p.last_name || p.lastName || ''}`.trim();
    if (composed) return composed;
    return '';
  };

  const extractLabTestName = (lt: any): string => {
    if (!lt) return '';
    if (typeof lt === 'string' && lt.trim()) return lt.trim();
    const direct = lt.test_name || lt.testName || lt.name || lt.title || lt.lab_test_name || lt.labTestName;
    if (direct && typeof direct === 'string' && direct.trim()) return direct.trim();
    return '';
  };

  const getPatientName = (patientId?: number | string, itemOrBackendName?: any) => {
    if (typeof itemOrBackendName === 'string' && itemOrBackendName.trim()) {
      return itemOrBackendName.trim();
    }
    if (itemOrBackendName && typeof itemOrBackendName === 'object') {
      const direct =
        itemOrBackendName.patient_name ||
        itemOrBackendName.patientName ||
        itemOrBackendName.patient_full_name ||
        itemOrBackendName.patientFullName ||
        itemOrBackendName.patient?.patient_name ||
        itemOrBackendName.patient?.full_name ||
        itemOrBackendName.patient?.name ||
        itemOrBackendName.patient_details?.name ||
        itemOrBackendName.patient_details?.full_name ||
        itemOrBackendName.patient_details?.patient_name;
      if (direct && typeof direct === 'string' && direct.trim()) {
        return direct.trim();
      }
      if (itemOrBackendName.patient) {
        const fromPatient = extractPatientName(itemOrBackendName.patient);
        if (fromPatient) return fromPatient;
      }
      if (itemOrBackendName.patient_details) {
        const fromDetails = extractPatientName(itemOrBackendName.patient_details);
        if (fromDetails) return fromDetails;
      }
    }
    const pidStr = String(patientId ?? '').trim();
    if (pidStr && patientNameMap[pidStr]) {
      return patientNameMap[pidStr];
    }
    if (pidStr) {
      const patient = patients.find(
        (p) =>
          String(p.id ?? '') === pidStr ||
          String(p.patient_id ?? '') === pidStr ||
          String(p._id ?? '') === pidStr ||
          String(p.patientId ?? '') === pidStr
      );
      if (patient) {
        const extracted = extractPatientName(patient);
        if (extracted) return extracted;
      }
    }
    return pidStr ? `Patient ID: ${pidStr}` : '—';
  };

  const getDoctorName = (doctorId: number) => {
    const doctor = doctors.find((d) => String(d.id) === String(doctorId));
    if (doctor) {
      return `Dr. ${doctor.first_name || ''} ${doctor.last_name || ''}`.trim();
    }
    return `Doctor ID: ${doctorId}`;
  };

  const getDepartmentName = (deptId: number) => {
    const dept = departments.find((d) => String(d.department_id) === String(deptId));
    if (dept) {
      return dept.department_name;
    }
    return `Department ID: ${deptId}`;
  };

  const getLabTestName = (labTestId?: number | string, itemOrBackendName?: any) => {
    if (typeof itemOrBackendName === 'string' && itemOrBackendName.trim()) {
      return itemOrBackendName.trim();
    }
    if (itemOrBackendName && typeof itemOrBackendName === 'object') {
      const direct =
        itemOrBackendName.lab_test_name ||
        itemOrBackendName.labTestName ||
        itemOrBackendName.test_name ||
        itemOrBackendName.testName ||
        itemOrBackendName.lab_test?.test_name ||
        itemOrBackendName.lab_test?.name ||
        itemOrBackendName.test?.test_name ||
        itemOrBackendName.test?.name;
      if (direct && typeof direct === 'string' && direct.trim()) {
        return direct.trim();
      }
      if (itemOrBackendName.lab_test) {
        const fromLt = extractLabTestName(itemOrBackendName.lab_test);
        if (fromLt) return fromLt;
      }
      if (itemOrBackendName.test) {
        const fromTest = extractLabTestName(itemOrBackendName.test);
        if (fromTest) return fromTest;
      }
    }
    const ltidStr = String(labTestId ?? '').trim();
    if (ltidStr && labTestNameMap[ltidStr]) {
      return labTestNameMap[ltidStr];
    }
    if (ltidStr) {
      const labTest = labTests.find(
        (lt) =>
          String(lt.id ?? '') === ltidStr ||
          String(lt.lab_test_id ?? '') === ltidStr ||
          String(lt.test_id ?? '') === ltidStr ||
          String(lt.labTestId ?? '') === ltidStr
      );
      if (labTest) {
        const extracted = extractLabTestName(labTest);
        if (extracted) return extracted;
      }
    }
    return ltidStr ? `Lab Test #${ltidStr}` : '—';
  };

  const renderKpiValue = (value: React.ReactNode) => {
    if (loading) {
      return (
        <span className="inline-block h-6 w-12 bg-white/10 animate-pulse rounded mt-1" />
      );
    }
    return value;
  };

  const todayPatients = dashboardData ? String(dashboardData.today_patients ?? 0) : '0';
  const upcomingCount = dashboardData ? String(dashboardData.upcoming_appointments?.length || 0) : '0';
  const completedCount = dashboardData ? String(dashboardData.completed_consultations ?? 0) : '0';
  const pendingLabCount = dashboardData ? String(dashboardData.pending_lab_reports?.count ?? 0) : '0';
  const appointmentsList = dashboardData?.upcoming_appointments || [];
  const pendingLabReportsList = dashboardData?.pending_lab_reports?.recent || [];

  // Dynamically fetch missing patient and lab test details on demand
  useEffect(() => {
    const pendingList = dashboardData?.pending_lab_reports?.recent || [];
    const recentPrescriptions = dashboardData?.prescription_summary?.recent_prescriptions || [];

    const allPatientHolders: any[] = [...pendingList, ...recentPrescriptions];
    allPatientHolders.forEach((item) => {
      const pid = item.patient_id || item.patientId;
      if (!pid) return;
      const pidStr = String(pid).trim();
      if (!pidStr) return;

      const resolvedDirect =
        item.patient_name ||
        item.patient?.full_name ||
        item.patient?.name ||
        item.patient_details?.name;
      if (resolvedDirect) return;
      if (patientNameMap[pidStr]) return;
      if (fetchingPatientIdsRef.current.has(pidStr)) return;

      const foundInList = patients.some(
        (p) =>
          String(p.id ?? '') === pidStr ||
          String(p.patient_id ?? '') === pidStr ||
          String(p._id ?? '') === pidStr
      );
      if (foundInList) return;

      fetchingPatientIdsRef.current.add(pidStr);

      getPatientByIdApi(pidStr)
        .then((res: any) => {
          const p = res?.data || res?.patient || res;
          if (p) {
            const name = extractPatientName(p);
            if (name) {
              setPatientNameMap((prev) => ({ ...prev, [pidStr]: name }));
            }
          }
        })
        .catch((err) => {
          console.warn(`Could not dynamically fetch patient #${pidStr}:`, err);
        });
    });

    pendingList.forEach((item: any) => {
      const ltid = item.lab_test_id || item.labTestId;
      if (!ltid) return;
      const ltidStr = String(ltid).trim();
      if (!ltidStr) return;

      const resolvedDirect =
        item.lab_test_name ||
        item.test_name ||
        item.lab_test?.test_name ||
        item.lab_test?.name;
      if (resolvedDirect) return;
      if (labTestNameMap[ltidStr]) return;
      if (fetchingLabTestIdsRef.current.has(ltidStr)) return;

      const foundInList = labTests.some(
        (lt) =>
          String(lt.id ?? '') === ltidStr ||
          String(lt.lab_test_id ?? '') === ltidStr ||
          String(lt.test_id ?? '') === ltidStr
      );
      if (foundInList) return;

      fetchingLabTestIdsRef.current.add(ltidStr);

      getLabTestByIdApi(ltidStr)
        .then((res: any) => {
          const lt = res?.data || res?.test || res?.lab_test || res;
          if (lt) {
            const name = extractLabTestName(lt);
            if (name) {
              setLabTestNameMap((prev) => ({ ...prev, [ltidStr]: name }));
            }
          }
        })
        .catch((err) => {
          console.warn(`Could not dynamically fetch lab test #${ltidStr}:`, err);
        });
    });
  }, [dashboardData, patients, labTests, patientNameMap, labTestNameMap]);

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl md:text-3xl font-bold text-neutral-900 dark:text-white">
            {t('doctorDashboard.workspaceTitle', 'Doctor Workspace')}
          </h1>
          {loading && <Loader2 className="animate-spin text-neutral-400 h-5 w-5" />}
        </div>
        <div className="flex items-center gap-2">
          <RefreshButton
            onRefresh={() => fetchDashboardData(true)}
            loading={isRefreshing}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 lg:gap-5">
        <StatCard
          title={t('doctorDashboard.kpis.todaysPatients', "Today's Patients")}
          value={renderKpiValue(todayPatients) as any}
          hint={t('doctorDashboard.kpis.activePatientCount', 'Active patient count')}
          icon={Calendar}
          color="blue"
        />
        <StatCard
          title={t('doctorDashboard.kpis.upcoming', 'Upcoming')}
          value={renderKpiValue(upcomingCount) as any}
          hint={t('doctorDashboard.kpis.scheduledAppointments', 'Scheduled appointments')}
          icon={Users}
          color="cyan"
        />
        <StatCard
          title={t('doctorDashboard.kpis.completedConsultations', 'Completed Consultations')}
          value={renderKpiValue(completedCount) as any}
          hint={t('doctorDashboard.kpis.finishedConsultations', 'Finished consultations')}
          icon={Activity}
          color="rose"
        />
        <StatCard
          title={t('doctorDashboard.kpis.pendingLabReports', 'Pending Lab Reports')}
          value={renderKpiValue(pendingLabCount) as any}
          hint={t('doctorDashboard.kpis.awaitingLabCompletion', 'Awaiting lab completion')}
          icon={FlaskConical}
          color="amber"
        />
        <StatCard
          title={t('doctorDashboard.kpis.totalPrescriptions', 'Total Prescriptions')}
          value={renderKpiValue(dashboardData?.prescription_summary?.total_prescriptions ?? 0) as any}
          hint={t('doctorDashboard.kpis.generatedPrescriptions', 'Generated prescriptions')}
          icon={FileText}
          color="purple"
        />
      </div>

      <div className="space-y-6">
        <GlassCard>
          <div className="mb-4">
            <h4 className="font-bold text-sm text-white">
              {t('doctorDashboard.upcomingAppointments.title', 'Upcoming Appointments & Workspace Details')}
            </h4>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-48 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />
              ))}
            </div>
          ) : appointmentsList.length === 0 ? (
            <p className="text-sm text-neutral-400 py-8 text-center">
              {t('doctorDashboard.upcomingAppointments.empty', 'No appointments scheduled for today.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-300">
                <thead className="text-[10px] text-neutral-400 uppercase bg-white/[0.03] border-b border-white/5 font-bold">
                  <tr>
                    <th className="px-4 py-3">{t('doctorDashboard.upcomingAppointments.token', 'Token')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.upcomingAppointments.patient', 'Patient')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.upcomingAppointments.dateTime', 'Date & Time')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.upcomingAppointments.type', 'Type')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.upcomingAppointments.status', 'Status')}</th>
                    <th className="px-4 py-3 text-right">{t('doctorDashboard.upcomingAppointments.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {appointmentsList.map((a) => (
                    <tr key={a.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-blue-400">
                        {(a as any).queue_token || (a.token_number !== undefined && a.token_number !== null ? (String(a.token_number).startsWith('T-') ? a.token_number : `T-${a.token_number}`) : '—')}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {getPatientName(a.patient_id, a.patient_name)}
                      </td>
                      <td className="px-4 py-3">
                        <div>{a.appointment_date}</div>
                        <div className="text-[10px] text-neutral-500 font-mono mt-0.5">{a.appointment_time}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{a.appointment_type}</div>
                        <div className="text-[10px] text-neutral-500 mt-0.5">{a.consultation_type}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${a.appointment_status?.toLowerCase() === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : a.appointment_status?.toLowerCase() === 'cancelled'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                        >
                          {translateStatus(a.appointment_status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ViewActionButton
                          onClick={() => setSelectedAppointment(a)}
                          title={t('doctorDashboard.upcomingAppointments.viewAppointment', 'View Appointment')}
                          variant="dark"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-amber-400" />
                {t('doctorDashboard.pendingLabReports.title', 'Pending Lab Reports Details & List')}
              </h4>
              <p className="text-xs text-neutral-400 mt-1">
                {t('doctorDashboard.pendingLabReports.subtitle', 'Recent pending lab test reports awaiting lab processing and results')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {t('doctorDashboard.pendingLabReports.totalPending', 'Total Pending')}: {dashboardData?.pending_lab_reports?.count ?? pendingLabReportsList.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <StatCard
              title={t('doctorDashboard.pendingLabReports.pendingReports', 'Pending Reports')}
              value={dashboardData?.pending_lab_reports?.count ?? pendingLabReportsList.length}
              icon={FlaskConical}
              color="amber"
            />
            <StatCard
              title={t('doctorDashboard.pendingLabReports.urgentHighPriority', 'Urgent / High Priority')}
              value={pendingLabReportsList.filter((r) => ['urgent', 'high', 'stat', 'critical'].includes(r.priority?.toLowerCase())).length}
              icon={AlertTriangle}
              color="rose"
            />
            <StatCard
              title={t('doctorDashboard.pendingLabReports.sampleCollected', 'Sample Collected')}
              value={pendingLabReportsList.filter((r) => r.status?.toLowerCase() === 'sample_collected').length}
              icon={TestTube}
              color="cyan"
            />
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />
              ))}
            </div>
          ) : pendingLabReportsList.length === 0 ? (
            <p className="text-sm text-neutral-400 py-8 text-center">
              {t('doctorDashboard.pendingLabReports.empty', 'No pending lab reports at this time.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-300">
                <thead className="text-[10px] text-neutral-400 uppercase bg-white/[0.03] border-b border-white/5 font-bold">
                  <tr>
                    <th className="px-4 py-3">{t('doctorDashboard.pendingLabReports.patient', 'Patient')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.pendingLabReports.labTest', 'Lab Test')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.pendingLabReports.priority', 'Priority')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.pendingLabReports.status', 'Status')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.pendingLabReports.createdDate', 'Created Date')}</th>
                    <th className="px-4 py-3 text-right">{t('doctorDashboard.pendingLabReports.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pendingLabReportsList.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 font-medium text-white">
                        {getPatientName(item.patient_id, item)}
                      </td>
                      <td className="px-4 py-3 font-medium text-neutral-200">
                        {getLabTestName(item.lab_test_id, item)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border uppercase ${['urgent', 'high', 'stat', 'critical'].includes(item.priority?.toLowerCase())
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 font-bold'
                            : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            }`}
                        >
                          {translatePriority(item.priority)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${item.status?.toLowerCase() === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : item.status?.toLowerCase() === 'sample_collected'
                              ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                              : item.status?.toLowerCase() === 'in_progress'
                                ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                        >
                          {translateStatus(item.status ? item.status.replace(/_/g, ' ') : 'Pending')}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-neutral-400">
                        {item.created_at ? item.created_at.replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ViewActionButton
                          onClick={() => setSelectedPendingReport(item)}
                          title={t('doctorDashboard.pendingLabReports.viewDetails', 'View Lab Report Details')}
                          variant="dark"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="mb-4">
            <h4 className="font-bold text-sm text-white">
              {t('doctorDashboard.prescriptionsSummary.title', "Today's Prescriptions Summary & List")}
            </h4>
            <p className="text-xs text-neutral-400 mt-1">
              {t('doctorDashboard.prescriptionsSummary.subtitle', 'Recent prescriptions generated on')} {new Date().toLocaleDateString()}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <StatCard
              title={t('doctorDashboard.prescriptionsSummary.totalPrescriptions', 'Total Prescriptions')}
              value={dashboardData?.prescription_summary?.total_prescriptions ?? 0}
              icon={Pill}
              color="purple"
            />
            <StatCard
              title={t('doctorDashboard.prescriptionsSummary.pending', 'Pending')}
              value={dashboardData?.prescription_summary?.pending_prescriptions ?? 0}
              icon={Clock}
              color="amber"
            />
            <StatCard
              title={t('doctorDashboard.prescriptionsSummary.dispensed', 'Dispensed')}
              value={dashboardData?.prescription_summary?.dispensed_prescriptions ?? 0}
              icon={Check}
              color="emerald"
            />
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />
              ))}
            </div>
          ) : !dashboardData?.prescription_summary?.recent_prescriptions || dashboardData.prescription_summary.recent_prescriptions.length === 0 ? (
            <p className="text-sm text-neutral-400 py-8 text-center">
              {t('doctorDashboard.prescriptionsSummary.empty', 'No prescriptions generated for today.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-300">
                <thead className="text-[10px] text-neutral-400 uppercase bg-white/[0.03] border-b border-white/5 font-bold">
                  <tr>
                    <th className="px-4 py-3">{t('doctorDashboard.prescriptionsSummary.rxNumber', 'RX Number')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.prescriptionsSummary.patient', 'Patient')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.prescriptionsSummary.date', 'Date')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.prescriptionsSummary.instructions', 'Instructions')}</th>
                    <th className="px-4 py-3">{t('doctorDashboard.prescriptionsSummary.status', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {dashboardData.prescription_summary.recent_prescriptions.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-blue-400">
                        {p.prescription_number ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-medium text-white">
                        {getPatientName(p.patient_id, p)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono">{p.created_at ? p.created_at.split('T')[0] : '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[200px] truncate text-neutral-300" title={p.instructions || ''}>
                          {p.instructions || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${p.status?.toLowerCase() === 'dispensed'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : p.status?.toLowerCase() === 'cancelled'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : p.status?.toLowerCase() === 'pending'
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            }`}
                        >
                          {translateStatus(p.status || 'Active')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f19] p-6 shadow-2xl space-y-6 text-left">
            {/* Header */}
            <div className="flex justify-between items-start pb-4 border-b border-white/5">
              <div>
                <p className="text-xs text-neutral-400 font-mono">No: {selectedAppointment.appointment_number}</p>
                <h3 className="text-lg font-bold text-white mt-1">
                  {t('doctorDashboard.appointmentModal.title', 'Appointment Details')}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-neutral-400 hover:text-white transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content */}
            <div className="space-y-6">
              {/* Primary Info Row */}
              <div className="flex flex-wrap justify-between items-center gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                <div>
                  <p className="text-xs text-neutral-400">{t('doctorDashboard.appointmentModal.patientName', 'Patient Name')}</p>
                  <p className="text-xl font-bold text-white mt-1">
                    {getPatientName(selectedAppointment.patient_id, selectedAppointment.patient_name)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium border ${selectedAppointment.appointment_status?.toLowerCase() === 'completed'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : selectedAppointment.appointment_status?.toLowerCase() === 'cancelled'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}
                  >
                    {t('doctorDashboard.appointmentModal.statusLabel', 'Status')}: {translateStatus(selectedAppointment.appointment_status)}
                  </span>
                  {((selectedAppointment as any).queue_token || selectedAppointment.token_number !== undefined) && (
                    <span className="text-xs font-mono font-bold bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20">
                      {t('doctorDashboard.appointmentModal.tokenLabel', 'Token')}: {(selectedAppointment as any).queue_token || (String(selectedAppointment.token_number).startsWith('T-') ? selectedAppointment.token_number : `T-${selectedAppointment.token_number}`)}
                    </span>
                  )}
                  <span
                    className={`text-xs px-2 py-1 rounded border ${selectedAppointment.reminder_sent
                      ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                      : 'bg-neutral-500/10 text-neutral-400 border-neutral-500/20'
                      }`}
                  >
                    {t('doctorDashboard.appointmentModal.reminderLabel', 'Reminder')}: {selectedAppointment.reminder_sent ? t('doctorDashboard.appointmentModal.sent', 'Sent') : t('doctorDashboard.appointmentModal.notSent', 'Not Sent')}
                  </span>
                </div>
              </div>

              {/* Grid info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.appointmentModal.doctorDept', 'Doctor / Dept')}</p>
                  <p className="text-neutral-200">{getDoctorName(selectedAppointment.doctor_id)}</p>
                  <p className="text-neutral-400 text-xs">{getDepartmentName(selectedAppointment.department_id)}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.appointmentModal.dateTime', 'Date & Time')}</p>
                  <p className="text-neutral-200">{selectedAppointment.appointment_date}</p>
                  <p className="text-neutral-400 text-xs font-mono">{selectedAppointment.appointment_time}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.appointmentModal.typeConsultation', 'Type / Consultation')}</p>
                  <p className="text-neutral-200">{selectedAppointment.appointment_type}</p>
                  <p className="text-neutral-400 text-xs">{selectedAppointment.consultation_type}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.appointmentModal.timestamps', 'Timestamps')}</p>
                  <p className="text-neutral-300 text-xs font-mono">{t('doctorDashboard.appointmentModal.created', 'Created')}: {selectedAppointment.created_at}</p>
                  <p className="text-neutral-400 text-xs font-mono">{t('doctorDashboard.appointmentModal.updated', 'Updated')}: {selectedAppointment.updated_at}</p>
                </div>
              </div>

              {/* Symptoms and Notes */}
              {(selectedAppointment.symptoms || selectedAppointment.notes) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5 text-sm">
                  {selectedAppointment.symptoms && (
                    <div className="bg-white/[0.01] p-4 rounded-xl border border-white/5">
                      <p className="text-xs text-neutral-400 font-medium mb-1.5">{t('doctorDashboard.appointmentModal.symptoms', 'Symptoms')}</p>
                      <p className="text-neutral-300 italic">"{selectedAppointment.symptoms}"</p>
                    </div>
                  )}
                  {selectedAppointment.notes && (
                    <div className="bg-white/[0.01] p-4 rounded-xl border border-white/5">
                      <p className="text-xs text-neutral-400 font-medium mb-1.5">{t('doctorDashboard.appointmentModal.notesAiInsights', 'Notes / AI Insights')}</p>
                      <p className="text-neutral-300 whitespace-pre-line">{selectedAppointment.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-4 border-t border-white/5">
              <button
                onClick={() => setSelectedAppointment(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 hover:bg-neutral-200 dark:hover:bg-white/10 text-neutral-700 dark:text-white text-xs font-medium transition-all"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending Lab Report Detail Modal */}
      {selectedPendingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f19] p-6 shadow-2xl space-y-6 text-left">
            {/* Header */}
            <div className="flex justify-between items-start pb-4 border-b border-white/5">
              <div>
                <p className="text-xs text-amber-400 font-mono font-bold">{t('doctorDashboard.labReportModal.reportId', 'Report ID')}: #{selectedPendingReport.id}</p>
                <h3 className="text-lg font-bold text-white mt-1 flex items-center gap-2">
                  <FlaskConical className="h-5 w-5 text-amber-400" />
                  {t('doctorDashboard.labReportModal.title', 'Pending Lab Report Details')}
                </h3>
              </div>
              <button
                onClick={() => setSelectedPendingReport(null)}
                className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-neutral-400 hover:text-white transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content */}
            <div className="space-y-6">
              {/* Primary Info Row */}
              <div className="flex flex-wrap justify-between items-center gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                <div>
                  <p className="text-xs text-neutral-400">{t('doctorDashboard.labReportModal.patient', 'Patient')}</p>
                  <p className="text-lg font-bold text-white mt-1">
                    {getPatientName(selectedPendingReport.patient_id, selectedPendingReport)}
                  </p>
                  <p className="text-xs text-neutral-500 font-mono">{t('doctorDashboard.labReportModal.patientId', 'Patient ID')}: {selectedPendingReport.patient_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium border uppercase ${['urgent', 'high', 'stat', 'critical'].includes(selectedPendingReport.priority?.toLowerCase())
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 font-bold'
                      : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                      }`}
                  >
                    {t('doctorDashboard.labReportModal.priorityLabel', 'Priority')}: {translatePriority(selectedPendingReport.priority)}
                  </span>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium border ${selectedPendingReport.status?.toLowerCase() === 'completed'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : selectedPendingReport.status?.toLowerCase() === 'sample_collected'
                        ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}
                  >
                    {t('doctorDashboard.labReportModal.statusLabel', 'Status')}: {translateStatus(selectedPendingReport.status ? selectedPendingReport.status.replace(/_/g, ' ') : 'Pending')}
                  </span>
                </div>
              </div>

              {/* Detailed Fields Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="bg-white/[0.01] p-3.5 rounded-xl border border-white/5 space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.labReportModal.labTest', 'Lab Test')}</p>
                  <p className="text-neutral-100 font-semibold">
                    {getLabTestName(selectedPendingReport.lab_test_id, selectedPendingReport)}
                  </p>
                  <p className="text-xs text-neutral-500 font-mono">{t('doctorDashboard.labReportModal.labTestId', 'Lab Test ID')}: {selectedPendingReport.lab_test_id}</p>
                </div>

                <div className="bg-white/[0.01] p-3.5 rounded-xl border border-white/5 space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.labReportModal.appointmentReference', 'Appointment Reference')}</p>
                  <p className="text-neutral-100 font-mono font-semibold">
                    {selectedPendingReport.appointment_id ? `Appointment #${selectedPendingReport.appointment_id}` : 'None'}
                  </p>
                  <p className="text-xs text-neutral-500 font-mono">{t('doctorDashboard.labReportModal.appointmentId', 'Appointment ID')}: {selectedPendingReport.appointment_id ?? 'N/A'}</p>
                </div>

                <div className="bg-white/[0.01] p-3.5 rounded-xl border border-white/5 space-y-1">
                  <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.labReportModal.createdTimestamp', 'Created Timestamp')}</p>
                  <p className="text-neutral-300 text-xs font-mono">
                    {selectedPendingReport.created_at ? selectedPendingReport.created_at.replace('T', ' ') : '—'}
                  </p>
                </div>

                {selectedPendingReport.updated_at && (
                  <div className="bg-white/[0.01] p-3.5 rounded-xl border border-white/5 space-y-1">
                    <p className="text-xs text-neutral-400 font-medium">{t('doctorDashboard.labReportModal.updatedTimestamp', 'Updated Timestamp')}</p>
                    <p className="text-neutral-300 text-xs font-mono">
                      {selectedPendingReport.updated_at.replace('T', ' ')}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-4 border-t border-white/5">
              <button
                onClick={() => setSelectedPendingReport(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 hover:bg-neutral-200 dark:hover:bg-white/10 text-neutral-700 dark:text-white text-xs font-medium transition-all"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
