import React, { useState, useEffect } from 'react';
import { Calendar, Users, Activity, Loader2, FileText, Eye, X } from 'lucide-react';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { getDoctorDashboardApi, listPatientsApi, listDoctorsApi, listDepartmentsApi } from '@/api/api';
import type { DoctorDashboardData } from '@/api/api';

export function DoctorDashboard() {
  const [dashboardData, setDashboardData] = useState<DoctorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<any | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [dashRes, patientsRes, doctorsRes, deptsRes] = await Promise.all([
          getDoctorDashboardApi(),
          listPatientsApi({ page: 1, size: 200 }),
          listDoctorsApi({ page: 1, size: 200 }),
          listDepartmentsApi({ page: 1, size: 100 })
        ]);

        if (dashRes?.success && dashRes?.data) {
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
      } catch (err) {
        console.error('Failed to fetch dashboard and list data:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  const getPatientName = (patientId: number, backendPatientName?: string) => {
    if (backendPatientName) return backendPatientName;
    const patient = patients.find((p) => String(p.id) === String(patientId));
    if (patient) {
      return `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
    }
    return `Patient ID: ${patientId}`;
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

  const renderKpiValue = (value: React.ReactNode) => {
    if (loading) {
      return (
        <span className="inline-block h-6 w-12 bg-white/10 animate-pulse rounded mt-1" />
      );
    }
    return value;
  };

  const todayPatients = dashboardData ? String(dashboardData.today_patients) : '0';
  const upcomingCount = dashboardData ? String(dashboardData.upcoming_appointments?.length || 0) : '0';
  const completedCount = dashboardData ? String(dashboardData.completed_consultations) : '0';
  const appointmentsList = dashboardData?.upcoming_appointments || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Doctor Workspace</h1>
        {loading && <Loader2 className="animate-spin text-slate-400 h-5 w-5" />}
      </div>

      <BentoGrid>
        <BentoCell>
          <KpiCard
            title="Today's Patients"
            value={renderKpiValue(todayPatients)}
            change="Active patient count"
            icon={Calendar}
            color="blue"
          />
        </BentoCell>

        <BentoCell>
          <KpiCard
            title="Upcoming"
            value={renderKpiValue(upcomingCount)}
            change="Scheduled appointments"
            icon={Users}
            color="cyan"
          />
        </BentoCell>

        <BentoCell>
          <KpiCard
            title="Completed Consultations"
            value={renderKpiValue(completedCount)}
            change="Finished consultations"
            icon={Activity}
            color="rose"
          />
        </BentoCell>

        <BentoCell>
          <KpiCard
            title="Total Prescriptions"
            value={renderKpiValue(dashboardData?.prescription_summary?.total_prescriptions ?? 0)}
            change="Generated prescriptions"
            icon={FileText}
            color="purple"
          />
        </BentoCell>

        <BentoCell span={4}>
          <GlassCard>
            <div className="mb-4">
              <h4 className="font-bold text-sm text-white">Appointments & Workspace Details</h4>
              <p className="text-xs text-slate-400 mt-1">Showing full API response data fields in UI</p>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div key={n} className="h-48 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />
                ))}
              </div>
            ) : appointmentsList.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No appointments scheduled for today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="text-[10px] text-slate-400 uppercase bg-white/[0.03] border-b border-white/5 font-bold">
                    <tr>
                      <th className="px-4 py-3">Token</th>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Date & Time</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {appointmentsList.map((a) => (
                      <tr key={a.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-blue-400">
                          {a.token_number ?? '—'}
                        </td>
                        <td className="px-4 py-3 font-medium text-white">
                          {getPatientName(a.patient_id, a.patient_name)}
                        </td>
                        <td className="px-4 py-3">
                          <div>{a.appointment_date}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">{a.appointment_time}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{a.appointment_type}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{a.consultation_type}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              a.appointment_status?.toLowerCase() === 'completed'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : a.appointment_status?.toLowerCase() === 'cancelled'
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                          >
                            {a.appointment_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setSelectedAppointment(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-white font-medium transition-all text-[11px]"
                          >
                            <Eye size={12} />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </BentoCell>

        <BentoCell span={4}>
          <GlassCard>
            <div className="mb-4">
              <h4 className="font-bold text-sm text-white">Today's Prescriptions Summary & List</h4>
              <p className="text-xs text-slate-400 mt-1">Recent prescriptions generated on {new Date().toLocaleDateString()}</p>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6 p-4 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="text-center">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Total Prescriptions</p>
                <p className="text-xl font-bold text-white mt-1">
                  {dashboardData?.prescription_summary?.total_prescriptions ?? 0}
                </p>
              </div>
              <div className="text-center border-x border-white/5">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Pending</p>
                <p className="text-xl font-bold text-amber-400 mt-1">
                  {dashboardData?.prescription_summary?.pending_prescriptions ?? 0}
                </p>
              </div>
              <div className="text-center">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Dispensed</p>
                <p className="text-xl font-bold text-emerald-400 mt-1">
                  {dashboardData?.prescription_summary?.dispensed_prescriptions ?? 0}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div key={n} className="h-24 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />
                ))}
              </div>
            ) : !dashboardData?.prescription_summary?.recent_prescriptions || dashboardData.prescription_summary.recent_prescriptions.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No prescriptions generated for today.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="text-[10px] text-slate-400 uppercase bg-white/[0.03] border-b border-white/5 font-bold">
                    <tr>
                      <th className="px-4 py-3">RX Number</th>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Instructions</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {dashboardData.prescription_summary.recent_prescriptions.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-blue-400">
                          {p.prescription_number ?? '—'}
                        </td>
                        <td className="px-4 py-3 font-medium text-white">
                          {getPatientName(p.patient_id)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono">{p.created_at ? p.created_at.split('T')[0] : '—'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[200px] truncate text-slate-300 italic" title={p.instructions || ''}>
                            {p.instructions ? `"${p.instructions}"` : '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                              p.status?.toLowerCase() === 'dispensed'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : p.status?.toLowerCase() === 'cancelled'
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                : p.status?.toLowerCase() === 'pending'
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            }`}
                          >
                            {p.status || 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </BentoCell>
      </BentoGrid>

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f19] p-6 shadow-2xl space-y-6 text-left">
            {/* Header */}
            <div className="flex justify-between items-start pb-4 border-b border-white/5">
              <div>
                <p className="text-xs text-slate-400 font-mono">No: {selectedAppointment.appointment_number}</p>
                <h3 className="text-lg font-bold text-white mt-1">
                  Appointment Details
                </h3>
              </div>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content */}
            <div className="space-y-6">
              {/* Primary Info Row */}
              <div className="flex flex-wrap justify-between items-center gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                <div>
                  <p className="text-xs text-slate-400">Patient Name</p>
                  <p className="text-xl font-bold text-white mt-1">
                    {getPatientName(selectedAppointment.patient_id, selectedAppointment.patient_name)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                      selectedAppointment.appointment_status?.toLowerCase() === 'completed'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : selectedAppointment.appointment_status?.toLowerCase() === 'cancelled'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}
                  >
                    Status: {selectedAppointment.appointment_status}
                  </span>
                  {selectedAppointment.token_number !== undefined && (
                    <span className="text-xs font-mono font-bold bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20">
                      Token: {selectedAppointment.token_number}
                    </span>
                  )}
                  <span
                    className={`text-xs px-2 py-1 rounded border ${
                      selectedAppointment.reminder_sent
                        ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                        : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                    }`}
                  >
                    Reminder: {selectedAppointment.reminder_sent ? 'Sent' : 'Not Sent'}
                  </span>
                </div>
              </div>

              {/* Grid info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-slate-400 font-medium">Doctor / Dept</p>
                  <p className="text-slate-200">{getDoctorName(selectedAppointment.doctor_id)}</p>
                  <p className="text-slate-400 text-xs">{getDepartmentName(selectedAppointment.department_id)}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-slate-400 font-medium">Date & Time</p>
                  <p className="text-slate-200">{selectedAppointment.appointment_date}</p>
                  <p className="text-slate-400 text-xs font-mono">{selectedAppointment.appointment_time}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-slate-400 font-medium">Type / Consultation</p>
                  <p className="text-slate-200">{selectedAppointment.appointment_type}</p>
                  <p className="text-slate-400 text-xs">{selectedAppointment.consultation_type}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-slate-400 font-medium">Timestamps</p>
                  <p className="text-slate-300 text-xs font-mono">Created: {selectedAppointment.created_at}</p>
                  <p className="text-slate-400 text-xs font-mono">Updated: {selectedAppointment.updated_at}</p>
                </div>
              </div>

              {/* Symptoms and Notes */}
              {(selectedAppointment.symptoms || selectedAppointment.notes) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5 text-sm">
                  {selectedAppointment.symptoms && (
                    <div className="bg-white/[0.01] p-4 rounded-xl border border-white/5">
                      <p className="text-xs text-slate-400 font-medium mb-1.5">Symptoms</p>
                      <p className="text-slate-300 italic">"{selectedAppointment.symptoms}"</p>
                    </div>
                  )}
                  {selectedAppointment.notes && (
                    <div className="bg-white/[0.01] p-4 rounded-xl border border-white/5">
                      <p className="text-xs text-slate-400 font-medium mb-1.5">Notes / AI Insights</p>
                      <p className="text-slate-300 whitespace-pre-line">{selectedAppointment.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end pt-4 border-t border-white/5">
              <button
                onClick={() => setSelectedAppointment(null)}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-white text-xs font-medium transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
