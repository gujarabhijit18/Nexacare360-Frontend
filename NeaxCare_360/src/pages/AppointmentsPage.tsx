import React, { useState } from 'react';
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
  FileText
} from 'lucide-react';
import { Appointment } from '../data/appointments';
import { PageHeader } from '@/components/layout/PageHeader';

export const AppointmentsPage: React.FC = () => {
  const { theme, appointments, updateAppointmentStatus, bookAppointment, patients } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled'>('All');
  const [showAddModal, setShowAddModal] = useState(false);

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
      date: new Date().toISOString().split('T')[0],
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

  const filteredAppts = appointments.filter(a => {
    const matchesSearch = a.patientName.toLowerCase().includes(search.toLowerCase()) ||
                          a.doctorName.toLowerCase().includes(search.toLowerCase()) ||
                          a.specialty.toLowerCase().includes(search.toLowerCase()) ||
                          a.id.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = statusFilter === 'All' || a.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 text-left relative">
      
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

      {/* Triage & Filter bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80 group">
          <Search size={14} className="absolute left-3.5 top-3.5 text-slate-500 transition-colors group-focus-within:text-indigo-400" />
          <input 
            type="text"
            placeholder="Search patient, physician, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#0b0f19]/70 border border-white/5 outline-none rounded-xl focus:border-indigo-500 text-xs text-slate-200 placeholder-slate-500"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto w-full sm:w-auto p-1 rounded-xl bg-white/[0.02] border border-white/5">
          {(['All', 'Scheduled', 'In-Progress', 'Completed', 'Cancelled'] as const).map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer
                  ${isActive 
                    ? 'bg-indigo-600 text-white font-bold' 
                    : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Master Grid Table */}
      <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead>
              <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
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
            <tbody className="divide-y divide-white/5">
              {filteredAppts.map((appt) => (
                <tr key={appt.id} className="hover:bg-white/[0.01] transition-colors">
                  <td className="py-4 px-4 font-mono font-semibold text-slate-400">{appt.id}</td>
                  <td className="py-4 px-4 font-bold text-white">
                    <div>
                      {appt.patientName}
                      <span className="text-[9px] text-slate-500 block font-mono">ID: {appt.patientId}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div>
                      <span className="font-bold text-slate-200">{appt.doctorName}</span>
                      <span className="text-[9px] text-indigo-400 block font-semibold">{appt.specialty}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div>
                      <span className="font-mono text-slate-200 font-semibold block">{appt.time}</span>
                      <span className="text-[9px] text-slate-500 block font-mono">{appt.date}</span>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-semibold text-[10px]">{appt.type}</span>
                  </td>
                  <td className="py-4 px-4 font-mono font-semibold text-slate-300">{appt.room}</td>
                  <td className="py-4 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold border
                      ${appt.status === 'Completed' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                        appt.status === 'In-Progress' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400 animate-pulse font-extrabold' :
                        appt.status === 'Cancelled' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' :
                        'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'}`}>
                      {appt.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right space-x-2">
                    {appt.status === 'Scheduled' && (
                      <button
                        onClick={() => updateAppointmentStatus(appt.id, 'In-Progress')}
                        className="px-2.5 py-1 rounded-lg border border-amber-500/20 bg-amber-500/5 text-amber-400 font-bold hover:bg-amber-500/10 transition-colors text-[10px] cursor-pointer"
                      >
                        Check In
                      </button>
                    )}
                    {appt.status === 'In-Progress' && (
                      <button
                        onClick={() => updateAppointmentStatus(appt.id, 'Completed')}
                        className="px-2.5 py-1 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 font-bold hover:bg-emerald-500/10 transition-colors text-[10px] cursor-pointer"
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

      {/* Schedulers Booker Modal */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[520px] bg-[#0b0f19] border border-white/10 rounded-2xl p-6 z-50 overflow-y-auto text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-white">Create Appointment Slot</h3>
                <button 
                  onClick={() => setShowAddModal(false)}
                  className="p-1 rounded hover:bg-white/5 cursor-pointer"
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
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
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
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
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
                    className="w-full bg-[#030712] border border-white/5 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-sans"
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
