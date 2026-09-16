import { useState, useEffect } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface AIVoiceAssistantProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AIVoiceAssistant({ open, onOpenChange }: AIVoiceAssistantProps) {
  const [listening, setListening] = useState(false);
  const [bars, setBars] = useState([20, 40, 60, 40, 20]);

  useEffect(() => {
    if (!listening) return;
    const iv = setInterval(() => {
      setBars(Array.from({ length: 12 }, () => 15 + Math.random() * 70));
    }, 150);
    return () => clearInterval(iv);
  }, [listening]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-gradient-cyan">NexaCare Voice Assistant</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-neutral-400">Demo mode — voice UI simulation only</p>
        <div className="flex items-end justify-center gap-1 h-24 my-6">
          {bars.map((h, i) => (
            <motion.div key={i} className="w-2 rounded-full bg-gradient-to-t from-blue-600 to-cyan-400" animate={{ height: listening ? h : 8 }} transition={{ duration: 0.15 }} />
          ))}
        </div>
        <p className="text-center text-sm text-neutral-300 min-h-[24px]">
          {listening ? 'Listening... "Schedule follow-up for Eleanor Vance"' : 'Tap microphone to start'}
        </p>
        <div className="flex justify-center mt-4">
          <Button size="lg" variant={listening ? 'destructive' : 'default'} className="rounded-full h-16 w-16" onClick={() => setListening(!listening)}>
            {listening ? <MicOff size={24} /> : <Mic size={24} />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
