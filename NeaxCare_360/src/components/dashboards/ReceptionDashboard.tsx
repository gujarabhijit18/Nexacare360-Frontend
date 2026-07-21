import { useState, useEffect } from 'react';
import {
  Users, Clock, Calendar, CheckCircle,
  UserCheck, RefreshCw, Ban, Stethoscope, UserPlus, Receipt, Activity
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { KpiCard } from '@/components/cards/KpiCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { listDoctorsApi } from '@/api/api';
import type { Doctor } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

// Queue item interface
interface QueueItem {
  id: string;
  tokenNo: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  visitType: string;
  waitTime: string;
  status: 'Waiting' | 'Calling' | 'In Consultation' | 'Completed' | 'Absent';
  checkInTime: string;
  room: string;
}

// Bill interface
interface Bill {
  bill_id: string;
  patient_id: string;
  appointment_id: string;
  total_amount: number;
  payment_status: 'Paid' | 'Pending' | 'Refunded';
  payment_method: 'Cash' | 'Card' | 'UPI' | 'Insurance';
  created_at: string;
}

const QUEUE_STORAGE_KEY = 'nexacare_local_queue';
const BILLS_STORAGE_KEY = 'nexacare_local_bills';

export function ReceptionDashboard() {
  const { appointments, patients } = useApp();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  useEffect(() => {
    async function loadDoctors() {
      try {
        const response = await listDoctorsApi({ page: 1, size: 1000 });
        if (response?.data?.items) {
          setDoctors(response.data.items.filter(d => !d.is_deleted));
        }
      } catch (err) {
        console.error("Failed to fetch doctors:", err);
      } finally {
        setLoadingDoctors(false);
      }
    }
    loadDoctors();
  }, []);

  // Queue state
  const [queue] = useState<QueueItem[]>(() => {
    const stored = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        // Fallback
      }
    }
    // Seed initial queue
    return [
      { id: 'Q-1', tokenNo: 'TK-01', patientId: 'P-1001', patientName: 'Eleanor Vance', visitType: 'Emergency', doctorName: 'Dr. Alexander Ross', waitTime: '2 min', status: 'In Consultation', checkInTime: '18:10', room: 'Room 302' },
      { id: 'Q-2', tokenNo: 'TK-02', patientId: 'P-1002', patientName: 'Arthur Dent', visitType: 'Consultation', doctorName: 'Dr. Sarah Vance', waitTime: '15 min', status: 'Waiting', checkInTime: '18:15', room: 'Room 105' },
      { id: 'Q-3', tokenNo: 'TK-03', patientId: 'P-1003', patientName: 'Sarah Connor', visitType: 'Follow-up', doctorName: 'Dr. Alexander Ross', waitTime: '22 min', status: 'Waiting', checkInTime: '18:18', room: 'Room 302' },
      { id: 'Q-4', tokenNo: 'TK-04', patientId: 'P-1004', patientName: 'Bruce Wayne', visitType: 'Lab Test', doctorName: 'Dr. Emily Chen', waitTime: '8 min', status: 'Waiting', checkInTime: '18:20', room: 'Room 102' }
    ];
  });

  // Bills list state
  const [bills] = useState<Bill[]>(() => {
    const stored = localStorage.getItem(BILLS_STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) { }
    }
    return [];
  });

  // Reset Queue
  const handleResetQueue = () => {
    if (window.confirm("Are you sure you want to reset the active queue board?")) {
      localStorage.removeItem(QUEUE_STORAGE_KEY);
      window.location.reload();
    }
  };

  // Statistics counters
  const todayDateStr = new Date().toISOString().split('T')[0];

  const totalRegisteredPatients = patients.length;
  const todayScheduledAppts = appointments.filter(a => a.date === todayDateStr).length;
  const checkedInToday = queue.length;
  const waitingCount = queue.filter(q => q.status === 'Waiting' || q.status === 'Calling').length;
  const completedTodayCount = queue.filter(q => q.status === 'Completed').length;
  const cancelledToday = appointments.filter(a => a.date === todayDateStr && a.status === 'Cancelled').length;
  const availableDocs = doctors.filter(d => d.availability_status === 'available').length;
  const walkinToday = appointments.filter(a => a.date === todayDateStr && a.notes?.toLowerCase().includes('walk-in')).length;
  const pendingBillingCount = bills.filter(b => b.payment_status === 'Pending').length;
  const rescheduledToday = appointments.filter(a => a.date === todayDateStr && a.notes?.toLowerCase().includes('rescheduled')).length;
  const totalPatientFootfall = queue.length;

  return (
    <div className="space-y-6 text-left relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">Reception Workspace</h1>
          <p className="text-xs text-slate-400 mt-1">Manage outpatient check-ins, doctors assignment, real-time calling queue, and billing summaries.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleResetQueue} className="flex items-center gap-2 text-xs font-bold">
            <RefreshCw size={12} />
            Reset Board
          </Button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard title="Total Registered Patients" value={`${totalRegisteredPatients}`} change="Total registered" icon={Users} color="blue" />
        <KpiCard title="Today's Appointments" value={`${todayScheduledAppts}`} change="Scheduled today" icon={Calendar} color="cyan" />
        <KpiCard title="Checked-in Patients" value={`${checkedInToday}`} change="Arrived & checked in" icon={UserCheck} color="emerald" />
        <KpiCard title="Waiting Patients" value={`${waitingCount}`} change="Waiting for consultation" icon={Clock} color="amber" />
        <KpiCard title="Completed Visits" value={`${completedTodayCount}`} change="Completed today" icon={CheckCircle} color="emerald" />
        <KpiCard title="Cancelled Appointments" value={`${cancelledToday}`} change="Cancelled today" icon={Ban} color="rose" />
        <KpiCard title="Available Doctors" value={`${availableDocs}`} change="Available right now" icon={Stethoscope} color="cyan" />
        <KpiCard title="Walk-in Patients" value={`${walkinToday}`} change="Walk-ins registered today" icon={UserPlus} color="purple" />
        <KpiCard title="Pending Billing" value={`${pendingBillingCount}`} change="Unpaid invoices today" icon={Receipt} color="rose" />
        <KpiCard title="Rescheduled Appointments" value={`${rescheduledToday}`} change="Rescheduled today" icon={RefreshCw} color="cyan" />
        <KpiCard title="Total Patient Footfall" value={`${totalPatientFootfall}`} change="Total visited today" icon={Activity} color="blue" />
      </div>

      {/* Main Workspace Panels */}
      <div className="space-y-6">
        {/* Doctor Availability Status Card */}
        <GlassCard className="p-0 overflow-hidden bg-white dark:!bg-white border-slate-200 dark:!border-slate-200">
          <div className="px-6 py-4 border-b border-slate-200 dark:!border-slate-200 flex justify-between items-center">
            <div>
              <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800">Doctor Availability Status</h4>
              <p className="text-[10px] text-slate-500">Real-time doctor duty and availability.</p>
            </div>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {loadingDoctors ? (
              <div className="col-span-full text-center py-8 text-xs text-slate-500 flex items-center justify-center gap-2">
                <span className="animate-spin h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full" />
                Loading doctors...
              </div>
            ) : doctors.length === 0 ? (
              <div className="col-span-full text-center py-8 text-xs text-slate-500">
                No doctors found.
              </div>
            ) : (
              doctors.map(doc => {
                const name = `${doc.first_name} ${doc.last_name}`.trim();
                const displayName = name.startsWith('Dr.') ? name : `Dr. ${name}`;
                const initials = `${doc.first_name?.[0] ?? ''}${doc.last_name?.[0] ?? ''}`.toUpperCase() || 'DR';
                const status = doc.availability_status;

                return (
                  <ResponsiveLayout
                    className="min-h-full space-y-6 text-slate-800 p-4 md:p-6 flex justify-between items-center p-3 rounded-xl bg-white border border-slate-200"
                    fullWidth
                    padding="none"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-xs">
                        {initials}
                      </div>
                      <div>
                        <h5 className="font-bold text-xs text-slate-900">{displayName}</h5>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        status === 'available'
                          ? 'bg-emerald-100 border-emerald-200 text-emerald-800'
                          : status === 'on_leave'
                            ? 'bg-amber-100 border-amber-200 text-amber-800'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}>
                        {status === 'available' ? 'Available' : status === 'on_leave' ? 'On Leave' : 'Unavailable'}
                      </span>
                    </div>
                  </ResponsiveLayout>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
