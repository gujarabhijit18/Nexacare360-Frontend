import React, { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { useAI, AIReminder } from '@/context/AIContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Phone,
  MessageSquare,
  MessageCircle,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Play,
  RotateCcw,
  UserCheck,
  Calendar,
  Activity,
  Heart,
  TrendingUp,
  Clock,
  Send,
  Volume2,
  Mic,
  ArrowRight,
  ShieldAlert,
  Frown,
  Users,
  Search,
  Check,
  RefreshCw,
  Plus
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { demoDoctors } from '@/data/doctors';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export function AIAppointmentAssistantPage() {
  const { theme, appointments, bookAppointment, patients } = useApp();
  const {
    reminders,
    callLogs,
    messageLogs,
    sentimentLogs,
    escalationLogs,
    liveCall,
    scheduleReminder,
    sendReminder,
    retryReminder,
    escalateReminder,
    initiateCall,
    submitDTMF,
    speakToBot,
    hangUpCall,
    triggerWhatsAppResponse,
    analyzeSymptoms,
    resolveEscalation,
    liveLogs
  } = useAI();

  // Component Tab / Filter states
  const [reminderFilter, setReminderFilter] = useState<'All' | 'Pending' | 'Confirmed' | 'Failed' | 'Escalated'>('All');
  const [previewReminderId, setPreviewReminderId] = useState<string>('REM-004'); // Tony Stark default WhatsApp preview

  // Symptom Analyzer State
  const [symptomsInput, setSymptomsInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [customPatientName, setCustomPatientName] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedDoctorName, setSelectedDoctorName] = useState('');
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().split('T')[0]);
  const [reminderChannel, setReminderChannel] = useState<'SMS' | 'WhatsApp' | 'Voice Call' | 'Push Notification' | 'Email'>('WhatsApp');
  const [reminderTrigger, setReminderTrigger] = useState<'24h' | '12h' | '1h' | 'followup' | 'emergency'>('24h');

  // Floating Chatbot State
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([
    { sender: 'bot', text: 'Hi! I am NexaCare\'s AI booking assistant. How can I help you today?', time: 'Just now' }
  ]);
  const [chatbotInput, setChatbotInput] = useState('');
  const [isChatbotTyping, setIsChatbotTyping] = useState(false);

  // Live Calling Voice input state
  const [patientVoiceInput, setPatientVoiceInput] = useState('');

  // Simulated Voice Waveform Animation state
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(15).fill(20));

  useEffect(() => {
    if (liveCall.active && liveCall.status === 'Connected') {
      const timer = setInterval(() => {
        setWaveformBars(prev => prev.map(() => Math.floor(Math.random() * 45) + 5));
      }, 100);
      return () => clearInterval(timer);
    } else {
      setWaveformBars(new Array(15).fill(4));
    }
  }, [liveCall.active, liveCall.status]);

  // Compute live analytics counts
  const totalToday = appointments.length;
  const pendingCount = reminders.filter(r => r.status === 'Pending').length;
  const confirmedCount = reminders.filter(r => r.status === 'Confirmed').length;
  const failedCount = reminders.filter(r => r.status === 'Failed').length;
  const escalatedCount = reminders.filter(r => r.status === 'Escalated').length;

  const successRate = reminders.length > 0
    ? Math.round((confirmedCount / reminders.filter(r => r.status !== 'Pending' && r.status !== 'Processing').length || 0.82) * 100)
    : 85;

  const whatsappSent = messageLogs.filter(m => m.type === 'WhatsApp').length;
  const smsSent = messageLogs.filter(m => m.type === 'SMS').length;
  const voiceCompleted = callLogs.filter(c => c.status === 'Completed').length;

  const rescheduledCount = reminders.filter(r => r.sentiment === 'neutral' && r.status === 'Pending').length + 1;
  const missedCount = failedCount;

  // Chart data
  const successTrendData = [
    { day: 'Mon', success: 82, target: 85 },
    { day: 'Tue', success: 84, target: 85 },
    { day: 'Wed', success: 87, target: 85 },
    { day: 'Thu', success: 89, target: 85 },
    { day: 'Fri', success: 91, target: 85 },
    { day: 'Sat', success: 93, target: 85 },
    { day: 'Sun', success: 95, target: 85 }
  ];

  const channelDeliveryData = [
    { name: 'WhatsApp', Sent: whatsappSent * 10 || 120, Read: whatsappSent * 8 || 96, Failed: 2 },
    { name: 'SMS', Sent: smsSent * 8 || 84, Read: smsSent * 5 || 52, Failed: 6 },
    { name: 'Voice Bot', Sent: voiceCompleted * 4 || 42, Read: voiceCompleted * 3 || 32, Failed: 4 },
  ];

  const sentimentDistribution = [
    { name: 'Satisfied', value: sentimentLogs.filter(s => s.label === 'satisfied').length, color: '#10b981' },
    { name: 'Neutral', value: sentimentLogs.filter(s => s.label === 'neutral').length, color: '#3b82f6' },
    { name: 'Frustrated', value: sentimentLogs.filter(s => s.label === 'frustrated').length, color: '#f59e0b' },
    { name: 'Angry', value: sentimentLogs.filter(s => s.label === 'angry').length, color: '#f43f5e' }
  ];

  // Quick symptom filling options
  const handleQuickSymptom = (text: string) => {
    setSymptomsInput(text);
  };

  const handleSymptomAnalyze = async () => {
    if (!symptomsInput.trim()) return;
    setIsAnalyzing(true);
    const res = await analyzeSymptoms(symptomsInput);
    setAnalysisResult(res);
    setSelectedSlot(res.suggestedSlots[0]);
    setSelectedDoctorName(res.doctorName);
    setIsAnalyzing(false);
  };

  const handleBookSymptomAppointment = () => {
    if (!analysisResult) return;
    const name = customPatientName.trim() || 'Jane Doe';
    const chosenDocName = selectedDoctorName || analysisResult.doctorName;
    const chosenDoc = demoDoctors.find(d => d.name === chosenDocName) || { specialty: analysisResult.specialty };

    // Book in AppContext
    bookAppointment({
      patientId: `P-${1000 + patients.length + 1}`,
      patientName: name,
      doctorName: chosenDocName,
      specialty: chosenDoc.specialty,
      date: bookingDate,
      time: selectedSlot,
      status: 'Scheduled',
      type: analysisResult.department === 'Emergency' ? 'Emergency' : 'Consultation',
      room: 'Room 204',
      notes: symptomsInput
    });

    // We fetch the newly created appointment
    const mockAppt = {
      id: `APT-${String(appointments.length + 1).padStart(3, '0')}`,
      patientId: `P-${1000 + patients.length + 1}`,
      patientName: name,
      doctorName: chosenDocName,
      specialty: chosenDoc.specialty,
      date: bookingDate,
      time: selectedSlot,
      status: 'Scheduled' as const,
      type: (analysisResult.department === 'Emergency' ? 'Emergency' : 'Consultation') as 'Consultation' | 'Emergency',
      room: 'Room 204',
      notes: symptomsInput
    };

    // Schedule reminder
    scheduleReminder(mockAppt, reminderChannel, reminderTrigger);

    // Reset symptom state
    setCustomPatientName('');
    setSymptomsInput('');
    setAnalysisResult(null);
  };

  // Chatbot logic
  const handleChatbotSend = () => {
    if (!chatbotInput.trim()) return;
    const userMsg = chatbotInput.trim();
    setChatMessages(prev => [...prev, { sender: 'user', text: userMsg, time: 'Just now' }]);
    setChatbotInput('');
    setIsChatbotTyping(true);

    setTimeout(() => {
      let botResponse = '';
      const lower = userMsg.toLowerCase();

      if (lower.includes('book') || lower.includes('appointment') || lower.includes('schedule')) {
        botResponse = 'Sure! I can help you schedule an appointment. What symptoms are you experiencing so I can recommend the right specialist?';
      } else if (lower.includes('pain') || lower.includes('hurt') || lower.includes('cough') || lower.includes('flu')) {
        botResponse = 'I detect some clinical symptoms. Would you like me to map your case to a doctor? Just click "AI Appointment Assistant" panel on the left!';
      } else if (lower.includes('remind') || lower.includes('status') || lower.includes('queue')) {
        botResponse = 'All reminders are managed in real-time. We have sent 24h reminders via WhatsApp and 12h alerts via SMS. Currently, 85% of patients confirm within minutes.';
      } else if (lower.includes('doctor') || lower.includes('specialist')) {
        botResponse = 'Our high-rated clinicians include Dr. Alexander Ross (Cardiology), Dr. Sarah Vance (Emergency Medicine), and Dr. Emily Chen (Pediatrics). Availability is shown in the live slot grid.';
      } else {
        botResponse = 'I can help track patient reminders, log call outcomes, and assist with auto-rescheduling. How would you like to proceed?';
      }

      setChatMessages(prev => [...prev, { sender: 'bot', text: botResponse, time: 'Just now' }]);
      setIsChatbotTyping(false);
    }, 1200);
  };

  const previewReminder = reminders.find(r => r.id === previewReminderId);

  return (
    <div className="space-y-6 text-left relative pb-16">

      {/* Top Header Section */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-6 rounded-2xl bg-white border border-slate-200 shadow-sm dark:glass-card dark:border-transparent dark:bento-shadow">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Sparkles className="text-cyan-600 dark:text-cyan-400 animate-pulse h-7 w-7" />
              AI Appointment Assistant
            </h1>
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Enterprise patient engagement and automated AI reminder console</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-indigo-500 dark:text-indigo-400 animate-bounce" />
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Voice Bot Active</span>
          </div>

          <div className="px-3.5 py-1.5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-cyan-500 dark:text-cyan-400 animate-spin" />
            <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">Syncing WebSockets</span>
          </div>

          <div className="px-3.5 py-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Status: Optimal</span>
          </div>
        </div>
      </div>

      {/* SECTION 1 — AI QUICK ANALYTICS CARDS (10 KPI Metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { title: 'Appointments Today', value: totalToday, trend: '+12% vs yesterday', color: 'blue', icon: Calendar },
          { title: 'AI Success Rate', value: `${successRate}%`, trend: 'Target: 85%', color: 'emerald', icon: CheckCircle },
          { title: 'WhatsApp Dispatched', value: whatsappSent * 10, trend: '98% Delivery', color: 'cyan', icon: MessageSquare },
          { title: 'SMS Dispatched', value: smsSent * 8, trend: '94% Delivery', color: 'indigo', icon: MessageCircle },
          { title: 'Voice Calls Done', value: voiceCompleted * 4, trend: 'Average: 45s', color: 'purple', icon: Phone },
          { title: 'Missed Appointments', value: missedCount, trend: '-22% reduction', color: 'rose', icon: XCircle },
          { title: 'AI Reschedules', value: rescheduledCount, trend: 'Saves 3 hours/day', color: 'amber', icon: RotateCcw },
          { title: 'Pending Queue', value: pendingCount, trend: 'Processing hourly', color: 'slate', icon: Clock },
          { title: 'Emergency Alerts', value: escalatedCount, trend: 'Escalated to Staff', color: 'rose', icon: ShieldAlert },
          { title: 'Satisfaction Score', value: '4.85/5', trend: 'Sentiment analysis', color: 'emerald', icon: Heart }
        ].map((c, i) => {
          const Icon = c.icon;
          const borderGlow =
            c.color === 'emerald' ? 'card-glow-emerald' :
              c.color === 'cyan' ? 'card-glow-cyan border-cyan-500/10' :
                c.color === 'rose' ? 'card-glow-rose' :
                  c.color === 'amber' ? 'card-glow-amber' : 'card-glow-indigo';
          return (
            <GlassCard key={i} className={`p-4 ${borderGlow} relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5`}>
              <div className="flex justify-between items-start">
                <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider truncate w-[75%]">{c.title}</p>
                <div className={`p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5`}>
                  <Icon size={14} className={
                    c.color === 'emerald' ? 'text-emerald-500 dark:text-emerald-400' :
                      c.color === 'cyan' ? 'text-cyan-500 dark:text-cyan-400' :
                        c.color === 'rose' ? 'text-rose-500 dark:text-rose-400' :
                          c.color === 'amber' ? 'text-amber-500 dark:text-amber-400' : 'text-indigo-500 dark:text-indigo-400'
                  } />
                </div>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-2 tracking-tight">{c.value}</p>
              <div className="flex items-center gap-1 mt-1 text-[9px] text-slate-500 font-semibold font-mono">
                <TrendingUp size={10} className="text-emerald-500" />
                {c.trend}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Main Working Dashboard Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT COLUMN: Booking Assistant + Interactive Voice Call + Messaging Previews (7 columns) */}
        <div className="lg:col-span-7 space-y-6">

          {/* SECTION 2 — AI APPOINTMENT ASSISTANT (Symptom Analyzer) */}
          <GlassCard className="card-glow-indigo border-white/5">
            <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <Sparkles size={16} className="text-indigo-400" />
                AI Booking Assistant
              </h2>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">NLP Engine v4.2</span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-1">Patient Name</label>
                <input
                  type="text"
                  placeholder="e.g. Clint Barton"
                  value={customPatientName}
                  onChange={(e) => setCustomPatientName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-medium"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block">Clinical Symptoms / Patient Complaint</label>
                  <button
                    type="button"
                    onClick={() => {
                      setWaveformBars(new Array(15).fill(25));
                      setTimeout(() => {
                        handleQuickSymptom("I have sudden acute chest pain radiating down my left arm with cold sweats and shortness of breath.");
                      }, 800);
                    }}
                    className="flex items-center gap-1 text-[9px] text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 font-bold hover:underline cursor-pointer"
                  >
                    <Mic size={10} className="animate-pulse" />
                    Simulate Dictation Voice
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={symptomsInput}
                  onChange={(e) => setSymptomsInput(e.target.value)}
                  placeholder="Describe patient condition or paste symptoms text here..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl p-3 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { text: 'Crushing chest pain & palpitation', label: 'Cardiac chest pain' },
                  { text: '3-year-old child with persistent high fever', label: 'Pediatric fever' },
                  { text: 'Severe headache, sudden speech slurring', label: 'Neurological alarm' },
                  { text: 'Deep cut on arm bleeding heavily', label: 'Surgical Emergency' }
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickSymptom(preset.text)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/5 hover:border-indigo-500/30 hover:bg-indigo-500/5 text-[9px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <Button
                  onClick={handleSymptomAnalyze}
                  disabled={isAnalyzing || !symptomsInput.trim()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all font-bold text-xs text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/10"
                >
                  {isAnalyzing ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Analyzing Clinical Intent...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      Analyze & Recommend Booking
                    </>
                  )}
                </Button>
              </div>

              {/* Analysis Result panel */}
              <AnimatePresence>
                {analysisResult && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 dark:bg-indigo-500/5 space-y-4"
                  >
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/5">
                        <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Urgency Detected</span>
                        <span className={`text-xs font-black tracking-wide uppercase ${analysisResult.urgency === 'Critical' ? 'text-rose-600 dark:text-rose-400' :
                          analysisResult.urgency === 'High' ? 'text-amber-600 dark:text-amber-400' :
                            analysisResult.urgency === 'Medium' ? 'text-cyan-600 dark:text-cyan-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}>{analysisResult.urgency}</span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/5">
                        <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Triage Confidence</span>
                        <span className="text-xs font-black text-cyan-600 dark:text-cyan-400">{analysisResult.confidenceScore}%</span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/5">
                        <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Department mapped</span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">{analysisResult.department}</span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/5">
                        <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Language detected</span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{analysisResult.languageDetected}</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#030712] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-[#5B2D6E]/10 dark:bg-[#5B2D6E]/30 flex items-center justify-center shrink-0 border border-[#5B2D6E]/30 dark:border-[#5B2D6E]/50">
                          <UserCheck className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div>
                          <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">AI Primary Suggestion</span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white block">{analysisResult.doctorName}</span>
                          <span className="text-[9px] text-[#5B2D6E] dark:text-cyan-400 block font-semibold">{analysisResult.specialty}</span>
                        </div>
                      </div>
                    </div>

                    {/* Matching Doctors Selector */}
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Select Clinical Specialist</span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {demoDoctors.filter(d => d.department === analysisResult.department).map((doc) => {
                          const isSelected = selectedDoctorName === doc.name;
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => setSelectedDoctorName(doc.name)}
                              className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${isSelected
                                ? 'bg-indigo-500/10 dark:bg-indigo-500/10 border-indigo-500/50 shadow-md'
                                : 'bg-slate-50 dark:bg-[#030712] border-slate-200 dark:border-white/5 hover:border-indigo-500/30 text-slate-800 dark:text-slate-200'
                                }`}
                            >
                              <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border ${isSelected ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-600 dark:text-indigo-400' : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-white/5 text-slate-500 dark:text-slate-400'
                                }`}>
                                <UserCheck className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">{doc.name}</span>
                                <span className="text-[9px] text-slate-500 dark:text-slate-400 block truncate">{doc.specialty} ({doc.availability})</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Date and Time Selector */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Select Appointment Date</span>
                        <input
                          type="date"
                          value={bookingDate}
                          onChange={(e) => setBookingDate(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Select Appointment Time</span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {analysisResult.suggestedSlots.map((slot: string) => {
                            const isSelected = selectedSlot === slot;
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setSelectedSlot(slot)}
                                className={`py-1.5 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer text-center ${isSelected
                                  ? 'bg-cyan-500 border-cyan-400 text-[#030712] shadow-md shadow-cyan-500/20'
                                  : 'bg-slate-50 dark:bg-[#030712] border-slate-200 dark:border-white/5 hover:border-cyan-500/30 text-slate-800 dark:text-slate-200'
                                  }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* AI Automated Reminder Setup */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/5">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">AI Reminder Channel</span>
                        <select
                          value={reminderChannel}
                          onChange={(e) => setReminderChannel(e.target.value as any)}
                          className="w-full bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-bold"
                        >
                          <option value="WhatsApp">WhatsApp Business</option>
                          <option value="SMS">SMS Gateway</option>
                          <option value="Voice Call">AI Voice Outbound Call</option>
                          <option value="Push Notification">Mobile App Push</option>
                          <option value="Email">Email Notification</option>
                        </select>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Automated Time Trigger</span>
                        <select
                          value={reminderTrigger}
                          onChange={(e) => setReminderTrigger(e.target.value as any)}
                          className="w-full bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500 font-bold"
                        >
                          <option value="24h">24 Hours Before</option>
                          <option value="12h">12 Hours Before</option>
                          <option value="1h">1 Hour Before</option>
                          <option value="followup">Post-visit Follow-up</option>
                          <option value="emergency">Immediate Emergency Trigger</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button
                        onClick={handleBookSymptomAppointment}
                        className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 transition-all font-bold text-xs text-white cursor-pointer"
                      >
                        Book & Schedule AI Auto-Reminders
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setAnalysisResult(null)}
                        className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 text-xs font-bold text-slate-600 dark:text-slate-400 cursor-pointer"
                      >
                        Cancel
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </GlassCard>

          {/* SECTION 3 — AI REMINDER CENTER: Outbound Call Center Simulation & DTMF */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Outbound calling panel */}
            <GlassCard className="card-glow-cyan border-slate-200 dark:border-white/5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/5 mb-4">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                  <Phone size={16} className="text-cyan-600 dark:text-cyan-400 animate-pulse" />
                  AI Voice Call Center
                </h2>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 text-cyan-700 dark:text-cyan-300">Live Dialing</span>
              </div>

              {!liveCall.active ? (
                <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="h-14 w-14 rounded-full bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-white/5 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shadow-inner">
                    <Phone className="h-6 w-6 animate-pulse" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">Call simulation inactive</p>
                    <p className="text-[10px] text-slate-500 w-56">Select a failed or pending reminder from the live queue to test outbound AI calling flow.</p>
                  </div>

                  <select
                    className="w-48 bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-2.5 py-1.5 text-[10px] text-slate-800 dark:text-slate-200 focus:outline-none"
                    onChange={(e) => {
                      if (e.target.value) initiateCall(e.target.value);
                    }}
                    defaultValue=""
                  >
                    <option value="" disabled>Select patient to call...</option>
                    {reminders.filter(r => r.status !== 'Confirmed').map(r => (
                      <option key={r.id} value={r.id}>{r.patientName} ({r.channel})</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Phone Header Mock */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#030712] flex items-center justify-between">
                    <div>
                      <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Patient Name</span>
                      <span className="text-xs font-black text-slate-900 dark:text-white block">{liveCall.patientName}</span>
                      <span className="text-[9px] text-slate-500 font-mono block">{liveCall.phone}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[8px] uppercase text-slate-500 dark:text-slate-400 font-bold block">Call status</span>
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 text-cyan-700 dark:text-cyan-300">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-cyan-500"></span>
                        </span>
                        {liveCall.status}
                      </span>
                    </div>
                  </div>

                  {/* Waveform Visualization */}
                  <div className="h-10 bg-slate-100 dark:bg-black/30 border border-slate-200 dark:border-white/5 rounded-xl flex items-center justify-center gap-1 px-3">
                    {waveformBars.map((h, i) => (
                      <motion.div
                        key={i}
                        className="w-1 bg-cyan-500 dark:bg-cyan-400 rounded-full"
                        animate={{ height: h }}
                        transition={{ type: 'spring', stiffness: 200, damping: 10 }}
                      />
                    ))}
                  </div>

                  {/* Chat Script Window */}
                  <div className="h-32 bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl p-3 overflow-y-auto space-y-2.5 text-[10px]">
                    {liveCall.conversation.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                        <div className={`p-2 rounded-xl max-w-[85%] text-left ${msg.sender === 'bot'
                          ? 'bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 text-slate-800 dark:text-slate-200'
                          : 'bg-cyan-500 text-slate-950 font-semibold'
                          }`}>
                          <p>{msg.text}</p>
                          <span className="text-[7px] text-slate-500 dark:text-slate-400 block text-right mt-0.5">{msg.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Stdin Speech Simulation Input */}
                  {liveCall.status === 'Connected' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Type what patient says..."
                        value={patientVoiceInput}
                        onChange={(e) => setPatientVoiceInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            speakToBot(patientVoiceInput);
                            setPatientVoiceInput('');
                          }
                        }}
                        className="flex-1 bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-3 py-1.5 text-[11px] text-slate-900 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
                      />
                      <Button
                        onClick={() => {
                          if (patientVoiceInput.trim()) {
                            speakToBot(patientVoiceInput);
                            setPatientVoiceInput('');
                          }
                        }}
                        className="py-1.5 px-3 rounded-xl bg-cyan-500 text-slate-900 hover:bg-cyan-600 transition-colors text-[10px] font-bold cursor-pointer"
                      >
                        <Send size={12} />
                      </Button>
                    </div>
                  )}

                  {/* DTMF Keypad Responses */}
                  <div className="space-y-1">
                    <span className="text-[8px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block">DTMF Dialpad Responses</span>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { key: '1', label: '1 - Confirm' },
                        { key: '2', label: '2 - Reschedule' },
                        { key: '3', label: '3 - Cancel' },
                        { key: '4', label: '4 - Reception' }
                      ].map((k) => (
                        <button
                          key={k.key}
                          type="button"
                          onClick={() => submitDTMF(k.key)}
                          className="py-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 hover:border-cyan-500/30 rounded-xl text-center cursor-pointer active:scale-95 transition-all text-xs font-bold text-slate-800 dark:text-slate-200"
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      onClick={hangUpCall}
                      className="w-full py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/10"
                    >
                      <XCircle size={14} />
                      Hang Up Call
                    </Button>
                  </div>
                </div>
              )}
            </GlassCard>

            {/* SECTION WhatsApp / SMS Preview Hub */}
            <GlassCard className="card-glow-indigo border-slate-200 dark:border-white/5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/5 mb-4">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquare size={16} className="text-indigo-600 dark:text-indigo-400" />
                  AI WhatsApp Preview
                </h2>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400">Mock Sandbox</span>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[8px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Previewing logs for:</span>
                  <select
                    value={previewReminderId}
                    onChange={(e) => setPreviewReminderId(e.target.value)}
                    className="bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-2 py-1 text-[9px] text-slate-800 dark:text-slate-200 font-bold focus:outline-none"
                  >
                    {reminders.map(r => (
                      <option key={r.id} value={r.id}>{r.patientName} ({r.id})</option>
                    ))}
                  </select>
                </div>

                {previewReminder ? (
                  <div className="border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-[#07131e] rounded-xl p-3 shadow-inner relative overflow-hidden flex flex-col justify-between min-h-[220px]">
                    {/* Phone Status Bar */}
                    <div className="flex justify-between items-center text-[7px] text-slate-500 font-bold border-b border-slate-200 dark:border-white/5 pb-1 mb-2">
                      <span>WhatsApp Business Sandbox</span>
                      <span className="text-emerald-500">● Live Preview</span>
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="bg-slate-100 dark:bg-[#0b141a] rounded-xl p-3 border border-slate-200 dark:border-white/5 text-[10px] text-slate-800 dark:text-slate-200 max-w-[95%]">
                        <p className="font-bold text-emerald-600 dark:text-emerald-400 mb-1">NexaCare Verification Bot</p>
                        <p className="text-xs">
                          Hi {previewReminder.patientName}, this is NexaCare. Your appointment with <strong>{previewReminder.doctorName}</strong> is scheduled for tomorrow at <strong>{previewReminder.time}</strong>.
                        </p>
                        <p className="mt-1 text-[8px] text-slate-500">Reply status: {previewReminder.status}</p>
                        <p className="mt-2 text-[9px] text-indigo-600 dark:text-indigo-300 font-semibold block border-t border-slate-200 dark:border-white/5 pt-1.5">Interactive Options:</p>

                        <div className="flex flex-col gap-1.5 mt-2">
                          <button
                            type="button"
                            onClick={() => triggerWhatsAppResponse(previewReminder.id, 'confirm')}
                            className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[9px] font-bold transition-all cursor-pointer text-center"
                          >
                            ✓ Confirm Slot
                          </button>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => triggerWhatsAppResponse(previewReminder.id, 'reschedule')}
                              className="py-1.5 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 hover:border-indigo-500/20 text-slate-700 dark:text-slate-300 rounded-lg text-[9px] font-bold cursor-pointer text-center"
                            >
                              ↺ Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() => triggerWhatsAppResponse(previewReminder.id, 'cancel')}
                              className="py-1.5 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 hover:border-indigo-500/20 text-slate-700 dark:text-slate-300 rounded-lg text-[9px] font-bold cursor-pointer text-center"
                            >
                              ✗ Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-48 border border-slate-200 dark:border-white/5 bg-slate-100/40 dark:bg-slate-900/40 rounded-xl flex items-center justify-center text-[10px] text-slate-500">
                    No active sandbox session selected
                  </div>
                )}
              </div>
            </GlassCard>

          </div>

        </div>

        {/* RIGHT COLUMN: Live Queue + Sentiment Monitor + Analytics Charts (5 columns) */}
        <div className="lg:col-span-5 space-y-6">

          {/* SECTION 4 — LIVE APPOINTMENT REMINDER QUEUE */}
          <GlassCard className="card-glow-indigo border-slate-200 dark:border-white/5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/5 mb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Clock size={16} className="text-indigo-600 dark:text-indigo-400" />
                Live Reminder Sync Queue
              </h2>
              <div className="flex gap-1">
                {(['All', 'Pending', 'Failed', 'Escalated'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setReminderFilter(f)}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-colors ${reminderFilter === f ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400'
                      }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-y-auto max-h-56 space-y-2 pr-1">
              {reminders
                .filter(r => reminderFilter === 'All' || r.status === reminderFilter)
                .map((rem) => {
                  return (
                    <div key={rem.id} className="p-3 bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/5 rounded-xl flex items-center justify-between gap-3 text-left">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">{rem.patientName}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-900/80 border border-slate-300 dark:border-white/5 text-[7px] font-mono text-slate-600 dark:text-slate-400 font-semibold">{rem.id}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[9px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          <span>{rem.channel} ({rem.timeTrigger})</span>
                          <span>•</span>
                          <span className="font-mono text-[8px]">{rem.time}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-bold border
                          ${rem.status === 'Confirmed' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                            rem.status === 'Processing' ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-500 dark:text-indigo-300 animate-pulse' :
                              rem.status === 'Delivered' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-600 dark:text-cyan-300' :
                                rem.status === 'Failed' ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400' :
                                  rem.status === 'Escalated' ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400 font-extrabold' :
                                    'bg-slate-500/10 border-slate-500/20 text-slate-600 dark:text-slate-400'}`}>
                          {rem.status}
                        </span>

                        {rem.status === 'Failed' && (
                          <button
                            onClick={() => retryReminder(rem.id)}
                            className="p-1 rounded bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                            title="Retry now"
                          >
                            <RotateCcw size={10} />
                          </button>
                        )}

                        {rem.status === 'Pending' && (
                          <button
                            onClick={() => sendReminder(rem.id)}
                            className="p-1 rounded bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 cursor-pointer"
                            title="Dispatch now"
                          >
                            <Play size={10} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </GlassCard>

          {/* SECTION 6 — AI SENTIMENT & STAFF ESCALATION */}
          <GlassCard className="card-glow-rose border-slate-200 dark:border-white/5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/5 mb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle size={16} className="text-rose-600 dark:text-rose-500 animate-pulse" />
                Sentiment & Escalation Monitor
              </h2>
              <span className="text-[8px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Live feeds</span>
            </div>

            <div className="space-y-3">
              {/* Alert banner if critical alerts exist */}
              {escalationLogs.some(e => e.status === 'Pending' && e.severity === 'high') && (
                <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-[9px] text-rose-600 dark:text-rose-300 font-bold flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-rose-500 dark:text-rose-400 animate-bounce shrink-0" />
                  <span>ALERT: Severe reminder blockages detected. Patient scheduling at risk!</span>
                </div>
              )}

              {/* Active Escalation Queue */}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {escalationLogs.map((esc) => (
                  <div key={esc.id} className="p-3 bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl flex items-start justify-between gap-3 text-left">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">{esc.patientName}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase
                          ${esc.severity === 'critical' ? 'bg-rose-600 text-white' :
                            esc.severity === 'high' ? 'bg-amber-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400'}`}>
                          {esc.severity}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">{esc.reason}</p>
                      <div className="flex items-center gap-2 mt-2 text-[8px] text-slate-500 dark:text-slate-500 font-semibold font-mono">
                        <span>Staff Assigned: {esc.assignedStaff}</span>
                        <span>•</span>
                        <span>{esc.timestamp}</span>
                      </div>
                    </div>

                    {esc.status !== 'Resolved' ? (
                      <button
                        onClick={() => resolveEscalation(esc.id)}
                        className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-[9px] whitespace-nowrap cursor-pointer"
                      >
                        Resolve
                      </button>
                    ) : (
                      <span className="text-[9px] text-slate-500 font-mono">Resolved ✓</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </GlassCard>

          {/* SECTION 7 — ANALYTICS & REPORTS (Recharts Graphs) */}
          <GlassCard className="card-glow-indigo border-slate-200 dark:border-white/5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/5 mb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Activity size={16} className="text-cyan-600 dark:text-cyan-400" />
                AI Reminder Performance Reports
              </h2>
            </div>

            <div className="space-y-4">
              {/* Chart 1: Success trend */}
              <div className="h-36">
                <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Reminder Success Trend (7 Days)</span>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={successTrendData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'} />
                    <XAxis dataKey="day" tick={{ fontSize: 8 }} />
                    <YAxis domain={[70, 100]} tick={{ fontSize: 8 }} />
                    <Tooltip contentStyle={{ background: theme === 'dark' ? '#0b0f19' : '#ffffff', border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)', color: theme === 'dark' ? '#ffffff' : '#0f172a', fontSize: 10 }} />
                    <Area type="monotone" dataKey="success" stroke="#22d3ee" strokeWidth={2} fillOpacity={1} fill="url(#colorSuccess)" name="Success Rate %" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Chart 2: Channel delivery comparison */}
              <div className="h-36">
                <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block mb-2">Delivery Metrics by Channel</span>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelDeliveryData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'} />
                    <XAxis dataKey="name" tick={{ fontSize: 8 }} />
                    <YAxis tick={{ fontSize: 8 }} />
                    <Tooltip contentStyle={{ background: theme === 'dark' ? '#0b0f19' : '#ffffff', border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)', color: theme === 'dark' ? '#ffffff' : '#0f172a', fontSize: 10 }} />
                    <Bar dataKey="Sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Read" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </GlassCard>

        </div>

      </div>

      {/* FOOTER LIVE AUDIT LOGS */}
      <GlassCard className="p-4 border-slate-200 dark:border-white/5">
        <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-white/5 mb-2.5">
          <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 animate-ping"></span>
            Real-time Subsystem Audit Stream
          </span>
          <span className="text-[8px] text-slate-500 font-mono">Live Sync Engine v1.2</span>
        </div>
        <div className="h-20 overflow-y-auto space-y-1 pr-1 font-mono text-[9px] text-slate-400 text-left">
          {liveLogs.map((l, i) => (
            <div key={i} className="py-0.5 leading-relaxed truncate">{l}</div>
          ))}
        </div>
      </GlassCard>

      {/* SECTION 5 — AI FLOATING CHATBOT ASSISTANT */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {showChatbot && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-[320px] h-[380px] rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#0b0f19] dark:shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Chatbot Header */}
            <div className="p-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-cyan-300" />
                <div className="text-left">
                  <p className="text-xs font-bold">NexaCare AI Copilot</p>
                  <p className="text-[8px] text-cyan-200">Patient Reminder & Booking Support</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChatbot(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white cursor-pointer"
              >
                <XCircle size={16} />
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 p-3 overflow-y-auto space-y-2 text-[10px] bg-slate-50 dark:bg-[#0b0f19]">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`p-2 rounded-xl max-w-[85%] text-left ${msg.sender === 'bot'
                    ? 'bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 text-slate-800 dark:text-slate-200'
                    : 'bg-indigo-600 text-white font-semibold'
                    }`}>
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}
              {isChatbotTyping && (
                <div className="flex justify-start">
                  <div className="p-2 rounded-xl bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 text-slate-500 dark:text-slate-400">
                    AI typing...
                  </div>
                </div>
              )}
            </div>

            {/* Chat Input */}
            <div className="p-2 border-t border-slate-200 dark:border-white/5 bg-slate-100 dark:bg-[#030712] flex gap-2">
              <input
                type="text"
                placeholder="Ask about slots, patients..."
                value={chatbotInput}
                onChange={(e) => setChatbotInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleChatbotSend();
                }}
                className="flex-1 bg-slate-50 dark:bg-[#030712] border border-slate-200 dark:border-white/5 rounded-xl px-2.5 py-1.5 text-[10px] text-slate-900 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={handleChatbotSend}
                className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer transition-colors"
              >
                <Send size={12} />
              </button>
            </div>
          </motion.div>
        )}

        <button
          type="button"
          aria-label="Open AI chatbot support"
          onClick={() => setShowChatbot(!showChatbot)}
          className="ai-chat-fab h-12 w-12 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-600 shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105"
        >
          <Sparkles size={20} className="text-white" />
        </button>
      </div>

    </div>
  );
}
