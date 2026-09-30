import { useEffect, useState } from 'react';
import {
  PhoneIncoming,
  Volume2,
  Play,
  Sliders,
  ShieldAlert,
  CheckCircle2,
  Code,
  User,
  Activity,
  Send,
  RefreshCw,
  Lock,
  MessageSquare
} from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';


import { Pagination } from '@/components/ui/Pagination';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';

import {
  incomingCallKpis as initialKpis,
  liveIncomingCalls as initialLiveCalls,
  incomingCallHistory as initialHistory,
  incomingCallAnalytics,
  postIncomingCall,
  postLanguageSelection,
  postServiceMenu,
  postVoiceTurn,
  fetchGroqCompletion,
  sendTwilioSms,
  fetchAppointmentsHistory,
  fetchDoctorsList,
  createRealAppointment
} from '@/data/aiIncomingCall';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIIncomingCallPage() {
  const [liveCalls, setLiveCalls] = useState(initialLiveCalls);
  const [history, setHistory] = useState<any[]>(initialHistory);
  const [kpis, setKpis] = useState(initialKpis);
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(15).fill(8));
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [expandedCallId, setExpandedCallId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Text-To-Speech (TTS) engine for live incoming call audio simulation
  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/<[^>]*>/g, '').trim();
      if (!cleanText) return;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const isDe = /[\u0900-\u097F]/.test(cleanText);
      const voices = window.speechSynthesis.getVoices();

      if (isDe) {
        const localVoice = voices.find(v => v.lang.startsWith('mr') || v.lang.startsWith('hi'));
        if (localVoice) {
          utterance.voice = localVoice;
          utterance.lang = localVoice.lang;
        } else {
          utterance.lang = 'hi-IN';
        }
      } else {
        const englishVoice = voices.find(v => v.lang.startsWith('en'));
        if (englishVoice) {
          utterance.voice = englishVoice;
          utterance.lang = englishVoice.lang;
        } else {
          utterance.lang = 'en-US';
        }
      }

      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Agent Config State
  const [selectedVoice, setSelectedVoice] = useState('Dr. Amelia (Empathetic)');
  const [autoRouteUrgent, setAutoRouteUrgent] = useState(true);
  const [greetingText, setGreetingText] = useState("Hello, thank you for calling NexaCare AI Center. How can I assist you today?");
  const [activeTab, setActiveTab] = useState<'monitor' | 'tester'>('monitor');
  const [isPlayingTest, setIsPlayingTest] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Credentials State (Stored in LocalStorage)
  const [groqApiKey, setGroqApiKey] = useState(() => localStorage.getItem('GROQ_API_KEY') || '');
  const [twilioSid, setTwilioSid] = useState(() => localStorage.getItem('TWILIO_ACCOUNT_SID') || 'AC97d83306dc7524114073e94684e72e80');
  const [twilioToken, setTwilioToken] = useState(() => localStorage.getItem('TWILIO_AUTH_TOKEN') || '');
  const [twilioFrom, setTwilioFrom] = useState(() => localStorage.getItem('TWILIO_FROM_NUMBER') || '+15017122661');

  // Interactive Tester Flow State
  const [testerPhone, setTesterPhone] = useState('+917350334029');
  const [testerTo, setTesterTo] = useState('+91XXXXXXXXXX');
  const [testerCallSid, setTesterCallSid] = useState('CA28d95bfa7164a6a11b602bf6f163938d');

  const [ivrStep, setIvrStep] = useState<
    'idle' | 'incoming' | 'lang_select' | 'menu_select' | 'name_input' | 'symptom_input' | 'slot_confirm' | 'completed'
  >('idle');
  const [ivrLog, setIvrLog] = useState<{ sender: 'Agent' | 'User' | 'System'; text: string; time: string }[]>([]);
  const [rawXml, setRawXml] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [apiLoading, setApiLoading] = useState(false);

  // Extracted data from Groq/Flow
  const [extractedName, setExtractedName] = useState('');
  const [extractedSpecialty, setExtractedSpecialty] = useState('');
  const [symptomsInput, setSymptomsInput] = useState('डोकेदुखी पोटदुखी');
  const [nameInput, setNameInput] = useState('अभिजीत गुज्जर');

  // Load Real Appointment History on mount
  const loadHistoryFromApi = async () => {
    setLoadingHistory(true);
    const dbHistory = await fetchAppointmentsHistory();
    setHistory(dbHistory);

    // Calculate dynamic stats
    const totalCalls = dbHistory.length;

    // Calls Today: count calls with date matching the current local date
    const todayStr = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    const callsTodayCount = dbHistory.filter((item: any) => item.date === todayStr).length;

    // AI Resolution
    const resolvedByAi = dbHistory.filter((item: any) => item.disposition === 'Resolved by AI').length;
    const aiResolutionRate = totalCalls > 0 ? Math.round((resolvedByAi / totalCalls) * 100) : 85;

    // Escalation Rate
    const escalated = dbHistory.filter((item: any) => item.disposition.startsWith('Transferred')).length;
    const escalationRate = totalCalls > 0 ? Math.round((escalated / totalCalls) * 100) : 10;

    // Average Talk Time based on dialog turns
    let totalSeconds = 0;
    dbHistory.forEach((item: any) => {
      const turns = item.conversation?.length || 6;
      totalSeconds += turns * 12;
    });
    const avgSeconds = totalCalls > 0 ? Math.round(totalSeconds / totalCalls) : 75;
    const avgMinutes = Math.floor(avgSeconds / 60);
    const avgSecRem = avgSeconds % 60;
    const avgTalkTimeStr = `${avgMinutes}m ${avgSecRem}s`;

    // Update KPI card to reflect AI voice appointment logs
    setKpis(prev => prev.map(kpi => {
      if (kpi.title === 'Calls Today') {
        return { ...kpi, value: String(callsTodayCount), trend: 'AI voice bookings today' };
      }
      if (kpi.title === 'AI Resolution') {
        return { ...kpi, value: `${aiResolutionRate}%` };
      }
      if (kpi.title === 'Escalation Rate') {
        return { ...kpi, value: `${escalationRate}%` };
      }
      if (kpi.title === 'Avg Talk Time') {
        return { ...kpi, value: avgTalkTimeStr, trend: `Based on ${totalCalls} AI voice bookings` };
      }
      if (kpi.title === 'Active Lines') {
        return { ...kpi, value: String(liveCalls.length) };
      }
      return kpi;
    }));
    setLoadingHistory(false);
  };

  useEffect(() => {
    loadHistoryFromApi();
  }, []);

  // Synchronize Active Lines KPI with liveCalls state changes
  useEffect(() => {
    setKpis(prev => prev.map(kpi => {
      if (kpi.title === 'Active Lines') {
        return { ...kpi, value: String(liveCalls.length) };
      }
      return kpi;
    }));
  }, [liveCalls]);

  // Waveform simulator
  useEffect(() => {
    const timer = setInterval(() => {
      setWaveformBars((prev) => prev.map(() => Math.floor(Math.random() * 45) + 5));
    }, 100);
    return () => clearInterval(timer);
  }, []);

  // Save Credentials helper
  const saveCredentials = () => {
    localStorage.setItem('GROQ_API_KEY', groqApiKey);
    localStorage.setItem('TWILIO_ACCOUNT_SID', twilioSid);
    localStorage.setItem('TWILIO_AUTH_TOKEN', twilioToken);
    localStorage.setItem('TWILIO_FROM_NUMBER', twilioFrom);
    setFeedbackMsg('API credentials updated successfully.');
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  // 1. Trigger incoming call
  const triggerIncomingCall = async () => {
    setApiLoading(true);
    setIvrLog([]);
    setRawXml('');
    setRawJson('');
    setIvrStep('incoming');

    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'System', text: `📞 Incoming call received from ${testerPhone}`, time: timeNow }]);

    const res = await postIncomingCall(testerCallSid, testerPhone, testerTo);
    setRawXml(res.response);

    const voiceSpeech = parseXmlSay(res.response) || "Select language. Press 1 for English, 2 for Hindi, 3 for Marathi.";
    setIvrLog(prev => [...prev, { sender: 'Agent', text: voiceSpeech, time: timeNow }]);

    // Add call to active live calls
    setLiveCalls([{
      id: 'INC-01',
      patientName: 'Incoming Caller...',
      phone: testerPhone,
      category: 'Triage Routing',
      status: 'AI Conversing',
      sentiment: 'Neutral',
      duration: '0:05',
      speechText: voiceSpeech
    }]);

    speakText(voiceSpeech);
    setApiLoading(false);
  };

  // 2. Select Language
  const selectLanguage = async (digit: string, langLabel: string) => {
    setApiLoading(true);
    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'User', text: `Pressed ${digit} (${langLabel})`, time: timeNow }]);

    const res = await postLanguageSelection(testerCallSid, digit);
    setRawXml(res.response);

    const voiceSpeech = parseXmlSay(res.response) || "Welcome. Please choose a service. For appointments, press 1.";
    setIvrLog(prev => [...prev, { sender: 'Agent', text: voiceSpeech, time: timeNow }]);

    setLiveCalls(prev => prev.map(c => ({
      ...c,
      duration: '0:25',
      speechText: voiceSpeech
    })));

    speakText(voiceSpeech);
    setIvrStep('lang_select');
    setApiLoading(false);
  };

  // 3. Select Service Menu
  const selectMenuOption = async (digit: string, menuLabel: string) => {
    setApiLoading(true);
    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'User', text: `Pressed ${digit} (${menuLabel})`, time: timeNow }]);

    const res = await postServiceMenu(testerCallSid, digit);
    setRawXml(res.response);

    const voiceSpeech = parseXmlSay(res.response) || "Please tell me your name.";
    setIvrLog(prev => [...prev, { sender: 'Agent', text: voiceSpeech, time: timeNow }]);

    setLiveCalls(prev => prev.map(c => ({
      ...c,
      category: menuLabel,
      duration: '0:45',
      speechText: voiceSpeech
    })));

    speakText(voiceSpeech);
    setIvrStep('menu_select');
    setApiLoading(false);
  };

  // 4. Submit Name to Conversation API and Groq
  const submitPatientName = async () => {
    if (!nameInput.trim()) return;
    setApiLoading(true);
    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'User', text: `Speech (Name): "${nameInput}"`, time: timeNow }]);

    // API Turn call
    const turnRes = await postVoiceTurn(testerCallSid, { SpeechResult: nameInput, Confidence: '0.86' });
    setRawXml(turnRes.response);

    // Call Groq LLM for Name Extraction
    const groqPayload = [
      { role: 'system', content: 'Extract patient name from transcript. Respond ONLY in valid JSON. Example: {"found":true,"name":"अभिजीत गुज्जर","confidence":"high"}' },
      { role: 'user', content: nameInput }
    ];

    const groqRes = await fetchGroqCompletion(groqPayload, groqApiKey);
    let patientName = nameInput;
    if (groqRes.success && groqRes.data) {
      setRawJson(JSON.stringify(groqRes.data, null, 2));
      try {
        const choiceContent = JSON.parse(groqRes.data.choices[0].message.content);
        if (choiceContent.name) {
          patientName = choiceContent.name;
          setExtractedName(choiceContent.name);
          setIvrLog(prev => [...prev, { sender: 'System', text: `✨ Groq LLM Extracted Name: "${choiceContent.name}" (Confidence: ${choiceContent.confidence})`, time: timeNow }]);
        }
      } catch (e) {
        setExtractedName(nameInput);
      }
    }

    setLiveCalls(prev => prev.map(c => ({
      ...c,
      patientName: patientName,
      duration: '1:10',
      speechText: "Please describe your symptoms briefly."
    })));

    setIvrLog(prev => [...prev, { sender: 'Agent', text: "Please describe your symptoms briefly.", time: timeNow }]);
    speakText("Please describe your symptoms briefly.");
    setIvrStep('name_input');
    setApiLoading(false);
  };

  // 5. Submit Symptoms to Conversation API and Groq
  const submitSymptoms = async () => {
    if (!symptomsInput.trim()) return;
    setApiLoading(true);
    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'User', text: `Speech (Symptoms): "${symptomsInput}"`, time: timeNow }]);

    // API Turn call
    const turnRes = await postVoiceTurn(testerCallSid, { SpeechResult: symptomsInput, Confidence: '0.89' });
    setRawXml(turnRes.response);

    // Call Groq LLM for Specialty Detection
    const groqPayload = [
      { role: 'system', content: 'Identify doctor specialty from symptoms. Respond ONLY in JSON: {"specialty":"Gastroenterology","confidence":"medium","reason":"Patient reports stomach pain"}' },
      { role: 'user', content: symptomsInput }
    ];

    const groqRes = await fetchGroqCompletion(groqPayload, groqApiKey);
    let spec = 'General Medicine';
    if (groqRes.success && groqRes.data) {
      setRawJson(JSON.stringify(groqRes.data, null, 2));
      try {
        const choiceContent = JSON.parse(groqRes.data.choices[0].message.content);
        if (choiceContent.specialty) {
          spec = choiceContent.specialty;
          setExtractedSpecialty(choiceContent.specialty);
          setIvrLog(prev => [...prev, { sender: 'System', text: `✨ Groq LLM Detected Specialty: "${choiceContent.specialty}" (${choiceContent.reason})`, time: timeNow }]);
        }
      } catch (e) {
        setExtractedSpecialty("General Medicine");
      }
    }

    const nextSay = "We have slot 1 available at 09:30 AM tomorrow. Press 1 to confirm or 2 to search other slot.";
    setLiveCalls(prev => prev.map(c => ({
      ...c,
      status: 'Analyzing Query',
      sentiment: 'Calm',
      duration: '1:45',
      speechText: nextSay
    })));

    setIvrLog(prev => [...prev, { sender: 'Agent', text: nextSay, time: timeNow }]);
    speakText(nextSay);
    setIvrStep('symptom_input');
    setApiLoading(false);
  };

  // 6. Confirm slot, save to system database via real API, and send Twilio SMS
  const confirmAppointmentSlot = async (digit: string) => {
    setApiLoading(true);
    const timeNow = new Date().toLocaleTimeString();
    setIvrLog(prev => [...prev, { sender: 'User', text: `Pressed ${digit} (Confirm Slot)`, time: timeNow }]);

    const turnRes = await postVoiceTurn(testerCallSid, { Digits: digit });
    setRawXml(turnRes.response);

    const agentFarewell = "Your appointment has been booked successfully. Goodbye.";
    setIvrLog(prev => [...prev, { sender: 'Agent', text: agentFarewell, time: timeNow }]);
    speakText(agentFarewell);

    // Trigger REAL Database Appointment Booking
    setIvrLog(prev => [...prev, { sender: 'System', text: `✍️ Creating real appointment in NexaCare Database for ${extractedName}...`, time: timeNow }]);

    const dbRes = await createRealAppointment({
      patientName: extractedName || 'Walk-in Patient',
      phone: testerPhone,
      specialization: extractedSpecialty || 'General Medicine',
      appointmentDate: '2026-06-23',
      appointmentTime: '09:30'
    });

    if (dbRes.success) {
      setIvrLog(prev => [...prev, { sender: 'System', text: `🎉 Database entry created! ${dbRes.message}`, time: timeNow }]);
    } else {
      setIvrLog(prev => [...prev, { sender: 'System', text: `⚠️ Database write failed (using fallback session): ${dbRes.error}`, time: timeNow }]);
    }

    // Trigger Twilio SMS API
    const aptNo = `APT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const smsBody = `Your appointment with Dr. Sumit Singh is confirmed for 23-Jun-2026 at 09:30 AM. Appointment No: ${aptNo}`;

    setIvrLog(prev => [...prev, { sender: 'System', text: `✉️ Sending SMS to ${testerPhone}...`, time: timeNow }]);

    const twilioRes = await sendTwilioSms({
      toNumber: testerPhone,
      body: smsBody,
      accountSid: twilioSid,
      authToken: twilioToken,
      fromNumber: twilioFrom
    });

    if (twilioRes.success && twilioRes.data) {
      setRawJson(JSON.stringify(twilioRes.data, null, 2));
      setIvrLog(prev => [...prev, { sender: 'System', text: `✅ SMS Sent via Twilio API. SID: ${twilioRes.data.sid} (Status: ${twilioRes.data.status})`, time: timeNow }]);
    }

    // Remove from active live list
    setLiveCalls([]);

    // Reload history list from the actual database
    await loadHistoryFromApi();

    setIvrStep('completed');
    setApiLoading(false);
  };

  const parseXmlSay = (xml: string): string => {
    const sayMatch = xml.match(/<Say[^>]*>([\s\S]*?)<\/Say>/i);
    return sayMatch ? sayMatch[1].trim() : '';
  };

  const handleEscalate = (id: string, name: string) => {
    setLiveCalls([]);
    setFeedbackMsg(`Call for ${name} escalated to live receptionist.`);
    setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg('AI Agent configuration updated successfully.');
    setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleTestGreeting = () => {
    setIsPlayingTest(true);
    speakText(greetingText);
    setTimeout(() => {
      setIsPlayingTest(false);
    }, 4000);
  };

  const filteredHistory = history.filter((item) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      String(item.patientName || '').toLowerCase().includes(q) ||
      String(item.phone || '').toLowerCase().includes(q) ||
      String(item.appointmentNumber || '').toLowerCase().includes(q) ||
      String(item.aiSummary || '').toLowerCase().includes(q) ||
      String(item.category || '').toLowerCase().includes(q) ||
      String(item.symptoms || '').toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const PAGE_SIZE = 20;
  const totalPages = Math.ceil(filteredHistory.length / PAGE_SIZE) || 1;
  const paginatedHistory = filteredHistory.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const categories = ['All', 'AI Voice Booking', 'Manual Escalation'];

  return (
    <AIModulePageShell
      title="AI Receptionist Router"
      subtitle="Automated call router, incoming medical triage, and AI voice dispatcher"
      icon={PhoneIncoming}
      lastUpdated={new Date().toLocaleTimeString()}
      statusLabel="Agent Online"
      onRefresh={loadHistoryFromApi}
      isRefreshing={loadingHistory}
      kpis={kpis}
      main={
        <>
          {feedbackMsg && (
            <div className="p-3 mb-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 animate-fadeIn animate-duration-300">
              <CheckCircle2 size={16} />
              {feedbackMsg}
            </div>
          )}

          {/* Live Calls Container */}
          {liveCalls.length > 0 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">
                  Live Incoming Calls ({liveCalls.length})
                </h3>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Listening Live
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 text-left">
                {liveCalls.map((call: any) => (
                  <div
                    key={call.id}
                    className="p-5 rounded-2xl border border-neutral-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-2 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-neutral-900">{call.patientName}</span>
                          <span className="text-xs text-neutral-400 font-mono">({call.phone})</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                            {call.category}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${call.sentiment === 'Anxious'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : call.sentiment === 'Calm'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-neutral-50 text-neutral-700 border border-neutral-200'
                              }`}
                          >
                            Sentiment: {call.sentiment}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                          {call.duration}
                        </span>
                        <span className="animate-ping h-2 w-2 rounded-full bg-indigo-500" />
                      </div>
                    </div>

                    {/* Real-time speech and waveform */}
                    <div className="bg-neutral-50 border border-neutral-100 rounded-xl p-3.5 mb-4">
                      <p className="text-xs text-neutral-400 font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Volume2 size={12} className="text-indigo-600 animate-pulse" />
                        Live Transcription
                      </p>
                      <blockquote className="text-xs italic text-neutral-700 font-medium">
                        "{call.speechText}"
                      </blockquote>

                      {call.status === 'AI Conversing' && (
                        <div className="flex items-end gap-0.5 h-6 mt-3">
                          {waveformBars.map((h, i) => (
                            <div
                              key={i}
                              className="w-1 bg-indigo-500 rounded-full transition-all duration-75"
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">
                        Status: <span className="text-indigo-600 font-extrabold">{call.status}</span>
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEscalate(call.id, call.patientName)}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 transition-colors border border-rose-200"
                        >
                          <ShieldAlert size={12} />
                          Force Route to Staff
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Call History / Logs Table */}
          <div className="space-y-4">

            {/* Section Title */}
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">
                AI Voice Appointments
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Appointments booked via AI Voice Agent only
              </p>
            </div>

            {/* Current Appointment Call Log Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">AI Voice Bookings</span>
                <span className="text-2xl font-black text-indigo-700">{filteredHistory.length}</span>
                <span className="text-[10px] text-indigo-400">Filtered list</span>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500">AI Resolved</span>
                <span className="text-2xl font-black text-emerald-700">
                  {filteredHistory.filter((h: any) => h.disposition === 'Resolved by AI').length}
                </span>
                <span className="text-[10px] text-emerald-400">Done by AI</span>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500">Today</span>
                <span className="text-2xl font-black text-amber-700">
                  {filteredHistory.filter((h: any) => h.date === new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })).length}
                </span>
                <span className="text-[10px] text-amber-400">{new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short' })}</span>
              </div>
              <div className="rounded-xl border border-rose-100 bg-rose-50 p-4 flex flex-col gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500">Transferred</span>
                <span className="text-2xl font-black text-rose-700">
                  {filteredHistory.filter((h: any) => h.disposition?.startsWith('Transferred')).length}
                </span>
                <span className="text-[10px] text-rose-400">Sent to Reception</span>
              </div>
            </div>

            {/* Table Card */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="overflow-x-auto">
                {loadingHistory ? (
                  <div className="py-12 text-center text-xs text-neutral-500 flex items-center justify-center gap-2">
                    <RefreshCw className="animate-spin text-indigo-600" size={16} />
                    Loading AI voice appointments (`booking_source=ai_voice`)...
                  </div>
                ) : (
                  <table className="w-full min-w-[720px] table-auto text-xs text-left">
                    <thead>
                      <tr className="uppercase text-neutral-400 font-extrabold tracking-wider border-b border-neutral-100 pb-2">
                        <th className="pb-3 pr-2 text-center w-12">Sr No.</th>
                        <th className="pb-3 pr-2">Appointment</th>
                        <th className="pb-3 pr-2">Patient Name</th>
                        <th className="pb-3 pr-2">Doctor Name</th>
                        <th className="pb-3 pr-2">Symptoms</th>
                        <th className="pb-3 pr-2">Date & Time</th>
                        <th className="pb-3 pr-2">Status</th>
                        <th className="pb-3 pr-2 text-center">Conversation</th>
                        <th className="pb-3 pr-2">Disposition</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedHistory.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-neutral-400">
                            No AI voice appointments found. Book via AI Voice Agent to see records here.
                          </td>
                        </tr>
                      ) : (
                        paginatedHistory.flatMap((item, index) => {
                          const isExpanded = expandedCallId === item.id;
                          const srNo = (currentPage - 1) * PAGE_SIZE + index + 1;
                          const statusLabel = String(item.appointmentStatus || 'scheduled')
                            .replace(/_/g, ' ')
                            .replace(/\b\w/g, (c: string) => c.toUpperCase());
                          return [
                            <tr key={item.id} className="border-b border-neutral-50 hover:bg-neutral-50/50">
                              <td className="py-3.5 pr-2 text-center font-bold text-neutral-500">
                                {srNo}
                              </td>
                              <td className="py-3.5 pr-2">
                                <div className="font-bold text-indigo-700 font-mono text-[11px]">
                                  {item.appointmentNumber || '—'}
                                </div>
                                <div className="text-[10px] text-neutral-400 font-normal">
                                  {item.tokenNumber != null ? `Token #${item.tokenNumber}` : 'ai_voice'}
                                </div>
                              </td>
                              <td className="py-3.5 pr-2 font-bold text-neutral-900">
                                <div>{item.patientName}</div>
                                <div className="text-[10px] text-neutral-400 font-normal font-mono">{item.phone}</div>
                              </td>
                              <td className="py-3.5 pr-2 text-neutral-900 font-medium">
                                <div className="font-bold">{item.doctorName}</div>
                                <div className="text-[10px] text-neutral-400 font-normal">{item.specialty}</div>
                              </td>
                              <td className="py-3.5 pr-2 text-neutral-700 font-medium">
                                <div className="max-w-[180px] truncate" title={item.symptoms}>
                                  {item.symptoms || 'General Checkup'}
                                </div>
                              </td>
                              <td className="py-3.5 pr-2 text-neutral-500 font-medium whitespace-nowrap">
                                <div className="font-bold text-neutral-700">{item.date}</div>
                                <div className="text-[10px] text-neutral-400 font-normal">{item.day} at {item.time}</div>
                              </td>
                              <td className="py-3.5 pr-2 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="py-3.5 pr-2 text-center">
                                <button
                                  onClick={() => setExpandedCallId(isExpanded ? null : item.id)}
                                  className={`px-3 py-1 text-[10px] font-extrabold rounded-lg border transition-all ${isExpanded
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-250 hover:bg-indigo-100'
                                    }`}
                                >
                                  {isExpanded ? 'Hide Chat' : 'Show Conversation'}
                                </button>
                              </td>
                              <td className="py-3.5 pr-2 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.disposition === 'Resolved by AI'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : item.disposition?.startsWith('Transferred')
                                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                    }`}
                                >
                                  {item.disposition}
                                </span>
                              </td>
                            </tr>,
                            isExpanded && (
                              <tr key={`${item.id}-exp`} className="bg-neutral-50/50 border-b border-neutral-100">
                                <td colSpan={9} className="p-4">
                                  <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3 shadow-inner text-left max-w-2xl mx-auto">
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400 mb-2 flex items-center gap-1.5">
                                      <Volume2 size={12} className="text-indigo-600" />
                                      Call Transcript & Conversation Logs
                                    </p>
                                    {item.notes ? (
                                      <p className="text-[11px] text-neutral-500 border border-neutral-100 rounded-lg bg-neutral-50 p-2 mb-2">
                                        <span className="font-bold text-neutral-600">Notes: </span>
                                        {item.notes}
                                      </p>
                                    ) : null}
                                    <div className="space-y-3 max-h-60 overflow-y-auto no-scrollbar pr-1">
                                      {item.conversation?.map((msg: any, idx: number) => (
                                        <div
                                          key={idx}
                                          className={`flex flex-col ${msg.sender === 'User' ? 'items-end' : 'items-start'
                                            }`}
                                        >
                                          <span className="text-[9px] font-bold text-neutral-400 mb-0.5">{msg.sender} • {msg.time}</span>
                                          <div
                                            className={`p-2.5 rounded-2xl max-w-[85%] text-xs ${msg.sender === 'User'
                                              ? 'bg-indigo-600 text-white rounded-tr-none'
                                              : 'bg-neutral-100 text-neutral-800 border border-neutral-200 rounded-tl-none shadow-sm'
                                              }`}
                                          >
                                            {msg.text}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )
                          ] as any;
                        })
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {!loadingHistory && filteredHistory.length > 0 && (
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredHistory.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={(nextPage) => {
                    setExpandedCallId(null);
                    setCurrentPage(nextPage);
                  }}
                  className="mt-4 pt-4 border-t border-neutral-100"
                />
              )}
            </div>
          </div>
        </>
      }
    />
  );
}
