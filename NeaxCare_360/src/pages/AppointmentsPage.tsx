import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, 
  Search, 
  Calendar, 
  Clock, 
  User, 
  Stethoscope, 
  MapPin, 
  Check, 
  X,
  FileText,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Appointment } from '../data/appointments';
import { PageHeader } from '@/components/layout/PageHeader';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import {
  getDailyAppointmentCounts,
  getWeeklyAppointmentTrend,
  getAppointmentStatusDistribution,
} from '@/utils/chartData';

export const AppointmentsPage: React.FC = () => {
  const { theme, appointments, updateAppointmentStatus, bookAppointment, patients } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled'>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  // Helper to get start of week (Monday) from a given date
  const getStartOfWeek = (date: Date): Date => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is Sunday
    return new Date(d.setDate(diff));
  };

  // Calendar Views Layout States
  const [viewType, setViewType] = useState<'week' | 'month' | 'list'>('week');
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => getStartOfWeek(new Date()));
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  
  // Selection states
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date()); // Default to today's date dynamically!
  const [selectedDateForPopup, setSelectedDateForPopup] = useState<Date | null>(null);
  const [selectedApptDetails, setSelectedApptDetails] = useState<Appointment | null>(null);

  // Form State
  const [patientName, setPatientName] = useState('');
  const [doctorName, setDoctorName] = useState('Dr. Alexander Ross');
  const [specialty, setSpecialty] = useState('Cardiology');
  const [time, setTime] = useState('11:00 AM');
  const [type, setType] = useState<Appointment['type']>('Consultation');
  const [room, setRoom] = useState('Room 102');
  const [notes, setNotes] = useState('');

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || !time) return;

    bookAppointment({
      patientId: `P-${1000 + patients.length + 1}`,
      patientName,
      doctorName,
      specialty,
      date: formatDateString(selectedDate),
      time,
      status: 'Scheduled',
      type,
      room,
      notes: notes || 'Scheduled checkup'
    });

    // Reset
    setPatientName('');
    setTime('11:00 AM');
    setNotes('');
    setShowAddModal(false);
  };

  // Helper to parse slot time (e.g. "09:00 AM" -> 9)
  const parseAppointmentHour = (timeStr: string): number => {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return 9;
    let hr = parseInt(match[1]);
    const isPm = match[3].toUpperCase() === 'PM';
    if (isPm && hr !== 12) hr += 12;
    if (!isPm && hr === 12) hr = 0;
    return hr;
  };

  // Helper to convert time string into minutes from midnight for absolute sorting
  const parseTimeToMinutes = (timeStr: string): number => {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return 0;
    let hr = parseInt(match[1]);
    const min = parseInt(match[2]);
    const isPm = match[3].toUpperCase() === 'PM';
    if (isPm && hr !== 12) hr += 12;
    if (!isPm && hr === 12) hr = 0;
    return hr * 60 + min;
  };

  // Helper to format date in YYYY-MM-DD
  const formatDateString = (date: Date): string => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Generate Week Days (Monday to Sunday)
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  // Generate Month Grid Days (Monday start)
  const getMonthDays = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const startOffset = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // start Monday
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    
    const grid: { date: Date; currentMonth: boolean }[] = [];
    
    // Trailing prev month
    for (let i = startOffset; i > 0; i--) {
      grid.push({
        date: new Date(year, month - 1, daysInPrevMonth - i + 1),
        currentMonth: false
      });
    }
    
    // Current month
    for (let i = 1; i <= daysInMonth; i++) {
      grid.push({
        date: new Date(year, month, i),
        currentMonth: true
      });
    }
    
    // Leading next month
    const remaining = grid.length <= 35 ? 35 - grid.length : 42 - grid.length;
    for (let i = 1; i <= remaining; i++) {
      grid.push({
        date: new Date(year, month + 1, i),
        currentMonth: false
      });
    }
    
    return grid;
  };

  const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  const formatHourLabel = (h: number): string => {
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  const dailyApptData = useMemo(() => getDailyAppointmentCounts(appointments), [appointments]);
  const weeklyTrendData = useMemo(() => getWeeklyAppointmentTrend(appointments), [appointments]);
  const statusDistData = useMemo(() => getAppointmentStatusDistribution(appointments), [appointments]);

  const filteredAppts = appointments.filter(a => {
    const matchesSearch = a.patientName.toLowerCase().includes(search.toLowerCase()) ||
                          a.doctorName.toLowerCase().includes(search.toLowerCase()) ||
                          a.specialty.toLowerCase().includes(search.toLowerCase()) ||
                          a.id.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = statusFilter === 'All' || a.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 text-left relative font-sans">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader title="Appointments" subtitle="AI-optimized scheduling & physician slots" />
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <Plus size={14} />
          Book Slot
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80 group">
          <Search size={14} className="absolute left-3.5 top-3.5 text-slate-500 transition-colors group-focus-within:text-indigo-400" />
          <input 
            type="text"
            placeholder="Search patient, physician, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 outline-none rounded-xl text-xs transition-all bg-white border border-slate-200 text-slate-900 focus:border-indigo-500 placeholder-slate-400 shadow-sm"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto w-full sm:w-auto p-1 rounded-xl border bg-white border-slate-200 shadow-sm">
          {(['All', 'Scheduled', 'In-Progress', 'Completed', 'Cancelled'] as const).map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer
                  ${isActive 
                    ? 'bg-indigo-600 text-white font-bold' 
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Appointment Analytics */}
      <BentoGrid>
        <BentoCell span={2}>
          <ChartCardShell
            title="Daily Appointments"
            subtitle="Last 7 days"
            variant="light"
            isEmpty={dailyApptData.every((d) => d.count === 0)}
          >
            <BarAnalyticsChart
              data={dailyApptData}
              xKey="label"
              bars={[{ dataKey: 'count', name: 'Appointments', color: '#6366f1' }]}
              variant="light"
              showLegend={false}
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell span={2}>
          <ChartCardShell
            title="Weekly Trend"
            subtitle="Scheduled vs completed by weekday"
            variant="light"
            isEmpty={weeklyTrendData.every((d) => d.scheduled === 0)}
          >
            <LineAnalyticsChart
              data={weeklyTrendData}
              xKey="day"
              lines={[
                { dataKey: 'scheduled', name: 'Scheduled', color: '#6366f1' },
                { dataKey: 'completed', name: 'Completed', color: '#10b981' },
              ]}
              variant="light"
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell span={2}>
          <ChartCardShell
            title="Appointment Status"
            subtitle="Current distribution"
            variant="light"
            isEmpty={statusDistData.length === 0}
          >
            <PieAnalyticsChart data={statusDistData} variant="light" donut />
          </ChartCardShell>
        </BentoCell>
      </BentoGrid>

      {/* View Switcher Controls - Clean Light Theme */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-4 border border-slate-200 bg-white shadow-sm rounded-2xl">
        
        {/* Navigation for Date Ranges */}
        <div className="flex items-center gap-3">
          <div className="flex gap-1">
            <button
              onClick={() => {
                if (viewType === 'week') {
                  const d = new Date(currentWeekStart);
                  d.setDate(d.getDate() - 7);
                  setCurrentWeekStart(d);
                } else if (viewType === 'month') {
                  const d = new Date(currentMonthDate);
                  d.setMonth(d.getMonth() - 1);
                  setCurrentMonthDate(d);
                }
              }}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            
            <button
              onClick={() => {
                const now = new Date();
                setSelectedDate(now);
                if (viewType === 'week') {
                  setCurrentWeekStart(getStartOfWeek(now));
                } else if (viewType === 'month') {
                  setCurrentMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                }
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Today
            </button>

            <button
              onClick={() => {
                if (viewType === 'week') {
                  const d = new Date(currentWeekStart);
                  d.setDate(d.getDate() + 7);
                  setCurrentWeekStart(d);
                } else if (viewType === 'month') {
                  const d = new Date(currentMonthDate);
                  d.setMonth(d.getMonth() + 1);
                  setCurrentMonthDate(d);
                }
              }}
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <h3 className="text-sm font-black font-heading text-slate-800">
            {viewType === 'week' ? (
              <>
                {currentWeekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                <span className="text-slate-400 mx-2">→</span>
                {(() => {
                  const end = new Date(currentWeekStart);
                  end.setDate(end.getDate() + 6);
                  return end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                })()}
              </>
            ) : (
              currentMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
            )}
          </h3>
        </div>

        {/* Categories Indicators */}
        <div className="hidden lg:flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            <span>Consultation</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span>Surgery</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-purple-500" />
            <span>Lab Test</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span>Follow-up</span>
          </div>
        </div>

        {/* View Selection Buttons */}
        <div className="flex gap-1.5 p-1 rounded-xl bg-slate-50 border border-slate-100">
          {([
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' },
            { id: 'list', label: 'List' }
          ] as const).map((v) => {
            const isActive = viewType === v.id;
            return (
              <button
                key={v.id}
                onClick={() => setViewType(v.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer
                  ${isActive 
                    ? 'bg-indigo-600 text-white font-bold shadow-sm' 
                    : 'text-slate-400 hover:text-slate-900'}`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Week Calendar View - Clean Light Clinical UI */}
      {viewType === 'week' && (
        <div className="border border-slate-200 bg-white rounded-2xl p-4 overflow-x-auto shadow-sm">
          <div className="min-w-[900px]">
            {/* Grid Header */}
            <div className="grid grid-cols-8 gap-2 border-b border-slate-100 pb-3 mb-2">
              <div className="text-center font-bold text-[10px] text-slate-400 uppercase py-3 flex items-center justify-center">
                Hour
              </div>
              {weekDays.map((day, idx) => {
                const isToday = formatDateString(day) === formatDateString(new Date());
                const isSelected = formatDateString(day) === formatDateString(selectedDate);
                const dayLabel = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.getDay()];
                const monthLabel = day.toLocaleDateString('en-US', { month: 'short' });

                return (
                  <div 
                    key={idx} 
                    onClick={() => setSelectedDate(day)}
                    className={`text-center py-2 px-1 flex flex-col items-center border rounded-xl cursor-pointer transition-all hover:bg-slate-50 hover:border-indigo-400 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/20 ring-2 ring-indigo-500/10'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span className={`text-[9px] uppercase font-extrabold tracking-wider ${
                      isToday ? 'text-indigo-600 font-black' : 'text-slate-400'
                    }`}>
                      {dayLabel}
                    </span>
                    <span className={`text-xs font-black mt-1 ${
                      isToday ? 'text-indigo-600 font-black' : 'text-slate-800'
                    }`}>
                      {monthLabel} {day.getDate()}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Grid Rows */}
            <div className="divide-y divide-slate-150 border-t border-slate-100">
              {hours.map((hour) => (
                <div key={hour} className="grid grid-cols-8 gap-0 min-h-[95px] items-stretch">
                  {/* Hour column */}
                  <div className="text-right pr-4 py-3 border-r border-slate-200 flex items-start justify-end bg-slate-50/20">
                    <span className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                      {formatHourLabel(hour)}
                    </span>
                  </div>

                  {/* Day cells */}
                  {weekDays.map((day, idx) => {
                    const dayStr = formatDateString(day);
                    const cellAppts = filteredAppts.filter((appt) => {
                      return appt.date === dayStr && parseAppointmentHour(appt.time) === hour;
                    });
                    const isSelected = formatDateString(day) === formatDateString(selectedDate);

                    return (
                      <div
                        key={idx}
                        className={`p-1.5 border-r border-b border-slate-200 transition-all relative flex flex-col gap-1 min-h-[95px] items-stretch ${
                          isSelected ? 'bg-indigo-50/10' : 'bg-white hover:bg-slate-50/30'
                        }`}
                      >
                        {cellAppts.map((appt) => {
                          const isSurgery = appt.type === 'Surgery';
                          const isLab = appt.type === 'Lab Test';
                          const isEmergency = appt.type === 'Emergency';
                          const isFollowUp = appt.type === 'Follow-up';

                          return (
                            <div
                              key={appt.id}
                              onClick={() => setSelectedApptDetails(appt)}
                              className={`rounded-xl p-2 text-left cursor-pointer transition-all border shadow-sm group relative flex flex-col justify-between h-full hover:shadow-md ${
                                isSurgery
                                  ? 'bg-rose-50/80 border-rose-200 text-rose-900 hover:bg-rose-100/60 hover:border-rose-350'
                                  : isLab
                                  ? 'bg-purple-50/80 border-purple-200 text-purple-900 hover:bg-purple-100/60 hover:border-purple-350'
                                  : isEmergency
                                  ? 'bg-red-50/80 border-red-200 text-red-900 hover:bg-red-100/60 hover:border-red-350'
                                  : isFollowUp
                                  ? 'bg-amber-50/80 border-amber-200 text-amber-900 hover:bg-amber-100/60 hover:border-amber-350'
                                  : 'bg-indigo-50/80 border-indigo-200 text-indigo-900 hover:bg-indigo-100/60 hover:border-indigo-350'
                              }`}
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-4 w-4 rounded-full bg-slate-200/50 flex items-center justify-center shrink-0">
                                    <User size={10} className="text-slate-600 opacity-80" />
                                  </div>
                                  <span className="font-extrabold text-[9px] truncate block leading-tight">{appt.patientName}</span>
                                </div>
                                <span className="text-[8px] font-mono text-slate-500 block truncate font-bold">{appt.time}</span>
                              </div>
                              <div className="flex items-center justify-between mt-1 pt-1 border-t border-black/[0.03]">
                                <span className="text-[7.5px] uppercase tracking-wider font-semibold text-slate-500 truncate">{appt.doctorName}</span>
                                <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                  appt.status === 'Completed' ? 'bg-emerald-500' :
                                  appt.status === 'In-Progress' ? 'bg-amber-500 animate-pulse' :
                                  appt.status === 'Cancelled' ? 'bg-rose-500' : 'bg-indigo-500'
                                }`} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Month Calendar View - Clean Bordered Individual Cards & Light UI */}
      {viewType === 'month' && (
        <div className="border border-slate-200 bg-white rounded-2xl p-5 shadow-sm">
          <div className="grid grid-cols-7 gap-2 border-b border-slate-100 pb-3 mb-3">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div key={day} className="text-center font-extrabold text-[10px] text-slate-400 uppercase py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2 bg-transparent">
            {getMonthDays(currentMonthDate).map((cell, idx) => {
              const cellDateStr = formatDateString(cell.date);
              const cellAppts = filteredAppts.filter((appt) => appt.date === cellDateStr);
              const isToday = cellDateStr === formatDateString(new Date());
              const isSelected = cellDateStr === formatDateString(selectedDate);
              const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][cell.date.getDay()];
              const monthRelation = cell.date.toLocaleDateString('en-US', { month: 'short' });

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDate(cell.date);
                    setSelectedDateForPopup(cell.date);
                  }}
                  className={`min-h-[105px] p-3 bg-white border rounded-xl flex flex-col justify-between transition-all hover:bg-slate-50/50 hover:border-indigo-400 hover:shadow-md cursor-pointer ${
                    !cell.currentMonth ? 'opacity-40' : ''
                  } ${
                    isSelected
                      ? 'border-indigo-500 ring-2 ring-indigo-500/10 bg-indigo-50/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[9px] uppercase font-extrabold text-slate-400 tracking-wider">
                      {dayName}
                    </span>
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                      isToday
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-800'
                    }`}>
                      {monthRelation} {cell.date.getDate()}
                    </span>
                  </div>

                  <div className="flex-1 flex flex-col gap-1 overflow-y-auto max-h-[60px] mt-1">
                    {cellAppts.slice(0, 3).map((appt) => (
                      <div
                        key={appt.id}
                        className={`text-[8.5px] font-extrabold px-1.5 py-0.5 rounded border truncate ${
                          appt.type === 'Surgery'
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : appt.type === 'Lab Test'
                            ? 'bg-purple-50 border-purple-200 text-purple-900'
                            : appt.type === 'Follow-up'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                        }`}
                      >
                        {appt.time} - {appt.patientName}
                      </div>
                    ))}
                    {cellAppts.length > 3 && (
                      <span className="text-[7.5px] text-indigo-600 font-bold block text-center mt-0.5 bg-indigo-50 rounded py-0.5">
                        + {cellAppts.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List (Table) View */}
      {viewType === 'list' && (
        <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase font-bold">
                  <th className="py-3 px-4">Slot ID</th>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Physician assigned</th>
                  <th className="py-3 px-4">Timing</th>
                  <th className="py-3 px-4">Consult Category</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Triage Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppts.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-4 px-4 font-mono font-semibold text-slate-400">{appt.id}</td>
                    <td className="py-4 px-4 font-bold text-slate-900">
                      <div>
                        {appt.patientName}
                        <span className="text-[9px] text-slate-500 block font-mono">ID: {appt.patientId}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div>
                        <span className="font-bold text-slate-800">{appt.doctorName}</span>
                        <span className="text-[9px] text-indigo-500 block font-semibold">{appt.specialty}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div>
                        <span className="font-mono font-semibold block text-slate-800">{appt.time}</span>
                        <span className="text-[9px] text-slate-500 block font-mono">{appt.date}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 font-semibold text-[10px]">{appt.type}</span>
                    </td>
                    <td className="py-4 px-4 font-mono font-semibold text-slate-700">{appt.room}</td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold border
                        ${appt.status === 'Completed' ? 'bg-emerald-50/10 border-emerald-50/20 text-emerald-600' :
                          appt.status === 'In-Progress' ? 'bg-amber-50/10 border-amber-50/20 text-amber-600 animate-pulse font-extrabold' :
                          appt.status === 'Cancelled' ? 'bg-rose-50/10 border-rose-50/20 text-rose-600' :
                          'bg-indigo-50/10 border-indigo-50/20 text-indigo-600'}`}>
                        {appt.status}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right space-x-2">
                      {appt.status === 'Scheduled' && (
                        <button
                          onClick={() => updateAppointmentStatus(appt.id, 'In-Progress')}
                          className="px-2.5 py-1 rounded-lg border border-amber-500/20 bg-amber-50/5 text-amber-500 font-bold hover:bg-amber-50/10 transition-colors text-[10px] cursor-pointer"
                        >
                          Check In
                        </button>
                      )}
                      {appt.status === 'In-Progress' && (
                        <button
                          onClick={() => updateAppointmentStatus(appt.id, 'Completed')}
                          className="px-2.5 py-1 rounded-lg border border-emerald-500/20 bg-emerald-50/5 text-emerald-500 font-bold hover:bg-emerald-50/10 transition-colors text-[10px] cursor-pointer"
                        >
                          Complete
                        </button>
                      )}
                      {appt.status === 'Completed' && (
                        <span className="text-[10px] text-slate-500 font-semibold font-mono">Done ✓</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Date Appointments Popup Modal */}
      <AnimatePresence>
        {selectedDateForPopup && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedDateForPopup(null)}
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-fit max-h-[85vh] bg-white border border-slate-200 rounded-2xl p-6 z-55 shadow-2xl flex flex-col gap-4 text-slate-800"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                    Day Schedule Preview
                  </span>
                  <h4 className="text-sm font-black text-slate-900 mt-0.5">
                    {selectedDateForPopup.toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </h4>
                </div>
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Appointment Cards List */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 max-h-[350px]">
                {(() => {
                  const dateStr = formatDateString(selectedDateForPopup);
                  const cellAppts = filteredAppts.filter((appt) => appt.date === dateStr);
                  const sortedAppts = [...cellAppts].sort(
                    (a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time)
                  );

                  if (sortedAppts.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                        <div className="h-12 w-12 rounded-full bg-slate-50 border border-slate-150 flex items-center justify-center text-slate-400 mb-3">
                          <Calendar size={20} />
                        </div>
                        <p className="text-xs font-bold text-slate-700">No Appointments Available</p>
                        <p className="text-[10px] text-slate-400 mt-1">There are no slots booked for this day.</p>
                      </div>
                    );
                  }

                  return sortedAppts.map((appt) => {
                    const isSurgery = appt.type === 'Surgery';
                    const isLab = appt.type === 'Lab Test';
                    const isEmergency = appt.type === 'Emergency';
                    const isFollowUp = appt.type === 'Follow-up';

                    return (
                      <div
                        key={appt.id}
                        onClick={() => {
                          setSelectedApptDetails(appt);
                          setSelectedDateForPopup(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all hover:shadow-md hover:border-indigo-300 flex items-center justify-between gap-3 bg-white ${
                          isSurgery
                            ? 'border-rose-100 hover:bg-rose-50/20'
                            : isLab
                            ? 'border-purple-100 hover:bg-purple-50/20'
                            : isEmergency
                            ? 'border-red-100 hover:bg-red-50/20'
                            : isFollowUp
                            ? 'border-amber-100 hover:bg-amber-50/20'
                            : 'border-indigo-100 hover:bg-indigo-50/20'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[9px] font-bold font-mono text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                              {appt.time}
                            </span>
                            <span className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full border ${
                              appt.status === 'Completed' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                              appt.status === 'In-Progress' ? 'bg-amber-50 border-amber-100 text-amber-600' :
                              appt.status === 'Cancelled' ? 'bg-rose-50 border-rose-100 text-rose-600' :
                              'bg-indigo-50 border-indigo-100 text-indigo-600'
                            }`}>
                              {appt.status}
                            </span>
                          </div>
                          <h5 className="text-xs font-black text-slate-800 truncate">{appt.patientName}</h5>
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">
                            {appt.doctorName} • {appt.room}
                          </p>
                        </div>
                        <ChevronRight size={14} className="text-slate-400 shrink-0" />
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Footer / Actions */}
              <div className="flex gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => {
                    setPatientName('');
                    setTime('11:00 AM');
                    setNotes('');
                    setShowAddModal(true);
                    setSelectedDateForPopup(null);
                  }}
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-xs shadow-md shadow-indigo-500/10 cursor-pointer transition-colors"
                >
                  Book Appointment
                </button>
                <button
                  onClick={() => setSelectedDateForPopup(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Appointment Detail Popup Modal */}
      <AnimatePresence>
        {selectedApptDetails && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedApptDetails(null)}
              className="fixed inset-0 bg-slate-900/40 z-50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[390px] h-fit border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-55 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <User size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-950">{selectedApptDetails.patientName}</h4>
                      {selectedApptDetails.date === formatDateString(new Date()) && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-extrabold bg-emerald-500 text-white animate-pulse">
                          ⚡ Today
                        </span>
                      )}
                    </div>
                    <span className="text-[9px] text-slate-500 font-mono">ID: {selectedApptDetails.patientId}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[8.5px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full border ${
                    selectedApptDetails.status === 'Completed' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                    selectedApptDetails.status === 'In-Progress' ? 'bg-amber-50 border-amber-100 text-amber-600 animate-pulse' :
                    selectedApptDetails.status === 'Cancelled' ? 'bg-rose-50 border-rose-100 text-rose-600' :
                    'bg-indigo-50 border-indigo-100 text-indigo-600'
                  }`}>
                    {selectedApptDetails.status}
                  </span>
                  <button
                    onClick={() => setSelectedApptDetails(null)}
                    className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <X size={14} className="text-slate-400" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Visit Type</span>
                  <span className="font-bold text-slate-800">{selectedApptDetails.type}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Physician</span>
                  <span className="font-bold text-slate-800">{selectedApptDetails.doctorName}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Timing</span>
                  <span className="font-bold font-mono text-slate-800">{selectedApptDetails.time}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Room</span>
                  <span className="font-bold font-mono text-slate-800">{selectedApptDetails.room}</span>
                </div>
              </div>

              {/* Treatment Stage Progress Timeline */}
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-3">
                <span className="text-[8px] uppercase tracking-wider font-bold text-slate-400 block">
                  Clinical Visit Workflow
                </span>
                <div className="flex items-center justify-between relative mt-2 px-2">
                  {/* Background line */}
                  <div className="absolute top-[14px] left-[12%] right-[12%] h-[2px] bg-slate-200 z-0" />
                  
                  {/* Filled line */}
                  <div 
                    className="absolute top-[14px] left-[12%] h-[2px] bg-indigo-600 transition-all duration-305 z-0"
                    style={{
                      width: selectedApptDetails.status === 'Completed' ? '76%' : selectedApptDetails.status === 'In-Progress' ? '38%' : '0%'
                    }}
                  />

                  {/* Scheduled Step */}
                  <div className="flex flex-col items-center z-10">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-colors ${
                      selectedApptDetails.status === 'Scheduled'
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm ring-2 ring-indigo-100'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}>
                      1
                    </div>
                    <span className="text-[8px] font-bold mt-1 text-slate-500">Scheduled</span>
                  </div>

                  {/* Checked In / In-Progress Step */}
                  <div className="flex flex-col items-center z-10">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all ${
                      selectedApptDetails.status === 'In-Progress'
                        ? 'bg-amber-500 border-amber-500 text-white shadow-sm ring-2 ring-amber-100 animate-pulse'
                        : selectedApptDetails.status === 'Completed'
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}>
                      2
                    </div>
                    <span className="text-[8px] font-bold mt-1 text-slate-500">Checked In</span>
                  </div>

                  {/* Completed Step */}
                  <div className="flex flex-col items-center z-10">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center text-[10px] font-bold border transition-colors ${
                      selectedApptDetails.status === 'Completed'
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm ring-2 ring-emerald-100'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}>
                      3
                    </div>
                    <span className="text-[8px] font-bold mt-1 text-slate-500">Completed</span>
                  </div>
                </div>

                {/* Subtext and alerts based on status */}
                {selectedApptDetails.status === 'Scheduled' && (
                  <div className="text-[9.5px] text-slate-600 font-semibold flex items-center gap-1.5 mt-1 bg-white border border-slate-150 p-2 rounded-lg">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400 shrink-0" />
                    <span>Patient arrived at the clinic? Please click <strong className="text-indigo-600">Check In</strong> to start consultation.</span>
                  </div>
                )}
                {selectedApptDetails.status === 'In-Progress' && (
                  <div className="text-[9.5px] text-amber-600 font-semibold flex items-center gap-1.5 mt-1 bg-amber-50/50 border border-amber-100 p-2 rounded-lg">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping shrink-0" />
                    <span>Patient is currently in session. Click <strong className="text-emerald-600">Complete Treatment</strong> after physician checkup.</span>
                  </div>
                )}
                {selectedApptDetails.status === 'Completed' && (
                  <div className="text-[9.5px] text-emerald-600 font-semibold flex items-center gap-1.5 mt-1 bg-emerald-50/50 border border-emerald-100 p-2 rounded-lg">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>Treatment successfully finished & clinical file generated! ✓</span>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl border bg-slate-50 border-slate-100">
                <span className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Case Notes</span>
                <p className="text-[10px] leading-relaxed font-sans text-slate-600">{selectedApptDetails.notes}</p>
              </div>

              <div className="flex gap-2 pt-1">
                {selectedApptDetails.status === 'Scheduled' && (
                  <button
                    onClick={() => {
                      updateAppointmentStatus(selectedApptDetails.id, 'In-Progress');
                      setSelectedApptDetails({
                        ...selectedApptDetails,
                        status: 'In-Progress'
                      });
                    }}
                    className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] cursor-pointer transition-colors"
                  >
                    Check In Patient
                  </button>
                )}
                {selectedApptDetails.status === 'In-Progress' && (
                  <button
                    onClick={() => {
                      updateAppointmentStatus(selectedApptDetails.id, 'Completed');
                      setSelectedApptDetails({
                        ...selectedApptDetails,
                        status: 'Completed'
                      });
                    }}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer transition-colors"
                  >
                    Complete Treatment
                  </button>
                )}
                <button
                  onClick={() => setSelectedApptDetails(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold text-[10px] cursor-pointer transition-colors"
                >
                  Close Panel
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Schedulers Booker Modal - Clean Light UI */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[520px] border border-slate-200 bg-white text-slate-800 rounded-2xl p-6 z-55 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  Create Appointment Slot
                </h3>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded cursor-pointer hover:bg-slate-100 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleBook} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Patient Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Clint Barton"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Physician assigned</label>
                    <select
                      value={doctorName}
                      onChange={(e) => {
                        setDoctorName(e.target.value);
                        setSpecialty(e.target.value.includes('Ross') ? 'Cardiology' : 'General Surgery');
                      }}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                    >
                      <option value="Dr. Alexander Ross">Dr. Alexander Ross (Cardiology)</option>
                      <option value="Dr. Sarah Vance">Dr. Sarah Vance (Surgery)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Category</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50 text-slate-900"
                    >
                      <option value="Consultation">Consultation</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Lab Test">Lab Test</option>
                      <option value="Surgery">Surgery</option>
                      <option value="Emergency">Emergency</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Slot Time</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 02:30 PM"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono bg-slate-50 text-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Room Location</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Room 302"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono bg-slate-50 text-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Case Notes / Symptoms</label>
                  <textarea
                    rows={3}
                    placeholder="Provide case outline or checkup parameters..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 font-sans bg-slate-50 text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer"
                >
                  Schedule Appointment
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

