import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X, Activity, Phone, Mail, Clock, MessageCircle, Bell, UserCheck } from 'lucide-react';
import { initialReminderLogs } from '@/data/patientReminders';
import type { Patient } from '@/data/patients';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { Users, Heart, ShieldAlert } from 'lucide-react';

export function PatientsPage() {
  const { patients, addPatient } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [riskFilter, setRiskFilter] = useState<string>('All');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<Patient['status']>('Inpatient');

  const filtered = patients.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || p.id.includes(search);
    const matchStatus = statusFilter === 'All' || p.status === statusFilter;
    const matchRisk = riskFilter === 'All' || p.aiRiskLevel === riskFilter;
    return matchSearch && matchStatus && matchRisk;
  });

  const tableData = filtered.map(p => ({
    id: p.id,
    name: p.name,
    status: p.status,
    room: p.room,
    doctor: p.primaryDoctor,
    risk: p.aiRiskLevel || 'low',
    critical: p.aiRiskLevel === 'high',
  }));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) return;
    addPatient({
      name, age: 30, gender: 'Male', bloodType: 'O+', phone,
      email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
      address: 'NexaCare Health District', lastVisit: new Date().toISOString().split('T')[0],
      status, room: 'Ward-101', primaryDoctor: 'Dr. Alexander Ross',
      vitals: { heartRate: 72, bloodPressure: '120/80', temperature: '98.6°F', oxygenLevel: 98 },
      symptoms: [], allergies: [], medications: [], aiRiskLevel: 'low',
    });
    setShowAddModal(false);
    setName('');
    setPhone('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Patient Management</h1>
          <p className="text-slate-400 text-sm mt-1">AI-powered insights & medical history</p>
        </div>
        <Button onClick={() => setShowAddModal(true)}><Plus size={16} /> Register Patient</Button>
      </div>

      <BentoGrid>
        <BentoCell><KpiCard title="Total Patients" value={`${patients.length}`} icon={Users} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="ICU" value={`${patients.filter(p => p.status === 'ICU').length}`} icon={Heart} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="High AI Risk" value={`${patients.filter(p => p.aiRiskLevel === 'high').length}`} icon={ShieldAlert} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Inpatient" value={`${patients.filter(p => p.status === 'Inpatient').length}`} icon={Activity} color="emerald" /></BentoCell>
      </BentoGrid>

      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input className="pl-10" placeholder="Search patients..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            {['All', 'ICU', 'Inpatient', 'Outpatient', 'Discharged'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm" value={riskFilter} onChange={e => setRiskFilter(e.target.value)}>
            {['All', 'low', 'medium', 'high'].map(s => <option key={s} value={s}>Risk: {s}</option>)}
          </select>
        </div>
        <AISmartTable
          title="Patient Registry"
          columns={[
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Name' },
            { key: 'status', label: 'Status', render: (r) => <Badge variant={r.status === 'ICU' ? 'destructive' : 'secondary'}>{String(r.status)}</Badge> },
            { key: 'room', label: 'Room' },
            { key: 'doctor', label: 'Doctor' },
            { key: 'risk', label: 'AI Risk', render: (r) => <Badge variant={r.risk === 'high' ? 'destructive' : r.risk === 'medium' ? 'warning' : 'success'}>{String(r.risk)}</Badge> },
          ]}
          data={tableData}
          aiBadgeKey="critical"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {filtered.slice(0, 8).map(p => (
            <button key={p.id} onClick={() => setSelectedPatient(p)} className="text-xs px-3 py-1 rounded-lg border border-white/10 hover:border-cyan-500/40 text-slate-400 hover:text-white">
              View {p.name}
            </button>
          ))}
        </div>
      </GlassCard>

      <AnimatePresence>
        {selectedPatient && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black/60" onClick={() => setSelectedPatient(null)} />
            <motion.div initial={{ x: 400 }} animate={{ x: 0 }} exit={{ x: 400 }} className="relative w-full max-w-md h-full glass-card p-6 overflow-y-auto">
              <button onClick={() => setSelectedPatient(null)} className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-lg"><X size={18} /></button>
              <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(selectedPatient.name)}&background=3b82f6&color=fff`} alt="" className="h-20 w-20 rounded-2xl mb-4" />
              <h2 className="text-xl font-bold text-white">{selectedPatient.name}</h2>
              <p className="text-slate-400 text-sm">{selectedPatient.id} · {selectedPatient.status}</p>
              <div className="mt-4 space-y-2 text-sm text-slate-300">
                <p className="flex items-center gap-2"><Phone size={14} /> {selectedPatient.phone}</p>
                <p className="flex items-center gap-2"><Mail size={14} /> {selectedPatient.email}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {(() => {
                  const reminder = initialReminderLogs.find((r) =>
                    r.patientName.toLowerCase().includes(selectedPatient.name.split(' ')[0].toLowerCase())
                  );
                  return (
                    <>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-bold text-indigo-300">
                        <Bell size={10} />
                        {reminder ? `Reminder: ${reminder.status}` : 'Reminder: Scheduled'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-300">
                        <MessageCircle size={10} />
                        WhatsApp: {reminder?.channel === 'WhatsApp' ? 'Sent' : 'Ready'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-bold text-cyan-300">
                        <UserCheck size={10} />
                        Follow-up: {reminder?.status === 'Confirmed' ? 'Complete' : 'Pending'}
                      </span>
                    </>
                  );
                })()}
              </div>
              {selectedPatient.aiRiskLevel && (
                <div className="mt-4">
                  <AIInsightCard
                    title="AI Patient Insight"
                    description={`Risk level ${selectedPatient.aiRiskLevel}. Monitor vitals and follow-up per AI care pathway.`}
                    confidence={selectedPatient.aiRiskLevel === 'high' ? 94 : 78}
                    trend={selectedPatient.aiRiskLevel === 'high' ? 'down' : 'stable'}
                  />
                </div>
              )}
              {selectedPatient.timeline && selectedPatient.timeline.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-bold text-sm text-white mb-3">Medical History Timeline</h4>
                  <ul className="space-y-3 border-l border-cyan-500/30 pl-4">
                    {selectedPatient.timeline.map((t, i) => (
                      <li key={i} className="relative">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-cyan-400" />
                        <p className="text-xs text-slate-500 flex items-center gap-1"><Clock size={10} />{t.date}</p>
                        <p className="text-sm text-white">{t.event}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <GlassCard className="mt-4 p-4">
                <p className="text-xs text-slate-400 mb-2">Vitals</p>
                <p className="text-sm text-white">HR {selectedPatient.vitals.heartRate} · BP {selectedPatient.vitals.bloodPressure} · SpO2 {selectedPatient.vitals.oxygenLevel}%</p>
              </GlassCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
            <GlassCard className="w-full max-w-md">
              <h3 className="font-bold text-lg text-white mb-4">Register Patient</h3>
              <form onSubmit={handleAdd} className="space-y-3">
                <Input placeholder="Full name" value={name} onChange={e => setName(e.target.value)} required />
                <Input placeholder="Phone" value={phone} onChange={e => setPhone(e.target.value)} required />
                <select className="w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm" value={status} onChange={e => setStatus(e.target.value as Patient['status'])}>
                  {['Inpatient', 'Outpatient', 'ICU', 'Discharged'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowAddModal(false)}>Cancel</Button>
                  <Button type="submit" className="flex-1">Register</Button>
                </div>
              </form>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
