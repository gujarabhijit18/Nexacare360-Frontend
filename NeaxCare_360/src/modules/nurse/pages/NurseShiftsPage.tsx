import { useState } from 'react';
import { Calendar, Clock, ClipboardCheck, FileText } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { type HandoverNote, type ShiftEntry, type AttendanceRecord } from '../data';
import { DataTable, StatusBadge } from '@/modules/pharmacy/components';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function NurseShiftsPage() {
  const {
    currentUser,
    nurseShifts: nurseShiftSchedule,
    nurseAttendance,
    handoverNotes: notes,
    addHandoverNote,
    markAttendance,
  } = useApp();
  const [newNote, setNewNote] = useState({ summary: '', criticalPatients: '' });

  const todayStr = new Date().toISOString().split('T')[0];
  const todayRecord = nurseAttendance.find(a => a.date === todayStr);
  const checkedIn = !!todayRecord && !todayRecord.checkOut;

  const handleAddHandoverNote = () => {
    if (!newNote.summary.trim()) return;
    addHandoverNote(newNote.summary, newNote.criticalPatients);
    setNewNote({ summary: '', criticalPatients: '' });
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title="Shift Management"
        subtitle="Nurse shift schedule, attendance tracking, and shift handover notes"
        action={<RefreshButton />}
      />

      <GlassCard className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">Current Shift</p>
            <p className="text-lg font-bold text-white">{currentUser?.shift || 'Day Shift (07:00 AM - 07:00 PM)'}</p>
            <p className="text-xs text-slate-500 mt-1">{currentUser?.hospitalName}</p>
          </div>
          <Button variant={checkedIn ? 'secondary' : 'default'} onClick={markAttendance}>
            <ClipboardCheck size={16} className="mr-2" />
            {checkedIn ? 'Checked In ✓' : 'Mark Attendance'}
          </Button>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
              <Calendar size={16} /> Shift Schedule
            </h4>
            <DataTable
              rows={nurseShiftSchedule}
              pageSize={20}
              columns={[
                { key: 'date', header: 'Date', render: (r: ShiftEntry) => r.date },
                { key: 'shift', header: 'Shift', render: (r: ShiftEntry) => r.shift },
                { key: 'ward', header: 'Ward', render: (r: ShiftEntry) => r.ward },
                { key: 'status', header: 'Status', render: (r: ShiftEntry) => <StatusBadge status={r.status} /> },
              ]}
            />
          </GlassCard>

          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
              <Clock size={16} /> Attendance History
            </h4>
            <DataTable
              rows={nurseAttendance}
              columns={[
                { key: 'date', header: 'Date', render: (r: AttendanceRecord) => r.date },
                { key: 'in', header: 'Check In', render: (r: AttendanceRecord) => r.checkIn },
                { key: 'out', header: 'Check Out', render: (r: AttendanceRecord) => r.checkOut || '—' },
                { key: 'status', header: 'Status', render: (r: AttendanceRecord) => <StatusBadge status={r.status} /> },
              ]}
            />
          </GlassCard>
        </div>

        <div className="space-y-6">
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
              <FileText size={16} /> Shift Handover Notes
            </h4>
            <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
              {notes.map(n => (
                <div key={n.id} className="p-3 rounded-xl border border-white/5 bg-white/[0.02]">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>{n.date}</span>
                    <span>{n.fromNurse} → {n.toNurse}</span>
                  </div>
                  <p className="text-xs text-slate-300">{n.summary}</p>
                  {n.criticalPatients.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {n.criticalPatients.map((p: string) => (
                        <span key={p} className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/10 border border-rose-500/20 text-rose-400">{p}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="border-t border-white/5 pt-4 space-y-2">
              <p className="text-xs font-bold text-slate-400">Add Handover Note</p>
              <Input placeholder="Shift summary..." value={newNote.summary} onChange={e => setNewNote(n => ({ ...n, summary: e.target.value }))} />
              <Input placeholder="Critical patients (comma separated)" value={newNote.criticalPatients} onChange={e => setNewNote(n => ({ ...n, criticalPatients: e.target.value }))} />
              <Button className="w-full" size="sm" onClick={handleAddHandoverNote}>Save Handover Note</Button>
            </div>
          </GlassCard>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
