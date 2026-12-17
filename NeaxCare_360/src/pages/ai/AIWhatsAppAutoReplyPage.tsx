import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import {
  MessageCircle,
  Send,
  CheckCircle,
  Clock,
  Users,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  X,
  FileText,
  History,
  FileCode,
  Check,
  RefreshCw,
  Search,
  Filter,
  Eye,
  Percent,
  XCircle,
  Calendar,
  Building2,
  Phone,
  Upload
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { Pagination } from '@/components/ui/Pagination';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { listPatientsApi, listAppointmentsApi } from '@/api/api';
import {
  sendMessageApi,
  sendTemplateApi,
  sendMediaApi,
  sendReminderApi,
  broadcastCampaignApi,
  listMessagesApi,
  getDeliveryStatusApi,
  getWhatsappAnalyticsApi,
  WhatsappMessage,
  DeliveryStatusDetail,
  WhatsappAnalyticsData
} from '@/api/whatsapp';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

function templateVariableInputType(key: string): 'text' | 'date' | 'time' {
  const k = key.trim().toLowerCase();
  if (k === 'date' || k.endsWith('_date')) return 'date';
  if (k === 'time' || k.endsWith('_time')) return 'time';
  return 'text';
}

function formatTemplateDateValue(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTemplateTimeValue(value: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return value;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatTemplateVariableValue(key: string, value: string) {
  const type = templateVariableInputType(key);
  if (type === 'date') return formatTemplateDateValue(value);
  if (type === 'time') return formatTemplateTimeValue(value);
  return value;
}

const MAX_MEDIA_FILE_BYTES = 10 * 1024 * 1024;

function mediaFileAccept(mediaType: string) {
  if (mediaType === 'Image') return 'image/*';
  if (mediaType === 'Document') return '.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';
  return 'application/pdf,.pdf';
}

function inferMediaTypeFromFile(file: File): 'PDF' | 'Image' | 'Document' {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  if (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)$/.test(name)) return 'Image';
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'PDF';
  return 'Document';
}


export function AIWhatsAppAutoReplyPage() {
  const { theme } = useApp();
  const { toast } = useToast();

  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'send' | 'history'>('dashboard');

  // Common dropdown data
  const [patients, setPatients] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);

  // Analytics data state
  const [analytics, setAnalytics] = useState<WhatsappAnalyticsData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Messages history state
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [totalMessages, setTotalMessages] = useState(0);

  // Filters & Pagination state for history table
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [phoneSearch, setPhoneSearch] = useState('');

  // Selected chat preview state
  const [previewPatientId, setPreviewPatientId] = useState<string>('');

  // Delivery status drawer/modal state
  const [selectedMessage, setSelectedMessage] = useState<WhatsappMessage | null>(null);
  const [statusDetail, setStatusDetail] = useState<DeliveryStatusDetail | null>(null);
  const [loadingStatusDetail, setLoadingStatusDetail] = useState(false);

  // Send Message Modal State
  const [isSendMsgModalOpen, setIsSendMsgModalOpen] = useState(false);
  const [sendMsgPatientId, setSendMsgPatientId] = useState('');
  const [sendMsgPhone, setSendMsgPhone] = useState('');
  const [sendMsgContent, setSendMsgContent] = useState('');
  const [sendMsgType, setSendMsgType] = useState('text');
  const [sendMsgMediaUrl, setSendMsgMediaUrl] = useState('');
  const [submittingSendMsg, setSubmittingSendMsg] = useState(false);

  // Form State: 1. Send Template
  const [tplPatientId, setTplPatientId] = useState('');
  const [tplPhone, setTplPhone] = useState('');
  const [tplName, setTplName] = useState('appointment_reminder_24h');
  const [tplLanguage, setTplLanguage] = useState('en');
  const [tplVariables, setTplVariables] = useState<Array<{ key: string; value: string }>>([
    { key: 'name', value: '' },
    { key: 'time', value: '' }
  ]);
  const [submittingTpl, setSubmittingTpl] = useState(false);

  // Form State: 2. Send Media
  const [mediaPatientId, setMediaPatientId] = useState('');
  const [mediaPhone, setMediaPhone] = useState('');
  const [mediaType, setMediaType] = useState('PDF');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');
  const [submittingMedia, setSubmittingMedia] = useState(false);
  const mediaFileInputRef = useRef<HTMLInputElement>(null);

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

  useOverlayScrollLockAny(isSendMsgModalOpen, showCampConfirm, selectedMessage !== null);

  // Fetch Patients
  const fetchPatients = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const res = await listPatientsApi({ page: 1, size: 500 });
      const items = res?.data?.items || (Array.isArray(res?.data) ? res.data : []);
      setPatients(items);
    } catch (err) {
      console.error('Failed to load patients', err);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  // Fetch Appointments
  const fetchAllAppointments = useCallback(async () => {
    setLoadingAppointments(true);
    try {
      const res = await listAppointmentsApi({ page: 1, size: 500 });
      const items = res?.data?.items || (Array.isArray(res?.data) ? res.data : []);
      setAppointments(items);
    } catch (err) {
      console.error('Failed to load appointments', err);
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  // Fetch Analytics API
  const fetchAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const res = await getWhatsappAnalyticsApi();
      if (res?.success && res?.data) {
        setAnalytics(res.data);
      }
    } catch (err) {
      console.warn('Analytics fetch failed or empty', err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  // Fetch Messages API
  const fetchMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const params: any = {
        page: historyPage,
        size: historyPageSize,
      };
      if (statusFilter) params.delivery_status = statusFilter;
      if (patientFilter) params.patient_id = Number(patientFilter);
      if (phoneSearch.trim()) params.phone_number = phoneSearch.trim();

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
  }, [historyPage, historyPageSize, statusFilter, patientFilter, phoneSearch]);

  // Handle global refresh action
  const handleGlobalRefresh = useCallback(async () => {
    await Promise.all([
      fetchMessages(),
      fetchAnalytics(),
      fetchPatients(),
      fetchAllAppointments()
    ]);
  }, [fetchMessages, fetchAnalytics, fetchPatients, fetchAllAppointments]);

  // Initial load
  useEffect(() => {
    fetchPatients();
    fetchAllAppointments();
    fetchAnalytics();
    fetchMessages();
  }, [fetchPatients, fetchAllAppointments, fetchAnalytics, fetchMessages]);

  // Format Helper
  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '—';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return isoStr;
    }
  };

  // KPI Calculations
  const whatsappKpis = useMemo(() => {
    const sent = analytics?.total_sent ?? messages.length;
    const delivered = analytics?.total_delivered ?? messages.filter((m) => m.delivery_status?.toLowerCase() === 'delivered' || m.delivery_status?.toLowerCase() === 'read').length;
    const read = analytics?.total_read ?? messages.filter((m) => m.delivery_status?.toLowerCase() === 'read').length;
    const failed = analytics?.total_failed ?? messages.filter((m) => m.delivery_status?.toLowerCase() === 'failed').length;
    const delRate = analytics?.delivery_rate ?? (sent > 0 ? Math.round((delivered / sent) * 100) : 0);
    const readRate = analytics?.read_rate ?? (delivered > 0 ? Math.round((read / delivered) * 100) : 0);

    return [
      { title: 'Total Sent', value: sent, trend: 'All Dispatches', icon: Send, color: 'emerald' as const },
      { title: 'Delivered', value: delivered, trend: 'Handset Received', icon: CheckCircle, color: 'cyan' as const },
      { title: 'Read', value: read, trend: 'Patient Viewed', icon: Eye, color: 'purple' as const },
      { title: 'Failed', value: failed, trend: 'Delivery Errors', icon: XCircle, color: 'rose' as const },
      { title: 'Delivery Rate', value: `${delRate}%`, trend: 'Target: >95%', icon: Percent, color: 'blue' as const },
      { title: 'Read Rate', value: `${readRate}%`, trend: 'Engagement', icon: MessageCircle, color: 'indigo' as const },
    ];
  }, [analytics, messages]);

  // Breakdown Chart Data
  const breakdownChartData = useMemo(() => {
    if (analytics?.message_type_breakdown && Array.isArray(analytics.message_type_breakdown) && analytics.message_type_breakdown.length > 0) {
      return analytics.message_type_breakdown.map((item) => ({
        type: item.type || item.message_type || 'General',
        count: item.count ?? item.total ?? 0,
      }));
    }
    // Calculate from live messages if empty
    const counts: Record<string, number> = {};
    messages.forEach((m) => {
      const type = m.message_type || 'Text';
      counts[type] = (counts[type] || 0) + 1;
    });
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  }, [analytics, messages]);

  // Handle Send Direct Message Form
  const handleSendDirectMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendMsgPhone.trim() || !sendMsgContent.trim()) {
      toast.error('Phone number and message content are required.');
      return;
    }
    setSubmittingSendMsg(true);
    try {
      const payload = {
        patient_id: sendMsgPatientId ? Number(sendMsgPatientId) : undefined,
        phone_number: sendMsgPhone.trim(),
        message_content: sendMsgContent.trim(),
        message_type: sendMsgType,
        media_url: sendMsgMediaUrl.trim() || undefined
      };
      const res = await sendMessageApi(payload);
      if (res?.success) {
        toast.success('WhatsApp text message dispatched successfully!');
        setIsSendMsgModalOpen(false);
        setSendMsgPatientId('');
        setSendMsgPhone('');
        setSendMsgContent('');
        setSendMsgType('text');
        setSendMsgMediaUrl('');
        handleGlobalRefresh();
      }
    } catch (err: any) {
      showApiError(err, 'Failed to send WhatsApp message.');
    } finally {
      setSubmittingSendMsg(false);
    }
  };

  // Handle Template patient selection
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

  // Template Variable Handlers
  const addVariableRow = () => setTplVariables([...tplVariables, { key: '', value: '' }]);
  const removeVariableRow = (idx: number) => setTplVariables(tplVariables.filter((_, i) => i !== idx));
  const updateVariable = (idx: number, field: 'key' | 'value', val: string) => {
    const updated = [...tplVariables];
    updated[idx][field] = val;
    setTplVariables(updated);
  };

  // Submit Template API
  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplPhone.trim() || !tplName.trim()) {
      toast.error('Phone number and template name are required.');
      return;
    }
    setSubmittingTpl(true);
    try {
      const varsObj: Record<string, string> = {};
      tplVariables.forEach((item) => {
        if (item.key.trim()) varsObj[item.key.trim()] = formatTemplateVariableValue(item.key, item.value);
      });

      const payload = {
        patient_id: tplPatientId ? Number(tplPatientId) : undefined,
        phone_number: tplPhone.trim(),
        template_name: tplName.trim(),
        language: tplLanguage,
        variables: varsObj
      };

      const res = await sendTemplateApi(payload);
      if (res?.success) {
        toast.success(res.message || 'Template message sent successfully!');
        setTplPatientId('');
        setTplPhone('');
        setTplVariables([
          { key: 'name', value: '' },
          { key: 'time', value: '' }
        ]);
        handleGlobalRefresh();
      }
    } catch (err: any) {
      showApiError(err, 'Failed to send template.');
    } finally {
      setSubmittingTpl(false);
    }
  };

  // Handle Media patient select
  const handleMediaPatientChange = (pidStr: string) => {
    setMediaPatientId(pidStr);
    if (!pidStr) {
      setMediaPhone('');
      return;
    }
    const patientObj = patients.find((p) => String(p.id) === pidStr);
    if (patientObj && (patientObj.phone || patientObj.mobile)) {
      setMediaPhone(patientObj.phone || patientObj.mobile);
    }
  };

  const handleMediaFileChange = (file: File | null) => {
    if (!file) {
      setMediaFile(null);
      if (mediaFileInputRef.current) mediaFileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      toast.error('File must be under 10MB.');
      if (mediaFileInputRef.current) mediaFileInputRef.current.value = '';
      return;
    }
    setMediaFile(file);
    setMediaType(inferMediaTypeFromFile(file));
  };

  // Submit Media API
  const handleSendMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaPhone.trim() || !mediaFile) {
      toast.error('Phone and a media file are required.');
      return;
    }
    setSubmittingMedia(true);
    try {
      const payload = {
        patient_id: mediaPatientId ? Number(mediaPatientId) : undefined,
        phone_number: mediaPhone.trim(),
        message_type: mediaType,
        file: mediaFile,
        caption: mediaCaption.trim() || undefined
      };
      const res = await sendMediaApi(payload);
      if (res?.success) {
        toast.success(res.message || 'Media message sent successfully!');
        setMediaPatientId('');
        setMediaPhone('');
        setMediaFile(null);
        if (mediaFileInputRef.current) mediaFileInputRef.current.value = '';
        setMediaCaption('');
        handleGlobalRefresh();
      }
    } catch (err: any) {
      showApiError(err, 'Failed to send media message.');
    } finally {
      setSubmittingMedia(false);
    }
  };

  // Handle Reminder patient select
  const handleRemPatientChange = async (pidStr: string) => {
    setRemPatientId(pidStr);
    setRemApptId('');
    if (!pidStr) {
      setRemPhone('');
      setPatientAppointments([]);
      return;
    }
    const patientObj = patients.find((p) => String(p.id) === pidStr);
    if (patientObj && (patientObj.phone || patientObj.mobile)) {
      setRemPhone(patientObj.phone || patientObj.mobile);
    }

    setLoadingPatientAppts(true);
    try {
      const res = await listAppointmentsApi({ patient_id: Number(pidStr) });
      const items = res?.data?.items || (Array.isArray(res?.data) ? res.data : []);
      const matched = items.filter((a: any) => String(a.patient_id) === pidStr || String(a.patient?.id) === pidStr);
      setPatientAppointments(matched.length > 0 ? matched : items.slice(0, 10));
    } catch (err) {
      console.error('Failed to load patient appointments', err);
    } finally {
      setLoadingPatientAppts(false);
    }
  };

  // Submit Reminder API
  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remPatientId || !remApptId || !remPhone.trim()) {
      toast.error('Patient, Appointment ID, and Phone Number are required.');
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
        toast.success(res.message || 'Appointment reminder dispatched successfully!');
        setRemPatientId('');
        setRemApptId('');
        setRemPhone('');
        setPatientAppointments([]);
        handleGlobalRefresh();
      }
    } catch (err: any) {
      showApiError(err, 'Failed to send reminder.');
    } finally {
      setSubmittingRem(false);
    }
  };

  // Broadcast Multi-phone handlers
  const addCampaignPhone = () => {
    if (!newCampPhone.trim()) return;
    if (campPhones.includes(newCampPhone.trim())) {
      toast.error('Phone number already added.');
      return;
    }
    setCampPhones([...campPhones, newCampPhone.trim()]);
    setNewCampPhone('');
  };
  const removeCampaignPhone = (phoneStr: string) => {
    setCampPhones(campPhones.filter((p) => p !== phoneStr));
  };

  // Submit Campaign Broadcast API
  const handleSendCampaign = async () => {
    if (!campName.trim() || campPhones.length === 0) {
      toast.error('Campaign Name and at least one phone number are required.');
      return;
    }
    setSubmittingCamp(true);
    setShowCampConfirm(false);
    try {
      const payload = {
        campaign_name: campName.trim(),
        message_content: campContent.trim() || campName.trim(),
        template_name: campTemplate.trim() || undefined,
        phone_numbers: campPhones,
        scheduled_at: campSchedule ? new Date(campSchedule).toISOString() : undefined
      };
      const res = await broadcastCampaignApi(payload);
      if (res?.success) {
        toast.success(res.message || 'Broadcast campaign sent successfully!');
        setCampName('');
        setCampContent('');
        setCampTemplate('');
        setCampPhones([]);
        setCampSchedule('');
        handleGlobalRefresh();
      }
    } catch (err: any) {
      showApiError(err, 'Failed to launch broadcast.');
    } finally {
      setSubmittingCamp(false);
    }
  };

  // View details & Delivery status check action
  const handleViewMessageDetails = async (msg: WhatsappMessage) => {
    setSelectedMessage(msg);
    setStatusDetail(null);
    setLoadingStatusDetail(true);
    try {
      const res = await getDeliveryStatusApi(msg.id);
      if (res?.data) {
        setStatusDetail(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch status details', err);
    } finally {
      setLoadingStatusDetail(false);
    }
  };

  // Refresh individual message status inside details drawer
  const handleRefreshSingleStatus = async () => {
    if (!selectedMessage) return;
    setLoadingStatusDetail(true);
    try {
      const res = await getDeliveryStatusApi(selectedMessage.id);
      if (res?.data) {
        setStatusDetail(res.data);
        toast.success('Delivery status updated.');
      }
    } catch (err: any) {
      showApiError(err, 'Failed to refresh delivery status.');
    } finally {
      setLoadingStatusDetail(false);
    }
  };

  // Filter clear action
  const handleClearFilters = () => {
    setStatusFilter('');
    setPatientFilter('');
    setPhoneSearch('');
    setHistoryPage(1);
  };

  // Helper for delivery status badges
  const renderStatusBadge = (statusStr: string) => {
    const s = (statusStr || '').toLowerCase();
    let badgeStyle = 'bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold';
    if (s === 'delivered') badgeStyle = 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 font-bold';
    else if (s === 'read') badgeStyle = 'bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-400 font-bold';
    else if (s === 'sent') badgeStyle = 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 font-bold';
    else if (s === 'failed') badgeStyle = 'bg-rose-50 dark:bg-rose-900/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-bold';
    else if (s === 'pending') badgeStyle = 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 font-bold';

    return (
      <span className={`px-2 py-0.5 rounded-full border text-[9px] uppercase tracking-wider ${badgeStyle}`}>
        {statusStr}
      </span>
    );
  };

  // Chat conversation preview grouped by patient/phone
  const previewChats = useMemo(() => {
    const list: Array<{ id: string; patientName: string; phone: string; lastMessage: string; time: string; messagesList: WhatsappMessage[] }> = [];
    const groups: Record<string, WhatsappMessage[]> = {};

    messages.forEach((msg) => {
      const key = msg.patient_id ? String(msg.patient_id) : msg.phone_number;
      if (!groups[key]) groups[key] = [];
      groups[key].push(msg);
    });

    Object.entries(groups).forEach(([key, msgList]) => {
      const sorted = [...msgList].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const lastMsg = sorted[0];
      const patientObj = patients.find((p) => String(p.id) === key);
      const name = patientObj
        ? `${patientObj.first_name || ''} ${patientObj.last_name || ''}`.trim()
        : `Patient #${key}`;

      list.push({
        id: key,
        patientName: name,
        phone: lastMsg.phone_number,
        lastMessage: lastMsg.message_content,
        time: formatDateTime(lastMsg.created_at),
        messagesList: sorted.reverse()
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
        title="WhatsApp Communication"
        subtitle="Manage patient messages, reminders, campaigns and delivery status."
        icon={MessageCircle}
        lastUpdated={new Date().toLocaleString()}
        onRefresh={handleGlobalRefresh}
        isRefreshing={loadingMessages || loadingAnalytics}
        kpis={whatsappKpis}
        main={
          <div className="space-y-6">
            {/* Header Action Buttons Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSendMsgModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={14} /> Send Message
                </button>
              </div>

              <RefreshButton
                onRefresh={handleGlobalRefresh}
                loading={loadingMessages || loadingAnalytics}
              />
            </div>

            {/* Custom Tab buttons */}
            <div className="flex gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-px overflow-x-auto whitespace-nowrap">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <MessageCircle size={14} />
                Dashboard & Conversation Preview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('send')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 cursor-pointer ${
                  activeTab === 'send'
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <Send size={14} />
                Send Messages, Media & Broadcast
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition duration-200 cursor-pointer ${
                  activeTab === 'history'
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <History size={14} />
                Message History & Status Tracking
              </button>
            </div>

            {/* TAB 1: DASHBOARD & ANALYTICS */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* Live Chat Preview — Two-panel WhatsApp style */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm overflow-hidden">
                  {/* Section Header */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-gradient-to-r from-emerald-600 to-emerald-700">
                    <div className="flex items-center gap-2">
                      <MessageCircle className="text-white" size={18} />
                      <div>
                        <h3 className="text-sm font-extrabold text-white">Patient Conversation Preview</h3>
                        <p className="text-[10px] text-emerald-100 mt-0.5">{previewChats.length} conversation{previewChats.length !== 1 ? 's' : ''} loaded</p>
                      </div>
                    </div>
                    <span className="text-[10px] text-emerald-100 font-semibold border border-emerald-400/40 px-2 py-0.5 rounded-lg">
                      Live View
                    </span>
                  </div>

                  {previewChats.length > 0 ? (
                    <div className="flex flex-col sm:flex-row h-auto sm:h-[420px]">
                      {/* Left Sidebar — Patient List */}
                      <div className="w-full h-[200px] sm:h-full sm:w-1/3 md:w-64 shrink-0 border-b sm:border-b-0 sm:border-r border-neutral-100 dark:border-neutral-800 overflow-y-auto bg-neutral-50 dark:bg-neutral-800">
                        {previewChats.map((c) => {
                          const isSelected = selectedPreviewChat?.id === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setPreviewPatientId(c.id)}
                              className={`w-full text-left px-4 py-3 border-b border-neutral-100 dark:border-neutral-800 transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-emerald-50 dark:bg-emerald-900/30 border-l-2 border-l-emerald-500'
                                  : 'hover:bg-white dark:hover:bg-neutral-900 border-l-2 border-l-transparent'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                {/* Avatar */}
                                <div className={`shrink-0 h-9 w-9 rounded-full flex items-center justify-center text-xs font-extrabold ${
                                  isSelected ? 'bg-emerald-600 text-white' : 'bg-neutral-200 text-neutral-600 dark:text-neutral-400'
                                }`}>
                                  {c.patientName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex justify-between items-center gap-1">
                                    <span className={`text-xs font-bold truncate ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-800 dark:text-neutral-200'}`}>
                                      {c.patientName}
                                    </span>
                                    <span className="text-[9px] text-neutral-400 dark:text-neutral-500 shrink-0">{c.time}</span>
                                  </div>
                                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate mt-0.5">{c.phone}</p>
                                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5 leading-snug">
                                    {c.lastMessage.slice(0, 45)}{c.lastMessage.length > 45 ? '…' : ''}
                                  </p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Right Panel — Chat Bubbles */}
                      <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Chat Header */}
                        {selectedPreviewChat && (
                          <div className="px-4 py-2.5 border-b border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                              {selectedPreviewChat.patientName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100">{selectedPreviewChat.patientName}</p>
                              <p className="text-[10px] text-neutral-400 dark:text-neutral-500">{selectedPreviewChat.phone}</p>
                            </div>
                            <span className="ml-auto text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800/60 px-2 py-0.5 rounded-full">
                              {selectedPreviewChat.messagesList.length} msg{selectedPreviewChat.messagesList.length !== 1 ? 's' : ''}
                            </span>
                          </div>
                        )}

                        {/* Messages Scroll Area */}
                        <div className="flex-1 overflow-y-auto bg-[#e5ddd5] p-4 space-y-3">
                          {selectedPreviewChat ? (
                            selectedPreviewChat.messagesList.map((msg, idx) => (
                              <div key={idx} className="flex flex-col items-end">
                                <div className="max-w-[75%] bg-[#dcf8c6] rounded-xl rounded-br-sm px-3 py-2 shadow-xs text-xs text-neutral-800 dark:text-neutral-200">
                                  {/* Message Type Tag */}
                                  {msg.message_type && msg.message_type.toLowerCase() !== 'text' && (
                                    <span className="inline-block mb-1.5 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold uppercase tracking-wide">
                                      {msg.message_type}
                                    </span>
                                  )}

                                  {/* Media Attachment */}
                                  {msg.media_url && (
                                    <div className="mb-2 rounded-lg border border-black/10 bg-black/5 px-2 py-1.5 flex items-center gap-1.5">
                                      <FileText size={12} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                      <a
                                        href={msg.media_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline truncate text-[10px] text-emerald-800 font-semibold"
                                      >
                                        {msg.media_url.split('/').pop() || 'media_attachment'}
                                      </a>
                                    </div>
                                  )}

                                  {/* Message Content */}
                                  <p className="whitespace-pre-wrap leading-relaxed">{msg.message_content}</p>

                                  {/* Footer: time + status */}
                                  <div className="flex justify-end items-center gap-1.5 mt-1.5">
                                    <span className="text-[9px] text-neutral-400 dark:text-neutral-500">
                                      {formatDateTime(msg.sent_at || msg.created_at)}
                                    </span>
                                    {renderStatusBadge(msg.delivery_status)}
                                  </div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="flex flex-col items-center justify-center h-full text-neutral-400 dark:text-neutral-500 space-y-2">
                              <MessageCircle size={32} className="opacity-40" />
                              <span className="text-xs font-semibold">Select a patient to preview conversation</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Empty State */
                    <div className="flex flex-col items-center justify-center h-[300px] text-neutral-400 dark:text-neutral-500 space-y-3">
                      <MessageCircle size={36} className="opacity-30" />
                      <div className="text-center">
                        <p className="text-sm font-bold text-neutral-600 dark:text-neutral-400">No conversations yet</p>
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
                          Conversation threads will appear here once WhatsApp messages are sent.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Delivery Analytics Chart */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4 border-b border-neutral-100 dark:border-neutral-800 pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">Message Type Distribution</h3>
                      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-0.5">Breakdown of dispatched notification types</p>
                    </div>
                    {loadingAnalytics && <Loader2 className="animate-spin text-emerald-500" size={16} />}
                  </div>

                  {breakdownChartData.length > 0 ? (() => {
                    const totalCount = breakdownChartData.reduce((sum, item) => sum + (item.count ?? 0), 0);
                    const colorPalette = [
                      { bar: 'bg-emerald-500', badge: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800', dot: 'bg-emerald-500' },
                      { bar: 'bg-blue-500', badge: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800', dot: 'bg-blue-500' },
                      { bar: 'bg-purple-500', badge: 'bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800', dot: 'bg-purple-500' },
                      { bar: 'bg-amber-500', badge: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800', dot: 'bg-amber-500' },
                      { bar: 'bg-rose-500', badge: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800', dot: 'bg-rose-500' },
                      { bar: 'bg-indigo-500', badge: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800', dot: 'bg-indigo-500' },
                    ];
                    return (
                      <div className="space-y-3">
                        {breakdownChartData.map((item, idx) => {
                          const pct = totalCount > 0 ? Math.round(((item.count ?? 0) / totalCount) * 100) : 0;
                          const colors = colorPalette[idx % colorPalette.length];
                          return (
                            <div key={idx} className="space-y-1.5">
                              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1 sm:gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`shrink-0 h-2.5 w-2.5 rounded-full ${colors.dot}`} />
                                  <span className="font-bold text-neutral-800 dark:text-neutral-200 truncate">{item.type}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${colors.badge}`}>
                                    {item.count ?? 0} messages
                                  </span>
                                  <span className="font-extrabold text-neutral-600 dark:text-neutral-400 w-10 text-right">{pct}%</span>
                                </div>
                              </div>
                              <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                                <div
                                  className={`h-2 rounded-full transition-all duration-500 ${colors.bar}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                        <div className="pt-2 mt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-between text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold">
                          <span>Total Messages</span>
                          <span className="font-extrabold text-neutral-800 dark:text-neutral-200">{totalCount}</span>
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="py-10 text-center text-neutral-400 dark:text-neutral-500">
                      <MessageCircle size={28} className="mx-auto mb-2 opacity-40" />
                      <p className="text-xs font-semibold">No message analytics available</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: SEND MESSAGES, MEDIA & BROADCAST */}
            {activeTab === 'send' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* 1. Send Template Form */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3 mb-4 flex items-center gap-1.5">
                    <FileCode className="text-emerald-600 dark:text-emerald-400" size={16} />
                    Send Template Message
                  </h3>
                  <form onSubmit={handleSendTemplate} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Patient</label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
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
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className={`w-full rounded-xl border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none ${tplPatientId ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300' : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500'}`}
                        placeholder={tplPatientId ? '' : 'Select a patient first'}
                        value={tplPhone}
                        readOnly
                        required
                      />
                      {!tplPatientId && <p className="text-xs text-amber-500 mt-1">Please select a patient to auto-fill phone number</p>}
                      {tplPatientId && <p className="text-xs text-emerald-500 mt-1">Auto-filled from selected patient</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Template Name *</label>
                        <input
                          type="text"
                          className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="appointment_reminder_24h"
                          value={tplName}
                          onChange={(e) => setTplName(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Language</label>
                        <input
                          type="text"
                          className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="en"
                          value={tplLanguage}
                          onChange={(e) => setTplLanguage(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Dynamic Variables list */}
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center">
                        <label className="font-bold text-neutral-700 dark:text-neutral-300">Template Variables</label>
                        <button
                          type="button"
                          onClick={addVariableRow}
                          className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-400 font-bold cursor-pointer"
                        >
                          <Plus size={12} /> Add Variable
                        </button>
                      </div>

                      <div className="space-y-2">
                        {tplVariables.map((v, idx) => {
                          const valueType = templateVariableInputType(v.key);
                          return (
                          <div key={idx} className="flex gap-2 items-center">
                            <input
                              type="text"
                              className="w-1/3 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-2 py-1 focus:ring-1 focus:ring-emerald-500"
                              placeholder="Key (e.g. name)"
                              value={v.key}
                              onChange={(e) => updateVariable(idx, 'key', e.target.value)}
                            />
                            <input
                              type={valueType}
                              className="flex-1 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-2 py-1 focus:ring-1 focus:ring-emerald-500"
                              placeholder={
                                valueType === 'date'
                                  ? 'DD MMM YYYY'
                                  : valueType === 'time'
                                    ? 'HH:MM AM/PM'
                                    : 'Value'
                              }
                              value={v.value}
                              onChange={(e) => updateVariable(idx, 'value', e.target.value)}
                            />
                            <button
                              type="button"
                              onClick={() => removeVariableRow(idx)}
                              className="text-neutral-400 dark:text-neutral-500 hover:text-rose-500 p-1 cursor-pointer"
                              title="Delete Variable"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="submit"
                        disabled={submittingTpl}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 disabled:dark:opacity-50 cursor-pointer"
                      >
                        {submittingTpl ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Sending Template...
                          </>
                        ) : (
                          'Send Template'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 2. Send Media Form */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3 mb-4 flex items-center gap-1.5">
                    <FileText className="text-emerald-600 dark:text-emerald-400" size={16} />
                    Send Media Message
                  </h3>
                  <form onSubmit={handleSendMedia} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Patient</label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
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
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. +919876543210"
                        value={mediaPhone}
                        onChange={(e) => setMediaPhone(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Media Type *</label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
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
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Media File *</label>
                      <input
                        ref={mediaFileInputRef}
                        type="file"
                        accept={mediaFileAccept(mediaType)}
                        className="sr-only"
                        onChange={(e) => handleMediaFileChange(e.target.files?.[0] || null)}
                      />
                      <button
                        type="button"
                        onClick={() => mediaFileInputRef.current?.click()}
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-dashed border-neutral-300 dark:border-neutral-700 px-3 py-2.5 text-left hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 focus:ring-1 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Upload size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate text-neutral-700 dark:text-neutral-300">
                            {mediaFile ? mediaFile.name : 'Choose PDF, image, or document...'}
                          </span>
                        </span>
                      </button>
                      {mediaFile && (
                        <button
                          type="button"
                          onClick={() => handleMediaFileChange(null)}
                          className="mt-1 text-[10px] font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
                        >
                          Remove file
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Caption</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="Optional caption for media file..."
                        value={mediaCaption}
                        onChange={(e) => setMediaCaption(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="submit"
                        disabled={submittingMedia}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 disabled:dark:opacity-50 cursor-pointer"
                      >
                        {submittingMedia ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Uploading/Sending...
                          </>
                        ) : (
                          'Send Media'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 3. Send Reminder Form */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3 mb-4 flex items-center gap-1.5">
                    <Clock className="text-emerald-600 dark:text-emerald-400" size={16} />
                    Send Appointment Reminder
                  </h3>
                  <form onSubmit={handleSendReminder} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Patient *</label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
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
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">
                        Patient Appointment * {loadingPatientAppts && <Loader2 className="animate-spin inline ml-1" size={10} />}
                      </label>
                      <select
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-neutral-800 dark:text-neutral-200 disabled:opacity-50 disabled:dark:opacity-50"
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
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Phone Number *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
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
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 disabled:dark:opacity-50 cursor-pointer"
                      >
                        {submittingRem ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Sending Reminder...
                          </>
                        ) : (
                          'Send Reminder'
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* 4. Broadcast Campaign Form */}
                <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm h-fit">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3 mb-4 flex items-center gap-1.5">
                    <Users className="text-emerald-600 dark:text-emerald-400" size={16} />
                    Broadcast Campaign
                  </h3>
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Campaign Name *</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. Free Eye Checkup Camp"
                        value={campName}
                        onChange={(e) => setCampName(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Message Content</label>
                      <textarea
                        rows={2}
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        placeholder="Broadcast message body details..."
                        value={campContent}
                        onChange={(e) => setCampContent(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Template Name (Optional)</label>
                      <input
                        type="text"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                        placeholder="e.g. promo_campaign_event"
                        value={campTemplate}
                        onChange={(e) => setCampTemplate(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Schedule Date & Time</label>
                      <input
                        type="datetime-local"
                        className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-neutral-800 dark:text-neutral-200"
                        value={campSchedule}
                        onChange={(e) => setCampSchedule(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-bold text-neutral-600 dark:text-neutral-400 block">Recipient Phone Numbers *</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          className="flex-1 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                          placeholder="e.g. +919876543210"
                          value={newCampPhone}
                          onChange={(e) => setNewCampPhone(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={addCampaignPhone}
                          className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-xl font-bold cursor-pointer"
                        >
                          Add
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto border border-neutral-100 dark:border-neutral-800 p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 mt-1">
                        {campPhones.map((p, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 rounded text-[10px] font-semibold">
                            {p}
                            <button
                              type="button"
                              onClick={() => removeCampaignPhone(p)}
                              className="text-emerald-800 hover:text-rose-500 cursor-pointer"
                            >
                              <X size={10} />
                            </button>
                          </span>
                        ))}
                        {campPhones.length === 0 && (
                          <span className="text-neutral-400 dark:text-neutral-500 italic text-[10px]">No phone numbers added yet.</span>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end pt-3">
                      <button
                        type="button"
                        onClick={() => setShowCampConfirm(true)}
                        disabled={submittingCamp || !campName.trim() || campPhones.length === 0}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50 disabled:dark:opacity-50 cursor-pointer"
                      >
                        {submittingCamp ? (
                          <>
                            <Loader2 className="animate-spin" size={12} /> Broadcasting...
                          </>
                        ) : (
                          'Launch Broadcast'
                        )}
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: MESSAGE HISTORY & DELIVERY STATUS */}
            {activeTab === 'history' && (
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-neutral-100 dark:border-neutral-800 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">WhatsApp Message History</h3>
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500">View sent messages, status timeline, and filters</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {/* Patient Filter */}
                    <select
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                      value={patientFilter}
                      onChange={(e) => {
                        setPatientFilter(e.target.value);
                        setHistoryPage(1);
                      }}
                    >
                      <option value="">All Patients</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.first_name} {p.last_name} (#{p.id})
                        </option>
                      ))}
                    </select>

                    {/* Delivery Status Filter */}
                    <select
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setHistoryPage(1);
                      }}
                    >
                      <option value="">All Delivery Statuses</option>
                      <option value="sent">Sent</option>
                      <option value="delivered">Delivered</option>
                      <option value="read">Read</option>
                      <option value="failed">Failed</option>
                      <option value="pending">Pending</option>
                    </select>

                    {(statusFilter || patientFilter || phoneSearch) && (
                      <button
                        onClick={handleClearFilters}
                        className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 font-bold cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    )}

                    <RefreshButton
                      onRefresh={fetchMessages}
                      loading={loadingMessages}
                    />
                  </div>
                </div>

                {loadingMessages ? (
                  <div className="flex flex-col items-center justify-center py-12 text-neutral-400 dark:text-neutral-500">
                    <Loader2 className="animate-spin text-emerald-500 mb-2" size={24} />
                    <span className="text-xs font-semibold">Loading messages...</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] table-auto text-xs text-left border-collapse">
                      <thead>
                        <tr className="text-neutral-400 dark:text-neutral-500 border-b border-neutral-100 dark:border-neutral-800 uppercase text-[10px] font-bold bg-neutral-50/50 dark:bg-neutral-800/50">
                          <th className="py-3 px-3">Message ID</th>
                          <th className="py-3 px-3">Patient ID</th>
                          <th className="py-3 px-3">Phone Number</th>
                          <th className="py-3 px-3">Type</th>
                          <th className="py-3 px-3">Message Preview</th>
                          <th className="py-3 px-3">Delivery Status</th>
                          <th className="py-3 px-3">Sent At</th>
                          <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-300">
                        {messages.map((item) => (
                          <tr key={item.id} className="hover:bg-neutral-50/80 transition-colors">
                            <td className="py-3.5 px-3 font-mono font-extrabold text-neutral-900 dark:text-neutral-100">#{item.id}</td>
                            <td className="py-3.5 px-3 text-neutral-600 dark:text-neutral-400 font-mono">
                              {item.patient_id ? `#${item.patient_id}` : '—'}
                            </td>
                            <td className="py-3.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">{item.phone_number}</td>
                            <td className="py-3.5 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-[10px] text-neutral-700 dark:text-neutral-300 font-semibold uppercase">
                                {item.message_type || 'Text'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-neutral-600 dark:text-neutral-400 max-w-[200px] truncate" title={item.message_content}>
                              {item.message_content}
                            </td>
                            <td className="py-3.5 px-3">
                              {renderStatusBadge(item.delivery_status)}
                            </td>
                            <td className="py-3.5 px-3 text-neutral-400 dark:text-neutral-500 font-mono text-[11px]">
                              {formatDateTime(item.sent_at || item.created_at)}
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <ViewActionButton
                                onClick={() => handleViewMessageDetails(item)}
                                title="View Message & Delivery Status"
                                size={12}
                              />
                            </td>
                          </tr>
                        ))}

                        {messages.length === 0 && (
                          <tr>
                            <td colSpan={8} className="text-center py-12">
                              <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-2">
                                <MessageCircle size={24} className="text-neutral-300 dark:text-neutral-600" />
                                <h4 className="font-extrabold text-neutral-800 dark:text-neutral-200 text-sm">No WhatsApp messages found</h4>
                                <p className="text-xs text-neutral-400 dark:text-neutral-500">
                                  Messages will appear here once WhatsApp communication is initiated.
                                </p>
                                {(statusFilter || patientFilter || phoneSearch) && (
                                  <button
                                    onClick={handleClearFilters}
                                    className="mt-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer"
                                  >
                                    Clear Filters
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Server-side Pagination & Size Selector */}
                {!loadingMessages && totalMessages > 0 && (
                  <div className="px-3 py-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400">
                      <span>Records per page:</span>
                      <select
                        value={historyPageSize}
                        onChange={(e) => {
                          setHistoryPageSize(Number(e.target.value));
                          setHistoryPage(1);
                        }}
                        className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 font-bold outline-none cursor-pointer"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                    </div>

                    <Pagination
                      page={historyPage}
                      totalPages={Math.max(1, Math.ceil(totalMessages / historyPageSize))}
                      totalItems={totalMessages}
                      pageSize={historyPageSize}
                      onPageChange={setHistoryPage}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        }
      />

      {/* DIRECT SEND MESSAGE MODAL */}
      {isSendMsgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full max-h-[85vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <h4 className="font-extrabold text-sm text-neutral-900 dark:text-neutral-100 uppercase tracking-wider flex items-center gap-2">
                <Send className="text-emerald-600 dark:text-emerald-400" size={16} /> Send Direct WhatsApp Message
              </h4>
              <button
                type="button"
                onClick={() => setIsSendMsgModalOpen(false)}
                className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendDirectMsg} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Select Patient</label>
                <select
                  className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  value={sendMsgPatientId}
                  onChange={(e) => {
                    setSendMsgPatientId(e.target.value);
                    const matched = patients.find((p) => String(p.id) === e.target.value);
                    if (matched && (matched.phone || matched.mobile)) {
                      setSendMsgPhone(matched.phone || matched.mobile);
                    }
                  }}
                  disabled={loadingPatients}
                >
                        <option value="">-- Select Patient --</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name}
                          </option>
                        ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Phone Number *</label>
                <input
                  type="text"
                  className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  placeholder="e.g. +919876543210"
                  value={sendMsgPhone}
                  onChange={(e) => setSendMsgPhone(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Message Content *</label>
                <textarea
                  rows={3}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 p-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  placeholder="Enter message text..."
                  value={sendMsgContent}
                  onChange={(e) => setSendMsgContent(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Message Type</label>
                <select
                  className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  value={sendMsgType}
                  onChange={(e) => setSendMsgType(e.target.value)}
                >
                  <option value="text">Text</option>
                  <option value="media">Media</option>
                </select>
              </div>

              {sendMsgType === 'media' && (
                <div>
                  <label className="font-semibold text-neutral-600 dark:text-neutral-400 block mb-1">Media URL</label>
                  <input
                    type="url"
                    className="w-full rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 px-3 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    placeholder="https://example.com/file.pdf"
                    value={sendMsgMediaUrl}
                    onChange={(e) => setSendMsgMediaUrl(e.target.value)}
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsSendMsgModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSendMsg}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  {submittingSendMsg ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG FOR BROADCAST */}
      {showCampConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-sm w-full max-h-[85vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <h4 className="font-extrabold text-sm text-neutral-900 dark:text-neutral-100 uppercase tracking-wider flex items-center gap-1.5">
              <AlertCircle className="text-amber-500" size={16} /> Confirm Broadcast Launch
            </h4>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              You are about to launch a broadcast campaign named <strong className="text-neutral-900 dark:text-neutral-100">&quot;{campName}&quot;</strong> to{' '}
              <strong className="text-neutral-900 dark:text-neutral-100">{campPhones.length} recipients</strong>.
            </p>
            <div className="flex gap-3 justify-end text-xs pt-2">
              <button
                type="button"
                onClick={() => setShowCampConfirm(false)}
                className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendCampaign}
                disabled={submittingCamp}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                {submittingCamp ? 'Launching...' : 'Confirm Launch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MESSAGE DETAILS & DELIVERY STATUS TRACKER DRAWER */}
      {selectedMessage !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-end p-4 bg-neutral-900/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 sm:p-6 max-w-lg w-full h-full max-h-[90vh] overflow-y-auto border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <div>
                <h4 className="font-extrabold text-sm text-neutral-900 dark:text-neutral-100 uppercase tracking-wider flex items-center gap-2">
                  Message Details & Delivery Timeline
                </h4>
                <p className="text-[10px] text-neutral-400 dark:text-neutral-500">Message ID: #{selectedMessage.id}</p>
              </div>
              <button
                onClick={() => {
                  setSelectedMessage(null);
                  setStatusDetail(null);
                }}
                className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <DetailViewBody showClose={false}>
              <div className="space-y-6">
                <DetailViewGrid>
                  <DetailViewField label="Message ID" value={`#${selectedMessage.id}`} variant="mono" />
                  <DetailViewField label="Patient ID" value={selectedMessage.patient_id ? `#${selectedMessage.patient_id}` : 'N/A'} variant="highlight" />
                  <DetailViewField label="Phone Number" value={selectedMessage.phone_number} variant="mono" />
                  <DetailViewField label="Message Type" value={selectedMessage.message_type || 'Text'} />
                  <DetailViewField
                    label="Current Delivery Status"
                    value={statusDetail?.delivery_status || selectedMessage.delivery_status}
                    variant="badge"
                    badgeActive={
                      (statusDetail?.delivery_status || selectedMessage.delivery_status)?.toLowerCase() === 'delivered' ||
                      (statusDetail?.delivery_status || selectedMessage.delivery_status)?.toLowerCase() === 'read' ||
                      (statusDetail?.delivery_status || selectedMessage.delivery_status)?.toLowerCase() === 'sent'
                    }
                  />
                  <DetailViewField label="Created At" value={formatDateTime(selectedMessage.created_at)} variant="mono" fullWidth />
                </DetailViewGrid>

                {/* Message Content & Media */}
                <div className="space-y-2">
                  <h5 className="font-extrabold text-neutral-700 dark:text-neutral-300 uppercase text-[10px] tracking-wider border-b border-neutral-100 dark:border-neutral-800 pb-1">
                    Message Content
                  </h5>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 leading-relaxed whitespace-pre-wrap">
                    {selectedMessage.message_content}
                  </p>
                  {selectedMessage.media_url && (
                    <div className="pt-1">
                      <h5 className="font-extrabold text-neutral-700 dark:text-neutral-300 uppercase text-[10px] tracking-wider mb-1">Attached Media</h5>
                      <a
                        href={selectedMessage.media_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-lg border border-indigo-100 dark:border-indigo-800/60"
                      >
                        <FileText size={14} /> Open Media Link
                      </a>
                    </div>
                  )}
                </div>

                {/* Delivery Timeline */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="font-extrabold text-neutral-700 dark:text-neutral-300 uppercase text-[10px] tracking-wider">Delivery Timeline</h5>
                    <button
                      onClick={handleRefreshSingleStatus}
                      disabled={loadingStatusDetail}
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold text-[10px] flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:dark:opacity-50"
                    >
                      <RefreshCw size={10} className={loadingStatusDetail ? 'animate-spin' : ''} />
                      {loadingStatusDetail ? 'Checking...' : 'Refresh Status'}
                    </button>
                  </div>

                  {loadingStatusDetail ? (
                    <div className="py-6 text-center text-neutral-400 dark:text-neutral-500 flex items-center justify-center gap-2">
                      <Loader2 className="animate-spin text-indigo-500" size={16} />
                      <span className="text-xs font-semibold">Fetching latest status...</span>
                    </div>
                  ) : (
                    <div className="relative border-l-2 border-neutral-200 dark:border-neutral-800 pl-4 ml-2 space-y-4 text-xs">
                      {/* Sent */}
                      <div className="relative">
                        <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-blue-500 border border-white" />
                        <div className="flex justify-between">
                          <span className="font-bold text-neutral-800 dark:text-neutral-200">Sent</span>
                          <span className="text-neutral-400 dark:text-neutral-500 text-[10px]">
                            {formatDateTime(statusDetail?.sent_at || selectedMessage.sent_at)}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Dispatched to WhatsApp API gateway</p>
                      </div>

                      {/* Delivered */}
                      <div className="relative">
                        <div
                          className={`absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full border border-white ${
                            statusDetail?.delivered_at || selectedMessage.delivered_at ? 'bg-emerald-500' : 'bg-neutral-300'
                          }`}
                        />
                        <div className="flex justify-between">
                          <span className="font-bold text-neutral-800 dark:text-neutral-200">Delivered</span>
                          <span className="text-neutral-400 dark:text-neutral-500 text-[10px]">
                            {formatDateTime(statusDetail?.delivered_at || selectedMessage.delivered_at)}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Received on recipient device</p>
                      </div>

                      {/* Read */}
                      <div className="relative">
                        <div
                          className={`absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full border border-white ${
                            statusDetail?.read_at || selectedMessage.read_at ? 'bg-purple-500' : 'bg-neutral-300'
                          }`}
                        />
                        <div className="flex justify-between">
                          <span className="font-bold text-neutral-800 dark:text-neutral-200">Read</span>
                          <span className="text-neutral-400 dark:text-neutral-500 text-[10px]">
                            {formatDateTime(statusDetail?.read_at || selectedMessage.read_at)}
                          </span>
                        </div>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400">Opened by recipient</p>
                      </div>

                      {/* Failed */}
                      {(statusDetail?.delivery_status === 'failed' || selectedMessage.delivery_status === 'Failed') && (
                        <div className="relative">
                          <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 border border-white" />
                          <div className="flex justify-between">
                            <span className="font-bold text-rose-700 dark:text-rose-400">Failed</span>
                            <span className="text-neutral-400 dark:text-neutral-500 text-[10px]">
                              {formatDateTime(statusDetail?.failed_at || selectedMessage.failed_at)}
                            </span>
                          </div>
                          <p className="text-[10px] text-rose-500">
                            {statusDetail?.error ? JSON.stringify(statusDetail.error) : 'Meta API delivery error'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-4 border-t border-neutral-100 dark:border-neutral-800">
                  <button
                    onClick={() => {
                      setSelectedMessage(null);
                      setStatusDetail(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-900 text-white font-bold text-xs shadow-sm cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </DetailViewBody>
          </div>
        </div>
      )}
    </>
  );
}
