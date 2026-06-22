import { useEffect, useState } from 'react';
import {
  PhoneIncoming,
  Volume2,
  AlertCircle,
  Play,
  Search,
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
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';

import {
  incomingCallKpis as initialKpis,
  liveIncomingCalls as initialLiveCalls,
  incomingCallHistory as initialHistory,
  incomingCallAnalytics,
  incomingCallRecommendations,
  incomingCallNotifications,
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

export function AIIncomingCallPage() {
  const [liveCalls, setLiveCalls] = useState(initialLiveCalls);
  const [history, setHistory] = useState<any[]>(initialHistory);
  const [kpis, setKpis] = useState(initialKpis);
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(15).fill(8));
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [expandedCallId, setExpandedCallId] = useState<string | null>(null);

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
  const [activeTab, setActiveTab] = useState<'monitor' | 'tester' | 'config'>('monitor');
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

    // Update KPI card to reflect active appointment logs
    setKpis(prev => prev.map(kpi => {
      if (kpi.title === 'Calls Today') {
        return { ...kpi, value: String(callsTodayCount), trend: 'Loaded from Database' };
      }
      if (kpi.title === 'AI Resolution') {
        return { ...kpi, value: `${aiResolutionRate}%` };
      }
      if (kpi.title === 'Escalation Rate') {
        return { ...kpi, value: `${escalationRate}%` };
      }
      if (kpi.title === 'Avg Talk Time') {
        return { ...kpi, value: avgTalkTimeStr, trend: `Based on ${totalCalls} calls` };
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

  // Filter history logs
  const filteredHistory = history.filter((item) => {
    const matchesSearch =
      item.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.aiSummary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = ['All', 'Appointment Booking', 'Manual Escalation'];

  return (
    <AIModulePageShell
      title="AI Receptionist Router"
      subtitle="Automated call router, incoming medical triage, and AI voice dispatcher"
      icon={PhoneIncoming}
      lastUpdated={new Date().toLocaleTimeString()}
      statusLabel="Agent Online"
      kpis={kpis}
      mainColSpan="lg:col-span-8"
      sidebarColSpan="lg:col-span-4"
      main={
        <>
          <div className="flex border-b border-slate-200 mb-6 bg-slate-50 p-1.5 rounded-xl">
            <button
              onClick={() => setActiveTab('monitor')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
                activeTab === 'monitor'
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Real-time Live Monitor
            </button>
            <button
              onClick={() => setActiveTab('tester')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
                activeTab === 'tester'
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Interactive IVR & API Tester
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${
                activeTab === 'config'
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              AI Agent Voice & Prompts
            </button>
          </div>

          {feedbackMsg && (
            <div className="p-3 mb-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 animate-fadeIn animate-duration-300">
              <CheckCircle2 size={16} />
              {feedbackMsg}
            </div>
          )}

          {activeTab === 'monitor' && (
            <>
              {/* Live Calls Container */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                    Live Incoming Calls ({liveCalls.length})
                  </h3>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Listening Live
                  </div>
                </div>

                {liveCalls.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50">
                    <p className="text-slate-400 text-xs">No active incoming calls at the moment. Use the "Interactive IVR & API Tester" tab to simulate a live call.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 text-left">
                    {liveCalls.map((call: any) => (
                      <div
                        key={call.id}
                        className="p-5 rounded-2xl border border-slate-200 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                      >
                        <div className="flex flex-col sm:flex-row justify-between items-start gap-2 mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-900">{call.patientName}</span>
                              <span className="text-xs text-slate-400 font-mono">({call.phone})</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {call.category}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                  call.sentiment === 'Anxious'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : call.sentiment === 'Calm'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-50 text-slate-700 border border-slate-200'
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
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 mb-4">
                          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <Volume2 size={12} className="text-indigo-600 animate-pulse" />
                            Live Transcription
                          </p>
                          <blockquote className="text-xs italic text-slate-700 font-medium">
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
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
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
                )}
              </div>

              {/* Disposition Breakdown Chart */}
              <div className="grid grid-cols-1 gap-6">
                <ChartCardShell
                  title="Disposition & Escalation Breakdown"
                  subtitle="How incoming calls are resolved by the AI routing engine"
                  variant="light"
                  isEmpty={incomingCallAnalytics.length === 0}
                >
                  <div className="h-64">
                    <PieAnalyticsChart data={incomingCallAnalytics} variant="light" donut={true} showLegend={true} />
                  </div>
                </ChartCardShell>
              </div>

              {/* Call History / Logs Table */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                      Incoming Call Logs
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">Audit history of recent AI voice reception logs from database</p>
                  </div>

                  {/* Filters */}
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search className="absolute left-2.5 top-2.5 h-4.5 w-4.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search logs..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-full sm:w-48 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="border border-slate-200 rounded-lg p-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  {loadingHistory ? (
                    <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                      <RefreshCw className="animate-spin text-indigo-600" size={16} />
                      Loading live appointment logs from database...
                    </div>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="uppercase text-slate-400 font-extrabold tracking-wider border-b border-slate-100 pb-2">
                          <th className="pb-3 pr-2">Patient</th>
                          <th className="pb-3 pr-2">Doctor</th>
                          <th className="pb-3 pr-2">Date / Day</th>
                          <th className="pb-3 pr-2 text-center">Conversation</th>
                          <th className="pb-3 pr-2">Sentiment</th>
                          <th className="pb-3 pr-2">Disposition</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredHistory.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              No logs found matching filters. Book an appointment in the Tester tab to add new records.
                            </td>
                          </tr>
                        ) : (
                          filteredHistory.flatMap((item) => {
                            const isExpanded = expandedCallId === item.id;
                            return [
                              <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="py-3.5 pr-2 font-bold text-slate-900">
                                  <div>{item.patientName}</div>
                                  <div className="text-[10px] text-slate-400 font-normal font-mono">{item.phone}</div>
                                </td>
                                <td className="py-3.5 pr-2 text-slate-900 font-medium">
                                  <div className="font-bold">{item.doctorName}</div>
                                  <div className="text-[10px] text-slate-400 font-normal">{item.specialty}</div>
                                </td>
                                <td className="py-3.5 pr-2 text-slate-500 font-medium whitespace-nowrap">
                                  <div className="font-bold text-slate-700">{item.date}</div>
                                  <div className="text-[10px] text-slate-400 font-normal">{item.day} at {item.time}</div>
                                </td>
                                <td className="py-3.5 pr-2 text-center">
                                  <button
                                    onClick={() => setExpandedCallId(isExpanded ? null : item.id)}
                                    className={`px-3 py-1 text-[10px] font-extrabold rounded-lg border transition-all ${
                                      isExpanded
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-indigo-50 text-indigo-700 border-indigo-250 hover:bg-indigo-100'
                                    }`}
                                  >
                                    {isExpanded ? 'Hide Chat' : 'Show Conversation'}
                                  </button>
                                </td>
                                <td className="py-3.5 pr-2">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      item.sentiment === 'Anxious'
                                        ? 'bg-rose-50 text-rose-700'
                                        : item.sentiment === 'Frustrated'
                                        ? 'bg-amber-50 text-amber-700'
                                        : 'bg-emerald-50 text-emerald-700'
                                    }`}
                                  >
                                    {item.sentiment}
                                  </span>
                                </td>
                                <td className="py-3.5 pr-2 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      item.disposition === 'Resolved by AI'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : item.disposition.startsWith('Transferred')
                                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                                    }`}
                                  >
                                    {item.disposition}
                                  </span>
                                </td>
                              </tr>,
                              isExpanded && (
                                <tr key={`${item.id}-exp`} className="bg-slate-50/50 border-b border-slate-100">
                                  <td colSpan={6} className="p-4">
                                    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-inner text-left max-w-2xl mx-auto">
                                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                                        <Volume2 size={12} className="text-indigo-600" />
                                        Call Transcript & Conversation Logs
                                      </p>
                                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                                        {item.conversation?.map((msg: any, idx: number) => (
                                          <div
                                            key={idx}
                                            className={`flex flex-col ${
                                              msg.sender === 'User' ? 'items-end' : 'items-start'
                                            }`}
                                          >
                                            <span className="text-[9px] font-bold text-slate-400 mb-0.5">{msg.sender} • {msg.time}</span>
                                            <div
                                              className={`p-2.5 rounded-2xl max-w-[85%] text-xs ${
                                                msg.sender === 'User'
                                                  ? 'bg-indigo-600 text-white rounded-tr-none'
                                                  : 'bg-slate-100 text-slate-800 border border-slate-200 rounded-tl-none shadow-sm'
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
              </div>
            </>
          )}

          {activeTab === 'tester' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
              {/* Left Column: API Webhook Step flow */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b pb-3">
                    <div>
                      <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                        IVR Voice Session Simulator
                      </h4>
                      <p className="text-[11px] text-slate-500">Step-by-step validation of internal and external APIs</p>
                    </div>
                    {ivrStep !== 'idle' && (
                      <button
                        onClick={() => {
                          setIvrStep('idle');
                          setIvrLog([]);
                          setRawXml('');
                          setRawJson('');
                          setExtractedName('');
                          setExtractedSpecialty('');
                          setLiveCalls([]);
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1"
                      >
                        Reset Call Flow
                      </button>
                    )}
                  </div>

                  {ivrStep === 'idle' ? (
                    <div className="space-y-4 pt-2">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Caller Number (From)</label>
                          <input
                            type="text"
                            value={testerPhone}
                            onChange={e => setTesterPhone(e.target.value)}
                            className="w-full border border-slate-200 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Receiver (To)</label>
                          <input
                            type="text"
                            value={testerTo}
                            onChange={e => setTesterTo(e.target.value)}
                            className="w-full border border-slate-200 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">CallSid (Twilio)</label>
                          <input
                            type="text"
                            value={testerCallSid}
                            onChange={e => setTesterCallSid(e.target.value)}
                            className="w-full border border-slate-200 rounded-lg p-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-mono"
                          />
                        </div>
                      </div>

                      <button
                        onClick={triggerIncomingCall}
                        disabled={apiLoading}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
                      >
                        {apiLoading ? <RefreshCw className="animate-spin" size={14} /> : <PhoneIncoming size={14} />}
                        Trigger Incoming Call Webhook (POST /incoming)
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Chat / Speech Bubble Logs */}
                      <div className="border border-slate-100 rounded-xl p-4 bg-slate-50 max-h-80 overflow-y-auto space-y-3">
                        {ivrLog.map((log, index) => (
                          <div
                            key={index}
                            className={`flex flex-col ${
                              log.sender === 'User'
                                ? 'items-end'
                                : log.sender === 'System'
                                ? 'items-center'
                                : 'items-start'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-slate-400 mb-0.5">{log.sender} • {log.time}</span>
                            <div
                              className={`p-2.5 rounded-2xl max-w-[85%] text-xs ${
                                log.sender === 'User'
                                  ? 'bg-indigo-600 text-white rounded-tr-none'
                                  : log.sender === 'System'
                                  ? 'bg-slate-200/80 text-slate-700 font-mono text-[10px] rounded-lg'
                                  : 'bg-white text-slate-900 border border-slate-200 rounded-tl-none shadow-sm'
                              }`}
                            >
                              {log.text}
                            </div>
                          </div>
                        ))}
                        {apiLoading && (
                          <div className="flex items-center gap-2 text-xs text-slate-400 italic">
                            <RefreshCw className="animate-spin" size={12} />
                            Calling NexaCare Voice API...
                          </div>
                        )}
                      </div>

                      {/* Dynamic Options based on current flow step */}
                      <div className="p-4 border border-indigo-100 rounded-xl bg-indigo-50/50 space-y-3">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 block">
                          Current Action / Input Requested:
                        </span>

                        {ivrStep === 'incoming' && (
                          <div className="space-y-2">
                            <p className="text-xs text-slate-600">Select language digit selection (POST /lang):</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => selectLanguage('1', 'English')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 1 (English)
                              </button>
                              <button
                                onClick={() => selectLanguage('2', 'Hindi')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 2 (Hindi)
                              </button>
                              <button
                                onClick={() => selectLanguage('3', 'Marathi')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 3 (Marathi)
                              </button>
                            </div>
                          </div>
                        )}

                        {ivrStep === 'lang_select' && (
                          <div className="space-y-2">
                            <p className="text-xs text-slate-600">Select service menu selection (POST /menu):</p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => selectMenuOption('1', 'Appointment Booking')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 1 (Appointment Booking)
                              </button>
                              <button
                                onClick={() => selectMenuOption('2', 'Lab Queries')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 2 (Lab Queries)
                              </button>
                              <button
                                onClick={() => selectMenuOption('3', 'Billing')}
                                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
                              >
                                Press 3 (Billing Inquiry)
                              </button>
                            </div>
                          </div>
                        )}

                        {ivrStep === 'menu_select' && (
                          <div className="space-y-2.5">
                            <p className="text-xs text-slate-600">Provide patient name. This triggers name extraction in Groq LLM (POST /turn):</p>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={nameInput}
                                onChange={e => setNameInput(e.target.value)}
                                placeholder="Enter patient name..."
                                className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none"
                              />
                              <button
                                onClick={submitPatientName}
                                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5"
                              >
                                <Send size={12} />
                                Speak Name
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                onClick={() => { setNameInput('अभिजीत गुज्जर'); }}
                                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-0.5 rounded border"
                              >
                                Preset: अभिजीत गुज्जर
                              </button>
                              <button
                                onClick={() => { setNameInput('Abhijit Gujar'); }}
                                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-0.5 rounded border"
                              >
                                Preset: Abhijit Gujar
                              </button>
                            </div>
                          </div>
                        )}

                        {ivrStep === 'name_input' && (
                          <div className="space-y-2.5">
                            <p className="text-xs text-slate-600">Provide clinical symptoms. This triggers specialty detection in Groq LLM (POST /turn):</p>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={symptomsInput}
                                onChange={e => setSymptomsInput(e.target.value)}
                                placeholder="Enter patient symptoms..."
                                className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none"
                              />
                              <button
                                onClick={submitSymptoms}
                                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5"
                              >
                                <Send size={12} />
                                Speak Symptoms
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                onClick={() => { setSymptomsInput('डोकेदुखी पोटदुखी'); }}
                                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-0.5 rounded border"
                              >
                                Preset: डोकेदुखी पोटदुखी
                              </button>
                              <button
                                onClick={() => { setSymptomsInput('severe fever cough'); }}
                                className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-0.5 rounded border"
                              >
                                Preset: Severe fever and cough
                              </button>
                            </div>
                          </div>
                        )}

                        {ivrStep === 'symptom_input' && (
                          <div className="space-y-2">
                            <p className="text-xs text-slate-600">Confirm booking slot and trigger Twilio SMS notification (POST /turn):</p>
                            <div className="flex gap-2">
                              <button
                                onClick={() => confirmAppointmentSlot('1')}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs"
                              >
                                Press 1 (Confirm & Write to DB)
                              </button>
                              <button
                                onClick={() => setIvrStep('menu_select')}
                                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg text-xs"
                              >
                                Press 2 (Cancel / Restart)
                              </button>
                            </div>
                          </div>
                        )}

                        {ivrStep === 'completed' && (
                          <div className="space-y-2 py-1">
                            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 p-2.5 rounded-lg">
                              <CheckCircle2 size={16} />
                              Appointment process fully verified and registered in database. Twilio SMS payload is logged in the side panels.
                            </div>
                            <button
                              onClick={triggerIncomingCall}
                              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs"
                            >
                              Test New Booking Call
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Code viewer showing raw XML TwiML responses and raw Groq/Twilio JSON payloads */}
              <div className="lg:col-span-5 space-y-6">
                {/* Credentials setup */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Lock size={13} className="text-slate-500" />
                    API Auth Configuration
                  </h4>
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Groq API Key (Optional)</label>
                      <input
                        type="password"
                        placeholder="Paste Groq API Key..."
                        value={groqApiKey}
                        onChange={e => setGroqApiKey(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Twilio Account SID</label>
                        <input
                          type="text"
                          value={twilioSid}
                          onChange={e => setTwilioSid(e.target.value)}
                          className="w-full border border-slate-200 rounded-lg p-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Twilio Auth Token</label>
                        <input
                          type="password"
                          placeholder="Token (optional)..."
                          value={twilioToken}
                          onChange={e => setTwilioToken(e.target.value)}
                          className="w-full border border-slate-200 rounded-lg p-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                        />
                      </div>
                    </div>
                    <button
                      onClick={saveCredentials}
                      className="w-full py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg text-[10px] transition-colors"
                    >
                      Save API Configurations
                    </button>
                  </div>
                </div>

                {/* Raw TwiML Output */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Code size={14} className="text-indigo-600" />
                    Incoming TwiML XML Response
                  </h4>
                  <div className="bg-[#0b0f19] text-cyan-400 font-mono text-[10px] p-3.5 rounded-xl border border-white/5 overflow-x-auto max-h-56 leading-relaxed">
                    {rawXml ? (
                      <pre>{rawXml}</pre>
                    ) : (
                      <span className="text-slate-500 italic">// Waiting for Voice API response...</span>
                    )}
                  </div>
                </div>

                {/* Raw JSON Payloads */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-emerald-600" />
                    LLM / Twilio JSON Payloads
                  </h4>
                  <div className="bg-[#0b0f19] text-emerald-400 font-mono text-[10px] p-3.5 rounded-xl border border-white/5 overflow-x-auto max-h-56 leading-relaxed">
                    {rawJson ? (
                      <pre>{rawJson}</pre>
                    ) : (
                      <span className="text-slate-500 italic">// JSON API payloads (Groq, Twilio) will be displayed here...</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'config' && (
            <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-sm space-y-6 text-left">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Sliders size={16} className="text-indigo-600" />
                  AI voice & Speech Customization
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Configure prompt directives and tone models for incoming calls</p>
              </div>

              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Voice Persona Profile
                    </label>
                    <select
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                    >
                      <option>Dr. Amelia (Empathetic / Warm)</option>
                      <option>Nurse Sam (Clear / Action-oriented)</option>
                      <option>Receptionist Lily (Cheerful / Welcoming)</option>
                      <option>Dr. Nova (Formal / Professional)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Emergency Fallback Routing
                    </label>
                    <div className="flex items-center justify-between p-2 border border-slate-200 rounded-lg h-9 bg-slate-50">
                      <span className="text-xs text-slate-600">Auto-route high-stress callers to Staff</span>
                      <input
                        type="checkbox"
                        checked={autoRouteUrgent}
                        onChange={() => setAutoRouteUrgent(!autoRouteUrgent)}
                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300 rounded"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Initial Greeting Prompt
                    </label>
                    <button
                      type="button"
                      onClick={handleTestGreeting}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-extrabold flex items-center gap-1"
                    >
                      <Play size={10} className={isPlayingTest ? 'animate-spin' : ''} />
                      {isPlayingTest ? 'Synthesizing...' : 'Listen Preview'}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={greetingText}
                    onChange={(e) => setGreetingText(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    placeholder="Enter greeting template..."
                  />
                  {isPlayingTest && (
                    <div className="flex items-center gap-1.5 mt-2 bg-slate-50 border border-slate-100 p-2.5 rounded-lg text-slate-600 text-xs font-medium animate-pulse">
                      <Volume2 size={14} className="text-indigo-600" />
                      Playing synthesized preview using "{selectedVoice}" voice clone...
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Clinical Triage Directives
                  </label>
                  <textarea
                    rows={4}
                    defaultValue={`- IF caller reports severe chest pain, shortness of breath, or bleeding: ROUTE immediately to ER Triage Extension 911.\n- IF caller requests prescription refills: VERIFY identity, check recent active authorization, and submit auto-approval to Pharmacy Queue if within 30-day limit.\n- IF caller requests appointment changes: PROPOSE next 3 available time slots for the designated provider.\n- Maintain high confidentiality (HIPAA compliance rules) at all times.`}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-slate-600 bg-slate-50"
                    disabled
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors shadow-sm"
                  >
                    Save & Deploy Agent
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-1">
              Active Alerts & Status
            </h3>
            {incomingCallNotifications.map((n) => (
              <div key={n.id} className="text-xs text-slate-600 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5 text-left">
                <AlertCircle size={14} className="text-indigo-500 mt-0.5 shrink-0" />
                <div>
                  <p className="leading-normal">{n.text}</p>
                  <span className="text-slate-400 block mt-1 text-[10px] font-mono">{n.time}</span>
                </div>
              </div>
            ))}
          </div>

          <AIRecommendationPanel recommendations={incomingCallRecommendations} />
        </>
      }
    />
  );
}
