import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Mail,
  Send,
  CheckCircle,
  Clock,
  Users,
  Loader2,
  AlertCircle,
  Eye,
  RotateCcw,
  X,
  Calendar,
  Percent,
  MailOpen,
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { Pagination } from '@/components/ui/Pagination';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { listPatientsApi, listAppointmentsApi } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';

type EmailStatus = 'Sent' | 'Delivered' | 'Opened' | 'Failed' | 'Pending' | 'Cancelled';

type EmailReminder = {
  id: number;
  email: string;
  cc?: string;
  subject: string;
  content: string;
  email_type: string;
  delivery_status: EmailStatus;
  created_at: string;
  scheduled_at?: string;
  patient_name?: string;
  appointment_label?: string;
};

type TemplateLang = 'en' | 'hi' | 'mr';

const STORAGE_KEY = 'nexa.emailReminders';
const SETTINGS_KEY = 'nexa.emailReminderSettings';

const EMAIL_TEMPLATES: Record<
  TemplateLang,
  Array<{ id: string; name: string; type: string; subject: string; preview: string }>
> = {
  en: [
    {
      id: 'EMLT-1',
      name: 'Standard Appointment Reminder',
      type: 'Appointment',
      subject: 'Appointment reminder — {date} at {time}',
      preview:
        'Dear {name}, this is a reminder that your appointment with Dr. {doctor} is scheduled for {date} at {time}. Please arrive 15 minutes early.',
    },
    {
      id: 'EMLT-2',
      name: 'Follow-up Check-in',
      type: 'Follow-up',
      subject: 'How are you feeling after your visit?',
      preview:
        'Hi {name}, we hope you are recovering well after your recent visit. Reply to this email if you would like to book a follow-up.',
    },
    {
      id: 'EMLT-3',
      name: 'Pre-appointment Preparation',
      type: 'Lab',
      subject: 'Lab test preparation for {date}',
      preview:
        'Dear {name}, for your lab test on {date} at {time}, please fast for 8 hours prior. Contact us if you have questions.',
    },
  ],
  hi: [
    {
      id: 'EMLT-1',
      name: 'अपॉइंटमेंट रिमाइंडर',
      type: 'Appointment',
      subject: 'अपॉइंटमेंट रिमाइंडर — {date} {time}',
      preview:
        'प्रिय {name}, डॉ. {doctor} के साथ आपका अपॉइंटमेंट {date} को {time} बजे निर्धारित है। कृपया 15 मिनट पहले पहुँचें।',
    },
    {
      id: 'EMLT-2',
      name: 'फॉलो-अप चेक-इन',
      type: 'Follow-up',
      subject: 'आपकी विज़िट के बाद कैसा महसूस हो रहा है?',
      preview:
        'नमस्ते {name}, हमें आशा है आप ठीक महसूस कर रहे हैं। फॉलो-अप बुक करना हो तो इस ईमेल का उत्तर दें।',
    },
    {
      id: 'EMLT-3',
      name: 'लैब तैयारी',
      type: 'Lab',
      subject: '{date} की लैब टेस्ट तैयारी',
      preview:
        'प्रिय {name}, {date} को {time} बजे की लैब टेस्ट से 8 घंटे पहले उपवास रखें। प्रश्न हों तो संपर्क करें।',
    },
  ],
  mr: [
    {
      id: 'EMLT-1',
      name: 'अपॉइंटमेंट रिमाइंडर',
      type: 'Appointment',
      subject: 'अपॉइंटमेंट रिमाइंडर — {date} {time}',
      preview:
        'प्रिय {name}, डॉ. {doctor} यांच्यासोबत तुमची भेट {date} रोजी {time} वाजता आहे. कृपया १५ मिनिटे आधी यावे.',
    },
    {
      id: 'EMLT-2',
      name: 'फॉलो-अप चेक-इन',
      type: 'Follow-up',
      subject: 'भेटीनंतर तुम्हाला कसे वाटते?',
      preview:
        'नमस्कार {name}, आशा आहे तुम्ही बरे आहात. फॉलो-अप बुक करायचे असल्यास या ईमेलला उत्तर द्या.',
    },
    {
      id: 'EMLT-3',
      name: 'लॅब तयारी',
      type: 'Lab',
      subject: '{date} च्या लॅब टेस्टची तयारी',
      preview:
        'प्रिय {name}, {date} रोजी {time} वाजताच्या लॅब टेस्टपूर्वी ८ तास उपवास करा. प्रश्न असल्यास संपर्क करा.',
    },
  ],
};

function patientName(patient?: any) {
  if (!patient) return 'Patient';
  return `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'Patient';
}

function appointmentDoctor(appt?: any) {
  return appt?.doctor_name || appt?.doctor?.full_name || appt?.doctor?.name || 'your doctor';
}

function appointmentDate(appt?: any) {
  return appt?.appointment_date || appt?.date || 'the scheduled date';
}

function appointmentTime(appt?: any) {
  return appt?.appointment_time || appt?.time || 'the scheduled time';
}

function fillPlaceholders(text: string, values: Record<string, string>) {
  return text.replace(/\{(name|doctor|date|time)\}/g, (_, key) => values[key] || `{${key}}`);
}

function statusClass(status: EmailStatus) {
  if (status === 'Delivered') return 'bg-green-50 text-green-700';
  if (status === 'Sent') return 'bg-blue-50 text-blue-700';
  if (status === 'Opened') return 'bg-purple-50 text-purple-700';
  if (status === 'Failed') return 'bg-red-50 text-red-700';
  if (status === 'Cancelled') return 'bg-neutral-100 text-neutral-500';
  return 'bg-orange-50 text-orange-700';
}

function loadStoredEmails(): EmailReminder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AIEmailReminderPage() {
  const { toast } = useToast();

  const [emailEnabled, setEmailEnabled] = useState(true);
  const [fromName, setFromName] = useState('Ruby Hospital');
  const [replyTo, setReplyTo] = useState('noreply@rubyhospital.com');
  const [hoursBefore, setHoursBefore] = useState(24);
  const [templateLang, setTemplateLang] = useState<TemplateLang>('en');

  const [patients, setPatients] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [emails, setEmails] = useState<EmailReminder[]>(() => loadStoredEmails());
  const [loadingEmails, setLoadingEmails] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [emailSearch, setEmailSearch] = useState<string>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>('');
  const [emailAddress, setEmailAddress] = useState<string>('');
  const [ccAddress, setCcAddress] = useState<string>('');
  const [emailType, setEmailType] = useState<string>('Appointment');
  const [subject, setSubject] = useState<string>('');
  const [messageContent, setMessageContent] = useState<string>('');
  const [sendMode, setSendMode] = useState<'now' | 'later'>('now');
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [showPreview, setShowPreview] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<EmailReminder | null>(null);

  useOverlayScrollLockAny(selectedEmail !== null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.emailEnabled === 'boolean') setEmailEnabled(saved.emailEnabled);
      if (saved.fromName) setFromName(saved.fromName);
      if (saved.replyTo) setReplyTo(saved.replyTo);
      if (saved.hoursBefore) setHoursBefore(Number(saved.hoursBefore) || 24);
      if (saved.templateLang) setTemplateLang(saved.templateLang);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(emails));
  }, [emails]);

  useEffect(() => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ emailEnabled, fromName, replyTo, hoursBefore, templateLang })
    );
  }, [emailEnabled, fromName, replyTo, hoursBefore, templateLang]);

  const selectedPatient = useMemo(
    () => patients.find((p) => String(p.id) === selectedPatientId),
    [patients, selectedPatientId]
  );
  const selectedAppointment = useMemo(
    () => appointments.find((a) => String(a.id) === selectedAppointmentId),
    [appointments, selectedAppointmentId]
  );

  const placeholderValues = useMemo(
    () => ({
      name: patientName(selectedPatient),
      doctor: appointmentDoctor(selectedAppointment),
      date: appointmentDate(selectedAppointment),
      time: appointmentTime(selectedAppointment),
    }),
    [selectedPatient, selectedAppointment]
  );

  const previewSubject = fillPlaceholders(subject, placeholderValues);
  const previewContent = fillPlaceholders(messageContent, placeholderValues);
  const templates = EMAIL_TEMPLATES[templateLang];

  const fetchPatients = useCallback(async () => {
    setLoadingPatients(true);
    try {
      const res = await listPatientsApi({ page: 1, size: 200 });
      setPatients(res?.data?.items || []);
    } catch (err) {
      console.error('Failed to fetch patients', err);
    } finally {
      setLoadingPatients(false);
    }
  }, []);

  const fetchAppointments = useCallback(async (patientId: string) => {
    if (!patientId) {
      setAppointments([]);
      return;
    }
    setLoadingAppointments(true);
    try {
      const res = await listAppointmentsApi({ patient_id: patientId, page: 1, size: 50 });
      setAppointments(res?.data?.items || []);
    } catch (err) {
      console.error('Failed to fetch appointments', err);
      setAppointments([]);
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  const fetchEmails = useCallback(async () => {
    setLoadingEmails(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 200));
      setEmails(loadStoredEmails());
    } finally {
      setLoadingEmails(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const handlePatientChange = (patientIdStr: string) => {
    setSelectedPatientId(patientIdStr);
    setSelectedAppointmentId('');
    if (!patientIdStr) {
      setEmailAddress('');
      setAppointments([]);
      return;
    }
    const patientObj = patients.find((p) => String(p.id) === patientIdStr);
    setEmailAddress(patientObj?.email || '');
    fetchAppointments(patientIdStr);
  };

  const applyTemplate = (template: (typeof templates)[number]) => {
    setEmailType(template.type);
    setSubject(template.subject);
    setMessageContent(template.preview);
    toast.success(`${template.name} applied`);
  };

  const resetForm = () => {
    setSelectedPatientId('');
    setSelectedAppointmentId('');
    setAppointments([]);
    setEmailAddress('');
    setCcAddress('');
    setEmailType('Appointment');
    setSubject('');
    setMessageContent('');
    setSendMode('now');
    setScheduledAt('');
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!emailEnabled) {
      setValidationError('Email reminders are disabled in settings.');
      return;
    }
    if (!emailAddress.trim()) {
      setValidationError('Email address is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress.trim())) {
      setValidationError('Enter a valid email address.');
      return;
    }
    if (ccAddress.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ccAddress.trim())) {
      setValidationError('Enter a valid CC email address.');
      return;
    }
    if (!subject.trim()) {
      setValidationError('Subject is required.');
      return;
    }
    if (!messageContent.trim()) {
      setValidationError('Email content is required.');
      return;
    }
    if (sendMode === 'later') {
      if (!scheduledAt) {
        setValidationError('Choose a schedule date and time.');
        return;
      }
      if (new Date(scheduledAt).getTime() <= Date.now()) {
        setValidationError('Scheduled time must be in the future.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const isLater = sendMode === 'later';
      const appointmentLabel = selectedAppointment
        ? `${appointmentDate(selectedAppointment)} at ${appointmentTime(selectedAppointment)}`
        : undefined;
      const newEmail: EmailReminder = {
        id: Date.now(),
        email: emailAddress.trim(),
        cc: ccAddress.trim() || undefined,
        subject: previewSubject.trim(),
        content: previewContent.trim(),
        email_type: emailType,
        delivery_status: isLater ? 'Pending' : 'Sent',
        created_at: new Date().toISOString(),
        scheduled_at: isLater ? new Date(scheduledAt).toISOString() : undefined,
        patient_name: patientName(selectedPatient),
        appointment_label: appointmentLabel,
      };
      setEmails((prev) => [newEmail, ...prev]);
      toast.success(isLater ? 'Email reminder scheduled.' : 'Email reminder sent successfully!');
      resetForm();
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to send email reminder.';
      toast.error(errMsg);
      setValidationError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = (item: EmailReminder) => {
    const resent: EmailReminder = {
      ...item,
      id: Date.now(),
      delivery_status: 'Sent',
      created_at: new Date().toISOString(),
      scheduled_at: undefined,
    };
    setEmails((prev) => [resent, ...prev]);
    toast.success('Email resent.');
  };

  const handleCancel = (item: EmailReminder) => {
    setEmails((prev) =>
      prev.map((email) =>
        email.id === item.id ? { ...email, delivery_status: 'Cancelled' as const } : email
      )
    );
    if (selectedEmail?.id === item.id) setSelectedEmail(null);
    toast.success('Scheduled email cancelled.');
  };

  const filteredEmails = useMemo(() => {
    return emails.filter((item) => {
      const matchesStatus = !statusFilter || item.delivery_status === statusFilter;
      const matchesType = !typeFilter || item.email_type === typeFilter;
      const matchesSearch =
        !emailSearch ||
        item.email.toLowerCase().includes(emailSearch.toLowerCase()) ||
        item.subject.toLowerCase().includes(emailSearch.toLowerCase());
      const created = new Date(item.created_at);
      const matchesFrom = !dateFrom || created >= new Date(`${dateFrom}T00:00:00`);
      const matchesTo = !dateTo || created <= new Date(`${dateTo}T23:59:59`);
      return matchesStatus && matchesType && matchesSearch && matchesFrom && matchesTo;
    });
  }, [emails, statusFilter, typeFilter, emailSearch, dateFrom, dateTo]);

  const pagedEmails = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEmails.slice(start, start + pageSize);
  }, [filteredEmails, page, pageSize]);

  const kpis = useMemo(() => {
    const sentCount = emails.filter((m) => ['Sent', 'Delivered', 'Opened'].includes(m.delivery_status)).length;
    const deliveredCount = emails.filter((m) => ['Delivered', 'Opened'].includes(m.delivery_status)).length;
    const openedCount = emails.filter((m) => m.delivery_status === 'Opened').length;
    const pendingCount = emails.filter((m) => m.delivery_status === 'Pending').length;
    const deliveryRate = sentCount > 0 ? Math.round((deliveredCount / sentCount) * 100) : 0;
    const readRate = deliveredCount > 0 ? Math.round((openedCount / deliveredCount) * 100) : 0;
    const patientsEngaged = new Set(emails.map((m) => m.email)).size;

    return [
      { title: 'Emails Sent', value: sentCount, trend: 'Total tracked', icon: Send, color: 'indigo' as const },
      { title: 'Delivered', value: deliveredCount, trend: 'Inbox reached', icon: CheckCircle, color: 'emerald' as const },
      { title: 'Delivery Rate', value: `${deliveryRate}%`, trend: 'Delivered vs sent', icon: Percent, color: 'sky' as const },
      { title: 'Read Rate', value: `${readRate}%`, trend: 'Opened vs delivered', icon: MailOpen, color: 'violet' as const },
      { title: 'In Queue', value: pendingCount, trend: 'Pending delivery', icon: Clock, color: 'amber' as const },
      { title: 'Patients Engaged', value: patientsEngaged, trend: 'Active users', icon: Users, color: 'purple' as const },
    ];
  }, [emails]);

  const deliveryAnalytics = useMemo(() => {
    const sent = emails.filter((m) => ['Sent', 'Delivered', 'Opened'].includes(m.delivery_status)).length;
    const delivered = emails.filter((m) => ['Delivered', 'Opened'].includes(m.delivery_status)).length;
    const opened = emails.filter((m) => m.delivery_status === 'Opened').length;
    if (emails.length === 0) {
      return [
        { day: 'Mon', sent: 0, delivered: 0, opened: 0 },
        { day: 'Tue', sent: 0, delivered: 0, opened: 0 },
        { day: 'Wed', sent: 0, delivered: 0, opened: 0 },
        { day: 'Thu', sent: 0, delivered: 0, opened: 0 },
        { day: 'Fri', sent: 0, delivered: 0, opened: 0 },
      ];
    }
    return [{ day: 'Queue', sent, delivered, opened }];
  }, [emails]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <AIModulePageShell
        title="AI Email Reminder"
        subtitle="Automated email reminders for patients"
        icon={Mail}
        lastUpdated={new Date().toLocaleString()}
        onRefresh={fetchEmails}
        isRefreshing={loadingEmails}
        kpis={kpis}
        main={
          <div className="space-y-6">
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                  <Send className="text-indigo-500" size={16} />
                  Send Email Reminder
                </h3>
                <span className="text-xs text-neutral-400 font-medium">
                  From: {fromName} · {replyTo}
                </span>
              </div>

              {validationError && (
                <div className="p-3 mb-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitEmail} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">
                      Patient <span className="text-neutral-400">(Optional)</span>
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      value={selectedPatientId}
                      onChange={(e) => handlePatientChange(e.target.value)}
                      disabled={loadingPatients}
                    >
                      <option value="">-- Direct Input / Select Patient --</option>
                      {patients.map((patient) => (
                        <option key={patient.id} value={patient.id}>
                          {patient.first_name} {patient.last_name} ({patient.email || 'No email'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">
                      Appointment {loadingAppointments && <Loader2 className="inline ml-1 animate-spin" size={10} />}
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none disabled:opacity-50"
                      value={selectedAppointmentId}
                      onChange={(e) => setSelectedAppointmentId(e.target.value)}
                      disabled={!selectedPatientId || loadingAppointments}
                    >
                      <option value="">
                        {!selectedPatientId
                          ? '-- Select a patient first --'
                          : appointments.length === 0
                            ? '-- No appointments found --'
                            : '-- Choose appointment --'}
                      </option>
                      {appointments.map((appt) => (
                        <option key={appt.id} value={appt.id}>
                          #{appt.id} · {appointmentDate(appt)} at {appointmentTime(appt)} ({appt.status || 'scheduled'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">
                      Email Address <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="e.g. patient@example.com"
                      value={emailAddress}
                      onChange={(e) => setEmailAddress(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">CC Email</label>
                    <input
                      type="email"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Optional family / caretaker email"
                      value={ccAddress}
                      onChange={(e) => setCcAddress(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">
                      Email Type <span className="text-rose-600">*</span>
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      value={emailType}
                      onChange={(e) => setEmailType(e.target.value)}
                    >
                      <option value="Appointment">Appointment Reminder</option>
                      <option value="Follow-up">Follow-up</option>
                      <option value="Lab">Lab Preparation</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-neutral-600 block mb-1">Send Mode</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSendMode('now')}
                        className={`rounded-xl border px-3 py-2 font-semibold ${
                          sendMode === 'now'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600'
                        }`}
                      >
                        Send now
                      </button>
                      <button
                        type="button"
                        onClick={() => setSendMode('later')}
                        className={`rounded-xl border px-3 py-2 font-semibold ${
                          sendMode === 'later'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-600'
                        }`}
                      >
                        Schedule later
                      </button>
                    </div>
                  </div>

                  {sendMode === 'later' && (
                    <div className="md:col-span-2">
                      <label className="font-semibold text-neutral-600 block mb-1">
                        Schedule At <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        value={scheduledAt}
                        onChange={(e) => setScheduledAt(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="font-semibold text-neutral-600 block mb-1">
                      Subject <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      placeholder="Appointment reminder"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 block mb-1">
                    Email Content <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={4}
                    className="w-full rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-neutral-800 focus:ring-1 focus:ring-indigo-500 focus:outline-none text-xs"
                    placeholder="Type patient email content... Use {name}, {doctor}, {date}, {time}"
                    value={messageContent}
                    onChange={(e) => setMessageContent(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 text-neutral-700 font-bold hover:bg-neutral-50"
                  >
                    <Eye size={14} />
                    {showPreview ? 'Hide preview' : 'Show preview'}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition duration-200 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="animate-spin" size={14} />
                        {sendMode === 'later' ? 'Scheduling...' : 'Sending...'}
                      </>
                    ) : (
                      <>
                        {sendMode === 'later' ? <Calendar size={14} /> : <Send size={14} />}
                        {sendMode === 'later' ? 'Schedule Email' : 'Send Email'}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {showPreview && (subject || messageContent) && (
                <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500 mb-2">Email preview</p>
                  <p className="text-xs font-bold text-neutral-900">{previewSubject || 'No subject'}</p>
                  <p className="text-[11px] text-neutral-500 mt-1">To: {emailAddress || 'patient@email'}{ccAddress ? ` · CC: ${ccAddress}` : ''}</p>
                  <p className="text-xs text-neutral-700 mt-3 whitespace-pre-wrap">{previewContent || 'No content'}</p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-neutral-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Email Reminders Queue</h3>
                  <p className="text-[10px] text-neutral-400">Total processed emails: {filteredEmails.length}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    className="rounded-lg border border-neutral-200 px-2 py-1 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="Search email or subject..."
                    value={emailSearch}
                    onChange={(e) => {
                      setEmailSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                  <select
                    className="rounded-lg border border-neutral-200 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All Types</option>
                    <option value="Appointment">Appointment</option>
                    <option value="Follow-up">Follow-up</option>
                    <option value="Lab">Lab</option>
                  </select>
                  <select
                    className="rounded-lg border border-neutral-200 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All Statuses</option>
                    <option value="Sent">Sent</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Opened">Opened</option>
                    <option value="Failed">Failed</option>
                    <option value="Pending">Pending</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                  <input
                    type="date"
                    className="rounded-lg border border-neutral-200 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                  />
                  <input
                    type="date"
                    className="rounded-lg border border-neutral-200 px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                  />
                  <RefreshButton onRefresh={fetchEmails} loading={loadingEmails} />
                </div>
              </div>

              {loadingEmails ? (
                <div className="flex flex-col items-center justify-center py-10 text-neutral-400">
                  <Loader2 className="animate-spin text-indigo-500 mb-2" size={24} />
                  <span className="text-xs">Loading queue...</span>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] table-auto text-xs text-left">
                    <thead>
                      <tr className="text-neutral-500 border-b border-neutral-100 uppercase text-[10px] font-bold">
                        <th className="pb-2">ID</th>
                        <th className="pb-2">Email</th>
                        <th className="pb-2">Type</th>
                        <th className="pb-2">Subject</th>
                        <th className="pb-2">Status</th>
                        <th className="pb-2">Created / Scheduled</th>
                        <th className="pb-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-50">
                      {pagedEmails.map((item) => (
                        <tr key={item.id} className="hover:bg-neutral-50/50">
                          <td className="py-2.5 font-mono font-bold text-neutral-400">#{item.id}</td>
                          <td className="py-2.5 font-medium text-neutral-900">
                            {item.email}
                            {item.cc ? <span className="block text-[10px] text-neutral-400">CC: {item.cc}</span> : null}
                          </td>
                          <td className="py-2.5 text-neutral-500">
                            <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px]">{item.email_type}</span>
                          </td>
                          <td className="py-2.5 text-neutral-600 max-w-[200px] truncate" title={item.subject}>
                            {item.subject}
                          </td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${statusClass(item.delivery_status)}`}>
                              {item.delivery_status}
                            </span>
                          </td>
                          <td className="py-2.5 text-neutral-400">
                            {new Date(item.scheduled_at || item.created_at).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center justify-end gap-1">
                              <ViewActionButton onClick={() => setSelectedEmail(item)} />
                              <button
                                type="button"
                                title="Resend"
                                onClick={() => handleResend(item)}
                                className="p-1.5 rounded-lg border border-neutral-200 text-neutral-500 hover:text-indigo-600 hover:bg-neutral-100"
                              >
                                <RotateCcw size={12} />
                              </button>
                              {item.delivery_status === 'Pending' && (
                                <button
                                  type="button"
                                  title="Cancel"
                                  onClick={() => handleCancel(item)}
                                  className="p-1.5 rounded-lg border border-neutral-200 text-neutral-500 hover:text-rose-600 hover:bg-rose-50"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {pagedEmails.length === 0 && (
                        <tr>
                          <td colSpan={7} className="text-center py-6 text-neutral-400 italic">
                            No emails found in queue.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {filteredEmails.length > 0 && (
                <Pagination
                  page={page}
                  totalPages={Math.max(1, Math.ceil(filteredEmails.length / pageSize))}
                  totalItems={filteredEmails.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  className="border-t border-neutral-100 pt-3 mt-4"
                />
              )}
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Email Templates</h3>
                <select
                  className="rounded-lg border border-neutral-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value={templateLang}
                  onChange={(e) => setTemplateLang(e.target.value as TemplateLang)}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </div>
              <div className="space-y-3">
                {templates.map((t) => (
                  <div key={`${templateLang}-${t.id}`} className="p-3 rounded-xl border border-neutral-100 bg-neutral-50">
                    <div className="flex justify-between items-center mb-1 gap-2">
                      <span className="font-bold text-xs text-neutral-900">{t.name}</span>
                      <button
                        type="button"
                        onClick={() => applyTemplate(t)}
                        className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        Use template
                      </button>
                    </div>
                    <p className="text-xs text-neutral-600 mt-1">{t.preview}</p>
                  </div>
                ))}
              </div>
            </div>

            <ChartCardShell
              title="Email Delivery Analytics"
              subtitle="Emails sent vs delivered vs opened"
              variant="light"
              isEmpty={emails.length === 0}
            >
              <BarAnalyticsChart
                data={deliveryAnalytics}
                xKey="day"
                bars={[
                  { dataKey: 'sent', name: 'Sent', color: '#6366f1' },
                  { dataKey: 'delivered', name: 'Delivered', color: '#3b82f6' },
                  { dataKey: 'opened', name: 'Opened', color: '#10b981' },
                ]}
                variant="light"
              />
            </ChartCardShell>
          </div>
        }
        sidebar={
          <>
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Email Settings</h3>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium text-neutral-700">Enable Email Reminders</span>
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 block mb-1">From name</label>
                <input
                  type="text"
                  className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 block mb-1">Reply-to</label>
                <input
                  type="email"
                  className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600 block mb-1">Auto-send hours before appointment</label>
                <input
                  type="number"
                  min={1}
                  max={72}
                  className="w-full rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs"
                  value={hoursBefore}
                  onChange={(e) => setHoursBefore(Number(e.target.value) || 24)}
                />
              </div>
              <p className="text-xs text-neutral-500">
                Automated emails will go out {hoursBefore} hours before booked appointments when reminders are enabled.
              </p>
            </div>
          </>
        }
      />

      {selectedEmail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSelectedEmail(null)}>
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Email details</h3>
                <p className="text-[11px] text-neutral-400 mt-1">#{selectedEmail.id}</p>
              </div>
              <button type="button" onClick={() => setSelectedEmail(null)} className="p-1 rounded-lg hover:bg-neutral-100">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <p><span className="font-semibold text-neutral-500">To:</span> {selectedEmail.email}</p>
              {selectedEmail.cc ? <p><span className="font-semibold text-neutral-500">CC:</span> {selectedEmail.cc}</p> : null}
              {selectedEmail.patient_name ? <p><span className="font-semibold text-neutral-500">Patient:</span> {selectedEmail.patient_name}</p> : null}
              {selectedEmail.appointment_label ? (
                <p><span className="font-semibold text-neutral-500">Appointment:</span> {selectedEmail.appointment_label}</p>
              ) : null}
              <p><span className="font-semibold text-neutral-500">Type:</span> {selectedEmail.email_type}</p>
              <p>
                <span className="font-semibold text-neutral-500">Status:</span>{' '}
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${statusClass(selectedEmail.delivery_status)}`}>
                  {selectedEmail.delivery_status}
                </span>
              </p>
              <p className="font-bold text-neutral-900 pt-2">{selectedEmail.subject}</p>
              <p className="whitespace-pre-wrap text-neutral-700">{selectedEmail.content}</p>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              {selectedEmail.delivery_status === 'Pending' && (
                <button
                  type="button"
                  onClick={() => handleCancel(selectedEmail)}
                  className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold"
                >
                  Cancel scheduled
                </button>
              )}
              <button
                type="button"
                onClick={() => handleResend(selectedEmail)}
                className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Resend
              </button>
            </div>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
