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
  Plus,
  Stethoscope,
  Bell,
  Smile,
  ChevronRight,
  PhoneCall
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { demoDoctors } from '@/data/doctors';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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

  const [reminderFilter, setReminderFilter] = useState<'All' | 'Pending' | 'Confirmed' | 'Failed' | 'Escalated'>('All');
  const [reminderSimTab, setReminderSimTab] = useState<'whatsapp' | 'sms' | 'voice'>('whatsapp');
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
    <ResponsiveLayout className="space-y-6 text-left relative pb-16" fullWidth padding="none" noOverflow>

      {/* Top Header Section */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-6 rounded-2xl bg-white border border-neutral-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-extrabold text-neutral-900 tracking-tight flex items-center gap-2">
              <Sparkles className="text-indigo-600 h-7 w-7" />
              AI Appointment Assistant
            </h1>
            <span className="relative flex h-3 w-3">
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
          </div>
          <p className="text-neutral-500 text-sm mt-1">Enterprise patient engagement and automated AI reminder console</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-indigo-600" />
            <span className="text-[11px] font-bold text-indigo-700">Voice Bot Active</span>
          </div>

          <div className="px-3.5 py-1.5 rounded-xl border border-cyan-200 bg-cyan-50 flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-cyan-600" />
            <span className="text-[11px] font-bold text-cyan-700">Syncing Data</span>
          </div>

          <div className="px-3.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <span className="text-[11px] font-bold text-emerald-700">Status: Optimal</span>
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
          return (
            <div key={i} className="p-4 bg-white border border-neutral-200 rounded-2xl shadow-sm relative overflow-hidden transition-shadow duration-300 hover:shadow-md">
              <div className="flex justify-between items-start">
                <p className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider truncate w-[75%]">{c.title}</p>
                <div className="p-1.5 rounded-lg bg-neutral-50 border border-neutral-100">
                  <Icon size={14} className={
                    c.color === 'emerald' ? 'text-emerald-600' :
                      c.color === 'cyan' ? 'text-cyan-600' :
                        c.color === 'rose' ? 'text-rose-600' :
                          c.color === 'amber' ? 'text-amber-600' : 'text-indigo-600'
                  } />
                </div>
              </div>
              <p className="text-2xl font-black text-neutral-900 mt-2 tracking-tight">{c.value}</p>
              <div className="flex items-center gap-1 mt-1 text-[9px] text-neutral-500 font-semibold font-mono">
                <TrendingUp size={10} className="text-emerald-600" />
                {c.trend}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Working Dashboard Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">        {/* LEFT COLUMN: Booking Assistant + Interactive Voice Call + Messaging Previews (7 columns) */}
        <div className="lg:col-span-7 space-y-6">

          {/* ROW 1: BOOKING WORKFLOW: AI SYMPTOM CHECKER */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
             {/* Left Block: Interactive Input Form (7 cols) */}
            <div className="md:col-span-7 space-y-6">
              <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between pb-4 border-b border-neutral-100 mb-6">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-950 flex items-center gap-2">
                    <Stethoscope className="h-5 w-5 text-indigo-600" />
                    AI Symptom Triage Box
                  </h3>
                  <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200">NLP Engine V4</span>
                </div>

                <div className="space-y-5 text-left">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">
                      Patient Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Clint Barton"
                      value={customPatientName}
                      onChange={(e) => {
                        const v = e.target.value.replace(/^\s+/, '');
                        setCustomPatientName(v);
                      }}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl px-4 py-3 text-xs font-medium text-neutral-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-neutral-400 font-medium"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">
                      Describe how they feel (Clinical Complaint)
                    </label>
                    <div className="relative">
                      <textarea
                        rows={4}
                        value={symptomsInput}
                        onChange={(e) => setSymptomsInput(e.target.value)}
                        placeholder="e.g. Fever, coughing for 3 days and minor chest tightness when breathing deeply..."
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 text-xs font-medium text-neutral-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-neutral-400 leading-relaxed"
                      />
                      
                      <button
                        type="button"
                        onClick={() => {
                          setSymptomsInput("I have sudden acute chest pain radiating down my left arm with cold sweats and shortness of breath.");
                        }}
                        className="absolute bottom-4 right-4 h-8 w-8 rounded-full bg-white border border-neutral-200 hover:border-indigo-500/50 flex items-center justify-center text-neutral-400 hover:text-indigo-600 hover:bg-neutral-50 transition-colors shadow-sm cursor-pointer"
                        title="Simulate Voice Symptom Input"
                      >
                        <Mic className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block mb-2">
                        Alert Notification Channel
                      </label>
                      <select
                        value={reminderChannel}
                        onChange={(e) => setReminderChannel(e.target.value as any)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 font-bold"
                      >
                        <option value="WhatsApp">WhatsApp Business</option>
                        <option value="SMS">SMS Gateway</option>
                        <option value="Voice Call">AI Voice Outbound Call</option>
                        <option value="Push Notification">Mobile App Push</option>
                        <option value="Email">Email Notification</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block mb-2">
                        Alert Schedule Timing
                      </label>
                      <select
                        value={reminderTrigger}
                        onChange={(e) => setReminderTrigger(e.target.value as any)}
                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 font-bold"
                      >
                        <option value="24h">24 Hours Before</option>
                        <option value="12h">12 Hours Before</option>
                        <option value="1h">1 Hour Before</option>
                        <option value="followup">Post-visit Follow-up</option>
                        <option value="emergency">Immediate Emergency Trigger</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      onClick={handleSymptomAnalyze}
                      disabled={isAnalyzing || !symptomsInput.trim()}
                      className="w-full py-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/15"
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw size={16} className="animate-spin text-white" />
                          AI Mapping Symptoms to Clinical Grid...
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} className="text-white" />
                          Analyze Symptoms & Suggest Specialists
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Block: Real-time Diagnostic Analysis Panel (5 cols) */}
            <div className="md:col-span-5">
              <AnimatePresence mode="wait">
                {!analysisResult ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="h-full rounded-3xl border border-neutral-200 border-dashed bg-neutral-50 p-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[340px]"
                  >
                    <div className="h-16 w-16 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-neutral-400 shadow-inner">
                      <Activity className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-neutral-700">Diagnostic Console Idle</h4>
                      <p className="text-[11px] text-neutral-500 max-w-[240px] leading-relaxed">
                        Enter patient health indicators on the left and run analysis to unlock mapped triage levels and specialized recommendations.
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 15 }}
                    className="rounded-3xl border border-indigo-100 bg-indigo-50/50 p-6 shadow-sm space-y-6 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0 border border-indigo-200">
                        <Activity className="h-4.5 w-4 text-indigo-600" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-neutral-900">AI Diagnostic Assessment</h4>
                        <p className="text-[10px] text-neutral-500">Neural triage recommendations</p>
                      </div>
                    </div>

                    {/* Urgency Badge & Confidence */}
                    <div className="grid grid-cols-2 gap-3 text-left">
                      <div className="p-3 rounded-2xl bg-white border border-neutral-200">
                        <span className="text-[8px] uppercase text-neutral-500 font-bold block mb-1">Triage Level</span>
                        <span className={`text-xs font-black tracking-wide uppercase ${
                          analysisResult.urgency === 'Critical' ? 'text-rose-600' :
                          analysisResult.urgency === 'High' ? 'text-amber-600' :
                          analysisResult.urgency === 'Medium' ? 'text-cyan-600' : 'text-emerald-600'
                        } flex items-center gap-1`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            analysisResult.urgency === 'Critical' ? 'bg-rose-500 animate-ping' :
                            analysisResult.urgency === 'High' ? 'bg-amber-500' : 'bg-cyan-500'
                          }`} />
                          {analysisResult.urgency}
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl bg-white border border-neutral-200">
                        <span className="text-[8px] uppercase text-neutral-500 font-bold block mb-1">AI Match Score</span>
                        <span className="text-xs font-black text-indigo-600 font-mono">
                          {analysisResult.confidenceScore}%
                        </span>
                      </div>
                    </div>

                    {/* Mapped Department */}
                    <div className="p-3 rounded-2xl bg-white border border-neutral-200 space-y-1">
                      <span className="text-[8px] uppercase text-neutral-500 font-bold block">Target Clinical Specialty</span>
                      <p className="text-xs font-bold text-neutral-900 leading-relaxed">
                        {analysisResult.specialty} ({analysisResult.department})
                      </p>
                      <p className="text-[10px] text-neutral-500 leading-relaxed mt-1">
                        Clinical symptoms mapped to {analysisResult.department} specialty.
                      </p>
                    </div>

                    {/* Recommendation Doctor Card */}
                    {(() => {
                      const chosenDocName = selectedDoctorName || analysisResult.doctorName;
                      const matchedDoc = demoDoctors.find(d => d.name === chosenDocName) || demoDoctors[0];
                      return (
                        <div className="space-y-4">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider block mb-2">Recommended Specialist</span>
                            
                            <div className="p-3 rounded-2xl border border-indigo-100 bg-indigo-50/30 flex items-center gap-3.5">
                              <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0 border border-indigo-200 text-indigo-600 font-black text-xs">
                                {matchedDoc.name.split(' ').map((n: string) => n[0]).join('')}
                              </div>
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-neutral-900 block truncate">{matchedDoc.name}</span>
                                <span className="text-[9px] text-indigo-600 block font-semibold truncate">{matchedDoc.specialty}</span>
                                <span className="inline-flex items-center gap-1 text-[8px] text-neutral-500 font-mono mt-0.5">
                                  <Smile className="h-3 w-3 text-emerald-600" />
                                  {matchedDoc.rating || '4.9'} Rating (Available)
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Date Picker */}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <span className="text-[8px] uppercase font-bold text-neutral-500 block mb-1">Select Date</span>
                              <input
                                type="date"
                                value={bookingDate}
                                onChange={(e) => setBookingDate(e.target.value)}
                                className="w-full bg-white border border-neutral-200 rounded-xl px-2 py-1.5 text-[10px] text-neutral-900 focus:outline-none focus:border-indigo-500 font-mono"
                              />
                            </div>

                            <div>
                              <span className="text-[8px] uppercase font-bold text-neutral-500 block mb-1">Select Slot</span>
                              <select
                                value={selectedSlot}
                                onChange={(e) => setSelectedSlot(e.target.value)}
                                className="w-full bg-white border border-neutral-200 rounded-xl px-2 py-1.5 text-[10px] text-neutral-900 focus:outline-none focus:border-indigo-500 font-mono font-bold"
                              >
                                {(analysisResult.suggestedSlots || []).map((s: string) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Alternate Doctors selection */}
                          <div>
                            <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider block mb-2">Alternate Doctors</span>
                            <div className="grid grid-cols-1 gap-1.5">
                              {demoDoctors.filter(d => d.department === analysisResult.department && d.name !== matchedDoc.name).slice(0, 2).map((doc) => (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => setSelectedDoctorName(doc.name)}
                                  className="p-2 rounded-xl border border-neutral-200 bg-white text-left flex items-center gap-2 hover:border-indigo-500/40 transition-all cursor-pointer"
                                >
                                  <div className="h-6 w-6 rounded bg-neutral-50 border border-neutral-200 flex items-center justify-center text-[8px] font-black text-neutral-500">
                                    {doc.name.split(' ').map((n: string) => n[0]).join('')}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <span className="text-[10px] font-bold text-neutral-950 block truncate">{doc.name}</span>
                                    <span className="text-[8px] text-neutral-500 block truncate">{doc.specialty}</span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <Button
                              onClick={handleBookSymptomAppointment}
                              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Lock Appointment & Alerts
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() => setAnalysisResult(null)}
                              className="py-3 px-4 rounded-xl border border-neutral-200 text-neutral-500 text-[10px] cursor-pointer"
                            >
                              Reset
                            </Button>
                          </div>
                        </div>
                      );
                    })()}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ROW 2: --- INTERACTIVE REMINDER AUTOMATION SIMULATORS --- */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Left Block: Channels list & simulated logs (6 columns) */}
            <div className="md:col-span-6 space-y-6 text-left">
              <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-5">
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-950 flex items-center gap-2">
                    <Bell className="h-5 w-5 text-indigo-600" />
                    AI Automated Reminders Console
                  </h3>
                  <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200">
                    Dispatcher v2
                  </span>
                </div>

                {/* Tab Toggles */}
                <div className="grid grid-cols-3 gap-2 bg-neutral-50 p-1.5 rounded-2xl border border-neutral-200 mb-5">
                  <button
                    onClick={() => setReminderSimTab('whatsapp')}
                    className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      reminderSimTab === 'whatsapp' ? 'bg-indigo-600 text-white shadow-lg' : 'text-neutral-500 hover:text-neutral-700'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    WhatsApp
                  </button>
                  <button
                    onClick={() => setReminderSimTab('sms')}
                    className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      reminderSimTab === 'sms' ? 'bg-indigo-600 text-white shadow-lg' : 'text-neutral-500 hover:text-neutral-700'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    SMS Gateway
                  </button>
                  <button
                    onClick={() => setReminderSimTab('voice')}
                    className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      reminderSimTab === 'voice' ? 'bg-indigo-600 text-white shadow-lg' : 'text-neutral-500 hover:text-neutral-700'
                    }`}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Outbound Call
                  </button>
                </div>

                {/* TAB CONTENT 1: WHATSAPP */}
                {reminderSimTab === 'whatsapp' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[9px] uppercase font-bold text-neutral-500 tracking-wider">
                      <span>Interactive Sandbox Sessions</span>
                      <span className="text-emerald-600 font-mono">● sandbox ready</span>
                    </div>

                    <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                      {reminders.filter(r => r.channel === 'WhatsApp').map((log) => {
                        const isSessionActive = previewReminderId === log.id;
                        return (
                          <div
                            key={log.id}
                            onClick={() => setPreviewReminderId(log.id)}
                            className={`p-3 rounded-2xl border transition-all text-left flex justify-between items-center cursor-pointer ${
                              isSessionActive 
                                ? 'bg-indigo-50 border-indigo-200 shadow-sm' 
                                : 'bg-neutral-50 border-neutral-200 hover:border-neutral-350'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="text-[10px] font-black text-neutral-900 block truncate">To: {log.patientName}</span>
                              <span className="text-[8px] text-neutral-500 font-mono block mt-0.5 truncate">{log.doctorName} Alert ({log.timeTrigger})</span>
                            </div>
                            
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold ${
                              log.status === 'Confirmed' ? 'bg-emerald-50 border border-emerald-200 text-emerald-700' :
                              log.status === 'Failed' ? 'bg-rose-50 border border-rose-200 text-rose-700' :
                              log.status === 'Escalated' ? 'bg-amber-50 border border-amber-250 text-amber-800' :
                              'bg-neutral-100 border border-neutral-200 text-neutral-600'
                            }`}>
                              {log.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TAB CONTENT 2: SMS GATEWAY */}
                {reminderSimTab === 'sms' && (
                  <div className="space-y-4">
                    <div className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider text-left">
                      Outbound SMS Gateway Logs
                    </div>

                    <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                      {reminders.filter(r => r.channel === 'SMS').map((log) => (
                        <div key={log.id} className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-left space-y-1.5">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-neutral-950">NEXACARE SMS ({log.patientName})</span>
                            <span className="text-[8px] font-mono text-neutral-500">{log.time}</span>
                          </div>
                          <p className="text-[10px] text-neutral-700 font-mono leading-relaxed bg-white p-2.5 rounded-xl border border-neutral-200">
                            Hi {log.patientName}, your appointment with {log.doctorName} is scheduled for tomorrow at {log.time}. Please confirm or reschedule.
                          </p>
                          <div className="flex justify-between items-center text-[8px] text-neutral-500 font-semibold font-mono">
                            <span>Status: DELIVERED SUCCESS</span>
                            <span className="text-emerald-600">✔ SENT GATEWAY</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB CONTENT 3: OUTBOUND CALL LIST */}
                {reminderSimTab === 'voice' && (
                  <div className="space-y-4">
                    <div className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider text-left">
                      Voice reminders trigger queue
                    </div>

                    <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                      {reminders.filter(r => r.status !== 'Confirmed').map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200 flex justify-between items-center text-left"
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <span className="text-[10px] font-bold text-neutral-900 block truncate">Outbound Voice Agent: {log.patientName}</span>
                            <span className="text-[8px] text-neutral-500 block font-mono mt-0.5 truncate">Doctor: {log.doctorName} ({log.timeTrigger})</span>
                          </div>

                          <Button
                            size="sm"
                            onClick={() => initiateCall(log.id)}
                            disabled={liveCall.active}
                            className="h-7 px-3 bg-cyan-600 hover:bg-cyan-700 text-white text-[8px] font-black tracking-wider uppercase rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <PhoneCall className="h-3 w-3" />
                            Call bot
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Block: Live Previews (6 columns) */}
            <div className="md:col-span-6 space-y-6">
              
              {/* WHATSAPP WIREFRAME SCREEN */}
              {reminderSimTab === 'whatsapp' && (
                <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                  {(() => {
                    const previewReminder = reminders.find(r => r.id === previewReminderId) || reminders.find(r => r.channel === 'WhatsApp') || reminders[0];
                    return previewReminder ? (
                      <div className="border border-neutral-250 bg-neutral-50 rounded-2xl overflow-hidden shadow-sm min-h-[300px] flex flex-col justify-between">
                        {/* WhatsApp top bar */}
                        <div className="bg-neutral-100 border-b border-neutral-200 px-4 py-3 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                              <MessageSquare className="h-4.5 w-4 text-emerald-600" />
                            </div>
                            <div className="text-left">
                              <h4 className="text-xs font-black text-neutral-900">NexaCare Verification Bot</h4>
                              <span className="text-[8px] text-emerald-600 font-bold block">● Business Assistant</span>
                            </div>
                          </div>
                          <span className="text-[8px] text-neutral-400 font-mono font-semibold">Sandbox Session</span>
                        </div>

                        {/* Message Sandbox chat logs */}
                        <div className="flex-1 p-4 space-y-3.5 overflow-y-auto">
                          <div className="flex justify-start text-left">
                            <div className="bg-white rounded-2xl p-3.5 border border-neutral-200 text-[10px] text-neutral-800 max-w-[90%] shadow-sm relative">
                              <p className="font-bold text-emerald-700 mb-1 flex items-center gap-1 text-[9px]">
                                <MessageSquare className="h-3 w-3" />
                                NexaCare Automated Reminder
                              </p>
                              <p className="text-xs leading-relaxed text-neutral-800">
                                Hello <strong>{previewReminder.patientName}</strong>, this is NexaCare's AI Verification Assistant. 
                                Your appointment with <strong>{previewReminder.doctorName}</strong> is scheduled for tomorrow at <strong>{previewReminder.time}</strong>.
                              </p>
                              <span className="text-[8px] text-neutral-400 block mt-1.5 font-semibold">Reply status: {previewReminder.status}</span>
                              
                              <div className="flex flex-col gap-1.5 mt-3 pt-2 border-t border-neutral-100">
                                <button
                                  type="button"
                                  onClick={() => triggerWhatsAppResponse(previewReminder.id, 'confirm')}
                                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[9px] font-bold transition-all cursor-pointer text-center"
                                >
                                  ✓ Confirm Outpatient Slot
                                </button>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => triggerWhatsAppResponse(previewReminder.id, 'reschedule')}
                                    className="py-1.5 bg-neutral-100 border border-neutral-200 hover:bg-neutral-200 text-neutral-700 rounded-lg text-[9px] font-bold cursor-pointer text-center"
                                  >
                                    ↺ Reschedule
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerWhatsAppResponse(previewReminder.id, 'cancel')}
                                    className="py-1.5 bg-neutral-100 border border-neutral-200 hover:bg-neutral-200 text-neutral-700 rounded-lg text-[9px] font-bold cursor-pointer text-center"
                                  >
                                    ✗ Cancel
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="h-48 border border-neutral-200 border-dashed rounded-xl bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-500">
                        No active WhatsApp sandbox sessions
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* SMS PREVIEW WIREFRAME SCREEN */}
              {reminderSimTab === 'sms' && (
                <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                  {(() => {
                    const previewReminder = reminders.find(r => r.id === previewReminderId) || reminders.find(r => r.channel === 'SMS') || reminders[0];
                    return previewReminder ? (
                      <div className="border border-neutral-250 bg-neutral-50 rounded-2xl overflow-hidden shadow-sm min-h-[300px] flex flex-col justify-between">
                        {/* SMS Carrier top bar */}
                        <div className="bg-neutral-100 border-b border-neutral-200 px-4 py-3 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center">
                              <MessageCircle className="h-4.5 w-4 text-cyan-600" />
                            </div>
                            <div className="text-left">
                              <h4 className="text-xs font-black text-neutral-900">NexaCare SMS Gateway</h4>
                              <span className="text-[8px] text-cyan-600 font-bold block">● Outbound Gateway Active</span>
                            </div>
                          </div>
                          <span className="text-[8px] text-neutral-400 font-mono font-semibold">SMS Outbound</span>
                        </div>

                        {/* SMS carrier text messages */}
                        <div className="flex-1 p-4 space-y-3.5 overflow-y-auto">
                          <div className="flex justify-start text-left">
                            <div className="bg-white rounded-2xl p-3.5 border border-neutral-200 text-[10px] text-neutral-800 max-w-[90%] shadow-sm relative">
                              <p className="font-bold text-cyan-700 mb-1 flex items-center gap-1 text-[9px]">
                                <MessageCircle className="h-3 w-3" />
                                Outbound Carrier Payload
                              </p>
                              <p className="text-xs leading-relaxed text-neutral-800">
                                Hello <strong>{previewReminder.patientName}</strong>, your NexaCare appointment with <strong>{previewReminder.doctorName}</strong> is scheduled for tomorrow at <strong>{previewReminder.time}</strong>.
                                Please confirm your availability by replying to this message.
                              </p>
                              <span className="text-[8px] text-neutral-400 block mt-1.5 font-semibold">Delivery Status: DELIVERED</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="h-48 border border-neutral-200 border-dashed rounded-xl bg-neutral-50 flex items-center justify-center text-[10px] text-neutral-500">
                        No active SMS sandbox sessions
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* VOICE CALL WIREFRAME SCREEN */}
              {reminderSimTab === 'voice' && (
                <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                  {!liveCall.active ? (
                    <div className="py-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[300px]">
                      <div className="h-14 w-14 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center text-cyan-600 shadow-inner">
                        <Phone className="h-6 w-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-neutral-700">Voice simulation inactive</p>
                        <p className="text-[10px] text-neutral-500 w-56 leading-relaxed">
                          Select a patient from the voice reminder queue on the left to initiate an automated outbound AI call.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 text-left">
                      {/* Phone Header Mock */}
                      <div className="p-3.5 rounded-2xl border border-neutral-200 bg-neutral-50 flex items-center justify-between">
                        <div>
                          <span className="text-[8px] uppercase text-neutral-500 font-bold block">Patient Name</span>
                          <span className="text-xs font-black text-neutral-900 block">{liveCall.patientName}</span>
                          <span className="text-[9px] text-neutral-500 font-mono block">{liveCall.phone}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[8px] uppercase text-neutral-500 font-bold block">Call status</span>
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-cyan-50 border border-cyan-200 text-cyan-700">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-cyan-500 animate-ping"></span>
                            </span>
                            {liveCall.status}
                          </span>
                        </div>
                      </div>

                      {/* Waveform Visualization */}
                      <div className="h-10 bg-neutral-50 border border-neutral-200 rounded-xl flex items-center justify-center gap-1 px-3">
                        {waveformBars.map((h, i) => (
                          <motion.div
                            key={i}
                            className="w-1 bg-cyan-500 rounded-full"
                            animate={{ height: h }}
                            transition={{ type: 'spring', stiffness: 200, damping: 10 }}
                          />
                        ))}
                      </div>

                      {/* Chat Script Window */}
                      <div className="h-32 bg-neutral-50 border border-neutral-200 rounded-xl p-3 overflow-y-auto space-y-2.5 text-[10px]">
                        {liveCall.conversation.map((msg: any, idx: number) => (
                          <div key={idx} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                            <div className={`p-2 rounded-xl max-w-[85%] text-left ${msg.sender === 'bot'
                              ? 'bg-white border border-neutral-200 text-neutral-800'
                              : 'bg-cyan-600 text-white font-semibold'
                              }`}>
                              <p>{msg.text}</p>
                              <span className="text-[7px] text-neutral-400 block text-right mt-0.5 font-semibold font-mono">{msg.time}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Speech Simulation Input */}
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
                            className="flex-1 bg-white border border-neutral-200 rounded-xl px-3 py-1.5 text-[11px] text-neutral-900 focus:outline-none focus:border-cyan-500 placeholder-neutral-400"
                          />
                          <Button
                            onClick={() => {
                              if (patientVoiceInput.trim()) {
                                speakToBot(patientVoiceInput);
                                setPatientVoiceInput('');
                              }
                            }}
                            className="py-1.5 px-3 rounded-xl bg-cyan-600 text-white hover:bg-cyan-700 transition-colors text-[10px] font-bold cursor-pointer"
                          >
                            <Send size={12} />
                          </Button>
                        </div>
                      )}

                      {/* DTMF Keypad Responses */}
                      <div className="space-y-1">
                        <span className="text-[8px] uppercase font-bold text-neutral-500 tracking-wider block">DTMF Dialpad Responses</span>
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
                              className="py-2 bg-white border border-neutral-200 hover:bg-neutral-50 rounded-xl text-center cursor-pointer active:scale-95 transition-all text-xs font-bold text-neutral-700"
                            >
                              {k.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <Button
                          onClick={hangUpCall}
                          className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-rose-600/15"
                        >
                          <XCircle size={14} />
                          Hang Up Call
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Live Queue + Sentiment Monitor + Analytics Charts (5 columns) */}
        <div className="lg:col-span-5 space-y-6">

          {/* SECTION 4 — LIVE APPOINTMENT REMINDER QUEUE */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                <Clock size={16} className="text-indigo-600" />
                Live Reminder Sync Queue
              </h2>
              <div className="flex gap-1">
                {(['All', 'Pending', 'Failed', 'Escalated'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setReminderFilter(f)}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-colors ${reminderFilter === f ? 'bg-indigo-600 text-white' : 'bg-neutral-50 border border-neutral-200 text-neutral-600 hover:bg-neutral-100'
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
                    <ResponsiveLayout
                      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6 p-3 bg-white border border-neutral-150 rounded-xl flex items-center justify-between gap-3 text-left shadow-sm"
                      fullWidth
                      padding="none"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-neutral-900">{rem.patientName}</span>
                          <span className="px-1.5 py-0.5 rounded bg-neutral-50 border border-neutral-200 text-[7px] font-mono text-neutral-600 font-semibold">{rem.id}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[9px] text-neutral-500 font-medium mt-0.5">
                          <span>{rem.channel} ({rem.timeTrigger})</span>
                          <span>•</span>
                          <span className="font-mono text-[8px]">{rem.time}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8px] font-bold border
                          ${rem.status === 'Confirmed' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                            rem.status === 'Processing' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' :
                              rem.status === 'Delivered' ? 'bg-cyan-50 border-cyan-200 text-cyan-700' :
                                rem.status === 'Failed' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                                  rem.status === 'Escalated' ? 'bg-amber-50 border-amber-200 text-amber-800 font-extrabold' :
                                    'bg-neutral-50 border-neutral-200 text-neutral-700'}`}>
                          {rem.status}
                        </span>

                        {rem.status === 'Failed' && (
                          <button
                            onClick={() => retryReminder(rem.id)}
                            className="p-1 rounded bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Retry now"
                          >
                            <RotateCcw size={10} />
                          </button>
                        )}

                        {rem.status === 'Pending' && (
                          <button
                            onClick={() => sendReminder(rem.id)}
                            className="p-1 rounded bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                            title="Dispatch now"
                          >
                            <Play size={10} />
                          </button>
                        )}
                      </div>
                    </ResponsiveLayout>
                  );
                })}
            </div>
          </div>


          {/* SECTION 7 — ANALYTICS & REPORTS (Recharts Graphs) */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 mb-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                <Activity size={16} className="text-cyan-600" />
                AI Reminder Performance Reports
              </h2>
            </div>

            <div className="space-y-4">
              <ChartCardShell
                title="Reminder Success Trend"
                subtitle="7-day success rate %"
                variant="light"
                isEmpty={successTrendData.length === 0}
                className="border-0 shadow-none p-0"
              >
                <AreaAnalyticsChart
                  data={successTrendData}
                  xKey="day"
                  areas={[{ dataKey: 'success', name: 'Success Rate %', color: '#0891b2' }]}
                  variant="light"
                  gradientIdPrefix="aiSuccess"
                />
              </ChartCardShell>

              <ChartCardShell
                title="Delivery Metrics by Channel"
                subtitle="Sent, read, and failed"
                variant="light"
                isEmpty={channelDeliveryData.length === 0}
                className="border-0 shadow-none p-0"
              >
                <BarAnalyticsChart
                  data={channelDeliveryData}
                  xKey="name"
                  bars={[
                    { dataKey: 'Sent', name: 'Sent', color: '#3b82f6' },
                    { dataKey: 'Read', name: 'Read', color: '#10b981' },
                    { dataKey: 'Failed', name: 'Failed', color: '#f43f5e' },
                  ]}
                  variant="light"
                />
              </ChartCardShell>
            </div>
          </div>

        </div>

      </div>

      {/* FOOTER LIVE AUDIT LOGS */}
      <div className="p-4 bg-white border border-neutral-200 rounded-2xl shadow-sm">
        <div className="flex justify-between items-center pb-2 border-b border-neutral-200 mb-2.5">
          <span className="text-[9px] uppercase font-bold text-neutral-500 tracking-wider flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-500"></span>
            Real-time Subsystem Audit Stream
          </span>
          <span className="text-[8px] text-neutral-500 font-mono">Live Sync Engine v1.2</span>
        </div>
        <div className="h-20 overflow-y-auto space-y-1 pr-1 font-mono text-[9px] text-neutral-600 text-left">
          {liveLogs.map((l, i) => (
            <div key={i} className="py-0.5 leading-relaxed truncate">{l}</div>
          ))}
        </div>
      </div>

      {/* SECTION 5 — AI FLOATING CHATBOT ASSISTANT */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {showChatbot && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-[320px] h-[380px] rounded-2xl border border-neutral-200 bg-white shadow-xl flex flex-col overflow-hidden"
          >
            {/* Chatbot Header */}
            <div className="p-3 bg-indigo-600 text-white flex items-center justify-between">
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
            <div className="flex-1 p-3 overflow-y-auto space-y-2 text-[10px] bg-neutral-50">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`p-2 rounded-xl max-w-[85%] text-left ${msg.sender === 'bot'
                    ? 'bg-white border border-neutral-200 text-neutral-800'
                    : 'bg-indigo-600 text-white font-semibold'
                    }`}>
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))}
              {isChatbotTyping && (
                <div className="flex justify-start">
                  <div className="p-2 rounded-xl bg-white border border-neutral-200 text-neutral-500">
                    AI typing...
                  </div>
                </div>
              )}
            </div>

            {/* Chat Input */}
            <div className="p-2 border-t border-neutral-200 bg-neutral-100 flex gap-2">
              <input
                type="text"
                placeholder="Ask about slots, patients..."
                value={chatbotInput}
                onChange={(e) => setChatbotInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleChatbotSend();
                }}
                className="flex-1 bg-white border border-neutral-200 rounded-xl px-2.5 py-1.5 text-[10px] text-neutral-900 focus:outline-none focus:border-indigo-500"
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
          className="h-12 w-12 rounded-full flex items-center justify-center bg-indigo-600 shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105"
        >
          <Sparkles size={20} className="text-white" />
        </button>
      </div>

    </ResponsiveLayout>
  );
}
