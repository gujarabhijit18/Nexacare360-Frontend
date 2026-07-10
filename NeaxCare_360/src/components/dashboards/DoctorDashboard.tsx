import React, { useState, useEffect } from 'react';
import { Calendar, Users, Activity, Loader2 } from 'lucide-react';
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
              <ul className="space-y-4 pr-2">
                {appointmentsList.map((a) => (
                  <li
                    key={a.id}
                    className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 hover:bg-white/[0.04] transition-all space-y-4"
                  >
                    <div className="flex flex-wrap justify-between items-start gap-4 pb-3 border-b border-white/5">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap text-slate-400 font-mono text-xs">
                          <span className="font-semibold text-slate-200">No: {a.appointment_number}</span>
                        </div>
                        <p className="font-semibold text-lg text-white mt-1">
                          {getPatientName(a.patient_id, a.patient_name)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-medium border ${a.appointment_status?.toLowerCase() === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : a.appointment_status?.toLowerCase() === 'cancelled'
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                        >
                          Status: {a.appointment_status}
                        </span>
                        {a.token_number !== undefined && (
                          <span className="text-xs font-mono font-bold bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20">
                            Token: {a.token_number}
                          </span>
                        )}
                        <span
                          className={`text-xs px-2 py-1 rounded border ${a.reminder_sent
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                              : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                            }`}
                        >
                          Reminder: {a.reminder_sent ? 'Sent' : 'Not Sent'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs text-slate-400 font-medium">Doctor / Dept</p>
                        <p className="text-slate-200">{getDoctorName(a.doctor_id)}</p>
                        <p className="text-slate-400 text-xs">{getDepartmentName(a.department_id)}</p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-slate-400 font-medium">Date & Time</p>
                        <p className="text-slate-200">{a.appointment_date}</p>
                        <p className="text-slate-400 text-xs font-mono">{a.appointment_time}</p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-slate-400 font-medium">Type / Consultation</p>
                        <p className="text-slate-200">{a.appointment_type}</p>
                        <p className="text-slate-400 text-xs">{a.consultation_type}</p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-slate-400 font-medium">Timestamps</p>
                        <p className="text-slate-300 text-xs font-mono">Created: {a.created_at}</p>
                        <p className="text-slate-400 text-xs font-mono">Updated: {a.updated_at}</p>
                      </div>
                    </div>

                    {(a.symptoms || a.notes) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/5 text-sm">
                        {a.symptoms && (
                          <div className="bg-white/[0.01] p-3 rounded-lg border border-white/5">
                            <p className="text-xs text-slate-400 font-medium mb-1">Symptoms</p>
                            <p className="text-slate-300 italic">{a.symptoms}</p>
                          </div>
                        )}
                        {a.notes && (
                          <div className="bg-white/[0.01] p-3 rounded-lg border border-white/5">
                            <p className="text-xs text-slate-400 font-medium mb-1">Notes</p>
                            <p className="text-slate-300">{a.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
