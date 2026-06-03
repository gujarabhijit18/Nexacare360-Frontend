import { useState } from 'react';
import { MessageSquare, Send, AlertTriangle, Stethoscope } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { doctorChatMessages, doctorInstructions, type ChatMessage } from '../data';
import { StatusBadge } from '@/modules/pharmacy/components';

export function NurseCommunicationPage() {
  const { currentUser, patients, triggerEmergencyAlert } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>(doctorChatMessages);
  const [instructions, setInstructions] = useState(doctorInstructions);
  const [newMessage, setNewMessage] = useState('');
  const [updateText, setUpdateText] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(patients[0]?.id || '');

  const sendMessage = () => {
    if (!newMessage.trim()) return;
    setMessages(prev => [...prev, {
      id: `CH-${Date.now()}`,
      from: currentUser?.name || 'Nurse',
      role: 'nurse',
      message: newMessage,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    }]);
    setNewMessage('');
  };

  const sendPatientUpdate = () => {
    if (!updateText.trim()) return;
    const patient = patients.find(p => p.id === selectedPatient);
    setMessages(prev => [...prev, {
      id: `CH-${Date.now()}`,
      from: currentUser?.name || 'Nurse',
      role: 'nurse',
      message: `[Update — ${patient?.name}] ${updateText}`,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    }]);
    setUpdateText('');
  };

  const acknowledgeInstruction = (id: string) => {
    setInstructions(prev => prev.map(i => i.id === id ? { ...i, acknowledged: true } : i));
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Communication" subtitle="Chat with doctors, send patient updates, and trigger emergency alerts" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard>
          <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
            <MessageSquare size={16} /> Doctor Chat
          </h4>
          <div className="h-64 overflow-y-auto space-y-3 mb-4 pr-2">
            {messages.map(m => (
              <div key={m.id} className={`flex ${m.role === 'nurse' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] p-3 rounded-xl text-xs ${m.role === 'nurse' ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-100' : 'bg-white/5 border border-white/10 text-slate-300'}`}>
                  <p className="font-semibold text-[10px] mb-1">{m.from} · {m.time}</p>
                  <p>{m.message}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input placeholder="Message doctor..." value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMessage()} />
            <Button onClick={sendMessage}><Send size={16} /></Button>
          </div>
        </GlassCard>

        <div className="space-y-6">
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
              <Stethoscope size={16} /> Doctor Instructions
            </h4>
            <ul className="space-y-3 max-h-48 overflow-y-auto">
              {instructions.map(i => (
                <li key={i.id} className="p-3 rounded-xl border border-white/5 bg-white/[0.02]">
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <p className="text-xs font-semibold text-white">{i.doctorName} — {i.patientName}</p>
                    <StatusBadge status={i.priority} />
                  </div>
                  <p className="text-xs text-slate-400">{i.instruction}</p>
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-[10px] text-slate-500">{i.time}</span>
                    {!i.acknowledged && (
                      <Button size="sm" variant="secondary" onClick={() => acknowledgeInstruction(i.id)}>Acknowledge</Button>
                    )}
                    {i.acknowledged && <StatusBadge status="Acknowledged" />}
                  </div>
                </li>
              ))}
            </ul>
          </GlassCard>

          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Send Patient Update</h4>
            <select className="w-full mb-2 rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm text-white" value={selectedPatient} onChange={e => setSelectedPatient(e.target.value)}>
              {patients.filter(p => p.status !== 'Discharged').map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <Input placeholder="Patient status update for doctor..." value={updateText} onChange={e => setUpdateText(e.target.value)} className="mb-2" />
            <Button className="w-full" onClick={sendPatientUpdate}>Send Update</Button>
          </GlassCard>

          <GlassCard>
            <Button variant="destructive" className="w-full" onClick={() => triggerEmergencyAlert('Code Blue — Nurse Emergency Alert')}>
              <AlertTriangle size={16} className="mr-2" /> Emergency Alert
            </Button>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
