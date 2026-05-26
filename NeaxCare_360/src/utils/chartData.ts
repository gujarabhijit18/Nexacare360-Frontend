import type { Patient } from '@/data/patients';
import type { Appointment } from '@/data/appointments';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDate(dateStr: string): Date | null {
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDateKey(d: Date): string {
  return d.toISOString().split('T')[0];
}

export function getPatientGrowthSeries(patients: Patient[]) {
  if (!patients.length) return [];

  const counts = new Map<string, number>();
  patients.forEach((p) => {
    const d = parseDate(p.lastVisit);
    if (!d) return;
    const key = `${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  if (counts.size === 0) {
    return MONTH_LABELS.slice(0, 6).map((month) => ({ month, patients: 0 }));
  }

  return Array.from(counts.entries())
    .map(([month, patients]) => ({ month, patients }))
    .slice(-8);
}

export function getGenderDistribution(patients: Patient[]) {
  if (!patients.length) return [];

  const counts: Record<string, number> = {};
  patients.forEach((p) => {
    const g = p.gender?.trim() || 'Other';
    counts[g] = (counts[g] ?? 0) + 1;
  });

  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export function getAgeGroupDistribution(patients: Patient[]) {
  if (!patients.length) return [];

  const groups = [
    { group: '0–18', min: 0, max: 18 },
    { group: '19–35', min: 19, max: 35 },
    { group: '36–50', min: 36, max: 50 },
    { group: '51+', min: 51, max: 200 },
  ];

  return groups.map(({ group, min, max }) => ({
    group,
    count: patients.filter((p) => p.age >= min && p.age <= max).length,
  }));
}

export function getPatientCategoryBreakdown(patients: Patient[]) {
  if (!patients.length) return [];

  const counts: Record<string, number> = {};
  patients.forEach((p) => {
    counts[p.status] = (counts[p.status] ?? 0) + 1;
  });

  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export function getDoctorPatientCounts(patients: Patient[]) {
  if (!patients.length) return [];

  const counts: Record<string, number> = {};
  patients.forEach((p) => {
    const doc = p.primaryDoctor || 'Unassigned';
    counts[doc] = (counts[doc] ?? 0) + 1;
  });

  return Object.entries(counts)
    .map(([doctor, count]) => ({
      doctor: doctor.replace('Dr. ', 'Dr. ').length > 18 ? doctor.replace('Dr. ', 'Dr. ').slice(0, 16) + '…' : doctor,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export function getDailyAppointmentCounts(appointments: Appointment[]) {
  const days: { date: string; label: string; count: number }[] = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = formatDateKey(d);
    const label = DAY_LABELS[d.getDay()];
    const count = appointments.filter((a) => a.date === key).length;
    days.push({ date: key, label, count });
  }

  return days;
}

export function getWeeklyAppointmentTrend(appointments: Appointment[]) {
  const order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return order.map((day) => {
    const dayAppointments = appointments.filter((a) => {
      const d = parseDate(a.date);
      if (!d) return false;
      return DAY_LABELS[d.getDay()] === day;
    });
    return {
      day,
      scheduled: dayAppointments.length,
      completed: dayAppointments.filter((a) => a.status === 'Completed').length,
    };
  });
}

export function getAppointmentStatusDistribution(appointments: Appointment[]) {
  if (!appointments.length) return [];

  const counts: Record<string, number> = {};
  appointments.forEach((a) => {
    counts[a.status] = (counts[a.status] ?? 0) + 1;
  });

  return Object.entries(counts).map(([name, value]) => ({ name, value }));
}

export interface DepartmentEarningItem {
  name: string;
  value: number;
  color?: string;
}

export function getDepartmentBarData(items: DepartmentEarningItem[]) {
  return items.map((d) => ({
    department: d.name.length > 12 ? d.name.slice(0, 11) + '…' : d.name,
    revenue: d.value,
  }));
}
