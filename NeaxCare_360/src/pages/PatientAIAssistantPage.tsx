import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Phone,
  MessageSquare,
  MessageCircle,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Calendar,
  Activity,
  Heart,
  Clock,
  Send,
  Volume2,
  Mic,
  ArrowRight,
  ShieldAlert,
  Search,
  Check,
  RefreshCw,
  User,
  Plus,
  ChevronRight,
  History,
  Languages,
  Bell,
  Stethoscope,
  Smile,
  X,
  PhoneCall,
  UserCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { patientDoctors, PatientDoctor } from '@/data/patientDoctors';
import { patientSymptoms, fallbackSymptomMapping, SymptomMapping } from '@/data/patientSymptoms';
import { initialAppointments, PatientAppointment } from '@/data/patientAppointments';
import { initialReminderLogs, reminderSchedules, ReminderLog } from '@/data/patientReminders';
import { initialChatMessages, chatSuggestedReplies, getBotResponse, ChatMessage } from '@/data/patientMessages';
import { useApp } from '../context/AppContext';

export function PatientAIAssistantPage() {
  // --- STATE MANAGEMENT ---
  const { bookAppointment, appointments: centralAppointments, updateAppointmentStatus, rescheduleAppointment } = useApp();

  // Local list of patient appointments (so patient can book, cancel, reschedule)
  const [appointments, setAppointments] = useState<PatientAppointment[]>(() => {
    const localData = localStorage.getItem('nexacare_patient_appointments');
    if (localData) {
      try {
        return JSON.parse(localData);
      } catch (e) {
        // Fallback
      }
    }
    return initialAppointments;
  });

  // Local list of reminder logs
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>(() => {
    const localData = localStorage.getItem('nexacare_reminder_logs');
    if (localData) {
      try {
        return JSON.parse(localData);
      } catch (e) {
        // Fallback
      }
    }
    return initialReminderLogs;
  });

  useEffect(() => {
    localStorage.setItem('nexacare_patient_appointments', JSON.stringify(appointments));
  }, [appointments]);

  useEffect(() => {
    localStorage.setItem('nexacare_reminder_logs', JSON.stringify(reminderLogs));
  }, [reminderLogs]);

  // Symptom Checker State
  const [symptomsInput, setSymptomsInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientMobile, setPatientMobile] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<SymptomMapping | null>(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [selectedReminderChannel, setSelectedReminderChannel] = useState<'SMS' | 'WhatsApp' | 'Voice Call'>('WhatsApp');
  const [selectedReminderSchedule, setSelectedReminderSchedule] = useState('24 hours before');

  // Rescheduling modal/state
  const [reschedulingAppointment, setReschedulingAppointment] = useState<PatientAppointment | null>(null);
  const [newRescheduleSlot, setNewRescheduleSlot] = useState('');
  const [newRescheduleDate, setNewRescheduleDate] = useState('');

  // Floating Chatbot State
  const [showChatbot, setShowChatbot] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialChatMessages);
  const [chatbotInput, setChatbotInput] = useState('');
  const [isChatbotTyping, setIsChatbotTyping] = useState(false);
  const [chatbotLanguage, setChatbotLanguage] = useState('English');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Simulated Voice Waveform state
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceCallStatus, setVoiceCallStatus] = useState<'Idle' | 'Dialing' | 'Connected' | 'Completed'>('Idle');
  const [voiceCallTimer, setVoiceCallTimer] = useState(0);
  const [voiceCallReminderId, setVoiceCallReminderId] = useState<string | null>(null);
  const [voiceCallLogs, setVoiceCallLogs] = useState<{ sender: 'bot' | 'user'; text: string; time: string }[]>([]);
  const [voiceCallInput, setVoiceCallInput] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(16).fill(6));

  // Simulated WhatsApp State
  const [activeWhatsAppReminder, setActiveWhatsAppReminder] = useState<ReminderLog | null>(null);
  const [whatsappReplies, setWhatsappReplies] = useState<{ [key: string]: string }>({});

  // Tab state for the reminder simulator widget
  const [reminderSimTab, setReminderSimTab] = useState<'whatsapp' | 'sms' | 'voice'>('whatsapp');

  // Success toast indicators
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Fallback for broken avatar images
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // --- TIMERS & ANIME EFFECT ---
  // Voice call timer & waveform
  useEffect(() => {
    let timerInterval: any;
    let waveInterval: any;

    if (voiceCallStatus === 'Connected') {
      timerInterval = setInterval(() => {
        setVoiceCallTimer(prev => prev + 1);
      }, 1000);

      waveInterval = setInterval(() => {
        setWaveformBars(prev => prev.map(() => Math.floor(Math.random() * 45) + 6));
      }, 120);
    } else if (voiceCallStatus === 'Dialing') {
      waveInterval = setInterval(() => {
        setWaveformBars(prev => prev.map((_, idx) => Math.floor(Math.sin(Date.now() / 150 + idx) * 12) + 16));
      }, 80);
    } else {
      setWaveformBars(new Array(16).fill(6));
    }

    return () => {
      clearInterval(timerInterval);
      clearInterval(waveInterval);
    };
  }, [voiceCallStatus]);

  // Scroll chatbot to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isChatbotTyping]);

  // Auto disappear toast
  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  // Pre-load default WhatsApp session
  useEffect(() => {
    const whatsappLog = reminderLogs.find(r => r.channel === 'WhatsApp');
    if (whatsappLog) {
      setActiveWhatsAppReminder(whatsappLog);
    }
  }, [reminderLogs]);

  // --- ACTIONS ---

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
  };

  // Symptom Analysis Action
  const handleSymptomAnalyze = () => {
    if (!symptomsInput.trim()) return;
    setIsAnalyzing(true);
    setAnalysisResult(null);

    setTimeout(() => {
      const match = patientSymptoms.find(s =>
        s.keywords.some(kw => symptomsInput.toLowerCase().includes(kw))
      );

      const result = match ? match : fallbackSymptomMapping(symptomsInput);
      setAnalysisResult(result);
      setSelectedDoctorId(result.suggestedDoctorId);
      setSelectedSlot(result.slots[0] || '10:00 AM');
      setIsAnalyzing(false);
      triggerToast("AI Symptom profiling completed with high confidence!");
    }, 1500);
  };

  // Book Appointment Action
  const handleBookAppointment = (doc: PatientDoctor, date: string, slot: string, symptomsText: string, urgencyLevel: 'Low' | 'Medium' | 'High' | 'Critical') => {
    if (!patientName.trim()) {
      triggerToast('Error: Patient Full Name is required to book an appointment.');
      return;
    }
    if (!patientMobile || patientMobile.length !== 10 || !/^[6-9]\d{9}$/.test(patientMobile)) {
      setMobileError('Mobile number must start with 6-9 and be exactly 10 digits.');
      triggerToast('Error: Patient mobile number must start with 6, 7, 8, or 9 and be exactly 10 digits.');
      return;
    }
    setMobileError('');

    const newAppointment: PatientAppointment = {
      id: `PAPT-${Math.floor(Math.random() * 900) + 100}`,
      doctorName: doc.name,
      specialty: doc.specialty,
      department: doc.department,
      date: date,
      time: slot,
      status: 'Upcoming',
      symptoms: symptomsText || 'Standard medical checkup and health monitoring.',
      urgency: urgencyLevel,
      aiConfidence: Math.floor(Math.random() * 15) + 84,
      aiRecommendations: [
        `Rest well and avoid strain before visiting ${doc.name}.`,
        'Keep previous health records handy.',
        'AI recommended tracking vitals 2 hours prior to slot.'
      ],
      reminderChannel: selectedReminderChannel,
      reminderSchedule: selectedReminderSchedule,
      reminderSent: true,
      avatar: doc.avatar
    };

    setAppointments(prev => [newAppointment, ...prev]);

    // Create a matching Reminder Log
    const newLog: ReminderLog = {
      id: `REML-${Math.floor(Math.random() * 900) + 100}`,
      patientName: patientName || 'You (Patient Portal)',
      doctorName: doc.name,
      channel: selectedReminderChannel,
      timeTrigger: selectedReminderSchedule as any,
      status: selectedReminderChannel === 'WhatsApp' ? 'Delivered' : 'Sent',
      messageBody: selectedReminderChannel === 'WhatsApp'
        ? `Hello! Reminder: Your appointment with ${doc.name} is scheduled for ${date} at ${slot}. Please reply with: ✓ Confirm, ↺ Reschedule, or ✗ Cancel.`
        : `NEXACARE ALERT: Reminder: Your appointment with ${doc.name} is scheduled for ${date} at ${slot}.`,
      timestamp: new Date().toLocaleString()
    };

    setReminderLogs(prev => [newLog, ...prev]);
    setActiveWhatsAppReminder(newLog);

    // Call central bookAppointment context action to update Appointments Page calendar
    const centralSpecialty = doc.name === 'Dr. Alexander Ross' ? 'Cardiology' : doc.specialty.split(' (')[0];
    bookAppointment({
      patientId: 'P-1099',
      patientName: patientName || 'Abhijeet Gujar',
      doctorName: doc.name,
      specialty: centralSpecialty,
      date: date,
      time: slot,
      status: 'Scheduled',
      type: 'Consultation',
      room: doc.name === 'Dr. Alexander Ross' ? 'Room 302' : 'Room 105',
      notes: symptomsText || 'Standard medical checkup mapped by AI assistant.'
    });

    // Reset symptom state
    setSymptomsInput('');
    setAnalysisResult(null);
    setUploadedFile(null);
    setFileName('');

    triggerToast(`AI scheduled your appointment with ${doc.name} successfully!`);
  };

  // Cancel Appointment Action
  const handleCancelAppointment = (id: string) => {
    setAppointments(prev =>
      prev.map(app => (app.id === id ? { ...app, status: 'Cancelled' } : app))
    );

    // Add cancellation reminder log
    const cancelledApp = appointments.find(a => a.id === id);
    if (cancelledApp) {
      const cancelLog: ReminderLog = {
        id: `REML-${Math.floor(Math.random() * 900) + 100}`,
        patientName: 'You (Patient Portal)',
        doctorName: cancelledApp.doctorName,
        channel: cancelledApp.reminderChannel,
        timeTrigger: '1 hour before',
        status: 'Cancelled',
        messageBody: `NEXACARE CONFIRMATION: Your appointment with ${cancelledApp.doctorName} on ${cancelledApp.date} has been cancelled successfully.`,
        timestamp: new Date().toLocaleString()
      };
      setReminderLogs(prev => [cancelLog, ...prev]);

      // Synchronize cancellation to central context
      const matchCentral = centralAppointments.find(
        c => c.doctorName === cancelledApp.doctorName &&
          c.date === cancelledApp.date &&
          c.time === cancelledApp.time
      );
      if (matchCentral) {
        updateAppointmentStatus(matchCentral.id, 'Cancelled');
      }
    }

    triggerToast("Appointment cancelled successfully.");
  };

  // Reschedule Appointment Action
  const handleRescheduleClick = (app: PatientAppointment) => {
    setReschedulingAppointment(app);
    setNewRescheduleDate(app.date);
    setNewRescheduleSlot(app.time);
  };

  const handleSaveReschedule = () => {
    if (!reschedulingAppointment) return;

    setAppointments(prev =>
      prev.map(app =>
        app.id === reschedulingAppointment.id
          ? { ...app, date: newRescheduleDate, time: newRescheduleSlot }
          : app
      )
    );

    // Log the reschedule reminder
    const rescheduleLog: ReminderLog = {
      id: `REML-${Math.floor(Math.random() * 900) + 100}`,
      patientName: 'You (Patient Portal)',
      doctorName: reschedulingAppointment.doctorName,
      channel: reschedulingAppointment.reminderChannel,
      timeTrigger: reschedulingAppointment.reminderSchedule as any,
      status: 'Rescheduled',
      messageBody: `NEXACARE UPDATE: Your appointment with ${reschedulingAppointment.doctorName} has been rescheduled to ${newRescheduleDate} at ${newRescheduleSlot}.`,
      timestamp: new Date().toLocaleString()
    };

    setReminderLogs(prev => [rescheduleLog, ...prev]);

    // Synchronize reschedule to central context
    const matchCentral = centralAppointments.find(
      c => c.doctorName === reschedulingAppointment.doctorName &&
        c.date === reschedulingAppointment.date &&
        c.time === reschedulingAppointment.time
    );
    if (matchCentral) {
      rescheduleAppointment(matchCentral.id, newRescheduleDate, newRescheduleSlot);
    }

    setReschedulingAppointment(null);
    triggerToast("Appointment rescheduled successfully!");
  };

  // Chatbot Send Message Action
  const handleChatbotSend = (text: string) => {
    const messageToSend = text || chatbotInput;
    if (!messageToSend.trim()) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: messageToSend,
      timestamp: 'Just now'
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatbotInput('');
    setIsChatbotTyping(true);

    // Bot Response simulation
    setTimeout(() => {
      const response = getBotResponse(messageToSend);
      const botMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'bot',
        text: response.reply,
        timestamp: 'Just now'
      };
      setChatMessages(prev => [...prev, botMsg]);
      setIsChatbotTyping(false);
    }, 1000);
  };

  // --- SIMULATION REMINDER CHANNELS ---

  // 1. WhatsApp Button Response Trigger
  const handleWhatsAppActionResponse = (logId: string, action: 'confirm' | 'reschedule' | 'cancel') => {
    setReminderLogs(prev =>
      prev.map(log => {
        if (log.id === logId) {
          let updatedStatus: ReminderLog['status'] = 'Delivered';
          if (action === 'confirm') updatedStatus = 'Confirmed';
          if (action === 'reschedule') updatedStatus = 'Rescheduled';
          if (action === 'cancel') updatedStatus = 'Cancelled';
          return { ...log, status: updatedStatus };
        }
        return log;
      })
    );

    // Also update the actual appointment status if there is a match
    const currentLog = reminderLogs.find(l => l.id === logId);
    if (currentLog) {
      if (action === 'confirm') {
        setAppointments(prev =>
          prev.map(app =>
            app.doctorName === currentLog.doctorName && app.status === 'Upcoming'
              ? { ...app, status: 'Upcoming', reminderSent: true } // Keep upcoming, flagged confirmed
              : app
          )
        );
        setWhatsappReplies(prev => ({
          ...prev,
          [logId]: "✓ Confirmed! Your slot is locked. The AI voice assistant will not perform retry calls."
        }));
        triggerToast("WhatsApp status updated to CONFIRMED.");
      } else if (action === 'cancel') {
        setAppointments(prev =>
          prev.map(app =>
            app.doctorName === currentLog.doctorName && app.status === 'Upcoming'
              ? { ...app, status: 'Cancelled' }
              : app
          )
        );
        setWhatsappReplies(prev => ({
          ...prev,
          [logId]: "✗ Cancelled. Appointment freed in clinical slots."
        }));

        // Cancel central appointment context too
        const matchCentral = centralAppointments.find(
          c => c.doctorName === currentLog.doctorName && c.status === 'Scheduled'
        );
        if (matchCentral) {
          updateAppointmentStatus(matchCentral.id, 'Cancelled');
        }

        triggerToast("Appointment cancelled via WhatsApp.");
      } else if (action === 'reschedule') {
        const matchApp = appointments.find(a => a.doctorName === currentLog.doctorName && a.status === 'Upcoming');
        if (matchApp) {
          handleRescheduleClick(matchApp);
          setWhatsappReplies(prev => ({
            ...prev,
            [logId]: "↺ Rescheduling initiated. Please select a new slot on the modal."
          }));
        }
      }
    }
  };

  // 2. Voice Call Simulator triggers
  const startVoiceCallSimulation = (reminder: ReminderLog) => {
    setVoiceCallReminderId(reminder.id);
    setVoiceCallStatus('Dialing');
    setIsVoiceActive(true);
    setVoiceCallTimer(0);
    setVoiceCallLogs([
      { sender: 'bot', text: '... Dialing patient terminal ...', time: 'Connecting' }
    ]);

    setTimeout(() => {
      setVoiceCallStatus('Connected');
      setVoiceCallLogs([
        { sender: 'bot', text: `Hello! This is the NexaCare AI automated agent. I am calling to verify your upcoming outpatient appointment with ${reminder.doctorName}. We have this scheduled for you. Would you like to: Press 1 to Confirm, Press 2 to Reschedule, or Press 3 to Cancel?`, time: '0:01' }
      ]);
    }, 2500);
  };

  const handleVoiceCallDTMF = (digit: string) => {
    if (voiceCallStatus !== 'Connected') return;

    let replyText = '';
    let apptAction = '';

    if (digit === '1') {
      replyText = "Thank you! I have confirmed your appointment in the NexaCare system. A confirmation card has been pushed to your WhatsApp. Have a healthy day! Goodbye.";
      apptAction = 'confirm';
    } else if (digit === '2') {
      replyText = "Understood. Initiating reschedule dashboard. Let us route you to our patient portal to select a new slot. Hang up to complete.";
      apptAction = 'reschedule';
    } else if (digit === '3') {
      replyText = "We have cancelled this appointment at your request. No further alerts will be sent. Goodbye.";
      apptAction = 'cancel';
    } else {
      replyText = "I did not recognize that input. Please press 1 to Confirm, 2 to Reschedule, or 3 to Cancel.";
    }

    setVoiceCallLogs(prev => [
      ...prev,
      { sender: 'user', text: `[Pressed Keypad: ${digit}]`, time: `0:${voiceCallTimer < 10 ? '0' : ''}${voiceCallTimer}` },
      { sender: 'bot', text: replyText, time: `0:${voiceCallTimer + 1 < 10 ? '0' : ''}${voiceCallTimer + 1}` }
    ]);

    if (digit === '1' || digit === '3') {
      setTimeout(() => {
        setVoiceCallStatus('Completed');
        if (voiceCallReminderId) {
          handleWhatsAppActionResponse(voiceCallReminderId, apptAction as any);
        }
      }, 3000);
    } else if (digit === '2') {
      setTimeout(() => {
        setVoiceCallStatus('Completed');
        if (voiceCallReminderId) {
          const matchLog = reminderLogs.find(r => r.id === voiceCallReminderId);
          const matchApp = appointments.find(a => a.doctorName === matchLog?.doctorName && a.status === 'Upcoming');
          if (matchApp) {
            handleRescheduleClick(matchApp);
          }
        }
      }, 2000);
    }
  };

  const submitVoiceSpeech = () => {
    if (!voiceCallInput.trim() || voiceCallStatus !== 'Connected') return;
    const input = voiceCallInput.trim();

    setVoiceCallLogs(prev => [
      ...prev,
      { sender: 'user', text: input, time: `0:${voiceCallTimer < 10 ? '0' : ''}${voiceCallTimer}` }
    ]);
    setVoiceCallInput('');

    setTimeout(() => {
      let responseText = "My clinical speech engine detected your request. Please press 1 to confirm, 2 to reschedule, or 3 to cancel so I can process your response securely.";
      const lower = input.toLowerCase();

      if (lower.includes('yes') || lower.includes('confirm') || lower.includes('okay') || lower.includes('go ahead')) {
        responseText = "Perfect! I will confirm this appointment. Your slot is locked. Have a great day!";
        setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: 'Just now' }]);
        setTimeout(() => {
          setVoiceCallStatus('Completed');
          if (voiceCallReminderId) handleWhatsAppActionResponse(voiceCallReminderId, 'confirm');
        }, 2000);
        return;
      }

      if (lower.includes('no') || lower.includes('cancel') || lower.includes('not coming')) {
        responseText = "Understood. I have recorded a cancellation request. Your slot will be freed. Goodbye!";
        setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: 'Just now' }]);
        setTimeout(() => {
          setVoiceCallStatus('Completed');
          if (voiceCallReminderId) handleWhatsAppActionResponse(voiceCallReminderId, 'cancel');
        }, 2000);
        return;
      }

      setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: 'Just now' }]);
    }, 1200);
  };

  const endVoiceCall = () => {
    setVoiceCallStatus('Completed');
    setTimeout(() => {
      setIsVoiceActive(false);
      setVoiceCallStatus('Idle');
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased relative overflow-hidden pb-24 text-left">

      {/* Background Animated Gradients */}
      <div className="absolute top-0 left-0 w-full h-[600px] bg-gradient-to-b from-indigo-50/80 via-cyan-50/40 to-transparent pointer-events-none z-0" />
      <div className="absolute top-[20%] right-[-10%] w-[500px] h-[500px] bg-purple-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-[50%] left-[-10%] w-[500px] h-[500px] bg-cyan-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header Container */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <svg viewBox="0 0 100 100" className="h-11 w-11 drop-shadow-sm">
                {/* Circular white background */}
                <circle cx="50" cy="50" r="45" fill="white" stroke="#e2e8f0" strokeWidth="1.5" />

                {/* Curved outer arcs representing the circular arrows */}
                {/* Blue bottom-left arc */}
                <path d="M 18 68 A 36 36 0 0 0 78 78" fill="none" stroke="#0066cc" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 78 78 L 79 70 M 78 78 L 70 81" fill="none" stroke="#0066cc" strokeWidth="3" strokeLinecap="round" />

                {/* Green top-right arc */}
                <path d="M 82 32 A 36 36 0 0 0 22 22" fill="none" stroke="#22c55e" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 22 22 L 21 30 M 22 22 L 30 19" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />

                {/* Plus sign in the top-right */}
                <g transform="translate(80, 22)">
                  <circle cx="0" cy="0" r="7" fill="#0066cc" />
                  <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
                </g>

                {/* Heartbeat ECG line in green */}
                <path d="M 22 62 L 34 62 L 38 52 L 42 72 L 46 42 L 50 66 L 54 62 L 78 62" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                {/* Text inside: NexaCare 360 */}
                <text x="50" y="44" fontFamily="sans-serif" fontSize="13.5" fontWeight="900" textAnchor="middle" fill="#0044aa">
                  Nexa<tspan fill="#22c55e">Care</tspan>
                </text>

                <text x="50" y="55" fontFamily="sans-serif" fontSize="11" fontWeight="800" textAnchor="middle" fill="#0066cc">
                  360
                </text>

                {/* Smarter Care subtitle */}
                <text x="50" y="85" fontFamily="sans-serif" fontSize="4.5" fontWeight="800" letterSpacing="0.1" textAnchor="middle" fill="#64748b">
                  SMARTER CARE, BETTER OUTCOMES
                </text>
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900 flex items-center gap-1.5">
                NexaCare <span className="text-cyan-700 font-semibold text-xs py-0.5 px-1.5 rounded bg-cyan-50 border border-cyan-200">360 AI</span>
              </h1>
              <p className="text-[10px] text-slate-500 font-medium">Standalone Patient AI Assistant Portal</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full border border-slate-200 bg-slate-50 text-xs shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-600 font-semibold font-mono text-[10px]">AI HEALTH DISPATCH ACTIVE</span>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-6 lg:px-10 py-5 sm:py-6 relative z-10 space-y-5 sm:space-y-6">

        {/* --- SUCCESS TOAST NOTIFICATION --- */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="fixed top-20 right-6 z-50 p-4 rounded-xl border border-indigo-200 bg-white/95 backdrop-blur-md shadow-2xl flex items-center gap-3 max-w-sm"
            >
              <div className="h-8 w-8 rounded-full bg-indigo-50 flex items-center justify-center shrink-0">
                <Check className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="text-xs font-semibold text-slate-800 text-left">{toastMessage}</p>
              <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-650">
                <X className="h-4. w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- HERO SECTION --- */}
        <section className="relative rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-white via-indigo-50/30 to-cyan-50/20 p-5 md:p-7 shadow-lg backdrop-blur-md">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-cyan-500/5 rounded-full blur-[80px] pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-indigo-500/15 bg-indigo-50/50 text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
                <Sparkles className="h-3 w-3" />
                Futuristic Outpatient Assistant
              </div>

              <div className="space-y-3">
                <h2 className="text-2xl md:text-4xl font-black text-slate-900 leading-tight tracking-tight">
                  AI Healthcare Assistant
                </h2>
                <p className="text-base md:text-lg text-slate-600 font-medium max-w-xl">
                  Book smarter appointments with AI-powered healthcare support. Map your symptoms, get clinical specialist suggestions, and configure live WhatsApp/SMS alerts.
                </p>
              </div>
            </div>

            {/* AI Assistant Intro Video/Badge Column */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-[340px] rounded-3xl border border-slate-200 bg-slate-50/85 p-5 shadow-lg relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500/5 to-transparent opacity-50 pointer-events-none" />

                {/* Glowing Pulse Widget */}
                <div className="flex flex-col items-center py-6 text-center space-y-4">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-full bg-indigo-50 flex items-center justify-center border border-indigo-100 relative z-10 animate-pulse shadow-md">
                      <Stethoscope className="h-10 w-10 text-indigo-600" />
                    </div>
                    {/* Ring Waves */}
                    <div className="absolute inset-0 rounded-full border border-indigo-500/20 animate-ping opacity-40 scale-125 z-0" />
                    <div className="absolute inset-0 rounded-full border border-cyan-400/20 animate-ping opacity-25 scale-150 z-0" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-slate-900">NexaCare Clinical Agent</h4>
                    <p className="text-[11px] text-slate-500 w-52 leading-relaxed mx-auto">
                      My neural diagnostic system processes natural complaints and maps slots in milliseconds.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => setShowChatbot(true)}
                      className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-600 hover:to-cyan-600 rounded-2xl text-[11px] font-bold text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Chat with Agent Bot
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- BOOKING WORKFLOW: AI SYMPTOM CHECKER --- */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">

          {/* Left Block: Interactive Input Form (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
                <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-indigo-500" />
                  AI Health Assistant & Appointment Booking
                </h3>
                <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200">NLP Engine V4</span>
              </div>

              <div className="space-y-5 text-left">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                      Patient Full Name
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="e.g. Your Name"
                        className="w-full bg-slate-50/50 border border-slate-200 rounded-2xl px-4 py-3.5 text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-slate-400 leading-relaxed shadow-sm transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                      Patient Mobile Number
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        value={patientMobile}
                        onChange={(e) => {
                          let value = e.target.value.replace(/\D/g, '');
                          while (value.length > 0 && !['6', '7', '8', '9'].includes(value.charAt(0))) {
                            value = value.substring(1);
                          }
                          const finalValue = value.slice(0, 10);
                          setPatientMobile(finalValue);
                          if (finalValue.length < 10) {
                            setMobileError('Mobile number must be exactly 10 digits.');
                          } else {
                            setMobileError('');
                          }
                        }}
                        placeholder="e.g. 9876543210"
                        className={`w-full bg-slate-50/50 border ${mobileError ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500' : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500'} rounded-2xl px-4 py-3.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 placeholder-slate-400 leading-relaxed shadow-sm transition-all`}
                      />
                    </div>
                    {mobileError && (
                      <p className="text-[10px] text-rose-500 font-bold block mt-1">{mobileError}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                    Describe how you feel (Clinical Complaint)
                  </label>
                  <div className="relative">
                    <textarea
                      rows={4}
                      value={symptomsInput}
                      onChange={(e) => setSymptomsInput(e.target.value)}
                      placeholder="e.g. Fever, coughing for 3 days and minor chest tightness when breathing deeply..."
                      className="w-full bg-slate-50/50 border border-slate-200 rounded-2xl p-4 text-xs font-medium text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-slate-400 leading-relaxed"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setSymptomsInput("I have sudden acute chest pain radiating down my left arm with cold sweats and shortness of breath.");
                        triggerToast("Dictated simulation symptoms added!");
                      }}
                      className="absolute bottom-4 right-4 h-8 w-8 rounded-full bg-slate-50 border border-slate-200 hover:border-indigo-500/50 flex items-center justify-center text-slate-500 hover:text-indigo-605 transition-colors shadow-sm cursor-pointer"
                      title="Simulate Voice Symptom Input"
                    >
                      <Mic className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Clickable Quick-Fill Demo Chips */}
                  <div className="space-y-1.5 pt-1 text-left">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
                      💡 Click a sample symptom to auto-fill for demo:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "🫀 Chest Pain (Cardiologist)", text: "Severe chest discomfort with radiating left arm pain and shortness of breath" },
                        { label: "👁️ Blurry Vision (Ophthalmologist)", text: "Sudden blurry vision, dry eyes, and mild headaches after screen usage" },
                        { label: "🦵 Knee Stiffness (Orthopedic)", text: "Persistent dull knee pain with stiffness and swelling when walking" },
                        { label: "🤒 High Fever (Internal Med)", text: "High fever, severe dry cough, and intense throat irritation for 3 days" },
                        { label: "🩹 Skin Rash (Dermatologist)", text: "Red itchy skin rashes and dry patches spreading across my forearm" },
                        { label: "🧠 Migraine (Neurologist)", text: "Pulsating severe one-sided headache with extreme sensitivity to light" }
                      ].map((sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSymptomsInput(sample.text);
                            triggerToast(`Sample Loaded: "${sample.label}"`);
                          }}
                          className="px-2.5 py-1.5 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-xl text-[10px] font-semibold text-slate-600 hover:text-indigo-600 transition-all cursor-pointer shadow-sm active:scale-95 flex items-center gap-1"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-2">
                      Alert Notification Channel
                    </label>
                    <select
                      value={selectedReminderChannel}
                      onChange={(e) => setSelectedReminderChannel(e.target.value as any)}
                      className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-bold"
                    >
                      <option value="WhatsApp">WhatsApp Business</option>
                      <option value="SMS">SMS Gateway</option>
                      <option value="Voice Call">AI Voice Outbound Call</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-2">
                      Alert Schedule Timing
                    </label>
                    <select
                      value={selectedReminderSchedule}
                      onChange={(e) => setSelectedReminderSchedule(e.target.value)}
                      className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-bold"
                    >
                      {reminderSchedules.slice(0, 5).map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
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
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              {!analysisResult ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="h-full rounded-3xl border border-slate-200 border-dashed bg-white p-8 flex flex-col items-center justify-center text-center space-y-4 min-h-[340px] shadow-sm"
                >
                  <div className="h-16 w-16 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 shadow-inner">
                    <Activity className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-slate-700">Diagnostic Console Idle</h4>
                    <p className="text-[11px] text-slate-500 max-w-[240px] leading-relaxed">
                      Enter your health indicators on the left and run analysis to unlock mapped triage levels and specialized recommendations.
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 15 }}
                  className="rounded-3xl border border-indigo-500/10 bg-indigo-50/30 p-6 md:p-8 shadow-md space-y-6 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0 border border-indigo-500/20">
                      <Activity className="h-4. w-4 text-indigo-605" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900">AI Diagnostic Assessment</h4>
                      <p className="text-[10px] text-slate-500">Neural triage recommendations</p>
                    </div>
                  </div>

                  {/* Urgency Badge & Confidence */}
                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div className="p-3 rounded-2xl bg-white border border-slate-200/85 shadow-sm">
                      <span className="text-[8px] uppercase text-slate-400 font-bold block mb-1">Triage Level</span>
                      <span className={`text-xs font-black tracking-wide uppercase ${analysisResult.urgency === 'Critical' ? 'text-rose-600' :
                        analysisResult.urgency === 'High' ? 'text-amber-600' :
                          analysisResult.urgency === 'Medium' ? 'text-cyan-605' : 'text-emerald-600'
                        } flex items-center gap-1`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${analysisResult.urgency === 'Critical' ? 'bg-rose-500 animate-ping' :
                          analysisResult.urgency === 'High' ? 'bg-amber-500' : 'bg-cyan-500'
                          }`} />
                        {analysisResult.urgency}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-white border border-slate-200/85 shadow-sm">
                      <span className="text-[8px] uppercase text-slate-400 font-bold block mb-1">AI Match Score</span>
                      <span className="text-xs font-black text-indigo-600 font-mono">
                        {analysisResult.confidenceScore}% Confidence
                      </span>
                    </div>
                  </div>

                  {/* Mapped Department */}
                  <div className="p-3.5 rounded-2xl bg-white border border-slate-200/85 space-y-1 shadow-sm">
                    <span className="text-[8px] uppercase text-slate-400 font-bold block">Target Clinical Specialty</span>
                    <p className="text-xs font-bold text-slate-900 leading-relaxed">
                      {analysisResult.specialty} ({analysisResult.department})
                    </p>
                    <p className="text-[10px] text-slate-500 leading-relaxed mt-1">
                      {analysisResult.explanation}
                    </p>
                  </div>

                  {/* Recommendation Doctor Card */}
                  {(() => {
                    const matchedDoc = patientDoctors.find(d => d.id === selectedDoctorId) || patientDoctors[0];
                    return (
                      <div className="space-y-4">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider block mb-2">Recommended Specialist</span>

                          <div className="p-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/50 flex items-center gap-3.5 shadow-sm">
                            {brokenImages[matchedDoc.id] ? (
                              <div className="h-10 w-10 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center shrink-0">
                                <span className="text-indigo-600 font-bold text-xs">
                                  {matchedDoc.name.split(' ').map(n => n[0]).join('')}
                                </span>
                              </div>
                            ) : (
                              <img
                                src={matchedDoc.avatar}
                                alt={matchedDoc.name}
                                onError={() => setBrokenImages(prev => ({ ...prev, [matchedDoc.id]: true }))}
                                className="h-10 w-10 rounded-xl object-cover border border-indigo-200 shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-bold text-slate-900 block truncate">{matchedDoc.name}</span>
                              <span className="text-[9px] text-indigo-600 block font-semibold truncate">{matchedDoc.specialty}</span>
                              <span className="inline-flex items-center gap-1 text-[8px] text-slate-500 font-mono mt-0.5">
                                <Smile className="h-3 w-3 text-emerald-500" />
                                {matchedDoc.rating} Rating ({matchedDoc.experience} exp)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Date Picker */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-1">Select Date</span>
                            <input
                              type="date"
                              value={bookingDate}
                              onChange={(e) => setBookingDate(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[10px] text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
                            />
                          </div>

                          <div>
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-1">Select Slot</span>
                            <select
                              value={selectedSlot}
                              onChange={(e) => setSelectedSlot(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[10px] text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                            >
                              {analysisResult.slots.map(s => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Document Upload Field */}
                        <div className="space-y-1.5 text-left">
                          <span className="text-[8px] uppercase font-bold text-slate-400 block mb-1">
                            Upload Clinical Report / Labs (Optional)
                          </span>
                          <div className="relative">
                            <label className="flex items-center justify-center gap-2 p-3.5 rounded-2xl border border-dashed border-indigo-200 bg-white hover:bg-indigo-50/20 cursor-pointer transition-all shadow-sm">
                              <input
                                type="file"
                                onChange={(e) => {
                                  if (e.target.files && e.target.files[0]) {
                                    setUploadedFile(e.target.files[0]);
                                    setFileName(e.target.files[0].name);
                                    triggerToast(`Document "${e.target.files[0].name}" uploaded successfully!`);
                                  }
                                }}
                                className="hidden"
                              />
                              <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-200">
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth="2.5"
                                    stroke="currentColor"
                                    className="h-3.5 w-3.5 text-indigo-600"
                                  >
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
                                  </svg>
                                </div>
                                <span className="text-[10px] font-bold text-slate-700">
                                  {fileName ? fileName : 'Upload Medical PDFs, Labs, or Images'}
                                </span>
                              </div>
                            </label>
                            {fileName && (
                              <button
                                onClick={() => {
                                  setUploadedFile(null);
                                  setFileName('');
                                }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-rose-500 rounded-full hover:bg-slate-100 shrink-0"
                                type="button"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Health insights list */}
                        <div className="p-3.5 rounded-2xl bg-white border border-slate-200/85 space-y-2 shadow-sm">
                          <span className="text-[8px] uppercase text-indigo-600 font-bold block tracking-wider">
                            AI Diagnostic Insights & Prep:
                          </span>
                          <ul className="space-y-1.5">
                            {analysisResult.insights.map((ins, idx) => (
                              <li key={idx} className="text-[9px] text-slate-600 leading-relaxed flex items-start gap-1.5">
                                <ChevronRight className="h-3 w-3 text-indigo-500 shrink-0 mt-0.5" />
                                {ins}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleBookAppointment(matchedDoc, bookingDate, selectedSlot, symptomsInput, analysisResult.urgency)}
                            className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Lock Appointment & Alerts
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => setAnalysisResult(null)}
                            className="py-3 px-4 rounded-xl border border-slate-200 text-slate-505 hover:bg-slate-50 text-[10px] cursor-pointer"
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

        </section>

        {/* --- INTERACTIVE REMINDER AUTOMATION SIMULATORS --- */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">

          {/* Left Block: Channels list & simulated logs (6 columns) */}
          <div className="lg:col-span-6 space-y-5 text-left">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
                <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <Bell className="h-5 w-5 text-indigo-500" />
                  AI Automated Reminders Console
                </h3>
                <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200">
                  Dispatcher v2
                </span>
              </div>

              {/* Tab Toggles */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-200 mb-5 shadow-inner">
                <button
                  onClick={() => setReminderSimTab('whatsapp')}
                  className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${reminderSimTab === 'whatsapp' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
                <button
                  onClick={() => setReminderSimTab('sms')}
                  className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${reminderSimTab === 'sms' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  SMS Gateway
                </button>
                <button
                  onClick={() => setReminderSimTab('voice')}
                  className={`py-2 px-2.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${reminderSimTab === 'voice' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                  <Phone className="h-3.5 w-3.5" />
                  Outbound Call
                </button>
              </div>

              {/* TAB CONTENT 1: WHATSAPP */}
              {reminderSimTab === 'whatsapp' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                    <span>Interactive Sandbox Sessions</span>
                    <span className="text-emerald-600 font-mono">● sandbox ready</span>
                  </div>

                  <div className="space-y-2.5">
                    {reminderLogs.filter(r => r.channel === 'WhatsApp').map((log) => {
                      const isSessionActive = activeWhatsAppReminder?.id === log.id;
                      return (
                        <div
                          key={log.id}
                          onClick={() => setActiveWhatsAppReminder(log)}
                          className={`p-3 rounded-2xl border transition-all text-left flex justify-between items-center cursor-pointer ${isSessionActive
                            ? 'bg-indigo-50/60 border-indigo-200 shadow-sm'
                            : 'bg-slate-50/50 border-slate-200 hover:border-slate-300'
                            }`}
                        >
                          <div>
                            <span className="text-[10px] font-black text-slate-900 block">To: {log.patientName} ({log.doctorName} Alert)</span>
                            <span className="text-[8px] text-slate-505 font-mono block mt-0.5">{log.timestamp}</span>
                          </div>

                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold ${log.status === 'Confirmed' ? 'bg-emerald-50 border border-emerald-200 text-emerald-600' :
                            log.status === 'Cancelled' ? 'bg-rose-50 border border-rose-200 text-rose-600' :
                              log.status === 'Rescheduled' ? 'bg-amber-50 border border-amber-200 text-amber-600' :
                                'bg-slate-100 border border-slate-200 text-slate-500'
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
                  <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider text-left">
                    Outbound SMS Gateway Logs
                  </div>

                  <div className="space-y-3">
                    {reminderLogs.filter(r => r.channel === 'SMS').map((log) => (
                      <div key={log.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-205 text-left space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold text-slate-800">NEXACARE OUTBOUND SMS</span>
                          <span className="text-[8px] font-mono text-slate-400">{log.timestamp}</span>
                        </div>
                        <p className="text-[10px] text-slate-600 font-mono leading-relaxed bg-white p-2.5 rounded-xl border border-slate-200">
                          {log.messageBody}
                        </p>
                        <div className="flex justify-between items-center text-[8px] text-slate-400 font-semibold font-mono">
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
                  <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider text-left">
                    Voice reminders trigger queue
                  </div>

                  <div className="space-y-2.5">
                    {reminderLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex justify-between items-center text-left shadow-sm"
                      >
                        <div>
                          <span className="text-[10px] font-bold text-slate-800">Outbound Voice Agent to: {log.patientName}</span>
                          <span className="text-[8px] text-slate-505 block font-mono mt-0.5">Doctor: {log.doctorName} ({log.timeTrigger})</span>
                        </div>

                        <Button
                          size="sm"
                          onClick={() => {
                            setReminderSimTab('voice');
                            startVoiceCallSimulation(log);
                          }}
                          disabled={voiceCallStatus === 'Dialing' || voiceCallStatus === 'Connected'}
                          className="h-7 px-3 bg-cyan-600 hover:bg-cyan-700 text-white text-[8px] font-black tracking-wider uppercase rounded-lg flex items-center gap-1 cursor-pointer"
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
          <div className="lg:col-span-6 space-y-6">

            {/* WHATSAPP WIREFRAME SCREEN */}
            {reminderSimTab === 'whatsapp' && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
                <div className="border border-slate-200 bg-slate-50/50 rounded-2xl overflow-hidden shadow-md min-h-[300px] flex flex-col justify-between">
                  {/* WhatsApp top bar */}
                  <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-full bg-emerald-100 border border-emerald-200 flex items-center justify-center">
                        <MessageSquare className="h-4. w-4 text-emerald-605" />
                      </div>
                      <div className="text-left">
                        <h4 className="text-xs font-black text-slate-900">NexaCare Verification Bot</h4>
                        <span className="text-[8px] text-emerald-600 font-bold block">● Business Assistant</span>
                      </div>
                    </div>
                    <span className="text-[8px] text-slate-400 font-mono">Sandbox Sandbox</span>
                  </div>

                  {/* Message Sandbox chat logs */}
                  <div className="flex-1 p-4 space-y-3.5 overflow-y-auto">
                    {activeWhatsAppReminder ? (
                      <div className="space-y-3">
                        {/* Received Bot template card */}
                        <div className="flex justify-start text-left">
                          <div className="p-3.5 bg-white border border-slate-200 rounded-2xl rounded-tl-none max-w-[85%] space-y-2 shadow-sm">
                            <p className="text-[10px] text-slate-700 leading-relaxed font-sans">
                              {activeWhatsAppReminder.messageBody}
                            </p>

                            {/* Interactive Options Buttons */}
                            <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-105">
                              <button
                                onClick={() => handleWhatsAppActionResponse(activeWhatsAppReminder.id, 'confirm')}
                                disabled={activeWhatsAppReminder.status === 'Confirmed'}
                                className={`w-full py-1.5 rounded-lg text-[9px] font-black cursor-pointer transition-colors text-center ${activeWhatsAppReminder.status === 'Confirmed'
                                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/50'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                                  }`}
                              >
                                ✓ Confirm Outpatient Slot
                              </button>

                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  onClick={() => handleWhatsAppActionResponse(activeWhatsAppReminder.id, 'reschedule')}
                                  className="py-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-[9px] font-bold text-center cursor-pointer shadow-sm"
                                >
                                  ↺ Reschedule
                                </button>
                                <button
                                  onClick={() => handleWhatsAppActionResponse(activeWhatsAppReminder.id, 'cancel')}
                                  disabled={activeWhatsAppReminder.status === 'Cancelled'}
                                  className="py-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-[9px] font-bold text-center cursor-pointer shadow-sm"
                                >
                                  ✗ Cancel
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Interactive replies simulated */}
                        {whatsappReplies[activeWhatsAppReminder.id] && (
                          <div className="flex justify-end text-right">
                            <div className="p-2.5 bg-indigo-600 text-white rounded-2xl rounded-tr-none text-[10px] font-semibold max-w-[80%] shadow-md">
                              {whatsappReplies[activeWhatsAppReminder.id]}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-[10px] text-slate-400">
                        Select a WhatsApp alert session on the left to activate preview.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SMS GATEWAY WIREFRAME */}
            {reminderSimTab === 'sms' && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
                <div className="border border-slate-200 bg-slate-50/50 rounded-2xl overflow-hidden shadow-md min-h-[300px] flex flex-col justify-between">
                  <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                    <span className="text-[10px] text-slate-800 font-black">SMS GATEWAY DIALER</span>
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>

                  <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    <div className="p-4 bg-white border border-slate-200 rounded-2xl max-w-[85%] text-left font-mono text-[9px] leading-relaxed text-slate-600 space-y-2 shadow-sm">
                      <p className="text-indigo-606 font-bold">NEXACARE-ALERT Gateway:</p>
                      <p>
                        "Hello Rahul, Reminder: Your appointment with Dr. Alexander Ross is tomorrow at 11:00 AM. Please arrive 15 minutes before for vitals profiling."
                      </p>
                      <p className="text-slate-400 text-[8px] text-right">Status: Delivered (10:30 AM)</p>
                    </div>

                    <div className="p-4 bg-white border border-slate-200 rounded-2xl max-w-[85%] text-left font-mono text-[9px] leading-relaxed text-slate-600 space-y-2 shadow-sm">
                      <p className="text-indigo-606 font-bold">NEXACARE-ALERT Gateway:</p>
                      <p>
                        "Hello Rahul, Follow-up: Dr. Sarah Taylor has loaded your clinical vitals logs. Check prescription space."
                      </p>
                      <p className="text-slate-400 text-[8px] text-right">Status: Delivered (May 18)</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* AI OUTBOUND CALL BOT MOCK DIALER (WAVEFORM) */}
            {reminderSimTab === 'voice' && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
                <div className="border border-slate-200 bg-slate-50/50 rounded-2xl overflow-hidden shadow-md min-h-[300px] flex flex-col justify-between p-4 space-y-4">
                  {!isVoiceActive ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-8">
                      <div className="h-16 w-16 rounded-full bg-white border border-slate-200 flex items-center justify-center text-cyan-600 shadow-md animate-pulse">
                        <Phone className="h-6 w-6" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-xs font-black text-slate-900">AI Outbound Dialer Ready</h4>
                        <p className="text-[10px] text-slate-550 max-w-[200px] leading-relaxed">
                          Click "Call bot" on any queue item to trigger an interactive AI outbound call simulation.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between text-left space-y-3">
                      {/* Dialer Head */}
                      <div className="flex justify-between items-center bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
                        <div>
                          <span className="text-[8px] uppercase text-slate-400 font-bold block">Patient Line</span>
                          <span className="text-xs font-black text-slate-900 block">You (Simulated Outbound)</span>
                          <span className="text-[9px] text-slate-500 font-mono block">Status: {voiceCallStatus}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[8px] uppercase text-slate-400 font-bold block">Duration</span>
                          <span className="text-xs font-bold text-cyan-605 font-mono">
                            {Math.floor(voiceCallTimer / 60)}:{voiceCallTimer % 60 < 10 ? '0' : ''}{voiceCallTimer % 60}
                          </span>
                        </div>
                      </div>

                      {/* Interactive Speech Waves */}
                      <div className="h-12 bg-white border border-slate-200 rounded-2xl flex items-center justify-center gap-1.5 px-4 shadow-inner">
                        {waveformBars.map((h, i) => (
                          <motion.div
                            key={i}
                            className="w-1 bg-cyan-500 rounded-full"
                            animate={{ height: h }}
                            transition={{ type: 'spring', stiffness: 180, damping: 12 }}
                          />
                        ))}
                      </div>

                      {/* Bot/User Script Window */}
                      <div className="flex-1 bg-white/80 border border-slate-200 rounded-2xl p-3 h-28 overflow-y-auto space-y-2.5 text-[9px] shadow-inner">
                        {voiceCallLogs.map((msg, idx) => (
                          <div key={idx} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}>
                            <div className={`p-2 rounded-2xl max-w-[85%] text-left leading-relaxed shadow-sm ${msg.sender === 'bot'
                              ? 'bg-slate-100 border border-slate-200 text-slate-700 font-sans'
                              : 'bg-cyan-600 text-white font-semibold font-mono'
                              }`}>
                              {msg.text}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Text Speech Simulation Interface */}
                      {voiceCallStatus === 'Connected' && (
                        <div className="space-y-3">
                          {/* Speaking Input */}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Simulate patient voice input..."
                              value={voiceCallInput}
                              onChange={(e) => setVoiceCallInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') submitVoiceSpeech();
                              }}
                              className="flex-1 bg-white border border-slate-205 rounded-xl px-3 py-1.5 text-[10px] text-slate-805 focus:outline-none focus:border-cyan-500"
                            />
                            <Button
                              onClick={submitVoiceSpeech}
                              className="h-8 px-3 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-[9px] font-bold cursor-pointer"
                            >
                              Speak
                            </Button>
                          </div>

                          {/* DTMF keypad */}
                          <div>
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-1.5">DTMF Keypad triggers</span>
                            <div className="grid grid-cols-3 gap-2">
                              <button
                                onClick={() => handleVoiceCallDTMF('1')}
                                className="py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-[9px] font-bold text-slate-800 active:scale-95 transition-all text-center cursor-pointer shadow-sm"
                              >
                                Press 1 - Confirm
                              </button>
                              <button
                                onClick={() => handleVoiceCallDTMF('2')}
                                className="py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-[9px] font-bold text-slate-800 active:scale-95 transition-all text-center cursor-pointer shadow-sm"
                              >
                                Press 2 - Reschedule
                              </button>
                              <button
                                onClick={() => handleVoiceCallDTMF('3')}
                                className="py-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-[9px] font-bold text-slate-800 active:scale-95 transition-all text-center cursor-pointer shadow-sm"
                              >
                                Press 3 - Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <Button
                        onClick={endVoiceCall}
                        className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-[10px] font-bold cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <XCircle className="h-4 w-4" />
                        Hang Up Simulation
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </section>

        {/* --- MY CLINICAL SPACE: MY HEALTH DASHBOARD --- */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 text-left">

          {/* AI Clinical Insights & Alerts (12 Columns) */}
          <div className="lg:col-span-12 space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-indigo-50/50 flex items-center justify-center shrink-0 border border-indigo-200">
                  <Sparkles className="h-4. w-4 text-indigo-500" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">AI Outpatient Health Insights</h4>
                  <p className="text-[10px] text-slate-500">Personalized pre-consult parameters</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-left shadow-sm">
                  <span className="text-[9px] uppercase text-emerald-600 font-extrabold tracking-wider block">
                    ✔ Clinical Reminders Active
                  </span>
                  <p className="text-[10px] text-slate-650 leading-relaxed">
                    Based on your upcoming cardiology consultation, the verification bot has scheduled WhatsApp dispatch for <strong>24 hours prior</strong>. Outbound AI Outbound retry dialing is active.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-left shadow-sm">
                  <span className="text-[9px] uppercase text-indigo-600 font-extrabold tracking-wider block flex items-center gap-1">
                    <Activity className="h-3.5 w-3.5 text-indigo-500" />
                    Recommended Outpatient Actions:
                  </span>
                  <ul className="space-y-1.5 text-[9px] text-slate-600">
                    <li className="flex items-start gap-1.5 leading-relaxed">
                      <span className="h-1 w-1 bg-indigo-500 rounded-full mt-1.5 shrink-0" />
                      Measure blood pressure logs twice daily.
                    </li>
                    <li className="flex items-start gap-1.5 leading-relaxed">
                      <span className="h-1 w-1 bg-indigo-500 rounded-full mt-1.5 shrink-0" />
                      Bring active medications, diagnostic slips, and previous cardiograms.
                    </li>
                    <li className="flex items-start gap-1.5 leading-relaxed">
                      <span className="h-1 w-1 bg-indigo-500 rounded-full mt-1.5 shrink-0" />
                      AI diagnostic suggests drinking at least 3L of fluids to baseline hematology parameters.
                    </li>
                  </ul>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-101 text-left space-y-1.5 shadow-sm">
                  <span className="text-[8px] font-black uppercase text-indigo-600 tracking-wider block">
                    Follow-up Alerts (AI Auto-trigger):
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-500 animate-ping shrink-0" />
                    <p className="text-[10px] text-slate-700 font-medium">
                      General checkup follow-up alert scheduled for June 10.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </section>


        {/* --- EMERGENCY CONTACTS --- */}
        <section className="text-left">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-500" />
                Emergency Contacts
              </h3>
              <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-rose-50 text-rose-600 border border-rose-200">SOS Ready</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { name: 'NexaCare Emergency Desk', role: '24/7 Hospital Helpline', phone: '1800-NEXA-911', type: 'emergency' },
                { name: 'Dr. Alexander Ross', role: 'Primary Cardiologist', phone: '+91 98765 43210', type: 'doctor' },
                { name: 'Priya Sharma (Family)', role: 'Emergency Guardian', phone: '+91 87654 32109', type: 'family' },
              ].map((c, i) => (
                <div key={i} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 text-base ${c.type === 'emergency' ? 'bg-rose-50 border border-rose-200' : c.type === 'doctor' ? 'bg-indigo-50 border border-indigo-200' : 'bg-emerald-50 border border-emerald-200'}`}>
                      {c.type === 'emergency' ? '🚨' : c.type === 'doctor' ? '👨‍⚕️' : '👨‍👩‍👧'}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">{c.name}</span>
                      <span className="text-[9px] text-slate-500 block">{c.role}</span>
                    </div>
                  </div>
                  <a href={`tel:${c.phone}`} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-bold transition-all shrink-0 shadow-sm">
                    <Phone className="h-3 w-3" />
                    Call
                  </a>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <p className="text-[9px] text-rose-700 font-semibold">AI SOS: In emergency, press the chatbot and type "EMERGENCY" for instant triage.</p>
            </div>
          </div>
        </section>


        {/* --- AI HEALTH TIPS --- */}
        <section className="text-left">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">AI Patient Health Tips</h3>
                  <p className="text-[9px] text-slate-500 font-medium">Symptom-aware daily recommendations</p>
                </div>
              </div>
              <span className="text-[9px] font-bold py-0.5 px-2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200">NLP-Powered</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { tip: 'Drink 8–10 glasses of water daily to support kidney function and maintain healthy blood pressure.', icon: '💧', label: 'Hydration', color: 'cyan' },
                { tip: 'Walk 30 min every morning to improve cardiovascular health and reduce systemic inflammation.', icon: '🚶', label: 'Activity', color: 'emerald' },
                { tip: 'Sleep 7–8 hours nightly. Poor sleep elevates cortisol, disrupts insulin and weakens immunity.', icon: '😴', label: 'Sleep', color: 'indigo' },
                { tip: 'Track chest pain, shortness of breath, or arm tingling — report immediately to your cardiologist.', icon: '🫀', label: 'Cardiac Alert', color: 'rose' },
                { tip: 'Avoid self-medicating. Always verify prescriptions through your NexaCare verified specialist.', icon: '💊', label: 'Medication Safety', color: 'amber' },
                { tip: 'Persistent fever above 101°F for 3+ days warrants immediate outpatient consultation and labs.', icon: '🤒', label: 'Fever Watch', color: 'orange' },
                { tip: 'Monitor blood pressure twice daily if you are on cardiac or hypertension medication.', icon: '🩺', label: 'BP Monitoring', color: 'blue' },
                { tip: 'Blurry vision or sudden eye pain can indicate systemic conditions — consult ophthalmology early.', icon: '👁️', label: 'Vision Health', color: 'violet' },
                { tip: 'Skin rashes that spread or itch intensely may signal allergic reactions — avoid scratching and consult dermatology.', icon: '🩹', label: 'Skin Alert', color: 'pink' },
              ].map((t, i) => {
                const colors: Record<string, { bg: string; border: string; badge: string; text: string }> = {
                  cyan:   { bg: 'bg-cyan-50',   border: 'border-cyan-100',   badge: 'bg-cyan-100 text-cyan-700',   text: 'text-cyan-600' },
                  emerald:{ bg: 'bg-emerald-50', border: 'border-emerald-100',badge: 'bg-emerald-100 text-emerald-700', text: 'text-emerald-600' },
                  indigo: { bg: 'bg-indigo-50',  border: 'border-indigo-100', badge: 'bg-indigo-100 text-indigo-700', text: 'text-indigo-600' },
                  rose:   { bg: 'bg-rose-50',    border: 'border-rose-100',   badge: 'bg-rose-100 text-rose-700',   text: 'text-rose-600' },
                  amber:  { bg: 'bg-amber-50',   border: 'border-amber-100',  badge: 'bg-amber-100 text-amber-700', text: 'text-amber-600' },
                  orange: { bg: 'bg-orange-50',  border: 'border-orange-100', badge: 'bg-orange-100 text-orange-700',text: 'text-orange-600' },
                  blue:   { bg: 'bg-blue-50',    border: 'border-blue-100',   badge: 'bg-blue-100 text-blue-700',   text: 'text-blue-600' },
                  violet: { bg: 'bg-violet-50',  border: 'border-violet-100', badge: 'bg-violet-100 text-violet-700',text: 'text-violet-600' },
                  pink:   { bg: 'bg-pink-50',    border: 'border-pink-100',   badge: 'bg-pink-100 text-pink-700',   text: 'text-pink-600' },
                };
                const c = colors[t.color];
                return (
                  <div key={i} className={`p-3.5 rounded-xl border ${c.bg} ${c.border} space-y-2 shadow-sm`}>
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{t.icon}</span>
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${c.badge}`}>{t.label}</span>
                    </div>
                    <p className="text-[10px] text-slate-700 leading-relaxed font-medium">{t.tip}</p>
                  </div>
                );
              })}
            </div>
            <p className="text-[9px] text-slate-400 font-mono pt-1">⚠ These tips are AI-generated guidance only. Always consult your assigned NexaCare specialist before making health decisions.</p>
          </div>
        </section>

        {/* --- RESCHEDULE TIMING MODAL --- */}
        <AnimatePresence>
          {reschedulingAppointment && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="w-full max-w-sm rounded-3xl border border-slate-202 bg-white p-6 shadow-2xl space-y-4 text-left"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Clock className="h-4. w-4 text-indigo-500" />
                    Reschedule Doctor Slot
                  </h4>
                  <button onClick={() => setReschedulingAppointment(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4. w-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">New Consultation Date</label>
                    <input
                      type="date"
                      value={newRescheduleDate}
                      onChange={(e) => setNewRescheduleDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Select Alternative Slot</label>
                    <select
                      value={newRescheduleSlot}
                      onChange={(e) => setNewRescheduleSlot(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                    >
                      <option value="09:00 AM">09:00 AM</option>
                      <option value="10:00 AM">10:00 AM</option>
                      <option value="11:30 AM">11:30 AM</option>
                      <option value="01:30 PM">01:30 PM</option>
                      <option value="03:00 PM">03:00 PM</option>
                      <option value="05:00 PM">05:00 PM</option>
                    </select>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      onClick={handleSaveReschedule}
                      className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer"
                    >
                      Save Reschedule
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setReschedulingAppointment(null)}
                      className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 text-[10px] cursor-pointer"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </main>

      {/* --- FLOATING CHAT WIDGET & PANEL --- */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end space-y-4">

        {/* Floating Chat Panel */}
        <AnimatePresence>
          {showChatbot && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 40 }}
              className="w-[330px] md:w-[360px] h-[480px] rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col justify-between overflow-hidden text-left"
            >
              {/* Chatbot Header */}
              <div className="bg-gradient-to-r from-indigo-900 to-indigo-950 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-indigo-500/15 flex items-center justify-center relative">
                    <Sparkles className="h-4. w-4 text-indigo-400" />
                    <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 border border-slate-905" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-white flex items-center gap-1">
                      NexaCare AI bot
                    </h4>
                    <span className="text-[8px] text-slate-300 block font-semibold">Active medical concierge</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Language Selector */}
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-[8px] font-bold text-slate-300">
                    <Languages className="h-3 w-3" />
                    {chatbotLanguage}
                  </div>

                  <button onClick={() => setShowChatbot(false)} className="text-slate-300 hover:text-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Chat logs */}
              <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/40 shadow-inner">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'} text-left`}>
                    <div className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed shadow-sm ${msg.sender === 'bot'
                      ? 'bg-white border border-slate-202 text-slate-805'
                      : 'bg-indigo-600 text-white font-medium'
                      }`}>
                      {msg.text}
                      <span className="text-[7px] text-slate-400 block text-right mt-1 font-mono">{msg.timestamp}</span>
                    </div>
                  </div>
                ))}

                {isChatbotTyping && (
                  <div className="flex justify-start">
                    <div className="p-3 bg-white border border-slate-200 rounded-2xl text-xs text-slate-405 flex items-center gap-1 shadow-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Quick Preset Queries */}
              <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 flex gap-2 overflow-x-auto whitespace-nowrap scrollbar-none">
                {chatSuggestedReplies.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleChatbotSend(reply)}
                    className="inline-block px-3 py-1 rounded-xl border border-slate-202 hover:border-indigo-400 bg-white text-[9px] font-semibold text-slate-600 hover:text-indigo-600 transition-all cursor-pointer shadow-sm"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Input text box */}
              <div className="p-3 border-t border-slate-100 bg-slate-50 flex gap-2">
                <input
                  type="text"
                  placeholder="Ask a medical query or slot timings..."
                  value={chatbotInput}
                  onChange={(e) => setChatbotInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleChatbotSend('');
                  }}
                  className="flex-1 bg-white border border-slate-202 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-505 shadow-sm"
                />

                <button
                  onClick={() => handleChatbotSend('')}
                  className="h-8 w-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Bubble Button */}
        <motion.button
          onClick={() => setShowChatbot(prev => !prev)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="h-14 w-14 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 p-0.5 flex items-center justify-center shadow-2xl shadow-indigo-500/20 relative cursor-pointer"
        >
          <div className="h-full w-full rounded-full bg-white flex items-center justify-center relative">
            {showChatbot ? (
              <X className="h-6 w-6 text-indigo-500" />
            ) : (
              <MessageSquare className="h-6 w-6 text-indigo-500" />
            )}

            {/* Pulsing online green point */}
            <span className="absolute top-1 right-1 h-3 w-3 rounded-full bg-emerald-500 border border-white" />
          </div>
        </motion.button>
      </div>

    </div>
  );
}
