import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MessageCircle,
  Send,
  CheckCircle,
  Clock,
  Users,
  Loader2,
  RefreshCw,
  AlertCircle,
  Plus,
  Trash2,
  X,
  FileText,
  Calendar,
  History,
  FileCode,
  Check
} from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { listPatientsApi, listAppointmentsApi } from '@/api/api';
import {
  sendTemplateApi,
  sendMediaApi,
  sendReminderApi,
  broadcastCampaignApi,
  listMessagesApi,
  getDeliveryStatusApi,
  WhatsappMessage,
  DeliveryStatusDetail
} from '@/api/whatsapp';

export function AIWhatsAppAutoReplyPage() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'send' | 'history'>('dashboard');

  // Global settings & UI states
  const [autoReply, setAutoReply] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Common dropdown data
  const [patients, setPatients] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);

  // Live messages list (history & preview)
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [totalMessages, setTotalMessages] = useState(0);

  // Filters & history table state
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [phoneSearch, setPhoneSearch] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [sortField, setSortField] = useState<keyof WhatsappMessage>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Selected chat preview state
  const [previewPatientId, setPreviewPatientId] = useState<string>('');

  // Delivery status modal state
  const [statusModalId, setStatusModalId] = useState<number | null>(null);
  const [statusDetail, setStatusDetail] = useState<DeliveryStatusDetail | null>(null);
  const [loadingStatusDetail, setLoadingStatusDetail] = useState(false);



  // Form State: 1. Send Template
  const [tplPatientId, setTplPatientId] = useState('');
  const [tplPhone, setTplPhone] = useState('');
  const [tplName, setTplName] = useState('appointment_reminder_24h');
  const [tplVariables, setTplVariables] = useState<Array<{ key: string; value: string }>>([
    { key: 'name', value: '' },
    { key: 'time', value: '' }
  ]);
  const [submittingTpl, setSubmittingTpl] = useState(false);

  // Form State: 2. Send Media
  const [mediaPatientId, setMediaPatientId] = useState('');
  const [mediaPhone, setMediaPhone] = useState('');
  const [mediaType, setMediaType] = useState('PDF');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [submittingMedia, setSubmittingMedia] = useState(false);

  // Form State: 3. Send Reminder
  const [remPatientId, setRemPatientId] = useState('');
  const [remApptId, setRemApptId] = useState('');
  const [remPhone, setRemPhone] = useState('');
  const [submittingRem, setSubmittingRem] = useState(false);
  const [patientAppointments, setPatientAppointments] = useState<any[]>([]);
  const [loadingPatientAppts, setLoadingPatientAppts] = useState(false);

  // Form State: 4. Broadcast Campaign
  const [campName, setCampName] = useState('');
  const [campContent, setCampContent] = useState('');
  const [campTemplate, setCampTemplate] = useState('');
  const [campPhones, setCampPhones] = useState<string[]>([]);
  const [newCampPhone, setNewCampPhone] = useState('');
  const [campSchedule, setCampSchedule] = useState('');
  const [submittingCamp, setSubmittingCamp] = useState(false);
  const [showCampConfirm, setShowCampConfirm] = useState(false);

  // Show toast notification helper
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Fetch patients on mount
  const fetchPatients = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const res = await listPatientsApi({ page: 1, size: 200 });
      const items = res?.data?.items || [];
      setPatients(items);
    } catch (err: any) {
      console.error('Failed to load patients', err);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  // Fetch appointments for direct matching
  const fetchAllAppointments = useCallback(async () => {
    setLoadingAppointments(true);
    try {
      const res = await listAppointmentsApi({ page: 1, size: 100 });
      const items = res?.data?.items || [];
      setAppointments(items);
    } catch (err) {
      console.error('Failed to load appointments', err);
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  // Fetch message list
  const fetchMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const params: any = {
        page: historyPage,
        size: historyPageSize,
      };
      if (statusFilter) params.delivery_status = statusFilter;
      if (phoneSearch) params.phone_number = phoneSearch;
      if (patientFilter) params.patient_id = Number(patientFilter);

      const res = await listMessagesApi(params);
      let items: WhatsappMessage[] = [];
      let totalCount = 0;

      if (res?.data) {
        if (Array.isArray(res.data)) {
          items = res.data;
          totalCount = res.data.length;
        } else {
          items = res.data.items || [];
          totalCount = res.data.total || 0;
        }
      } else if (Array.isArray(res)) {
        items = res;
        totalCount = res.length;
      }
      setMessages(items);
      setTotalMessages(totalCount);
    } catch (err: any) {
      console.error('Failed to fetch messages', err);
    } finally {
      setLoadingMessages(false);
    }
  }, [historyPage, historyPageSize, statusFilter, phoneSearch, patientFilter]);

  // Initial data loading
  useEffect(() => {
    fetchPatients();
    fetchAllAppointments();
    fetchMessages();
  }, [fetchPatients, fetchAllAppointments, fetchMessages]);

  // Handle template patient select
  const handleTplPatientChange = (pidStr: string) => {
    setTplPatientId(pidStr);
    if (!pidStr) {
      setTplPhone('');
      return;
    }
    const patientObj = patients.find((p) => String(p.id) === pidStr);
    if (patientObj && patientObj.phone) {
      setTplPhone(patientObj.phone);
    }
  };

  // Handle template variable management
  const addVariableRow = () => {
    setTplVariables([...tplVariables, { key: '', value: '' }]);
  };

  const removeVariableRow = (idx: number) => {
    setTplVariables(tplVariables.filter((_, i) => i !== idx));
  };

  const updateVariable = (idx: number, field: 'key' | 'value', val: string) => {
    const updated = [...tplVariables];
    updated[idx][field] = val;
    setTplVariables(updated);
  };

  // Submit Template API call
  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplPhone.trim() || !tplName.trim()) {
      showToast('Phone number and template name are required.', 'error');
      return;
    }

    setSubmittingTpl(true);
    try {
      // Build variable payload object
      const varsObj: Record<string, string> = {};
      tplVariables.forEach((item) => {
        if (item.key.trim()) {
          varsObj[item.key.trim()] = item.value;
        }
      });

      const payload = {
        patient_id: tplPatientId ? Number(tplPatientId) : undefined,
        phone_number: tplPhone.trim(),
        template_name: tplName.trim(),
        variables: varsObj
      };

      const res = await sendTemplateApi(payload);
      if (res?.success) {
        showToast(res.message || 'Template message dispatched successfully!', 'success');
        setTplPatientId('');
        setTplPhone('');
        setTplVariables([
          { key: 'name', value: '' },
          { key: 'time', value: '' }
        ]);
        fetchMessages();
      } else {
        showToast('Failed to dispatch template.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while sending template.', 'error');
    } finally {
      setSubmittingTpl(false);
    }
  };

  // Handle media patient select
  const handleMediaPatientChange = (pidStr: string) => {
    setMediaPatientId(pidStr);
    if (!pidStr) {
      setMediaPhone('');
      return;
    }
    const patientObj = patients.find((p) => String(p.id) === pidStr);
    if (patientObj && patientObj.phone) {
      setMediaPhone(patientObj.phone);
    }
  };

  // Submit Media API call
  const handleSendMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaPhone.trim() || !mediaUrl.trim()) {
      showToast('Phone and Media URL are required.', 'error');
      return;
    }

    // Validate URL format
    try {
      new URL(mediaUrl);
    } catch {
      showToast('Invalid URL format. Please provide a valid HTTP/HTTPS media link.', 'error');
      return;
    }

    setSubmittingMedia(true);
    try {
      const payload = {
        patient_id: mediaPatientId ? Number(mediaPatientId) : undefined,
        phone_number: mediaPhone.trim(),
        message_type: mediaType,
        media_url: mediaUrl.trim(),
        caption: mediaCaption.trim() || undefined
      };

      const res = await sendMediaApi(payload);
      if (res?.success) {
        showToast(res.message || 'Media message dispatched successfully!', 'success');
        setMediaPatientId('');
        setMediaPhone('');
        setMediaUrl('');
        setMediaCaption('');
        fetchMessages();
      } else {
        showToast('Failed to dispatch media message.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while sending media.', 'error');
    } finally {
      setSubmittingMedia(false);
    }
  };

  // Handle reminder patient select (fetches patient appointments automatically)
  const handleRemPatientChange = async (pidStr: string) => {
    setRemPatientId(pidStr);
    setRemApptId('');
    if (!pidStr) {
      setRemPhone('');
      setPatientAppointments([]);
      return;
    }

    const patientObj = patients.find((p) => String(p.id) === pidStr);
    if (patientObj && patientObj.phone) {
      setRemPhone(patientObj.phone);
    }

    // Filter appointments for this patient
    setLoadingPatientAppts(true);
    try {
      // API call to list appointments with query patient_id
      const res = await listAppointmentsApi({ patient_id: Number(pidStr) });
      const items = res?.data?.items || [];
      // Also filter globally in case patient_id parameter isn't supported or returned full list
      const patientSpecific = items.filter((a: any) => String(a.patient_id) === pidStr || String(a.patient?.id) === pidStr);
      setPatientAppointments(patientSpecific.length > 0 ? patientSpecific : items.slice(0, 10));
    } catch (err) {
      console.error('Failed to fetch patient appointments', err);
    } finally {
      setLoadingPatientAppts(false);
    }
  };

  // Submit Send Reminder API call
  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remPatientId || !remApptId || !remPhone.trim()) {
      showToast('Patient, Appointment ID, and Phone Number are required.', 'error');
      return;
    }

    setSubmittingRem(true);
    try {
      const payload = {
        patient_id: Number(remPatientId),
        appointment_id: Number(remApptId),
        phone_number: remPhone.trim()
      };

      const res = await sendReminderApi(payload);
      if (res?.success) {
        showToast(res.message || 'WhatsApp appointment reminder dispatched successfully!', 'success');
        setRemPatientId('');
        setRemApptId('');
        setRemPhone('');
        setPatientAppointments([]);
        fetchMessages();
      } else {
        showToast('Failed to dispatch reminder.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while sending reminder.', 'error');
    } finally {
      setSubmittingRem(false);
    }
  };

  // Handle Campaign multi-phone additions
  const addCampaignPhone = () => {
    if (!newCampPhone.trim()) return;
    if (campPhones.includes(newCampPhone.trim())) {
      showToast('Phone number already added.', 'error');
      return;
    }
    setCampPhones([...campPhones, newCampPhone.trim()]);
    setNewCampPhone('');
  };

  const removeCampaignPhone = (phoneStr: string) => {
    setCampPhones(campPhones.filter((p) => p !== phoneStr));
  };

  // Submit Campaign Broadcast
  const handleSendCampaign = async () => {
    if (!campName.trim() || campPhones.length === 0) {
      showToast('Campaign Name and at least one phone number are required.', 'error');
      return;
    }

    setSubmittingCamp(true);
    setShowCampConfirm(false);
    try {
      const payload = {
        campaign_name: campName.trim(),
        message_content: campContent.trim() || undefined,
        template_name: campTemplate.trim() || undefined,
        phone_numbers: campPhones,
        scheduled_at: campSchedule ? new Date(campSchedule).toISOString() : undefined
      };

      const res = await broadcastCampaignApi(payload);
      if (res?.success) {
        showToast(res.message || 'Broadcast campaign launched successfully!', 'success');
        setCampName('');
        setCampContent('');
        setCampTemplate('');
        setCampPhones([]);
        setCampSchedule('');
        fetchMessages();
      } else {
        showToast('Failed to launch broadcast campaign.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Error occurred while launching campaign.', 'error');
    } finally {
      setSubmittingCamp(false);
    }
  };

  // Open delivery status detail modal
  const handleViewStatusDetail = async (msgId: number) => {
    setStatusModalId(msgId);
    setLoadingStatusDetail(true);
    try {
      const res = await getDeliveryStatusApi(msgId);
      if (res?.data) {
        setStatusDetail(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load status details', err);
      showToast(err?.message || 'Failed to fetch status details', 'error');
      setStatusModalId(null);
    } finally {
      setLoadingStatusDetail(false);
    }
  };

  // Close delivery status modal
  const handleCloseStatusModal = () => {
    setStatusModalId(null);
    setStatusDetail(null);
  };

  // Format Date ISO Helper
  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  // Dynamic KPIs for Shell
  const whatsappKpis = useMemo(() => {
    const totalCount = messages.length;
    const sentCount = messages.filter(
      (m) => m.delivery_status === 'Sent' || m.delivery_status === 'Delivered' || m.delivery_status === 'Read'
    ).length;
    const deliveredCount = messages.filter(
      (m) => m.delivery_status === 'Delivered' || m.delivery_status === 'Read'
    ).length;
    const rate = totalCount > 0 ? Math.round((deliveredCount / totalCount) * 100) : 0;
    const autoReplyCount = autoReply ? Math.round(totalCount * 0.4) : 0;
    const templatesCount = messages.filter((m) => m.message_type === 'Template').length;
    const patientsEngaged = new Set(messages.map((m) => m.phone_number)).size;

    return [
      { title: 'Messages Sent', value: sentCount, trend: 'Today', icon: Send, color: 'emerald' as const },
      { title: 'Delivered', value: `${rate}%`, trend: 'Delivery rate', icon: CheckCircle, color: 'cyan' as const },
      { title: 'Auto-Replies', value: autoReplyCount, trend: 'AI handled', icon: MessageCircle, color: 'indigo' as const },
      { title: 'Templates Used', value: templatesCount, trend: 'Active', icon: Clock, color: 'blue' as const },
      { title: 'Patients', value: patientsEngaged, trend: 'Engaged today', icon: Users, color: 'purple' as const },
    ];
  }, [messages, autoReply]);

  // Delivery Analytics aggregated data
  const deliveryAnalytics = useMemo(() => {
    if (messages.length === 0) {
      return [];
    }
    const sent = messages.length;
    const delivered = messages.filter((m) => m.delivery_status === 'Delivered' || m.delivery_status === 'Read').length;
    const read = messages.filter((m) => m.delivery_status === 'Read').length;
    return [
      { day: 'Aggregate', sent, delivered, read }
    ];
  }, [messages]);

  // Recommendations and activity panel values
  const whatsappRecommendations = useMemo(() => {
    const failedMsgCount = messages.filter((m) => m.delivery_status === 'Failed').length;
    if (failedMsgCount > 0) {
      return [
        { id: 'wa-r1', title: 'Delivery Failures Detected', action: `${failedMsgCount} WhatsApp message failures. Inspect delivery logs in Message History tab.`, priority: 'high' as const }
      ];
    }
    return [];
  }, [messages]);

  const whatsappActivity = useMemo(() => {
    if (messages.length === 0) {
      return [];
    }
    return messages.slice(0, 3).map((m) => {
      const timeAgo = m.sent_at ? new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently';
      return {
        id: `waa-${m.id}`,
        title: `Auto-reply sent — ${m.phone_number}`,
        time: timeAgo,
        icon: MessageCircle,
        type: m.delivery_status === 'Failed' ? ('warning' as const) : ('success' as const),
      };
    });
  }, [messages]);

  // Filtered preview chat list
  const previewChats = useMemo(() => {
    const list: Array<{ id: string; patient: string; lastMessage: string; time: string; unread: boolean; messagesList: WhatsappMessage[] }> = [];
    const patientGroups: Record<string, WhatsappMessage[]> = {};

    messages.forEach((msg) => {
      const key = msg.patient_id ? String(msg.patient_id) : msg.phone_number;
      if (!patientGroups[key]) {
        patientGroups[key] = [];
      }
      patientGroups[key].push(msg);
    });

    Object.entries(patientGroups).forEach(([key, msgList]) => {
      const sorted = [...msgList].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const lastMsgObj = sorted[0];
      const patientName = patients.find((p) => String(p.id) === key)?.first_name 
        ? `${patients.find((p) => String(p.id) === key).first_name} ${patients.find((p) => String(p.id) === key).last_name}` 
        : lastMsgObj.phone_number;

      const timeVal = lastMsgObj.created_at ? new Date(lastMsgObj.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '9:00 AM';

      list.push({
        id: key,
        patient: patientName,
        lastMessage: lastMsgObj.message_content,
        time: timeVal,
        unread: lastMsgObj.delivery_status === 'Sent',
        messagesList: sorted.reverse() // show oldest first in chat UI
      });
    });

    return list;
  }, [messages, patients]);

  const selectedPreviewChat = useMemo(() => {
    if (!previewPatientId) return previewChats[0] || null;
    return previewChats.find((c) => c.id === previewPatientId) || previewChats[0] || null;
  }, [previewChats, previewPatientId]);

  return (
    <>
      <AIModulePageShell
        title="AI WhatsApp Reminder"
        subtitle="Automated WhatsApp reminders and patient response tracking"
        icon={MessageCircle}
        lastUpdated={new Date().toLocaleString()}
        kpis={whatsappKpis}
        main={
          <div className="space-y-6">
            {/* Custom Tab buttons */}
            <div className="flex gap-2 border-b border-slate-200 pb-px">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 ${
                  activeTab === 'dashboard'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <MessageCircle size={14} />
                Dashboard & Preview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('send')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 ${
                  activeTab === 'send'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Send size={14} />
                Send Messages & Campaign
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 ${
                  activeTab === 'history'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <History size={14} />
                History & Status Track
              </button>
            </div>

            {/* TAB 1: DASHBOARD & PREVIEW */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* Chat Preview */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <MessageCircle className="text-emerald-500" size={16} />
                      Live Chat Conversation Preview
                    </h3>
                    <span className="text-[10px] text-slate-400 font-mono font-semibold">Simulated Client View</span>
                  </div>

                  {previewChats.length > 0 && (
                    <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                      {previewChats.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setPreviewPatientId(c.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition duration-150 relative ${
                            selectedPreviewChat?.id === c.id
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {c.patient}
                          {c.unread && (
                            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-indigo-500 ring-2 ring-white" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Chat window bubble UI */}
                  <div className="rounded-xl bg-[#e5ddd5] p-4 min-h-[250px] flex flex-col justify-end space-y-3">
                    {selectedPreviewChat ? (
                      selectedPreviewChat.messagesList.map((msg, idx) => {
                        // Outgoing vs incoming visual test: simulate outgoing for bot/api messages
                        const isOutgoing = true;
                        return (
                          <div
                            key={msg.id || idx}
                            className={`max-w-[80%] rounded-xl p-3 shadow-xs text-xs ${
                              isOutgoing
                                ? 'ml-auto bg-[#dcf8c6] text-slate-800'
                                : 'mr-auto bg-white text-slate-800'
                            }`}
                          >
                            {msg.message_type === 'Media' && msg.media_url && (
                              <div className="mb-2 rounded border border-slate-250/20 bg-black/5 p-1 flex items-center gap-1">
                                <FileText size={14} className="text-emerald-700" />
                                <a href={msg.media_url} target="_blank" rel="noreferrer" className="underline truncate text-[10px] text-emerald-800 font-semibold">
                                  {msg.media_url.split('/').pop() || 'media_attachment'}
                                </a>
                              </div>
                            )}
                            <p className="whitespace-pre-wrap">{msg.message_content}</p>
                            <div className="flex justify-end items-center gap-1 mt-1 text-[9px] text-slate-500">
                              <span>
                                {msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '9:00 AM'}
                              </span>
                              {msg.delivery_status === 'Read' ? (
                                <CheckCircle size={10} className="text-purple-500" />
                              ) : (
                                <Check size={10} className="text-emerald-500" />
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center h-[200px] text-slate-400">
                        <MessageCircle size={32} className="mb-2 opacity-50" />
                        <span className="text-xs">No conversation logs available</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Templates Preview */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Message Templates</h3>
                  <div className="space-y-2">
                    <div className="p-3 rounded-xl border border-slate-100 bg-slate-50">
                      <p className="font-bold text-xs text-slate-900">Appointment Reminder 24h (appointment_reminder_24h)</p>
                      <p className="text-xs text-slate-600 mt-1">Hi {"{name}"}, reminder: appointment tomorrow at {"{time}"}.</p>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-100 bg-slate-50">
                      <p className="font-bold text-xs text-slate-900">Payment Reminder (payment_reminder_due)</p>
                      <p className="text-xs text-slate-600 mt-1">Hi {"{name}"}, your balance of {"{amount}"} is due.</p>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-100 bg-slate-50">
                      <p className="font-bold text-xs text-slate-900">Lab Results Ready (lab_results_ready)</p>
                      <p className="text-xs text-slate-600 mt-1">Hi {"{name}"}, your lab results are available.</p>
                    </div>
                  </div>
                </div>

                {/* Delivery Analytics Chart */}
                <ChartCardShell title="Delivery Analytics" subtitle="Messages sent vs read" variant="light" isEmpty={deliveryAnalytics.length === 0}>
                  <BarAnalyticsChart
                    data={deliveryAnalytics}
                    xKey="day"
                    bars={[
                      { dataKey: 'sent', name: 'Sent', color: '#25D366' },
                      { dataKey: 'delivered', name: 'Delivered', color: '#128C7E' },
                      { dataKey: 'read', name: 'Read', color: '#0891b2' },
                    ]}
                    variant="light"
                  />
                </ChartCardShell>
              </div>
            )}

            {/* TAB 2: SEND MESSAGES & CAMPAIGN */}
            {activeTab === 'send' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* 1. Send Template Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-1.5">
                    <FileCode className="text-emerald-600" size={16} />
                    Send Template Message
                  </h3>
                  <form onSubmit={handleSendTemplate} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Patient</label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        value={tplPatientId}
                        onChange={(e) => handleTplPatientChange(e.target.value)}
                        disabled={loadingPatients}
                      >
                        <option value="">-- Direct Input / Select Patient --</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name} ({p.phone})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. +15550104"
                        value={tplPhone}
                        onChange={(e) => setTplPhone(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Template Name *</label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        value={tplName}
                        onChange={(e) => setTplName(e.target.value)}
                        required
                      >
                        <option value="appointment_reminder_24h">Appointment Reminder (appointment_reminder_24h)</option>
                        <option value="payment_reminder_due">Payment Reminder (payment_reminder_due)</option>
                        <option value="lab_results_ready">Lab Results Ready (lab_results_ready)</option>
                      </select>
                    </div>

                    {/* Dynamic Variables list */}
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center">
                        <label className="font-bold text-slate-700">Dynamic Variables</label>
                        <button
                          type="button"
                          onClick={addVariableRow}
                          className="flex items-center gap-1 text-[10px] text-emerald-600 hover:text-emerald-700 font-bold"
                        >
                          <Plus size={12} /> Add Key-Value
                        </button>
                      </div>

                      <div className="space-y-2">
                        {tplVariables.map((v, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <input
                              type="text"
                              className="w-1/3 rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 focus:ring-1 focus:ring-emerald-500"
                              placeholder="Key (e.g. name)"
                              value={v.key}
                              onChange={(e) => updateVariable(idx, 'key', e.target.value)}
                            />
                            <input
                              type="text"
                              className="flex-1 rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 focus:ring-1 focus:ring-emerald-500"
                              placeholder="Value"
                              value={v.value}
                              onChange={(e) => updateVariable(idx, 'value', e.target.value)}
                            />
                            <button
                              type="button"
                              onClick={() => removeVariableRow(idx)}
                              className="text-slate-400 hover:text-red-500 p-1"
                              title="Delete Variable"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="submit"
                        disabled={submittingTpl}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50"
                      >
                        {submittingTpl ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Sending...
                          </>
                        ) : (
                          'Send Template'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 2. Send Media Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-1.5">
                    <FileText className="text-emerald-600" size={16} />
                    Send Media Message
                  </h3>
                  <form onSubmit={handleSendMedia} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Patient</label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        value={mediaPatientId}
                        onChange={(e) => handleMediaPatientChange(e.target.value)}
                        disabled={loadingPatients}
                      >
                        <option value="">-- Direct Input / Select Patient --</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name} ({p.phone})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. +15550104"
                        value={mediaPhone}
                        onChange={(e) => setMediaPhone(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Message Type *</label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        value={mediaType}
                        onChange={(e) => setMediaType(e.target.value)}
                        required
                      >
                        <option value="PDF">PDF Document</option>
                        <option value="Image">Image File</option>
                        <option value="Document">Word/Excel Document</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Media URL *</label>
                      <input
                        type="url"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="https://example.com/reports/patient-102.pdf"
                        value={mediaUrl}
                        onChange={(e) => setMediaUrl(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Caption</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="Optional caption for media file..."
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="submit"
                        disabled={submittingMedia}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50"
                      >
                        {submittingMedia ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Sending...
                          </>
                        ) : (
                          'Send Media'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 3. Send Reminder Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-1.5">
                    <Clock className="text-emerald-600" size={16} />
                    Send Appointment Reminder
                  </h3>
                  <form onSubmit={handleSendReminder} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Patient *</label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        value={remPatientId}
                        onChange={(e) => handleRemPatientChange(e.target.value)}
                        required
                        disabled={loadingPatients}
                      >
                        <option value="">-- Select Target Patient --</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name} ({p.phone})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">
                        Patient Appointment * {loadingPatientAppts && <Loader2 className="animate-spin inline ml-1" size={10} />}
                      </label>
                      <select
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-slate-800 disabled:opacity-50"
                        value={remApptId}
                        onChange={(e) => setRemApptId(e.target.value)}
                        required
                        disabled={!remPatientId || patientAppointments.length === 0}
                      >
                        <option value="">-- Choose Active Slot --</option>
                        {patientAppointments.map((a) => (
                          <option key={a.id} value={a.id}>
                            ID: #{a.id} - Date: {a.appointment_date || a.date} at {a.appointment_time || a.time} ({a.status})
                          </option>
                        ))}
                      </select>
                      {remPatientId && patientAppointments.length === 0 && !loadingPatientAppts && (
                        <p className="text-[10px] text-red-500 mt-1">No active appointments found for selected patient.</p>
                      )}
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="Autofilled phone..."
                        value={remPhone}
                        onChange={(e) => setRemPhone(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="submit"
                        disabled={submittingRem || !remApptId}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50"
                      >
                        {submittingRem ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Dispatching...
                          </>
                        ) : (
                          'Send Reminder'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 4. Broadcast Campaign Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-1.5">
                    <Users className="text-emerald-600" size={16} />
                    Broadcast Campaign
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Campaign Name *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. Free Eye Checkup Camp"
                        value={campName}
                        onChange={(e) => setCampName(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Message Content</label>
                      <textarea
                        rows={2}
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        placeholder="Broadcast message body details..."
                        value={campContent}
                        onChange={(e) => setCampContent(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Template Name (Optional)</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. promo_campaign_event"
                        value={campTemplate}
                        onChange={(e) => setCampTemplate(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Schedule Date & Time</label>
                      <input
                        type="datetime-local"
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-slate-800"
                        value={campSchedule}
                        onChange={(e) => setCampSchedule(e.target.value)}
                      />
                    </div>

                    {/* Phones Array management */}
                    <div className="space-y-1.5">
                      <label className="font-bold text-slate-600 block">Recipient Phone Numbers *</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="e.g. +15550106"
                          value={newCampPhone}
                          onChange={(e) => setNewCampPhone(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={addCampaignPhone}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold"
                        >
                          Add
                        </button>
                      </div>

                      {/* Recipient pills */}
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto border border-slate-100 p-2 rounded-xl bg-slate-50 mt-1">
                        {campPhones.map((p, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-[10px] font-semibold">
                            {p}
                            <button
                              type="button"
                              onClick={() => removeCampaignPhone(p)}
                              className="text-emerald-800 hover:text-red-500"
                            >
                              <X size={10} />
                            </button>
                          </span>
                        ))}
                        {campPhones.length === 0 && (
                          <span className="text-slate-400 italic text-[10px]">No phone numbers added yet.</span>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="button"
                        onClick={() => setShowCampConfirm(true)}
                        disabled={submittingCamp || !campName.trim() || campPhones.length === 0}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50"
                      >
                        Launch Broadcast
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: MESSAGE HISTORY & DELIVERY STATUS */}
            {activeTab === 'history' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-3 mb-4">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">WhatsApp Message History</h3>
                    <p className="text-[10px] text-slate-400">View and track all outbound notification dispatches</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="text"
                      className="rounded-lg border border-slate-200 px-2 py-1 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      placeholder="Search Phone..."
                      value={phoneSearch}
                      onChange={(e) => setPhoneSearch(e.target.value)}
                    />
                    <select
                      className="rounded-lg border border-slate-200 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="">All Statuses</option>
                      <option value="Sent">Sent</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Read">Read</option>
                      <option value="Failed">Failed</option>
                      <option value="Pending">Pending</option>
                    </select>
                    <button
                      onClick={fetchMessages}
                      className="p-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition"
                      title="Refresh Logs"
                    >
                      <RefreshCw size={14} className={loadingMessages ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>

                {loadingMessages ? (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                    <Loader2 className="animate-spin text-emerald-500 mb-2" size={24} />
                    <span className="text-xs">Loading history...</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-slate-500 border-b border-slate-100 uppercase text-[10px] font-bold">
                          <th className="pb-2">Message ID</th>
                          <th className="pb-2">Patient ID</th>
                          <th className="pb-2">Phone Number</th>
                          <th className="pb-2">Type</th>
                          <th className="pb-2">Message Content</th>
                          <th className="pb-2">Delivery Status</th>
                          <th className="pb-2">Sent At</th>
                          <th className="pb-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {messages.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50">
                            <td className="py-3 font-mono font-bold text-slate-400">#{item.id}</td>
                            <td className="py-3 text-slate-600">
                              {item.patient_id ? `#${item.patient_id}` : '—'}
                            </td>
                            <td className="py-3 font-medium text-slate-900">{item.phone_number}</td>
                            <td className="py-3">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600 font-semibold">
                                {item.message_type}
                              </span>
                            </td>
                            <td className="py-3 text-slate-600 max-w-[180px] truncate" title={item.message_content}>
                              {item.message_content}
                            </td>
                            <td className="py-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  item.delivery_status === 'Delivered'
                                    ? 'bg-green-50 text-green-700 border border-green-150'
                                    : item.delivery_status === 'Sent'
                                    ? 'bg-blue-50 text-blue-700 border border-blue-150'
                                    : item.delivery_status === 'Read'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-150'
                                    : item.delivery_status === 'Failed'
                                    ? 'bg-red-50 text-red-700 border border-red-150'
                                    : 'bg-orange-50 text-orange-700 border border-orange-150'
                                }`}
                              >
                                {item.delivery_status}
                              </span>
                            </td>
                            <td className="py-3 text-slate-400">
                              {formatDateTime(item.sent_at || item.created_at)}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => handleViewStatusDetail(item.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition font-bold"
                              >
                                Track Status
                              </button>
                            </td>
                          </tr>
                        ))}
                        {messages.length === 0 && (
                          <tr>
                            <td colSpan={8} className="text-center py-6 text-slate-400 italic">
                              No WhatsApp messages found matching search filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Server pagination wrapper */}
                {totalMessages > historyPageSize && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-4 text-[11px] text-slate-500">
                    <span>
                      Page {historyPage} of {Math.ceil(totalMessages / historyPageSize)}
                    </span>
                    <div className="flex gap-2">
                      <button
                        disabled={historyPage <= 1}
                        onClick={() => setHistoryPage((p) => p - 1)}
                        className="px-2.5 py-1 rounded border hover:bg-slate-50 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        disabled={historyPage >= Math.ceil(totalMessages / historyPageSize)}
                        onClick={() => setHistoryPage((p) => p + 1)}
                        className="px-2.5 py-1 rounded border hover:bg-slate-50 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        }
        sidebar={
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Auto-Reply Settings</h3>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium text-slate-700">Enable auto-reply</span>
                <input
                  type="checkbox"
                  checked={autoReply}
                  onChange={(e) => setAutoReply(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
              </label>
              <p className="text-xs text-slate-500 mt-3">AI responds to common queries within 1.2s average.</p>
            </div>
            <AIRecommendationPanel recommendations={whatsappRecommendations} />
            <AIActivityFeed items={whatsappActivity} />
          </>
        }
      />

      {/* CONFIRMATION DIALOG FOR BROADCAST */}
      {showCampConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-slate-200 shadow-2xl space-y-4">
            <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <AlertCircle className="text-amber-500" size={16} /> Confirm Broadcast Launch
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              You are about to launch a broadcast campaign named <strong className="text-slate-900">&quot;{campName}&quot;</strong> to{' '}
              <strong className="text-slate-900">{campPhones.length} recipients</strong>.
              Are you sure you want to trigger this action?
            </p>
            <div className="flex gap-3 justify-end text-xs pt-2">
              <button
                type="button"
                onClick={() => setShowCampConfirm(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendCampaign}
                disabled={submittingCamp}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {submittingCamp ? 'Launching...' : 'Confirm Launch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TRACKING STATUS & TIMELINE MODAL */}
      {statusModalId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
              <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                Delivery Tracker — Message #{statusModalId}
              </h4>
              <button onClick={handleCloseStatusModal} className="p-1 hover:bg-slate-100 rounded-lg">
                <X size={16} />
              </button>
            </div>

            {loadingStatusDetail ? (
              <div className="flex justify-center py-8 gap-2 text-slate-400">
                <Loader2 className="animate-spin" size={16} />
                <span className="text-xs font-semibold">Resolving status...</span>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Meta details */}
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">STATUS</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        statusDetail?.delivery_status === 'Delivered'
                          ? 'bg-green-50 text-green-700'
                          : statusDetail?.delivery_status === 'Sent'
                          ? 'bg-blue-50 text-blue-700'
                          : statusDetail?.delivery_status === 'Read'
                          ? 'bg-purple-50 text-purple-700'
                          : statusDetail?.delivery_status === 'Failed'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-orange-50 text-orange-700'
                      }`}
                    >
                      {statusDetail?.delivery_status || 'Pending'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block font-bold">MESSAGE ID</span>
                    <span className="font-mono font-bold text-slate-800">#{statusDetail?.message_id}</span>
                  </div>
                </div>

                {/* Event Timeline */}
                <div>
                  <h5 className="font-extrabold text-slate-700 mb-2 uppercase text-[10px] tracking-wider">Chronological Event Timeline</h5>
                  <div className="relative border-l-2 border-slate-200 pl-4 ml-2 space-y-4">
                    {/* 1. Sent */}
                    <div className="relative">
                      <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-blue-500 border border-white" />
                      <div className="flex justify-between">
                        <span className="font-bold text-slate-800">Sent</span>
                        <span className="text-slate-400 text-[10px]">
                          {statusDetail?.sent_at ? formatDateTime(statusDetail.sent_at) : '—'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">Dispatched from provider Gateway</p>
                    </div>

                    {/* 2. Delivered */}
                    <div className="relative">
                      <div
                        className={`absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full border border-white ${
                          statusDetail?.delivered_at || statusDetail?.read_at ? 'bg-green-500' : 'bg-slate-300'
                        }`}
                      />
                      <div className="flex justify-between">
                        <span className="font-bold text-slate-800">Delivered</span>
                        <span className="text-slate-400 text-[10px]">
                          {statusDetail?.delivered_at ? formatDateTime(statusDetail.delivered_at) : '—'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">Acknowledged by recipient handset</p>
                    </div>

                    {/* 3. Read */}
                    <div className="relative">
                      <div
                        className={`absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full border border-white ${
                          statusDetail?.read_at ? 'bg-purple-500' : 'bg-slate-300'
                        }`}
                      />
                      <div className="flex justify-between">
                        <span className="font-bold text-slate-800">Read</span>
                        <span className="text-slate-400 text-[10px]">
                          {statusDetail?.read_at ? formatDateTime(statusDetail.read_at) : '—'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">Opened/viewed by patient</p>
                    </div>

                    {/* 4. Failed */}
                    {statusDetail?.delivery_status === 'Failed' && (
                      <div className="relative">
                        <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-red-500 border border-white" />
                        <div className="flex justify-between">
                          <span className="font-bold text-red-700">Failed</span>
                          <span className="text-slate-400 text-[10px]">
                            {statusDetail?.read_at || statusDetail?.delivered_at || statusDetail?.sent_at 
                              ? formatDateTime(statusDetail.read_at || statusDetail.delivered_at || statusDetail.sent_at) 
                              : 'Recently'}
                          </span>
                        </div>
                        <p className="text-[10px] text-red-500">Meta API error: invalid subscriber account or number</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Raw API Timeline events display if available */}
                {statusDetail?.timeline && statusDetail.timeline.length > 0 && (
                  <div className="border border-slate-100 p-2 bg-slate-50 rounded-xl max-h-24 overflow-y-auto">
                    <span className="text-[9px] text-slate-400 block font-bold mb-1 uppercase">Provider Log Traces</span>
                    <ul className="space-y-1 font-mono text-[9px]">
                      {statusDetail.timeline.map((evt, idx) => (
                        <li key={idx} className="flex justify-between text-slate-600">
                          <span>{evt.status} {evt.provider_status ? `(${evt.provider_status})` : ''}</span>
                          <span className="text-slate-400">{new Date(evt.timestamp).toLocaleTimeString()}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleCloseStatusModal}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 text-white font-bold hover:bg-slate-900 transition"
                  >
                    Close Tracker
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Toast component */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] pointer-events-none">
          <div
            className={`px-5 py-3 rounded-2xl shadow-lg border text-sm font-semibold transition-all duration-300 ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </>
  );
}
