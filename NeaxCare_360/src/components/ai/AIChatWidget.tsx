import { useState } from 'react';
import { Send, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { chatCannedResponses } from '@/data/aiInsights';

interface Message { role: 'user' | 'assistant'; text: string }

export function AIChatWidget({ compact = false }: { compact?: boolean }) {
  const [messages, setMessages] = useState<Message[]>([chatCannedResponses[0]]);
  const [input, setInput] = useState('');

  const send = () => {
    if (!input.trim()) return;
    const userMsg: Message = { role: 'user', text: input };
    const idx = messages.length % (chatCannedResponses.length - 1) + 1;
    setMessages(prev => [...prev, userMsg, chatCannedResponses[idx]]);
    setInput('');
  };

  return (
    <div className={compact ? 'flex flex-col h-full' : 'flex flex-col h-[400px]'}>
      <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shrink-0"><Bot size={14} className="text-white" /></div>}
            <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.role === 'user' ? 'bg-blue-600/30 text-blue-100' : 'bg-white/5 text-neutral-300'}`}>{m.text}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Input placeholder="Ask NexaCare AI..." value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
        <Button size="icon" onClick={send}><Send size={16} /></Button>
      </div>
    </div>
  );
}
